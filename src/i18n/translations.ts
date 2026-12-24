import type {
  AccentKey,
  BookingStatus,
  GalleryItem,
  PaymentStatus,
  ServiceCategory,
} from '../types/salon';

export type AppLanguage = 'en' | 'mr';

export const LANG_STORAGE_KEY = 'atul_salon_lang';

const BRAND_MAP: Record<string, string> = {
  'Atul Salon': 'अतुल सलून',
};

const OWNER_MAP: Record<string, string> = {
  'Atul Tathe': 'अतुल ताठे',
};

const ADDRESS_MAP: Record<string, string> = {
  'Hutatma Chowk, Daund-413801, Maharashtra': 'हुतात्मा चौक, दौंड-४१३८०१, महाराष्ट्र',
};

const SERVICE_NAME_MAP: Record<string, string> = {
  'Signature Haircut': 'सिग्नेचर हेअरकट',
  'Beard Trim & Shave': 'दाढी ट्रिम आणि शेव्ह',
  'Haircut + Beard Combo': 'हेअरकट + दाढी कॉम्बो',
  'De-Tan Charcoal Facial': 'डी-टॅन चारकोल फेशियल',
  'Keratin Hair Spa': 'केराटिन हेअर स्पा',
};

const SERVICE_DESC_MAP: Record<string, string> = {
  'Tailored scissor and clipper cut, hairline detailing, and clean blow-dry finish.':
    'आकर्षक कात्री आणि क्लिपर कट, अचूक हेअरलाइन डिटेलिंग आणि क्लीन ब्लो-ड्राय फिनिश.',
  'Precision beard sculpting, warm towel compress, and smooth straight-razor clean up.':
    'अचूक दाढी शेपिंग, गरम टॉवेल कॉम्प्रेस आणि स्मूथ स्ट्रेट-रेझर क्लीन अप.',
  'Complete grooming session combining Signature Haircut with Beard Trim & Shave.':
    'सिग्नेचर हेअरकट आणि दाढी ट्रिम व शेव्ह यांचा संपूर्ण ग्रूमिंग कॉम्बो.',
  'Deep-cleansing activated charcoal ritual designed to remove tan, dirt, and fatigue.':
    'टॅनिंग, धूळ आणि थकवा दूर करण्यासाठी खोलवर स्वच्छ करणारे चारकोल फेशियल.',
  'Nourishing keratin mask with relaxing scalp massage and gentle steam for smooth hair.':
    'मऊ आणि निरोगी केसांसाठी केराटिन मास्क, आरामदायी मसाज आणि सौम्य स्टीम.',
};

const OFFER_TITLE_MAP: Record<string, string> = {
  '20% Off Haircut + Beard Combo': 'हेअरकट + दाढी कॉम्बोवर २०% सूट',
};

const OFFER_DESC_MAP: Record<string, string> = {
  'Apply code ATUL20 while booking the Haircut + Beard Combo to save ₹44.':
    '₹४४ वाचवण्यासाठी हेअरकट + दाढी कॉम्बो बुक करताना ATUL20 कोड वापरा.',
};

const GALLERY_TITLE_MAP: Record<string, string> = {
  'Classic Taper & Scissor Crop': 'क्लासिक टेपर आणि सिझर क्रॉप',
  'Hot Towel Straight-Razor Shave': 'हॉट टॉवेल स्ट्रेट-रेझर शेव्ह',
  'Signature Haircut & Beard Pairing': 'सिग्नेचर हेअरकट आणि दाढी जोडी',
  'De-Tan Activated Charcoal Ritual': 'डी-टॅन चारकोल फेशियल रिच्युअल',
  'Restorative Keratin Hair Spa': 'रिस्टोरेटिव्ह केराटिन हेअर स्पा',
  'Hutatma Chowk Chair Experience': 'हुतात्मा चौक स्टुडिओ अनुभव',
};

const GALLERY_CAPTION_MAP: Record<string, string> = {
  'Clean nape fade balanced with textured natural volume on top.':
    'वर नैसर्गिक व्हॉल्यूमसह स्वच्छ आणि संतुलित नेप फेड.',
  'Steamed towel prep, crisp cheek lines, and soothing balm finish.':
    'गरम टॉवेल, स्वच्छ दाढीच्या रेषा आणि आरामदायी बाम फिनिश.',
  'Coordinated proportions from temple taper straight through the jawline.':
    'कानापासून जबड्यापर्यंत संतुलित हेअरकट आणि दाढीची रचना.',
  'Targeted deep-pore detox and gentle massage to brighten sun-exposed skin.':
    'उन्हामुळे काळवंडलेली त्वचा उजळवण्यासाठी डीप-पोर डिटॉक्स आणि सौम्य मसाज.',
  'Steam-infused conditioning treatment leaving hair noticeably soft and manageable.':
    'केस मऊ आणि चमकदार राहण्यासाठी स्टीम कंडिशनिंग ट्रीटमेंट.',
  'Calm lighting, freshly sanitized tools, and unhurried one-on-one appointments.':
    'शांत वातावरण, स्वच्छ सॅनिटाईज्ड साधने आणि आरामशीर वैयक्तिक सेवा.',
};

const CATEGORY_MR: Record<string, string> = {
  All: 'सर्व',
  Hair: 'केस',
  Beard: 'दाढी',
  Combo: 'कॉम्बो',
  Skin: 'त्वचा',
  Spa: 'स्पा',
  Other: 'इतर',
  Haircuts: 'हेअरकट्स',
  Facials: 'फेशियल्स',
  'Hair Spa': 'हेअर स्पा',
  Studio: 'स्टुडिओ',
};

const STATUS_MR: Record<string, string> = {
  Pending: 'प्रतीक्षाधीन',
  Confirmed: 'निश्चित',
  Completed: 'पूर्ण',
  Cancelled: 'रद्द',
  Rejected: 'नाकारले',
  'No-show': 'गैरहजर',
};

const PAYMENT_STATUS_MR: Record<string, string> = {
  unpaid: 'बाकी',
  verification_pending: 'पडताळणी बाकी',
  paid: 'भरले',
  refunded: 'परत केले',
};

const ACCENT_MR: Record<AccentKey, string> = {
  gold: 'वॉर्म गोल्ड',
  copper: 'कॉपर',
  emerald: 'एमराल्ड',
  slate: 'रॉयल स्लेट',
  rose: 'वेल्वेट रोझ',
};

export function trBrand(name: string | undefined, lang: AppLanguage): string {
  const base = name || 'Atul Salon';
  if (lang === 'en') return base;
  return BRAND_MAP[base] || base;
}

