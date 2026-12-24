import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {Modal} from '../../components/Modal';
import {useApp} from '../../context/AppContext';
import {
  trCategory,
  trOfferDesc,
  trOfferTitle,
  trServiceDesc,
  trServiceName,
} from '../../i18n/translations';
import {formatCurrency} from '../../lib/time';
import {cloudApi} from '../../repositories/cloudApiRepo';
import type {OfferItem, SalonSettings, ServiceCategory, ServiceItem} from '../../types/salon';

interface Props {
  services: ServiceItem[];
  offers: OfferItem[];
  settings: SalonSettings;
  toast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onRefresh: () => void;
}

const CATEGORIES: ServiceCategory[] = ['Hair', 'Beard', 'Combo', 'Skin', 'Spa', 'Other'];

export const AdminCatalogTab: React.FC<Props> = ({
  services,
  offers,
  settings,
  toast,
  onRefresh,
}) => {
  const {lang, t} = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ServiceCategory>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServiceItem | null>(null);

  const [srvModal, setSrvModal] = useState(false);
  const [editSrvId, setEditSrvId] = useState<string | undefined>();
  const [srvName, setSrvName] = useState('');
  const [srvCategory, setSrvCategory] = useState<ServiceCategory>('Hair');
  const [srvPrice, setSrvPrice] = useState('150');
  const [srvDuration, setSrvDuration] = useState('30');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvActive, setSrvActive] = useState(true);

  const [offModal, setOffModal] = useState(false);
  const [editOffId, setEditOffId] = useState<string | undefined>();
  const [offCode, setOffCode] = useState('');
  const [offTitle, setOffTitle] = useState('');
  const [offDesc, setOffDesc] = useState('');
  const [offPct, setOffPct] = useState('20');
  const [offTarget, setOffTarget] = useState('all');
  const [offActive, setOffActive] = useState(true);

  const sortedServices = useMemo(
    () =>
      [...services].sort((a, b) => {
        if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
        return a.name.localeCompare(b.name);
      }),
    [services]
  );

  const filteredServices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sortedServices.filter((s) => {
      if (categoryFilter !== 'All' && s.category !== categoryFilter) return false;
      if (q) {
        return (
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sortedServices, categoryFilter, searchTerm]);

  const openNewService = () => {
    setEditSrvId(undefined);
    setSrvName('');
    setSrvCategory('Hair');
    setSrvPrice('150');
    setSrvDuration('30');
    setSrvDesc('');
    setSrvActive(true);
    setSrvModal(true);
  };

  const openEditService = (s: ServiceItem) => {
    setEditSrvId(s.id);
    setSrvName(s.name);
    setSrvCategory(s.category);
    setSrvPrice(String(s.price));
    setSrvDuration(String(s.durationMinutes));
    setSrvDesc(s.description);
    setSrvActive(s.active);
    setSrvModal(true);
  };

  const openDuplicateService = (s: ServiceItem) => {
    setEditSrvId(undefined);
    setSrvName(`${s.name} (Copy)`);
    setSrvCategory(s.category);
    setSrvPrice(String(s.price));
    setSrvDuration(String(s.durationMinutes));
    setSrvDesc(s.description);
    setSrvActive(false);
    setSrvModal(true);
  };

  const saveService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await cloudApi.admin.saveService({
        id: editSrvId,
        name: srvName.trim(),
        category: srvCategory,
        price: Number(srvPrice),
        durationMinutes: Number(srvDuration),
        description: srvDesc.trim(),
        active: srvActive,
        displayOrder: editSrvId
          ? services.find((x) => x.id === editSrvId)?.displayOrder || 1
          : sortedServices.length > 0
            ? Math.max(...sortedServices.map((x) => x.displayOrder)) + 1
            : 1,
      });
      toast(editSrvId ? 'Service updated.' : 'Service added.');
      setSrvModal(false);
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save service.', 'error');
    }
  };

  const toggleServiceActive = async (s: ServiceItem) => {
    setBusyId(s.id);
    try {
      await cloudApi.admin.saveService({...s, active: !s.active});
      toast(s.active ? `${s.name} hidden from customers.` : `${s.name} is now visible to customers.`);
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update service visibility.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const moveService = async (s: ServiceItem, direction: 'up' | 'down') => {
    const idx = sortedServices.findIndex((item) => item.id === s.id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sortedServices.length) return;
    const neighbor = sortedServices[swapIdx];
    const orderA = idx + 1;
    const orderB = swapIdx + 1;
    setBusyId(s.id);
    try {
      await Promise.all([
        cloudApi.admin.saveService({...s, displayOrder: orderB}),
        cloudApi.admin.saveService({...neighbor, displayOrder: orderA}),
      ]);
      toast(`Moved ${s.name} ${direction}.`);
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to reorder services.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDeleteService = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await cloudApi.admin.deleteService(deleteTarget.id);
      toast(`Removed ${deleteTarget.name}.`);
      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to delete service.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openNewOffer = () => {
    setEditOffId(undefined);
    setOffCode('');
    setOffTitle('');
    setOffDesc('');
    setOffPct('20');
    setOffTarget(services[0]?.id || 'all');
    setOffActive(true);
    setOffModal(true);
  };

  const openEditOffer = (o: OfferItem) => {
    setEditOffId(o.id);
    setOffCode(o.code);
    setOffTitle(o.title);
    setOffDesc(o.description);
    setOffPct(String(o.discountPercent));
    setOffTarget(o.applicableServiceId);
    setOffActive(o.active);
    setOffModal(true);
  };

  const saveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await cloudApi.admin.saveOffer({
        id: editOffId,
        code: offCode.trim().toUpperCase(),
        title: offTitle.trim(),
        description: offDesc.trim(),
        discountPercent: Number(offPct),
        applicableServiceId: offTarget,
        active: offActive,
      });
      toast(editOffId ? 'Offer updated.' : 'Offer added.');
      setOffModal(false);
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save offer.', 'error');
    }
  };

  const canReorder = categoryFilter === 'All' && !searchTerm.trim();

  return (
    <div className="space-y-8">
      {/* Services */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-sans text-lg font-bold text-ink">{t.admin.servicesPricing}</h2>
            <p className="text-xs text-ink-muted">
              {lang === 'mr'
                ? 'सेवा जोडा, बदला, लपवा, कॉपी करा, क्रम बदला किंवा हटवा.'
                : 'Add, edit, hide, duplicate, reorder, or remove services shown on your booking menu.'}
            </p>
          </div>
          <button
            type="button"
            onClick={openNewService}
            className="btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs min-h-[40px] self-start sm:self-auto whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.admin.addService}</span>
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(['All', ...CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold min-h-[34px] transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-accent'
                    : 'bg-surface border border-token text-ink-muted hover:text-ink'
                }`}
              >
                {trCategory(cat, lang)}
              </button>
            ))}
          </div>
          <div className="relative md:w-64">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.admin.searchServices}
              className="input-token w-full pl-9 pr-3 py-2 text-xs min-h-[38px]"
            />
          </div>
        </div>

        {filteredServices.length === 0 ? (
          <div className="card-surface p-8 text-center text-sm text-ink-muted">
            {lang === 'mr' ? 'या फिल्टरसाठी कोणतीही सेवा नाही.' : 'No services match your current filter.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredServices.map((s, idx) => {
              const busy = busyId === s.id;
              return (
                <div
                  key={s.id}
                  className={`card-surface p-5 flex flex-col justify-between gap-4 ${
                    !s.active ? 'opacity-80' : ''
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                          <span>{trCategory(s.category, lang)}</span>
                          <span>·</span>
                          <span className="font-mono-num">{s.durationMinutes} {t.common.min}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              s.active ? 'status-success' : 'bg-elevated text-ink-muted'
                            }`}
                          >
                            {s.active ? t.common.active : t.common.hidden}
                          </span>
                        </div>
                        <h3 className="font-sans text-base font-bold text-ink mt-1 leading-snug">
                          {trServiceName(s.name, lang)}
                        </h3>
                      </div>
                      <span className="font-mono-num text-base font-bold text-accent shrink-0">
                        {formatCurrency(s.price, settings.currencySymbol)}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed">{trServiceDesc(s.description, lang)}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-token">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openEditService(s)}
                        className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs min-h-[36px]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{t.common.edit}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleServiceActive(s)}
                        className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs min-h-[36px]"
                      >
                        {s.active ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>{t.common.hide}</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t.common.show}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openDuplicateService(s)}
                        title={lang === 'mr' ? 'सेवा कॉपी करा' : 'Duplicate service'}
                        className="btn-secondary inline-flex items-center justify-center px-2.5 py-1.5 text-xs min-h-[36px]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {canReorder && (
                        <>
                          <button
                            type="button"
                            disabled={busy || idx === 0}
                            aria-label={`Move ${s.name} up`}
                            onClick={() => moveService(s, 'up')}
                            className="btn-secondary p-2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center disabled:opacity-40"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy || idx === filteredServices.length - 1}
                            aria-label={`Move ${s.name} down`}
                            onClick={() => moveService(s, 'down')}
                            className="btn-secondary p-2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center disabled:opacity-40"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Delete ${s.name}`}
                        onClick={() => setDeleteTarget(s)}
                        className="btn-secondary p-2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[var(--status-danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Offers */}
      <section className="space-y-4 pt-4 border-t border-token">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-sans text-lg font-bold text-ink">{t.admin.offersHeading}</h2>
            <p className="text-xs text-ink-muted">
              {lang === 'mr' ? 'ग्राहकांसाठी सूट आणि ऑफर कोड व्यवस्थापित करा.' : 'Configure discounts applied during customer checkout.'}
            </p>
          </div>
          <button
            type="button"
            onClick={openNewOffer}
            className="btn-secondary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs min-h-[38px] self-start sm:self-auto whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.admin.addOffer}</span>
          </button>
        </div>

        <div className="space-y-3">
          {offers.map((o) => {
            const targetObj = services.find((s) => s.id === o.applicableServiceId);
            const target =
              o.applicableServiceId === 'all'
                ? lang === 'mr' ? 'सर्व सेवा' : 'All services'
                : targetObj ? trServiceName(targetObj.name, lang) : lang === 'mr' ? 'निवडलेली सेवा' : 'Selected service';
            return (
              <div key={o.id} className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-sm font-bold text-accent">{o.code}</span>
                    <span className="text-xs text-ink-muted">· {o.discountPercent}% · {target}</span>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                        o.active ? 'status-success' : 'bg-elevated text-ink-muted'
                      }`}
                    >
                      {o.active ? t.common.active : t.common.paused}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-ink">{trOfferTitle(o.title, lang)}</div>
                  <p className="text-xs text-ink-muted">{trOfferDesc(o.description, lang)}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button type="button" onClick={() => openEditOffer(o)} className="btn-secondary px-3 py-1.5 text-xs min-h-[36px]">
                    {t.common.edit}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await cloudApi.admin.deleteOffer(o.id);
                        toast(lang === 'mr' ? `ऑफर ${o.code} हटवली.` : `Deleted offer ${o.code}.`);
                        onRefresh();
                      } catch (err) {
                        toast(
                          err instanceof Error
                            ? err.message
                            : lang === 'mr'
                              ? 'ऑफर हटवता आली नाही.'
                              : 'Unable to delete offer.',
                          'error'
                        );
                      }
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs min-h-[36px] text-[var(--status-danger)]"
                  >
                    {t.common.delete}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Delete Service Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={lang === 'mr' ? 'सेवा हटवा' : 'Delete Service'}
        subtitle={deleteTarget ? trServiceName(deleteTarget.name, lang) : undefined}
        maxWidthClass="max-w-sm"
      >
        <p className="text-sm text-ink-muted leading-relaxed">
          {lang === 'mr' ? (
            <>
              तुमच्या सलून यादीतून <strong className="text-ink">{deleteTarget ? trServiceName(deleteTarget.name, lang) : ''}</strong> काढायची का?
              या सेवेशी संबंधित आधीचे बुकिंग तसेच राहतील. तुम्हाला नंतर पुन्हा द्यायची असल्यास तुम्ही सेवा लपवू देखील शकता.
            </>
          ) : (
            <>
              Remove <strong className="text-ink">{deleteTarget?.name}</strong> from your salon catalog?
              Existing bookings referencing it stay intact. You can also hide a service instead if you plan to offer it later.
            </>
          )}
        </p>
        <div className="flex gap-2 mt-5">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="btn-secondary flex-1 py-2.5 text-sm"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            disabled={Boolean(deleteTarget && busyId === deleteTarget.id)}
            onClick={confirmDeleteService}
            className="flex-1 py-2.5 text-sm font-semibold rounded-xl bg-[var(--status-danger)] text-white hover:opacity-90 disabled:opacity-50"
          >
            {t.common.delete}
          </button>
        </div>
      </Modal>

      {/* Service Modal */}
      <Modal
        open={srvModal}
        onClose={() => setSrvModal(false)}
        title={
          editSrvId
            ? lang === 'mr'
              ? 'सेवा संपादित करा'
              : 'Edit Service'
            : lang === 'mr'
              ? 'नवीन सेवा जोडा'
              : 'Add New Service'
        }
      >
        <form onSubmit={saveService} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'सेवेचे नाव' : 'Service name'}
            </label>
            <input
              required
              value={srvName}
              onChange={(e) => setSrvName(e.target.value)}
              placeholder={lang === 'mr' ? 'उदा. क्लासिक हेअरकट' : 'e.g. Classic Haircut'}
              className="input-token w-full px-3 py-2 text-sm min-h-[42px]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">
                {lang === 'mr' ? 'श्रेणी' : 'Category'}
              </label>
              <select
                value={srvCategory}
                onChange={(e) => setSrvCategory(e.target.value as ServiceCategory)}
                className="input-token w-full px-2.5 py-2 text-sm min-h-[42px]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {trCategory(c, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">
                {lang === 'mr' ? `दर (${settings.currencySymbol})` : `Price (${settings.currencySymbol})`}
              </label>
              <input
                required
                type="number"
                min={0}
                value={srvPrice}
                onChange={(e) => setSrvPrice(e.target.value)}
                className="input-token w-full px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">
                {lang === 'mr' ? 'मिनिटे' : 'Minutes'}
              </label>
              <input
                required
                type="number"
                min={10}
                step={5}
                value={srvDuration}
                onChange={(e) => setSrvDuration(e.target.value)}
                className="input-token w-full px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'वर्णन' : 'Description'}
            </label>
            <textarea
              rows={2}
              value={srvDesc}
              onChange={(e) => setSrvDesc(e.target.value)}
              className="input-token w-full px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={srvActive}
              onChange={(e) => setSrvActive(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>{lang === 'mr' ? 'ग्राहक बुकिंगसाठी दृश्यमान' : 'Visible for customer booking'}</span>
          </label>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => setSrvModal(false)} className="btn-secondary flex-1 py-2.5 text-sm">
              {t.common.cancel}
            </button>
            <button type="submit" className="btn-primary flex-1 py-2.5 text-sm">
              {lang === 'mr' ? 'सेवा जतन करा' : 'Save Service'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Offer Modal */}
      <Modal
        open={offModal}
        onClose={() => setOffModal(false)}
        title={
          editOffId
            ? lang === 'mr'
              ? 'ऑफर संपादित करा'
              : 'Edit Offer'
            : lang === 'mr'
              ? 'ऑफर कोड जोडा'
              : 'Add Offer Code'
        }
      >
        <form onSubmit={saveOffer} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">
                {lang === 'mr' ? 'कोड' : 'Code'}
              </label>
              <input
                required
                value={offCode}
                onChange={(e) => setOffCode(e.target.value.toUpperCase())}
                placeholder="ATUL20"
                className="input-token w-full px-3 py-2 text-sm font-mono-num uppercase min-h-[42px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">
                {lang === 'mr' ? 'सूट %' : 'Discount %'}
              </label>
              <input
                required
                type="number"
                min={1}
                max={90}
                value={offPct}
                onChange={(e) => setOffPct(e.target.value)}
                className="input-token w-full px-3 py-2 text-sm font-mono-num min-h-[42px]"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'शीर्षक' : 'Title'}
            </label>
            <input
              required
              value={offTitle}
              onChange={(e) => setOffTitle(e.target.value)}
              className="input-token w-full px-3 py-2 text-sm min-h-[42px]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'कोणत्या सेवेवर लागू' : 'Applies to'}
            </label>
            <select
              value={offTarget}
              onChange={(e) => setOffTarget(e.target.value)}
              className="input-token w-full px-3 py-2 text-sm min-h-[42px]"
            >
              <option value="all">{lang === 'mr' ? 'सर्व सेवा' : 'All Services'}</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {trServiceName(s.name, lang)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">
              {lang === 'mr' ? 'वर्णन' : 'Description'}
            </label>
            <textarea
              rows={2}
              value={offDesc}
              onChange={(e) => setOffDesc(e.target.value)}
              className="input-token w-full px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={offActive}
              onChange={(e) => setOffActive(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>{t.common.active}</span>
          </label>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => setOffModal(false)} className="btn-secondary flex-1 py-2.5 text-sm">
              {t.common.cancel}
            </button>
            <button type="submit" className="btn-primary flex-1 py-2.5 text-sm">
              {lang === 'mr' ? 'ऑफर जतन करा' : 'Save Offer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
