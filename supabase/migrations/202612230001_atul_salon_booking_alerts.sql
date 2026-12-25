-- Atul Salon — Supabase Schema, Double-Booking Lock, RLS, Public Slot View & Realtime
-- Run in Supabase Dashboard -> SQL Editor (or via `supabase db push`)

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- 1. Profiles (linked to auth.users; tracks customer vs admin role)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

-- 2. Salon Services
create table if not exists public.services (
  id text primary key,
  name text not null,
  category text not null default 'Hair',
  price integer not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes >= 10),
  active boolean not null default true,
  display_order integer not null default 1
);

-- 3. Bookings (status: pending | accepted | rejected | cancelled | completed)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  service_id text not null references public.services(id),
  service_name text not null,
  booking_date date not null,
  start_minutes integer not null check (start_minutes >= 0 and start_minutes < 1440),
  end_minutes integer not null check (end_minutes > start_minutes and end_minutes <= 1440),
  amount integer not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled', 'completed')),
  rejection_reason text,
  alert_status text not null default 'pending' check (alert_status in ('pending', 'sent', 'partial_failed', 'failed')),
  alert_error text,
  alert_attempts integer not null default 0,
  last_alert_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- DATABASE-LEVEL DOUBLE-BOOKING PREVENTION
-- Blocks overlapping slots while status is 'pending' or 'accepted'.
-- Once 'rejected' or 'cancelled', the exclusion index automatically frees that slot!
alter table public.bookings
  drop constraint if exists bookings_no_overlapping_slots;

alter table public.bookings
  add constraint bookings_no_overlapping_slots
  exclude using gist (
    booking_date with =,
    int4range(start_minutes, end_minutes, '[)') with &&
  )
  where (status in ('pending', 'accepted'));

-- 4. Alert Delivery Logs (WhatsApp + Fast2SMS audit trail & error tracking)
create table if not exists public.alert_logs (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  channel text not null check (channel in ('whatsapp', 'fast2sms')),
  recipient text not null,
  status text not null check (status in ('sent', 'failed')),
  provider_message_id text,
  attempt integer not null default 1,
  error_detail text,
  created_at timestamptz not null default now()
);

-- 5. Atomic Booking Status Transition RPC (enforces pending-only accept/reject)
create or replace function public.transition_booking_status(
  p_booking_id uuid,
  p_new_status text,
  p_reason text default null
)
returns table (
  updated boolean,
  booking_id uuid,
  reference text,
  previous_status text,
  current_status text,
  customer_name text,
  service_name text,
  booking_date date,
  start_minutes integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.bookings%rowtype;
begin
  if p_new_status not in ('accepted', 'rejected') then
    raise exception 'Invalid target status: %', p_new_status;
  end if;

  update public.bookings
  set
    status = p_new_status,
    rejection_reason = case when p_new_status = 'rejected' then coalesce(p_reason, 'Declined by admin') else rejection_reason end,
    updated_at = now()
  where id = p_booking_id
    and status = 'pending'
  returning * into v_row;

  if found then
    return query select
      true, v_row.id, v_row.reference, 'pending'::text, v_row.status,
      v_row.customer_name, v_row.service_name, v_row.booking_date, v_row.start_minutes;
    return;
  end if;

  select * into v_row from public.bookings where id = p_booking_id;
  if found then
    return query select
      false, v_row.id, v_row.reference, v_row.status, v_row.status,
      v_row.customer_name, v_row.service_name, v_row.booking_date, v_row.start_minutes;
  end if;
end;
$$;

-- 6. Privacy-Safe Public Slot View RPC (exposes ONLY booked times & status — ZERO PII/phones)
create or replace function public.get_public_booked_slots(p_date date)
returns table (
  start_minutes integer,
  end_minutes integer,
  status text
)
language sql
stable
security definer
set search_path = public
as $$
  select b.start_minutes, b.end_minutes, b.status
  from public.bookings b
  where b.booking_date = p_date
    and b.status in ('pending', 'accepted')
  order by b.start_minutes asc;
$$;

revoke all on function public.get_public_booked_slots(date) from public;
grant execute on function public.get_public_booked_slots(date) to anon, authenticated;

-- 7. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.alert_logs enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- Profiles RLS
drop policy if exists "Users read own profile or admin reads all" on public.profiles;
create policy "Users read own profile or admin reads all"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'customer');

drop policy if exists "Users update own profile without escalating role" on public.profiles;
create policy "Users update own profile without escalating role"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

-- Services RLS
drop policy if exists "Anyone can read active services" on public.services;
create policy "Anyone can read active services"
  on public.services for select
  using (active = true or public.is_admin());

drop policy if exists "Admin manages services" on public.services;
create policy "Admin manages services"
  on public.services for all
  using (public.is_admin())
  with check (public.is_admin());

-- Bookings RLS
drop policy if exists "Customers read own bookings; admin reads all" on public.bookings;
create policy "Customers read own bookings; admin reads all"
  on public.bookings for select
  using (auth.uid() = customer_id or public.is_admin());

drop policy if exists "Logged-in users create own pending bookings" on public.bookings;
create policy "Logged-in users create own pending bookings"
  on public.bookings for insert
  with check (auth.uid() = customer_id and status = 'pending');

drop policy if exists "Customers can cancel own pending booking" on public.bookings;
create policy "Customers can cancel own pending booking"
  on public.bookings for update
  using (auth.uid() = customer_id and status = 'pending')
  with check (auth.uid() = customer_id and status = 'cancelled');

drop policy if exists "Admin updates bookings" on public.bookings;
create policy "Admin updates bookings"
  on public.bookings for update
  using (public.is_admin())
  with check (public.is_admin());

-- Alert logs RLS (Admin & Service Role only)
drop policy if exists "Admin reads alert logs" on public.alert_logs;
create policy "Admin reads alert logs"
  on public.alert_logs for select
  using (public.is_admin());

-- 8. Enable Supabase Realtime on bookings (instant updates without page refresh)
alter publication supabase_realtime add table public.bookings;