export function trOwner(name: string | undefined, lang: AppLanguage): string {
  const base = name || 'Atul Tathe';
  if (lang === 'en') return base;
  return OWNER_MAP[base] || base;
}

export function trAddress(addr: string | undefined, lang: AppLanguage): string {
  const base = addr || 'Hutatma Chowk, Daund-413801, Maharashtra';
  if (lang === 'en') return base;
  return ADDRESS_MAP[base] || base;
}

export function trServiceName(name: string, lang: AppLanguage): string {
  if (lang === 'en') return name;
  return SERVICE_NAME_MAP[name] || name;
}

export function trServiceDesc(desc: string, lang: AppLanguage): string {
  if (lang === 'en') return desc;
  return SERVICE_DESC_MAP[desc] || desc;
}

export function trOfferTitle(title: string, lang: AppLanguage): string {
  if (lang === 'en') return title;
  return OFFER_TITLE_MAP[title] || title;
}

export function trOfferDesc(desc: string, lang: AppLanguage): string {
  if (lang === 'en') return desc;
  return OFFER_DESC_MAP[desc] || desc;
}

export function trGalleryTitle(title: string, lang: AppLanguage): string {
  if (lang === 'en') return title;
  return GALLERY_TITLE_MAP[title] || title;
}

export function trGalleryCaption(caption: string, lang: AppLanguage): string {
  if (lang === 'en') return caption;
  return GALLERY_CAPTION_MAP[caption] || caption;
}

export function trCategory(cat: ServiceCategory | GalleryItem['category'] | 'All' | string, lang: AppLanguage): string {
  if (lang === 'en') return cat;
  return CATEGORY_MR[cat] || cat;
}

export function trStatus(status: BookingStatus | string, lang: AppLanguage): string {
  if (lang === 'en') return status;
  return STATUS_MR[status] || status;
}

export function trPaymentStatus(status: PaymentStatus | string, lang: AppLanguage): string {
  if (lang === 'en') return status.replace('_', ' ');
  return PAYMENT_STATUS_MR[status] || status.replace('_', ' ');
}

export function trAccent(key: AccentKey, fallback: string, lang: AppLanguage): string {
  if (lang === 'en') return fallback;
  return ACCENT_MR[key] || fallback;
}

export function trBreakLabel(label: string | undefined, lang: AppLanguage): string {
  const base = (label || 'Lunch & Rest Time').trim();
  if (lang === 'en') return base;
  if (base.toLowerCase().includes('lunch') || base.toLowerCase().includes('rest')) {
    return 'दुपारचे जेवण आणि विश्रांतीची वेळ';
  }
  return base;
}

export function trOpenLabel(label: string, lang: AppLanguage): string {
  if (lang === 'en') return label;
  if (label === 'Open Now') return 'आता सुरू आहे';
  if (label === 'Closed for today') return 'आज बंद आहे';
  if (label.startsWith('Open until ')) {
    return `${label.replace('Open until ', '')} पर्यंत सुरू`;
  }
  if (label.startsWith('Opens at ')) {
    return `${label.replace('Opens at ', '')} वाजता उघडेल`;
  }
  if (label.includes('· Opens ')) {
    const [, timePart] = label.split('· Opens ');
    return `जेवण व विश्रांती · ${timePart} वाजता उघडेल`;
  }
  if (label.startsWith('Closed · ')) {
    return label.replace('Closed · ', 'बंद · ');
  }
  return label;
}

export function formatMinutesLabel(label: string, lang: AppLanguage): string {
  if (lang === 'en') return label;
  return label.replace(/\bAM\b/g, 'स.').replace(/\bPM\b/g, 'सा.');
}

