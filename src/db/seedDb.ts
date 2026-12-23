import {count} from 'drizzle-orm';
import {buildSeedDatabase} from '../data/seed.ts';
import {db} from './index.ts';
import {
  galleryItems,
  offers,
  salonSettings,
  services,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

/**
 * Lazy idempotent seed initializer. Runs only on incoming API requests
 * (never on server startup) and inserts defaults only if tables are empty.
 */
export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const seed = buildSeedDatabase();

    // 1. Settings row (id = 1)
    const [{total: settingsCount}] = await db.select({total: count()}).from(salonSettings);
    if (Number(settingsCount) === 0) {
      await db
        .insert(salonSettings)
        .values({
          id: 1,
          brandName: seed.settings.brandName,
          ownerName: seed.settings.ownerName,
          mobile: seed.settings.mobile,
          address: seed.settings.address,
          currencySymbol: seed.settings.currencySymbol,
          timezone: seed.settings.timezone,
          weekdayOpen: seed.settings.weekdayHours.openTime,
          weekdayClose: seed.settings.weekdayHours.closeTime,
          weekendOpen: seed.settings.weekendHours.openTime,
          weekendClose: seed.settings.weekendHours.closeTime,
          lunchBreakEnabled: seed.settings.lunchBreak?.enabled ?? true,
          lunchBreakStart: seed.settings.lunchBreak?.startTime ?? '14:00',
          lunchBreakEnd: seed.settings.lunchBreak?.endTime ?? '17:00',
          lunchBreakLabel: seed.settings.lunchBreak?.label ?? 'Lunch & Rest Time',
          slotIntervalMinutes: seed.settings.slotIntervalMinutes,
          cancellationNoticeHours: seed.settings.cancellationNoticeHours,
          upiId: '',
          upiPayeeName: seed.settings.upiPayeeName,
          notifyAdminSms: true,
          notifyAdminWhatsapp: true,
        })
        .onConflictDoNothing();
    }

    // 2. Services
    const [{total: servicesCount}] = await db.select({total: count()}).from(services);
    if (Number(servicesCount) === 0) {
      await db
        .insert(services)
        .values(
          seed.services.map((s) => ({
            id: s.id,
            name: s.name,
            category: s.category,
            description: s.description,
            price: s.price,
            durationMinutes: s.durationMinutes,
            active: s.active,
            displayOrder: s.displayOrder,
          }))
        )
        .onConflictDoNothing();
    }

    // 3. Offers
    const [{total: offersCount}] = await db.select({total: count()}).from(offers);
    if (Number(offersCount) === 0) {
      await db
        .insert(offers)
        .values(
          seed.offers.map((o) => ({
            id: o.id,
            code: o.code,
            title: o.title,
            description: o.description,
            discountPercent: o.discountPercent,
            applicableServiceId: o.applicableServiceId,
            active: o.active,
            validUntil: o.validUntil ?? null,
          }))
        )
        .onConflictDoNothing();
    }

    // 4. Gallery Items (with curated theme photography)
    const [{total: galleryCount}] = await db.select({total: count()}).from(galleryItems);
    if (Number(galleryCount) === 0) {
      await db
        .insert(galleryItems)
        .values(
          seed.gallery.map((g) => ({
            id: g.id,
            title: g.title,
            category: g.category,
            caption: g.caption,
            imageUrl: g.imageUrl ?? null,
            lookbookStyle: g.lookbookStyle,
            visible: g.visible,
          }))
        )
        .onConflictDoNothing();
    }
  })().catch((err) => {
    seedPromise = null;
    throw err;
  });

  return seedPromise;
}
