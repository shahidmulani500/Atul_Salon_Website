import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {BellRing, FileSpreadsheet, LogOut, Plus} from 'lucide-react';
import {AdminLivePopupHost} from '../components/AdminLivePopupHost';
import {Modal} from '../components/Modal';
import {useApp} from '../context/AppContext';
import {
  fmt,
  formatMinutesLabel,
  trBrand,
  trBreakLabel,
  trServiceName,
} from '../i18n/translations';
import {
  clearAdminSessionToken,
  getAdminSessionToken,
  type AdminIdentity,
} from '../lib/adminAuth';
import {downloadSalonExcelBackup} from '../lib/excelExport';
import {
  buildSlotsForDate,
  formatCurrency,
  formatTimeRangeHHMM,
  getLunchBreakInfo,
  getNowIST,
} from '../lib/time';
import {cloudApi} from '../repositories/cloudApiRepo';
import type {
  AdminMobileAlertRecord,
  BlockedTimeItem,
  BookingRecord,
  GalleryItem,
  HolidayItem,
  MobileAlertProviderStatus,
  OfferItem,
  PaymentMethod,
  PublicUserSummary,
  ServiceItem,
} from '../types/salon';
import {AdminAppointmentsTab} from './admin/AdminAppointmentsTab';
import {AdminCatalogTab} from './admin/AdminCatalogTab';
import {AdminLoginView} from './admin/AdminLoginView';
import {AdminRecordsGalleryTab} from './admin/AdminRecordsGalleryTab';
import {AdminSecurityTab} from './admin/AdminSecurityTab';
import {AdminSettingsTab} from './admin/AdminSettingsTab';

type AdminTab = 'appointments' | 'catalog' | 'settings' | 'records' | 'security';