const EN = {
  common: {
    loadingSalon: 'Loading Atul Salon…',
    bookASlot: 'Book a Slot',
    bookNow: 'Book Now',
    call: 'Call',
    whatsapp: 'WhatsApp',
    login: 'Login',
    signUp: 'Sign Up',
    signOut: 'Sign Out',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    edit: 'Edit',
    delete: 'Delete',
    hide: 'Hide',
    show: 'Show',
    apply: 'Apply',
    search: 'Search',
    all: 'All',
    unread: 'Unread',
    free: 'Free',
    selected: 'Selected',
    pending: 'Pending',
    booked: 'Booked',
    blocked: 'Blocked',
    past: 'Past',
    pastClosing: 'Past closing',
    min: 'min',
    ist: 'IST',
    switchToLight: 'Switch to light theme',
    switchToDark: 'Switch to dark theme',
    languageLabel: 'Select language',
    done: 'Done',
    error: 'Error',
    note: 'Note',
    installApp: 'Install App',
    offlineMode: 'Offline mode · Local data available',
    iosTitle: 'Install Atul Salon',
    iosSubtitle: 'Add to your iPhone or iPad Home Screen',
    iosStep1: "Tap the Share icon in Safari's toolbar.",
    iosStep2: 'Scroll down and select Add to Home Screen.',
    iosStep3: 'Tap Add to launch Atul Salon like a native app.',
    gotIt: 'Got it',
    hour: 'hour',
    hours: 'hours',
    today: 'Today',
    closed: 'Closed',
    active: 'Active',
    hidden: 'Hidden',
    paused: 'Paused',
    backHome: 'Back to Home',
  },
  nav: {
    home: 'Home',
    bookSlot: 'Book Slot',
    book: 'Book',
    gallery: 'Gallery',
    contact: 'Contact',
    bookings: 'Bookings',
    admin: 'Admin',
    profile: 'Profile',
    notifications: 'Notifications',
    primaryNav: 'Primary navigation',
    mobileNav: 'Mobile navigation',
  },
  footer: {
    tagline:
      'Precision grooming by {owner}. Browse freely, check live slots, and reserve your chair online.',
    pages: 'Pages',
    homeServices: 'Home & Services',
    bookASlot: 'Book a Slot',
    lookbookGallery: 'Lookbook Gallery',
    contactHours: 'Contact & Hours',
    privacyPolicy: 'Privacy Policy',
    openingHours: 'Opening Hours (IST)',
    monFri: 'Mon – Fri',
    satSun: 'Sat – Sun',
    visitContact: 'Visit & Contact',
    rights: 'Owned by {owner}.',
    slotPrivacyNotice: 'Slot-board Privacy Notice',
    adminPortal: 'Admin Portal',
  },
  home: {
    kicker: 'Walk-ins & Online Slot Booking · Daund',
    heroTitlePrefix: 'Sharp cuts, clean shaves, zero waiting at ',
    heroSubtitlePrefix: 'Crafted grooming by ',
    heroSubtitleSuffix:
      '. Pick your service, check live slot availability, and reserve your chair in seconds.',
    todaysHighlights: "Today's Highlights",
    openNow: 'Open Now',
    browseNote: 'Browse freely. Login is only required to confirm a booking.',
    limitedOffer: 'Limited Salon Offer',
    afterDiscount: 'after discount',
    applyAndBook: 'Apply & Book',
    servicesHeading: 'Services & Prices',
    servicesSub:
      'Transparent pricing in {currency} with dedicated time slots blocking the full service duration.',
    checkLiveBoard: 'Check live slot board',
    noServices: 'No services are currently published.',
    galleryHeading: 'Lookbook Gallery',
    gallerySub: 'Signature cuts, beard work, and studio care at {brand}.',
    viewFullGallery: 'View full gallery',
    visitLabel: 'Visit {brand}',
    managedBy: 'Managed personally by {owner}. Open Mon–Fri',
    andWeekend: 'and Sat–Sun',
    reserveChair: 'Reserve Your Chair',
    contactDirections: 'Contact & Directions',
  },
  book: {
    kicker: 'Live Chair Availability · Asia/Kolkata (IST)',
    title: 'Book a Slot',
    subtitlePrefix: 'Pick your service, choose a date, and view real-time availability. New requests stay ',
    subtitleSuffix: ' and hold the full service duration until accepted or rejected.',
    step1: '1. Select Service',
    blocksDuration: 'Blocks {min} min',
    step2: '2. Choose Date',
    step3: '3. Live Slot Board',
    showingFree: 'Showing {count} free slot(s) for {min} min service. First names only are shown for privacy.',
    salonClosedTitle: 'Salon Closed on This Date',
    salonClosedSub: '{reason}. Please choose another day.',
    noSlots: 'No time slots available on this date.',
    morningSession: 'Morning Session',
    eveningSession: 'Evening Session',
    breakSub: 'Salon break — bookings pause and resume after rest time.',
    privacyNote:
      'Only first names appear for occupied slots. Mobile numbers, emails, and payment records remain private.',
    summary: 'Booking Summary',
    service: 'Service',
    duration: 'Duration',
    date: 'Date',
    slotIst: 'Slot (IST)',
    notSelected: 'Not selected',
    offerCode: 'Offer Code',
    servicePrice: 'Service price',
    discount: 'Discount',
    totalPayable: 'Total Payable',
    paymentMethod: 'Payment Method',
    cashAtSalon: 'Cash at Salon',
    payViaUpi: 'Pay via UPI',
    upiUnavailable: 'UPI Unavailable',
    upiOffNote: 'UPI is switched off until {owner} enters a UPI ID in Admin settings.',
    dynamicUpiQr: 'Dynamic UPI QR',
    payWithUpiApp: 'Pay with UPI app',
    copyUpiId: 'Copy UPI ID',
    copiedUpiId: 'Copied UPI ID',
    utrLabel: 'UPI UTR / Reference Number *',
    utrNote: 'Payment stays Verification pending until confirmed by {owner}.',
    mobileLabel: 'Your Mobile Number (for salon callback)',
    mobilePlaceholder: '10-digit mobile e.g. 9822334455',
    notesLabel: 'Notes (optional)',
    notesPlaceholder: 'e.g. Low fade, sensitive skin',
    loginToConfirm: 'Login to Confirm Booking',
    confirming: 'Confirming…',
    selectFreeSlot: 'Select a Free Slot',
    confirmBooking: 'Confirm Booking',
    cancelNotice: 'Cancellation or reschedule allowed up to {hours} before appointment.',
    slotHeldTitle: 'Slot Request Held',
    slotHeldSub:
      'Reference {ref}. Your slot is Pending and held until {owner} confirms it.',
    timeIst: 'Time (IST)',
    amount: 'Amount',
    payment: 'Payment',
    upiPendingLabel: 'UPI · Verification pending',
    viewMyBookings: 'View My Bookings',
    bookAnother: 'Book Another Slot',
    bookingSavedToast: 'Booking saved! Salon owner has been notified.',
    chooseFreeErr: 'Please choose a free time slot to continue.',
    invalidMobileErr: 'Please enter a valid 10-digit Indian mobile number.',
    upiOffErr: 'UPI payments are currently switched off. Please pay cash at the salon.',
    utrErr: 'Please enter your UPI UTR / reference number (at least 6 characters).',
  },
  gallery: {
    kicker: 'Studio Lookbook',
    titleSuffix: 'Gallery',
    subtitle:
      'Signature cuts, beard detailing, facial rituals, and hair spa finishes. Owners can upload additional salon photos directly from Admin.',
    noEntries: 'No gallery entries found for {category}.',
    showAll: 'Show All',
    bookSimilar: 'Book Similar Style',
  },
  contact: {
    kicker: 'Visit & Reach Us',
    titlePrefix: 'Contact ',
    subtitlePrefix: 'Call directly, chat on WhatsApp, or visit us at ',
    ownerTitle: 'Owner / Master Barber',
    addressTitle: 'Salon Address',
    openMaps: 'Open in Google Maps →',
    chatWhatsapp: 'Chat on WhatsApp',
    openingHours: 'Opening Hours',
    monFri: 'Monday – Friday',
    satSun: 'Saturday – Sunday',
    timeZone: 'Time Zone',
    cancelNotice: 'Cancellation Notice',
    upcomingHolidays: 'Upcoming Holidays',
    checkAvailability: 'Check Live Availability',
  },
  privacy: {
    kicker: 'Customer Privacy Policy',
    titlePrefix: 'Privacy at ',
    effective: 'Effective immediately for online bookings at {brand}, Daund.',
    s1Title: '1. What appears on the live slot board',
    s1Body:
      "To prevent double-bookings while respecting your privacy, the live slot board displays only a slot's status (Free, Pending, or Booked) along with your first name only. Your mobile number, email address, booking service note, payment method, and UPI UTR reference are never shown to other customers.",
    s2Title: '2. Information we collect',
    s2Body:
      'When you create an account to book a chair, we collect your name, mobile number, and email so {owner} can confirm appointments, notify you of schedule updates, and verify UPI payments when you choose to pay online.',
    s3Title: '3. Payment privacy',
    s3Body:
      '{brand} never stores bank passwords, card numbers, or UPI PINs. For UPI payments, you pay directly inside your preferred UPI app and submit only the UTR reference number so the salon owner can verify receipt.',
    s4Title: '4. Data storage & backups',
    s4Body:
      'Your bookings, preferences, and accounts are stored securely in our salon database. Only the salon owner can access full customer records or download an Excel backup spreadsheet from the Admin portal.',
    s5Title: '5. Contact for privacy questions',
    s5Body: 'To update or remove your details, please contact {owner} at ',
    orVisit: 'or visit',
    backToBooking: 'Back to Booking',
  },
  auth: {
    signInTitle: 'Sign in to {brand}',
    signUpTitle: 'Create Account',
    forgotTitle: 'Reset Password',
    signInSub: 'Sign in or create an account to book slots and track your appointments.',
    signUpSub: 'First create your account — your details and bookings are saved securely.',
    forgotSub: 'Enter your registered email address to request password recovery.',
    signInTab: 'Sign In',
    signUpTab: 'Sign Up',
    fullName: 'Full name',
    fullNamePh: 'e.g. Rohan Patil',
    mobileNumber: 'Mobile number',
    mobilePh: '10-digit mobile (e.g. 9876543210)',
    emailAddress: 'Email address',
    emailPh: 'you@example.com',
    password: 'Password',
    passwordPh: 'Enter your password',
    newPasswordPh: 'Min 6 characters',
    confirmPassword: 'Confirm password',
    confirmPasswordPh: 'Re-enter your password',
    forgotPassword: 'Forgot password?',
    signingIn: 'Signing in…',
    creatingAccount: 'Creating account…',
    createAccount: 'Create Account',
    newTo: 'New to {brand}?',
    alreadyAccount: 'Already have an account?',
    signInLink: 'Sign in',
    sendResetLink: 'Send Reset Link',
    submitting: 'Submitting…',
    backToSignIn: 'Back to Sign In',
    checkInbox: 'Check your inbox or contact salon',
    checkInboxBody:
      'If an account exists for {email}, password recovery steps have been sent. You can also reach {owner} on ',
    or: 'or',
    continueGoogle: 'Continue with Google',
    privacyNotice:
      'Privacy notice: Only your first name appears on the live slot board beside your reserved time. Your mobile number, email, and payment details are never shown to other customers.',
    browseLiveSlots: 'Browse live slots →',
    adminToggleHint: 'Admin? Use the toggle in the footer',
  },
  bookings: {
    kicker: 'Your Appointments',
    title: 'My Bookings',
    subtitle: 'Cancel or reschedule at least {hours} before a confirmed slot.',
    bookNew: 'Book New Slot',
    upcoming: 'Upcoming',
    history: 'History',
    noUpcoming: 'No upcoming bookings yet.',
    noPast: 'No past bookings yet.',
    emptySub: 'Check live chair availability and book your next visit in seconds.',
    browseSlots: 'Browse Slots',
    ref: 'Ref',
    reasonFromSalon: 'Reason from salon:',
    reschedule: 'Reschedule',
    cancelBooking: 'Cancel Booking',
    cancelBody: 'Are you sure you want to cancel your appointment on {date} at {time}? The slot will be released immediately.',
    keepSlot: 'Keep Slot',
    yesCancel: 'Yes, Cancel',
    cancelling: 'Cancelling…',
    rescheduleTitle: 'Reschedule Booking',
    newDate: 'New date',
    availableFreeSlots: 'Available free slots (IST)',
    breakReserved: '{range} is reserved for {label}.',
    noFreeSlotsDate: 'No free slots for this date. Try another day.',
    confirmNewTime: 'Confirm New Time',
    saving: 'Saving…',
    cashAtSalon: 'Cash at salon',
    verificationPending: 'Verification pending',
    paid: 'Paid',
    refunded: 'Refunded',
  },
  notifications: {
    kicker: 'Inbox',
    title: 'Notifications',
    subtitle: 'Booking confirmations, rejections, payment verifications, and offers.',
    markAllRead: 'Mark all read',
    allCaughtUp: "You're all caught up.",
    noNotifs: 'No notifications right now.',
    noUnreadNotifs: 'No unread notifications right now.',
    newBadge: 'New',
  },
  profile: {
    ownerAccount: 'Owner / Admin Account',
    customerAccount: 'Customer Account',
    profileDetails: 'Profile Details',
    fullName: 'Full name',
    mobileNumber: 'Mobile number',
    emailAddress: 'Email address',
    privacyLine: 'Only your first name ({name}) appears on the live slot board.',
    saveProfile: 'Save Profile',
    saving: 'Saving…',
    appearance: 'Appearance',
    themeMode: 'Theme Mode',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
    accentColour: 'Accent Colour',
    notifPrefs: 'Notification Preferences',
    bookingUpdates: 'Booking updates',
    bookingUpdatesDesc: 'Confirmations, rejections, and schedule changes.',
    reminders: 'Appointment reminders',
    remindersDesc: 'Helpful reminders before your chair time.',
    offersPref: 'Salon offers & codes',
    offersPrefDesc: 'Discounts like ATUL20 on grooming combos.',
    signInSecurity: 'Sign-In Security',
    securityDesc:
      'If you signed up with email and password, send yourself a reset link anytime. If you use Google sign-in, manage security inside your Google account.',
    sendResetEmail: 'Send Password Reset Email',
    openGoogleSecurity: 'Open Google Account Security',
  },
  admin: {
    title: 'Admin Portal',
    signedInAs: 'Signed in as',
    excelBackup: 'Excel Backup',
    addWalkIn: 'Add Walk-In',
    lockPortal: 'Lock Portal',
    todaysAppointments: "Today's Appointments",
    pendingRequests: 'Pending Requests',
    upiVerifications: 'UPI Verifications',
    earnings: 'Earnings',
    tabAppointments: 'Appointments',
    tabCatalog: 'Services & Offers',
    tabSettings: 'Hours, UPI & Alerts',
    tabRecords: 'Customers, Payments & Gallery',
    tabSecurity: 'Security & White-Label',
    openingPortal: 'Opening Admin Portal…',
    loginTitle: 'Admin Portal Login',
    setupTitle: 'Set Up Admin Access',
    loginSub: 'Enter the {brand} Admin username and password to access booking requests and salon controls.',
    setupSub: 'Create your private Admin username and password to lock this portal.',
    username: 'Username',
    password: 'Password',
    forgotPassword: 'Forgot password?',
    unlockPortal: 'Unlock Admin Portal',
    verifying: 'Verifying…',
    recoveryTitle: 'Admin Password Recovery',
    recoveryBody:
      'To recover access securely, verify with the linked Owner Google account or update ADMIN_USERNAME / ADMIN_PASSWORD in your app Secrets.',
    recoverGoogle: 'Recover with Owner Google Account',
    envProtected: 'Protected by server environment secrets.',
    securityFooter: 'Credentials are verified on the server using salted hashing, rate-limiting, and revocable sessions.',
    backToHome: 'Back to {brand} Home',
    accept: 'Accept',
    reject: 'Reject',
    reschedule: 'Reschedule',
    verifyUpi: 'Verify UPI Payment',
    complete: 'Complete',
    noShow: 'No-show',
    markCashPaid: 'Mark Cash Paid',
    walkInTitle: 'Add Walk-In Guest',
    walkInSub: 'Blocks the chair immediately as Confirmed',
    confirmWalkIn: 'Confirm Walk-In',
    servicesPricing: 'Services & Pricing',
    addService: 'Add Service',
    offersHeading: 'Offers & Promo Codes',
    addOffer: 'Add Offer',
    searchServices: 'Search services…',
    searchAppointments: 'Search name, mobile, UTR…',
    noAppointments: 'No appointments match this filter.',
  },
};

