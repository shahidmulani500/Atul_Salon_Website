import * as XLSX from 'xlsx';
import type {SalonDatabaseSnapshot} from '../types/salon';
import {formatMinutesTo12h, getNowIST} from './time';

/**
 * Generates and downloads a multi-sheet Excel (.xlsx) backup of all salon data.
 * Accessible strictly from the Admin Portal per owner requirement.
 */
export function downloadSalonExcelBackup(snapshot: SalonDatabaseSnapshot): string {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Bookings
  const bookingRows = snapshot.bookings.map((b) => ({
    Reference: b.reference,
    Date: b.date,
    Time: `${formatMinutesTo12h(b.startMinutes)} - ${formatMinutesTo12h(b.endMinutes)}`,
    'Duration (min)': b.durationMinutes,
    Customer: b.customerName,
    Mobile: b.customerMobile,
    Email: b.customerEmail || '',
    Type: b.isWalkIn ? 'Walk-In' : 'Online',
    Service: b.serviceName,
    'Base Price (INR)': b.basePrice,
    'Offer Code': b.offerCode || '',
    'Discount (INR)': b.discountAmount,
    'Final Amount (INR)': b.finalAmount,
    Status: b.status,
    'Rejection Reason': b.rejectionReason || '',
    'Payment Method': b.paymentMethod.toUpperCase(),
    'Payment Status': b.paymentStatus,
    'UTR Number': b.utrNumber || '',
    Notes: b.notes || '',
    'Created At': b.createdAt,
  }));
  const wsBookings = XLSX.utils.json_to_sheet(
    bookingRows.length ? bookingRows : [{Info: 'No bookings yet'}]
  );
  XLSX.utils.book_append_sheet(wb, wsBookings, 'Bookings');

  // Sheet 2: Customers (non-admin accounts, never export password hashes)
  const customerRows = snapshot.users
    .filter((u) => u.role === 'customer')
    .map((u) => ({
      Name: u.name,
      Mobile: u.mobile,
      Email: u.email,
      'Joined At': u.createdAt,
      Theme: u.themePreference,
      Accent: u.accentPreference,
    }));
  const wsCustomers = XLSX.utils.json_to_sheet(
    customerRows.length ? customerRows : [{Info: 'No registered customers yet'}]
  );
  XLSX.utils.book_append_sheet(wb, wsCustomers, 'Customers');

  // Sheet 3: Payments
  const paymentRows = snapshot.bookings.map((b) => ({
    Reference: b.reference,
    Date: b.date,
    Customer: b.customerName,
    Service: b.serviceName,
    Method: b.paymentMethod.toUpperCase(),
    Status: b.paymentStatus,
    'Amount (INR)': b.finalAmount,
    'UTR Number': b.utrNumber || '',
    'Updated At': b.updatedAt,
  }));
  const wsPayments = XLSX.utils.json_to_sheet(
    paymentRows.length ? paymentRows : [{Info: 'No payment records yet'}]
  );
  XLSX.utils.book_append_sheet(wb, wsPayments, 'Payments');

  // Sheet 4: Services
  const serviceRows = snapshot.services.map((s) => ({
    Name: s.name,
    Category: s.category,
    'Price (INR)': s.price,
    'Duration (min)': s.durationMinutes,
    Active: s.active ? 'Yes' : 'No',
    Description: s.description,
  }));
  const wsServices = XLSX.utils.json_to_sheet(serviceRows);
  XLSX.utils.book_append_sheet(wb, wsServices, 'Services');

  // Sheet 5: Offers
  const offerRows = snapshot.offers.map((o) => ({
    Code: o.code,
    Title: o.title,
    'Discount %': o.discountPercent,
    'Applies To Service ID': o.applicableServiceId,
    Active: o.active ? 'Yes' : 'No',
    Description: o.description,
  }));
  const wsOffers = XLSX.utils.json_to_sheet(
    offerRows.length ? offerRows : [{Info: 'No offers configured'}]
  );
  XLSX.utils.book_append_sheet(wb, wsOffers, 'Offers');

  // Sheet 6: Holidays & Blocked Time
  const exceptionRows = [
    ...snapshot.holidays.map((h) => ({
      Type: 'Holiday',
      Date: h.date,
      Time: 'Full Day',
      Reason: h.reason,
    })),
    ...snapshot.blockedTimes.map((bl) => ({
      Type: 'Blocked Time',
      Date: bl.date,
      Time: `${formatMinutesTo12h(bl.startMinutes)} - ${formatMinutesTo12h(bl.endMinutes)}`,
      Reason: bl.reason,
    })),
  ];
  const wsExceptions = XLSX.utils.json_to_sheet(
    exceptionRows.length ? exceptionRows : [{Info: 'No holidays or blocked times'}]
  );
  XLSX.utils.book_append_sheet(wb, wsExceptions, 'Schedule Exceptions');

  // Sheet 7: Settings
  const s = snapshot.settings;
  const settingsRows = [
    {Setting: 'Brand Name', Value: s.brandName},
    {Setting: 'Owner Name', Value: s.ownerName},
    {Setting: 'Mobile', Value: s.mobile},
    {Setting: 'Address', Value: s.address},
    {Setting: 'Currency', Value: s.currencySymbol},
    {Setting: 'Time Zone', Value: s.timezone},
    {Setting: 'Mon-Fri Hours', Value: `${s.weekdayHours.openTime} - ${s.weekdayHours.closeTime}`},
    {Setting: 'Sat-Sun Hours', Value: `${s.weekendHours.openTime} - ${s.weekendHours.closeTime}`},
    {Setting: 'Slot Interval (min)', Value: String(s.slotIntervalMinutes)},
    {Setting: 'Cancellation Notice (hrs)', Value: String(s.cancellationNoticeHours)},
    {Setting: 'UPI ID', Value: s.upiId || '(Disabled)'},
    {Setting: 'Exported Date (IST)', Value: getNowIST().date},
  ];
  const wsSettings = XLSX.utils.json_to_sheet(settingsRows);
  XLSX.utils.book_append_sheet(wb, wsSettings, 'Settings');

  const slug =
    (s.brandName || 'Salon')
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Salon';
  const fileName = `${slug}-Backup-${getNowIST().date}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}