export const AdminPage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {settings, toast, refreshAll, dbTick, lang, t} = useApp();

  // Standalone Admin Username/Password auth state
  const [authChecking, setAuthChecking] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [adminIdentity, setAdminIdentity] = useState<AdminIdentity | null>(null);

  const [tab, setTab] = useState<AdminTab>('appointments');
  const [focusedBookingId, setFocusedBookingId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('booking');
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const target = new URLSearchParams(window.location.search).get('booking');
    if (target) {
      setFocusedBookingId(target);
      setTab('appointments');
    }
  }, [adminIdentity, dbTick]);

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [allServices, setAllServices] = useState<ServiceItem[]>([]);
  const [allOffers, setAllOffers] = useState<OfferItem[]>([]);
  const [allGallery, setAllGallery] = useState<GalleryItem[]>([]);
  const [customers, setCustomers] = useState<PublicUserSummary[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [blockedTimes, setBlockedTimes] = useState<BlockedTimeItem[]>([]);
  const [mobileAlerts, setMobileAlerts] = useState<AdminMobileAlertRecord[]>([]);
  const [alertProviders, setAlertProviders] = useState<MobileAlertProviderStatus>({
    fast2smsConfigured: false,
    twilioSmsConfigured: false,
    twilioWhatsappConfigured: false,
    metaWhatsappConfigured: false,
  });
  const [loading, setLoading] = useState(true);

  // Walk-In Modal state
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [wiName, setWiName] = useState('');
  const [wiMobile, setWiMobile] = useState('');
  const [wiServiceId, setWiServiceId] = useState('');
  const [wiDate, setWiDate] = useState(getNowIST().date);
  const [wiStartMin, setWiStartMin] = useState<number | null>(null);
  const [wiMethod, setWiMethod] = useState<PaymentMethod>('cash');
  const [wiSaving, setWiSaving] = useState(false);

  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [testingPopup, setTestingPopup] = useState(false);

  // Always require explicit Admin username & password session token (`adm_...`) on entry
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const status = await cloudApi.adminAuth.getStatus();
        if (!active) return;
        setSetupRequired(status.setupRequired);
        setEnvConfigured(status.envConfigured);

        if (getAdminSessionToken()) {
          try {
            const me = await cloudApi.adminAuth.getMe();
            if (active) setAdminIdentity(me);
          } catch {
            clearAdminSessionToken();
            if (active) setAdminIdentity(null);
          }
        } else if (active) {
          setAdminIdentity(null);
        }
      } catch {
        if (active) toast('Could not verify Admin login status.', 'error');
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [toast]);

  const loadAdminData = useCallback(async () => {
    if (!adminIdentity) return;
    setLoading(true);
    try {
      const data = await cloudApi.admin.getBootstrap();
      setBookings(data.bookings);
      setAllServices(data.services);
      setAllOffers(data.offers);
      setAllGallery(data.gallery);
      setCustomers(data.customers);
      setHolidays(data.holidays);
      setBlockedTimes(data.blockedTimes);
      setMobileAlerts(data.mobileAlerts || []);
      setAlertProviders(
        data.alertProviders || {
          fast2smsConfigured: false,
          twilioSmsConfigured: false,
          twilioWhatsappConfigured: false,
          metaWhatsappConfigured: false,
        }
      );
      if (!wiServiceId && data.services.length) {
        setWiServiceId(data.services[0].id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load admin data.';
      toast(msg, 'error');
      if (/sign-in|expired|required/i.test(msg)) {
        clearAdminSessionToken();
        setAdminIdentity(null);
      }
    } finally {
      setLoading(false);
    }
  }, [adminIdentity, toast, wiServiceId]);

  useEffect(() => {
    if (adminIdentity) {
      loadAdminData();
    }
  }, [adminIdentity, dbTick, loadAdminData]);

  const today = getNowIST().date;
  const kpis = useMemo(() => {
    const todaysCount = bookings.filter(
      (b) => b.date === today && b.status !== 'Cancelled' && b.status !== 'Rejected'
    ).length;
    const pendingCount = bookings.filter((b) => b.status === 'Pending').length;
    const upiPending = bookings.filter((b) => b.paymentStatus === 'verification_pending').length;
    const earnings = bookings
      .filter((b) => b.paymentStatus === 'paid' || b.status === 'Completed')
      .reduce((sum, b) => sum + b.finalAmount, 0);
    return {todaysCount, pendingCount, upiPending, earnings};
  }, [bookings, today]);

  const wiService = allServices.find((s) => s.id === wiServiceId) || allServices[0];
  const wiSlots = useMemo(() => {
    if (!settings || !wiService) return [];
    return buildSlotsForDate({
      date: wiDate,
      durationMinutes: wiService.durationMinutes,
      settings,
      bookings,
      holidays,
      blockedTimes,
      allowPastForWalkIn: true,
    }).slots.filter((s) => s.state === 'free');
  }, [settings, wiService, wiDate, bookings, holidays, blockedTimes]);

  const handleExcelDownload = async () => {
    try {
      const snapshot = await cloudApi.admin.exportSnapshot();
      const fileName = downloadSalonExcelBackup(snapshot);
      toast(`Downloaded ${fileName}`);
    } catch {
      toast('Could not generate Excel backup.', 'error');
    }
  };

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wiService || wiStartMin === null) {
      toast('Choose an available slot for the walk-in guest.', 'error');
      return;
    }
    setWiSaving(true);
    try {
      await cloudApi.admin.addWalkIn({
        customerName: wiName,
        customerMobile: wiMobile || '0000000000',
        serviceId: wiService.id,
        date: wiDate,
        startMinutes: wiStartMin,
        paymentMethod: wiMethod,
      });
      toast(`Walk-in added for ${wiName}.`);
      setWalkInOpen(false);
      setWiName('');
      setWiMobile('');
      setWiStartMin(null);
      refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to add walk-in.', 'error');
    } finally {
      setWiSaving(false);
    }
  };

  const handleAdminLogout = async () => {
    await cloudApi.adminAuth.logout();
    setAdminIdentity(null);
    setBookings([]);
    toast('Admin Portal locked.', 'info');
  };

  const handleEnableMobilePopup = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast(
        lang === 'mr'
          ? 'इन-ॲप पॉप-अप आणि ध्वनी अलर्ट आधीपासून सुरू आहेत.'
          : 'In-app mobile pop-up cards and sound alerts are active whenever this portal is open.',
        'info'
      );
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPerm(result);
      if (result === 'granted') {
        const mobSuffix = settings?.mobile ? ` (+91 ${settings.mobile})` : '';
        toast(
          lang === 'mr'
            ? `मोबाईल पॉप-अप सूचना सुरू झाल्या${mobSuffix}.`
            : `Mobile pop-up notifications enabled${mobSuffix}.`
        );
      } else {
        toast(
          lang === 'mr'
            ? 'ब्राउझर सूचना नाकारल्या गेल्या, तरीही इन-ॲप पॉप-अप आणि ध्वनी अलर्ट सुरू राहतील.'
            : 'Browser permission blocked; in-app pop-up cards and chime alerts remain active.',
          'info'
        );
      }
    } catch {
      toast(
        lang === 'mr'
          ? 'इन-ॲप पॉप-अप अलर्ट सुरू आहेत.'
          : 'In-app pop-up alerts remain active.',
        'info'
      );
    }
  };

  const handleTestPopupAlert = async () => {
    setTestingPopup(true);
    try {
      await cloudApi.admin.sendTestAlert();
      const targetMobile = settings?.mobile ? `+91 ${settings.mobile}` : lang === 'mr' ? 'ॲडमिन मोबाईल' : 'admin mobile';
      toast(
        lang === 'mr'
          ? `${targetMobile} साठी थेट पॉप-अप संदेश पाठवला.`
          : `Live mobile pop-up sent for ${targetMobile}.`
      );
      refreshAll();
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'चाचणी पॉप-अप पाठवता आला नाही.'
            : 'Could not trigger test pop-up.',
        'error'
      );
    } finally {
      setTestingPopup(false);
    }
  };

  if (authChecking) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center text-xs text-ink-muted">
        {t.admin.openingPortal}
      </div>
    );
  }

  if (!adminIdentity) {
    return (
      <AdminLoginView
        brandName={settings?.brandName || 'Salon'}
        setupRequired={setupRequired}
        envConfigured={envConfigured}
        onAuthenticated={(identity) => {
          setSetupRequired(false);
          setAdminIdentity(identity);
        }}
        onNavigateHome={() => navigate('/')}
        toast={toast}
      />
    );
  }

  if (!settings) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-10 space-y-6">
      {/* Embedded Admin Portal Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-ink">{t.admin.title}</h1>
          <p className="text-xs md:text-sm text-ink-muted mt-1">
            {trBrand(settings.brandName, lang)} · {t.admin.signedInAs}{' '}
            <span className="font-mono-num text-ink">{adminIdentity.username}</span> ·{' '}
            <span className="font-mono-num text-ink">+91 {settings.mobile}</span> · Asia/Kolkata ({t.common.ist})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnableMobilePopup}
              className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[40px] whitespace-nowrap"
            >
              <BellRing className="w-4 h-4 text-accent" />
              <span>{lang === 'mr' ? 'मोबाईल पॉप-अप सुरू करा' : 'Enable Mobile Pop-Up'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={testingPopup}
            onClick={handleTestPopupAlert}
            className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[40px] whitespace-nowrap"
          >
            <BellRing className="w-4 h-4 text-accent" />
            <span>
              {testingPopup
                ? lang === 'mr'
                  ? 'पाठवत आहे…'
                  : 'Sending…'
                : lang === 'mr'
                  ? 'चाचणी पॉप-अप'
                  : 'Test Pop-Up'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleExcelDownload}
            className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[40px] whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-[var(--status-success)]" />
            <span>{t.admin.excelBackup}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setWiDate(today);
              setWiStartMin(null);
              setWalkInOpen(true);
            }}
            className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[40px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.admin.addWalkIn}</span>
          </button>
          <button
            type="button"
            onClick={handleAdminLogout}
            className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs min-h-[40px] whitespace-nowrap text-[var(--status-danger)]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.admin.lockPortal}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4 md:p-5">
          <div className="text-xs text-ink-muted">{t.admin.todaysAppointments}</div>
          <div className="font-mono-num text-2xl md:text-3xl font-bold text-ink mt-1.5">
            {kpis.todaysCount}
          </div>
        </div>
        <div className="card-surface p-4 md:p-5">
          <div className="text-xs text-ink-muted">{t.admin.pendingRequests}</div>
          <div className="font-mono-num text-2xl md:text-3xl font-bold text-accent mt-1.5">
            {kpis.pendingCount}
          </div>
        </div>
        <div className="card-surface p-4 md:p-5">
          <div className="text-xs text-ink-muted">{t.admin.upiVerifications}</div>
          <div className="font-mono-num text-2xl md:text-3xl font-bold text-[var(--status-warn)] mt-1.5">
            {kpis.upiPending}
          </div>
        </div>
        <div className="card-surface p-4 md:p-5">
          <div className="text-xs text-ink-muted">{t.admin.earnings}</div>
          <div className="font-mono-num text-2xl md:text-3xl font-bold text-[var(--status-success)] mt-1.5">
            {formatCurrency(kpis.earnings, settings.currencySymbol)}
          </div>
        </div>
      </div>

      {/* Horizontal Navigation Tabs inside the Website */}
      <div className="flex flex-wrap gap-2 pb-4 border-b border-token" role="tablist">
        {[
          {key: 'appointments' as const, label: t.admin.tabAppointments},
          {key: 'catalog' as const, label: t.admin.tabCatalog},
          {key: 'settings' as const, label: t.admin.tabSettings},
          {key: 'records' as const, label: t.admin.tabRecords},
          {key: 'security' as const, label: t.admin.tabSecurity},
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 rounded-xl text-xs md:text-[13px] font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
              tab === item.key
                ? 'bg-accent'
                : 'bg-surface border border-token text-ink-muted hover:text-ink hover:bg-elevated'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-elevated animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {tab === 'appointments' && (
            <AdminAppointmentsTab
              bookings={bookings}
              settings={settings}
              holidays={holidays}
              blockedTimes={blockedTimes}
              focusedBookingId={focusedBookingId}
              toast={toast}
              onRefresh={refreshAll}
            />
          )}
          {tab === 'catalog' && (
            <AdminCatalogTab
              services={allServices}
              offers={allOffers}
              settings={settings}
              toast={toast}
              onRefresh={refreshAll}
            />
          )}
          {tab === 'settings' && (
            <AdminSettingsTab
              settings={settings}
              holidays={holidays}
              blockedTimes={blockedTimes}
              mobileAlerts={mobileAlerts}
              alertProviders={alertProviders}
              toast={toast}
              onRefresh={refreshAll}
            />
          )}
          {tab === 'records' && (
            <AdminRecordsGalleryTab
              customers={customers}
              bookings={bookings}
              gallery={allGallery}
              settings={settings}
              toast={toast}
              onRefresh={refreshAll}
            />
          )}
          {tab === 'security' && (
            <AdminSecurityTab
              brandName={settings.brandName}
              adminIdentity={adminIdentity}
              onIdentityUpdated={setAdminIdentity}
              toast={toast}
            />
          )}
        </>
      )}

      {/* Add Walk-In Modal */}
      <Modal
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title={t.admin.walkInTitle}
        subtitle={t.admin.walkInSub}
      >
        <form onSubmit={handleCreateWalkIn} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">{lang === 'mr' ? 'ग्राहकाचे नाव *' : 'Guest name *'}</label>
              <input required value={wiName} onChange={(e) => setWiName(e.target.value)} placeholder={lang === 'mr' ? 'उदा. महेश शिंदे' : 'e.g. Mahesh Shinde'} className="input-token w-full px-3 py-2 text-sm min-h-[42px]" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">{lang === 'mr' ? 'मोबाईल (ऐच्छिक)' : 'Mobile (optional)'}</label>
              <input value={wiMobile} onChange={(e) => setWiMobile(e.target.value)} placeholder="98xxxxxxxx" className="input-token w-full px-3 py-2 text-sm font-mono-num min-h-[42px]" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">{t.book.service}</label>
              <select
                value={wiServiceId}
                onChange={(e) => {
                  setWiServiceId(e.target.value);
                  setWiStartMin(null);
                }}
                className="input-token w-full px-3 py-2 text-sm min-h-[42px]"
              >
                {allServices
                  .filter((s) => s.active)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {trServiceName(s.name, lang)} ({settings.currencySymbol}{s.price} · {s.durationMinutes}m)
                    </option>
                  ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">{t.book.date}</label>
              <input
                type="date"
                required
                value={wiDate}
                onChange={(e) => {
                  setWiDate(e.target.value);
                  setWiStartMin(null);
                }}
                className="input-token w-full px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-ink">{t.bookings.availableFreeSlots}</div>
            {(() => {
              const brk = getLunchBreakInfo(settings);
              return brk.enabled ? (
                <p className="text-[11px] text-ink-muted">
                  {fmt(t.bookings.breakReserved, {
                    range: formatMinutesLabel(formatTimeRangeHHMM(brk.startTime, brk.endTime), lang),
                    label: trBreakLabel(brk.label, lang),
                  })}
                </p>
              ) : null;
            })()}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-1">
              {wiSlots.map((slot) => (
                <button
                  key={slot.startMinutes}
                  type="button"
                  onClick={() => setWiStartMin(slot.startMinutes)}
                  className={`rounded-xl border px-2 py-2 text-xs font-mono-num font-semibold min-h-[38px] ${
                    wiStartMin === slot.startMinutes
                      ? 'bg-accent border-transparent'
                      : 'bg-surface border-token text-ink hover:bg-elevated'
                  }`}
                >
                  {formatMinutesLabel(slot.label, lang)}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">{t.book.paymentMethod}</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWiMethod('cash')}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  wiMethod === 'cash' ? 'border-accent bg-accent-soft text-accent' : 'border-token bg-surface text-ink-muted'
                }`}
              >
                {lang === 'mr' ? 'रोख' : 'Cash'}
              </button>
              <button
                type="button"
                onClick={() => setWiMethod('upi')}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  wiMethod === 'upi' ? 'border-accent bg-accent-soft text-accent' : 'border-token bg-surface text-ink-muted'
                }`}
              >
                UPI
              </button>
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => setWalkInOpen(false)} className="btn-secondary flex-1 py-2.5 text-sm">
              {t.common.cancel}
            </button>
            <button type="submit" disabled={wiSaving || wiStartMin === null} className="btn-primary flex-1 py-2.5 text-sm">
              {wiSaving ? t.bookings.saving : t.admin.confirmWalkIn}
            </button>
          </div>
        </form>
      </Modal>
      <AdminLivePopupHost navigate={navigate} />
    </div>
  );
};