export type TranslationDict = typeof EN;

const MR: TranslationDict = {
  common: {
    loadingSalon: 'अतुल सलून सुरू होत आहे…',
    bookASlot: 'स्लॉट बुक करा',
    bookNow: 'बुक करा',
    call: 'कॉल',
    whatsapp: 'व्हॉट्सॲप',
    login: 'लॉगिन',
    signUp: 'साइन अप',
    signOut: 'लॉग आउट',
    save: 'जतन करा',
    cancel: 'रद्द करा',
    close: 'बंद करा',
    edit: 'बदला',
    delete: 'हटवा',
    hide: 'लपवा',
    show: 'दाखवा',
    apply: 'लागू करा',
    search: 'शोधा',
    all: 'सर्व',
    unread: 'न वाचलेले',
    free: 'उपलब्ध',
    selected: 'निवडलेले',
    pending: 'प्रतीक्षाधीन',
    booked: 'बुक झाले',
    blocked: 'बंद',
    past: 'संपले',
    pastClosing: 'वेळेनंतर',
    min: 'मिनिटे',
    ist: 'भा.प्र.वे.',
    switchToLight: 'लाइट थीम सुरू करा',
    switchToDark: 'डार्क थीम सुरू करा',
    languageLabel: 'भाषा निवडा',
    done: 'पूर्ण',
    error: 'त्रुटी',
    note: 'सूचना',
    installApp: 'ॲप इन्स्टॉल करा',
    offlineMode: 'ऑफलाइन मोड · स्थानिक माहिती उपलब्ध',
    iosTitle: 'अतुल सलून इन्स्टॉल करा',
    iosSubtitle: 'तुमच्या आयफोन किंवा आयपॅडच्या होम स्क्रीनवर जोडा',
    iosStep1: 'सफारी टूलबारमधील शेअर (Share) आयकॉनवर टॅप करा.',
    iosStep2: 'खाली स्क्रोल करून Add to Home Screen निवडा.',
    iosStep3: 'ॲपप्रमाणे वापरण्यासाठी Add वर टॅप करा.',
    gotIt: 'समजले',
    hour: 'तास',
    hours: 'तास',
    today: 'आज',
    closed: 'बंद',
    active: 'सुरू',
    hidden: 'लपवलेले',
    paused: 'थांबवलेले',
    backHome: 'मुख्यपृष्ठावर परत',
  },
  nav: {
    home: 'मुख्यपृष्ठ',
    bookSlot: 'स्लॉट बुक करा',
    book: 'बुक',
    gallery: 'गॅलरी',
    contact: 'संपर्क',
    bookings: 'बुकिंग्ज',
    admin: 'ॲडमिन',
    profile: 'प्रोफाइल',
    notifications: 'सूचना',
    primaryNav: 'मुख्य नेव्हिगेशन',
    mobileNav: 'मोबाईल नेव्हिगेशन',
  },
  footer: {
    tagline:
      '{owner} यांच्यातर्फे उत्कृष्ट ग्रूमिंग सेवा. मोकळेपणाने पहा, उपलब्ध वेळा तपासा आणि तुमची खुर्ची ऑनलाइन बुक करा.',
    pages: 'पाने',
    homeServices: 'मुख्यपृष्ठ आणि सेवा',
    bookASlot: 'स्लॉट बुक करा',
    lookbookGallery: 'लुकबुक गॅलरी',
    contactHours: 'संपर्क आणि वेळा',
    privacyPolicy: 'गोपनीयता धोरण',
    openingHours: 'उघडण्याच्या वेळा (IST)',
    monFri: 'सोम – शुक्र',
    satSun: 'शनि – रवि',
    visitContact: 'पत्ता आणि संपर्क',
    rights: 'मालक: {owner}.',
    slotPrivacyNotice: 'स्लॉट-बोर्ड गोपनीयता सूचना',
    adminPortal: 'ॲडमिन पोर्टल',
  },
  home: {
    kicker: 'वॉक-इन आणि ऑनलाइन स्लॉट बुकिंग · दौंड',
    heroTitlePrefix: 'अचूक हेअरकट, स्वच्छ शेव्ह आणि प्रतीक्षेशिवाय सेवा — ',
    heroSubtitlePrefix: '',
    heroSubtitleSuffix:
      ' यांच्याकडून उत्तम ग्रूमिंग. तुमची सेवा निवडा, लाईव्ह स्लॉट पहा आणि काही सेकंदात खुर्ची राखीव करा.',
    todaysHighlights: 'आजची माहिती',
    openNow: 'आता सुरू आहे',
    browseNote: 'मोकळेपणाने माहिती पहा. फक्त बुकिंग निश्चित करण्यासाठी लॉगिन आवश्यक आहे.',
    limitedOffer: 'मर्यादित सलून ऑफर',
    afterDiscount: 'सूट मिळाल्यानंतर',
    applyAndBook: 'लागू करा आणि बुक करा',
    servicesHeading: 'सेवा आणि दर',
    servicesSub:
      '{currency} मध्ये पारदर्शक दर आणि प्रत्येक सेवेच्या पूर्ण वेळेसाठी राखीव स्लॉट.',
    checkLiveBoard: 'लाईव्ह स्लॉट बोर्ड पहा',
    noServices: 'सध्या कोणतीही सेवा उपलब्ध नाही.',
    galleryHeading: 'लुकबुक गॅलरी',
    gallerySub: '{brand} मधील खास हेअरकट, दाढीचे काम आणि स्टुडिओ केअर.',
    viewFullGallery: 'संपूर्ण गॅलरी पहा',
    visitLabel: '{brand} ला भेट द्या',
    managedBy: '{owner} यांचे वैयक्तिक व्यवस्थापन. सोम–शुक्र',
    andWeekend: 'आणि शनि–रवि',
    reserveChair: 'तुमची खुर्ची राखीव करा',
    contactDirections: 'संपर्क आणि पत्ता',
  },
  book: {
    kicker: 'लाईव्ह खुर्ची उपलब्धता · आशिया/कोलकाता (IST)',
    title: 'स्लॉट बुक करा',
    subtitlePrefix: 'तुमची सेवा आणि तारीख निवडा व लाईव्ह वेळा पहा. नवीन विनंत्या स्वीकारेपर्यंत किंवा नाकारेपर्यंत ',
    subtitleSuffix: ' स्थितीत तुमचा स्लॉट राखीव ठेवतात.',
    step1: '१. सेवा निवडा',
    blocksDuration: '{min} मिनिटे राखीव',
    step2: '२. तारीख निवडा',
    step3: '३. लाईव्ह स्लॉट बोर्ड',
    showingFree: '{min} मिनिटांच्या सेवेसाठी {count} उपलब्ध स्लॉट. गोपनीयतेसाठी फक्त पहिले नाव दिसते.',
    salonClosedTitle: 'या तारखेला सलून बंद आहे',
    salonClosedSub: '{reason}. कृपया दुसरी तारीख निवडा.',
    noSlots: 'या तारखेसाठी कोणताही स्लॉट उपलब्ध नाही.',
    morningSession: 'सकाळचे सत्र',
    eveningSession: 'संध्याकाळचे सत्र',
    breakSub: 'सलूनची विश्रांती — या वेळेत बुकिंग बंद राहतील व नंतर पुन्हा सुरू होतील.',
    privacyNote:
      'राखीव स्लॉटवर फक्त पहिले नाव दिसते. मोबाईल नंबर, ईमेल आणि पेमेंट तपशील पूर्णपणे खाजगी राहतात.',
    summary: 'बुकिंग तपशील',
    service: 'सेवा',
    duration: 'कालावधी',
    date: 'तारीख',
    slotIst: 'वेळ (IST)',
    notSelected: 'निवडलेले नाही',
    offerCode: 'ऑफर कोड',
    servicePrice: 'सेवेची किंमत',
    discount: 'सूट',
    totalPayable: 'एकूण रक्कम',
    paymentMethod: 'पेमेंट पद्धत',
    cashAtSalon: 'रोख (सलूनमध्ये)',
    payViaUpi: 'UPI ने भरा',
    upiUnavailable: 'UPI बंद आहे',
    upiOffNote: '{owner} यांनी ॲडमिन सेटिंग्जमध्ये UPI आयडी टाकेपर्यंत UPI बंद राहील.',
    dynamicUpiQr: 'डायनॅमिक UPI QR',
    payWithUpiApp: 'UPI ॲपने भरा',
    copyUpiId: 'UPI आयडी कॉपी करा',
    copiedUpiId: 'UPI आयडी कॉपी झाला',
    utrLabel: 'UPI UTR / संदर्भ क्रमांक *',
    utrNote: '{owner} यांनी खात्री करेपर्यंत पेमेंट पडताळणी बाकी राहील.',
    mobileLabel: 'तुमचा मोबाईल नंबर (सलून संपर्कासाठी)',
    mobilePlaceholder: '१० अंकी मोबाईल उदा. 9822334455',
    notesLabel: 'सूचना (ऐच्छिक)',
    notesPlaceholder: 'उदा. लो फेड, संवेदनशील त्वचा',
    loginToConfirm: 'बुकिंगसाठी लॉगिन करा',
    confirming: 'निश्चित करत आहे…',
    selectFreeSlot: 'उपलब्ध स्लॉट निवडा',
    confirmBooking: 'बुकिंग निश्चित करा',
    cancelNotice: 'अपॉइंटमेंटपूर्वी {hours} आधी रद्द किंवा वेळ बदलता येते.',
    slotHeldTitle: 'स्लॉट विनंती नोंदवली',
    slotHeldSub: 'संदर्भ क्रमांक {ref}. {owner} यांनी निश्चित करेपर्यंत तुमचा स्लॉट प्रतीक्षाधीन आहे.',
    timeIst: 'वेळ (IST)',
    amount: 'रक्कम',
    payment: 'पेमेंट',
    upiPendingLabel: 'UPI · पडताळणी बाकी',
    viewMyBookings: 'माझी बुकिंग्ज पहा',
    bookAnother: 'दुसरा स्लॉट बुक करा',
    bookingSavedToast: 'बुकिंग जतन झाले! सलून मालकांना कळवण्यात आले आहे.',
    chooseFreeErr: 'पुढे जाण्यासाठी कृपया उपलब्ध स्लॉट निवडा.',
    invalidMobileErr: 'कृपया वैध १० अंकी मोबाईल नंबर टाका.',
    upiOffErr: 'UPI पेमेंट सध्या बंद आहे. कृपया सलूनमध्ये रोख भरा.',
    utrErr: 'कृपया किमान ६ अक्षरांचा UPI UTR / संदर्भ क्रमांक टाका.',
  },
  gallery: {
    kicker: 'स्टुडिओ लुकबुक',
    titleSuffix: 'गॅलरी',
    subtitle: 'खास हेअरकट्स, दाढीची रचना, फेशियल्स आणि हेअर स्पा. ॲडमिनमधून नवीन फोटो जोडता येतात.',
    noEntries: '{category} साठी गॅलरीत कोणतेही फोटो नाहीत.',
    showAll: 'सर्व दाखवा',
    bookSimilar: 'यासारखी स्टाईल बुक करा',
  },
  contact: {
    kicker: 'भेट द्या आणि संपर्क साधा',
    titlePrefix: 'संपर्क — ',
    subtitlePrefix: 'थेट कॉल करा, व्हॉट्सॲपवर मेसेज करा किंवा येथे भेट द्या: ',
    ownerTitle: 'मालक / मास्टर बार्बर',
    addressTitle: 'सलूनचा पत्ता',
    openMaps: 'Google Maps मध्ये उघडा →',
    chatWhatsapp: 'व्हॉट्सॲपवर चॅट करा',
    openingHours: 'उघडण्याच्या वेळा',
    monFri: 'सोमवार – शुक्रवार',
    satSun: 'शनिवार – रविवार',
    timeZone: 'टाइम झोन',
    cancelNotice: 'रद्द करण्याची पूर्वसूचना',
    upcomingHolidays: 'येणाऱ्या सुट्ट्या',
    checkAvailability: 'लाईव्ह उपलब्धता पहा',
  },
  privacy: {
    kicker: 'ग्राहक गोपनीयता धोरण',
    titlePrefix: 'गोपनीयता — ',
    effective: '{brand}, दौंड येथील ऑनलाइन बुकिंगसाठी त्वरित लागू.',
    s1Title: '१. लाईव्ह स्लॉट बोर्डवर काय दिसते',
    s1Body:
      'दुहेरी बुकिंग टाळण्यासाठी आणि तुमची गोपनीयता जपण्यासाठी, स्लॉट बोर्डवर फक्त स्लॉटची स्थिती (उपलब्ध, प्रतीक्षाधीन किंवा बुक झाले) आणि तुमचे पहिले नाव दिसते. तुमचा मोबाईल नंबर, ईमेल, सूचना, पेमेंट पद्धत किंवा UPI UTR कधीही इतर ग्राहकांना दाखवला जात नाही.',
    s2Title: '२. आम्ही कोणती माहिती घेतो',
    s2Body:
      'खाते तयार करताना आम्ही तुमचे नाव, मोबाईल नंबर आणि ईमेल घेतो जेणेकरून {owner} तुमची अपॉइंटमेंट निश्चित करू शकतील, वेळेचे अपडेट्स पाठवू शकतील आणि UPI पेमेंटची पडताळणी करू शकतील.',
    s3Title: '३. पेमेंट गोपनीयता',
    s3Body:
      '{brand} कधीही बँक पासवर्ड, कार्ड क्रमांक किंवा UPI PIN जतन करत नाही. तुम्ही थेट तुमच्या UPI ॲपमध्ये पेमेंट करून फक्त UTR संदर्भ क्रमांक देता.',
    s4Title: '४. डेटा सुरक्षा आणि बॅकअप',
    s4Body:
      'तुमचे बुकिंग, पसंती आणि खाते आमच्या सुरक्षित डेटाबेसमध्ये जतन केले जाते. फक्त सलून मालकच ॲडमिन पोर्टलमधून पूर्ण नोंदी पाहू शकतात किंवा Excel बॅकअप डाउनलोड करू शकतात.',
    s5Title: '५. गोपनीयतेबाबत संपर्क',
    s5Body: 'तुमची माहिती बदलण्यासाठी किंवा हटवण्यासाठी कृपया {owner} यांच्याशी संपर्क साधा: ',
    orVisit: 'किंवा भेट द्या:',
    backToBooking: 'बुकिंगकडे परत जा',
  },
  auth: {
    signInTitle: '{brand} मध्ये लॉगिन करा',
    signUpTitle: 'नवीन खाते तयार करा',
    forgotTitle: 'पासवर्ड रिसेट करा',
    signInSub: 'स्लॉट बुक करण्यासाठी आणि बुकिंग्ज पाहण्यासाठी लॉगिन किंवा साइन अप करा.',
    signUpSub: 'प्रथम तुमचे खाते तयार करा — तुमची माहिती आणि बुकिंग्ज सुरक्षितपणे जतन होतात.',
    forgotSub: 'पासवर्ड पुन्हा मिळवण्यासाठी तुमचा नोंदणीकृत ईमेल टाका.',
    signInTab: 'लॉगिन',
    signUpTab: 'साइन अप',
    fullName: 'पूर्ण नाव',
    fullNamePh: 'उदा. रोहन पाटील',
    mobileNumber: 'मोबाईल नंबर',
    mobilePh: '१० अंकी मोबाईल (उदा. 9876543210)',
    emailAddress: 'ईमेल पत्ता',
    emailPh: 'you@example.com',
    password: 'पासवर्ड',
    passwordPh: 'तुमचा पासवर्ड टाका',
    newPasswordPh: 'किमान ६ अक्षरे',
    confirmPassword: 'पासवर्डची खात्री करा',
    confirmPasswordPh: 'पासवर्ड पुन्हा टाका',
    forgotPassword: 'पासवर्ड विसरलात?',
    signingIn: 'लॉगिन होत आहे…',
    creatingAccount: 'खाते तयार होत आहे…',
    createAccount: 'खाते तयार करा',
    newTo: '{brand} वर नवीन आहात?',
    alreadyAccount: 'आधीच खाते आहे का?',
    signInLink: 'लॉगिन करा',
    sendResetLink: 'रिसेट लिंक पाठवा',
    submitting: 'पाठवत आहे…',
    backToSignIn: 'लॉगिनकडे परत',
    checkInbox: 'तुमचा ईमेल तपासा किंवा सलूनशी संपर्क साधा',
    checkInboxBody:
      '{email} साठी खाते असल्यास पासवर्ड रिसेट सूचना पाठवली जाईल. मदतीसाठी {owner} यांना कॉल करा: ',
    or: 'किंवा',
    continueGoogle: 'Google सह सुरू ठेवा',
    privacyNotice:
      'गोपनीयता सूचना: लाईव्ह स्लॉट बोर्डवर फक्त तुमचे पहिले नाव दिसते. तुमचा मोबाईल नंबर, ईमेल आणि पेमेंट तपशील इतर ग्राहकांना कधीही दाखवले जात नाहीत.',
    browseLiveSlots: 'लाईव्ह स्लॉट पहा →',
    adminToggleHint: 'ॲडमिन आहात? फूटरमधील टॉगल वापरा',
  },
  bookings: {
    kicker: 'तुमच्या अपॉइंटमेंट्स',
    title: 'माझी बुकिंग्ज',
    subtitle: 'निश्चित स्लॉट किमान {hours} आधी रद्द किंवा बदलता येतो.',
    bookNew: 'नवीन स्लॉट बुक करा',
    upcoming: 'पुढील',
    history: 'मागील',
    noUpcoming: 'सध्या कोणतीही पुढील बुकिंग नाही.',
    noPast: 'मागील कोणतीही बुकिंग नाही.',
    emptySub: 'लाईव्ह उपलब्धता पहा आणि काही सेकंदात पुढची भेट बुक करा.',
    browseSlots: 'स्लॉट पहा',
    ref: 'संदर्भ',
    reasonFromSalon: 'सलूनचे कारण:',
    reschedule: 'वेळ बदला',
    cancelBooking: 'बुकिंग रद्द करा',
    cancelBody: 'तुम्हाला {date} रोजी {time} ची अपॉइंटमेंट रद्द करायची आहे का? स्लॉट लगेच रिकामा होईल.',
    keepSlot: 'स्लॉट ठेवा',
    yesCancel: 'होय, रद्द करा',
    cancelling: 'रद्द करत आहे…',
    rescheduleTitle: 'बुकिंगची वेळ बदला',
    newDate: 'नवीन तारीख',
    availableFreeSlots: 'उपलब्ध स्लॉट्स (IST)',
    breakReserved: '{range} ही वेळ {label} साठी राखीव आहे.',
    noFreeSlotsDate: 'या तारखेला स्लॉट उपलब्ध नाहीत. दुसरा दिवस निवडा.',
    confirmNewTime: 'नवीन वेळ निश्चित करा',
    saving: 'जतन होत आहे…',
    cashAtSalon: 'रोख (सलूनमध्ये)',
    verificationPending: 'पडताळणी बाकी',
    paid: 'भरले',
    refunded: 'परत केले',
  },
  notifications: {
    kicker: 'इनबॉक्स',
    title: 'सूचना',
    subtitle: 'बुकिंग निश्चिती, नकार, पेमेंट पडताळणी आणि ऑफर्स.',
    markAllRead: 'सर्व वाचलेले करा',
    allCaughtUp: 'सर्व सूचना वाचून झाल्या आहेत.',
    noNotifs: 'सध्या कोणत्याही सूचना नाहीत.',
    noUnreadNotifs: 'न वाचलेल्या सूचना नाहीत.',
    newBadge: 'नवीन',
  },
  profile: {
    ownerAccount: 'मालक / ॲडमिन खाते',
    customerAccount: 'ग्राहक खाते',
    profileDetails: 'प्रोफाइल माहिती',
    fullName: 'पूर्ण नाव',
    mobileNumber: 'मोबाईल नंबर',
    emailAddress: 'ईमेल पत्ता',
    privacyLine: 'लाईव्ह स्लॉट बोर्डवर फक्त तुमचे पहिले नाव ({name}) दिसते.',
    saveProfile: 'प्रोफाइल जतन करा',
    saving: 'जतन होत आहे…',
    appearance: 'दिसणे (थीम)',
    themeMode: 'थीम मोड',
    light: 'लाइट',
    dark: 'डार्क',
    system: 'सिस्टम',
    accentColour: 'मुख्य रंग',
    notifPrefs: 'सूचना प्राधान्ये',
    bookingUpdates: 'बुकिंग अपडेट्स',
    bookingUpdatesDesc: 'निश्चिती, नकार आणि वेळेतील बदल.',
    reminders: 'अपॉइंटमेंट स्मरणपत्रे',
    remindersDesc: 'तुमच्या वेळेपूर्वी उपयुक्त आठवण.',
    offersPref: 'सलून ऑफर्स आणि कोड्स',
    offersPrefDesc: 'ATUL20 सारख्या ग्रूमिंग कॉम्बो ऑफर्स.',
    signInSecurity: 'लॉगिन सुरक्षा',
    securityDesc:
      'ईमेल व पासवर्डने साइन अप केले असल्यास कधीही रिसेट लिंक पाठवा. Google लॉगिनसाठी तुमच्या Google खात्याची सुरक्षा वापरा.',
    sendResetEmail: 'पासवर्ड रिसेट ईमेल पाठवा',
    openGoogleSecurity: 'Google खाते सुरक्षा उघडा',
  },
  admin: {
    title: 'ॲडमिन पोर्टल',
    signedInAs: 'लॉगिन वापरकर्ता',
    excelBackup: 'Excel बॅकअप',
    addWalkIn: 'वॉक-इन जोडा',
    lockPortal: 'पोर्टल लॉक करा',
    todaysAppointments: 'आजच्या अपॉइंटमेंट्स',
    pendingRequests: 'प्रतीक्षाधीन विनंत्या',
    upiVerifications: 'UPI पडताळणी',
    earnings: 'उत्पन्न',
    tabAppointments: 'अपॉइंटमेंट्स',
    tabCatalog: 'सेवा आणि ऑफर्स',
    tabSettings: 'वेळा, UPI आणि अलर्ट्स',
    tabRecords: 'ग्राहक, पेमेंट आणि गॅलरी',
    tabSecurity: 'सुरक्षा आणि व्हाइट-लेबल',
    openingPortal: 'ॲडमिन पोर्टल उघडत आहे…',
    loginTitle: 'ॲडमिन पोर्टल लॉगिन',
    setupTitle: 'ॲडमिन खाते सेट करा',
    loginSub: 'बुकिंग विनंत्या आणि सलून नियंत्रणासाठी {brand} चे ॲडमिन युजरनेम आणि पासवर्ड टाका.',
    setupSub: 'हे पोर्टल सुरक्षित करण्यासाठी तुमचे ॲडमिन युजरनेम व पासवर्ड तयार करा.',
    username: 'युजरनेम',
    password: 'पासवर्ड',
    forgotPassword: 'पासवर्ड विसरलात?',
    unlockPortal: 'ॲडमिन पोर्टल उघडा',
    verifying: 'तपासत आहे…',
    recoveryTitle: 'ॲडमिन पासवर्ड रिकव्हरी',
    recoveryBody:
      'सुरक्षित प्रवेशासाठी लिंक केलेल्या Owner Google खात्याने पडताळणी करा किंवा Secrets मधील ADMIN_USERNAME / ADMIN_PASSWORD अपडेट करा.',
    recoverGoogle: 'Owner Google खात्याने रिकव्हर करा',
    envProtected: 'सर्व्हर एनव्हायर्नमेंट सिक्रेट्सने सुरक्षित.',
    securityFooter: 'सर्व्हरवर सुरक्षित हॅशिंग, रेट-लिमिटिंग आणि सेशन नियंत्रणाद्वारे तपासणी केली जाते.',
    backToHome: '{brand} मुख्यपृष्ठावर परत',
    accept: 'स्वीकारा',
    reject: 'नाकारा',
    reschedule: 'वेळ बदला',
    verifyUpi: 'UPI पेमेंट तपासा',
    complete: 'पूर्ण करा',
    noShow: 'गैरहजर',
    markCashPaid: 'रोख मिळाले',
    walkInTitle: 'वॉक-इन ग्राहक जोडा',
    walkInSub: 'तात्काळ निश्चित बुकिंग म्हणून स्लॉट राखीव होतो',
    confirmWalkIn: 'वॉक-इन निश्चित करा',
    servicesPricing: 'सेवा आणि दर',
    addService: 'नवीन सेवा जोडा',
    offersHeading: 'ऑफर्स आणि प्रोमो कोड्स',
    addOffer: 'ऑफर जोडा',
    searchServices: 'सेवा शोधा…',
    searchAppointments: 'नाव, मोबाईल, UTR शोधा…',
    noAppointments: 'या फिल्टरसाठी कोणतीही अपॉइंटमेंट नाही.',
  },
};

export function getTranslations(lang: AppLanguage): TranslationDict {
  return lang === 'mr' ? MR : EN;
}

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`
  );
}
