import React, {useState} from 'react';
import {Pencil, Plus, Trash2} from 'lucide-react';
import {Modal} from '../../components/Modal';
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

  const saveService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await cloudApi.admin.saveService({
        id: editSrvId,
        name: srvName,
        category: srvCategory,
        price: Number(srvPrice),
        durationMinutes: Number(srvDuration),
        description: srvDesc,
        active: srvActive,
        displayOrder: editSrvId
          ? services.find((x) => x.id === editSrvId)?.displayOrder || 1
          : services.length + 1,
      });
      toast(editSrvId ? 'Service updated.' : 'Service added.');
      setSrvModal(false);
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save service.', 'error');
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
        code: offCode,
        title: offTitle,
        description: offDesc,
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

  return (
    <div className="space-y-8">
      {/* Services */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-sans text-lg font-bold text-ink">Services & Pricing</h2>
            <p className="text-xs text-ink-muted">Edit prices, durations, descriptions, or hide services.</p>
          </div>
          <button
            type="button"
            onClick={openNewService}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs min-h-[38px]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Service</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {services.map((s) => (
            <div key={s.id} className="card-surface p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-ink-muted">
                      {s.category} · <span className="font-mono-num">{s.durationMinutes} min</span>
                      {!s.active && (
                        <span className="ml-2 text-[var(--status-danger)] font-semibold">Hidden</span>
                      )}
                    </div>
                    <h3 className="font-sans text-base font-bold text-ink mt-0.5">{s.name}</h3>
                  </div>
                  <span className="font-mono-num text-base font-bold text-accent">
                    {formatCurrency(s.price, settings.currencySymbol)}
                  </span>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">{s.description}</p>
              </div>
              <div className="flex gap-2 pt-3 border-t border-token">
                <button
                  type="button"
                  onClick={() => openEditService(s)}
                  className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs min-h-[36px]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await cloudApi.admin.deleteService(s.id);
                      toast(`Removed ${s.name}.`);
                      onRefresh();
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Unable to delete service.', 'error');
                    }
                  }}
                  className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs min-h-[36px] text-[var(--status-danger)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Offers */}
      <section className="space-y-4 pt-4 border-t border-token">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-sans text-lg font-bold text-ink">Offers & Promo Codes</h2>
            <p className="text-xs text-ink-muted">Configure discounts applied during customer checkout.</p>
          </div>
          <button
            type="button"
            onClick={openNewOffer}
            className="btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs min-h-[38px]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Offer</span>
          </button>
        </div>

        <div className="space-y-3">
          {offers.map((o) => {
            const target =
              o.applicableServiceId === 'all'
                ? 'All services'
                : services.find((s) => s.id === o.applicableServiceId)?.name || 'Selected service';
            return (
              <div key={o.id} className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-sm font-bold text-accent">{o.code}</span>
                    <span className="text-xs text-ink-muted">· {o.discountPercent}% off · {target}</span>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                        o.active ? 'status-success' : 'bg-elevated text-ink-muted'
                      }`}
                    >
                      {o.active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-ink">{o.title}</div>
                  <p className="text-xs text-ink-muted">{o.description}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button type="button" onClick={() => openEditOffer(o)} className="btn-secondary px-3 py-1.5 text-xs min-h-[36px]">
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await cloudApi.admin.deleteOffer(o.id);
                        toast(`Deleted offer ${o.code}.`);
                        onRefresh();
                      } catch (err) {
                        toast(err instanceof Error ? err.message : 'Unable to delete offer.', 'error');
                      }
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs min-h-[36px] text-[var(--status-danger)]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Service Modal */}
      <Modal
        open={srvModal}
        onClose={() => setSrvModal(false)}
        title={editSrvId ? 'Edit Service' : 'Add New Service'}
      >
        <form onSubmit={saveService} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">Service name</label>
            <input required value={srvName} onChange={(e) => setSrvName(e.target.value)} className="input-token w-full px-3 py-2 text-sm min-h-[42px]" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">Category</label>
              <select value={srvCategory} onChange={(e) => setSrvCategory(e.target.value as ServiceCategory)} className="input-token w-full px-2.5 py-2 text-sm min-h-[42px]">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">Price (₹)</label>
              <input required type="number" min={0} value={srvPrice} onChange={(e) => setSrvPrice(e.target.value)} className="input-token w-full px-3 py-2 text-sm font-mono-num min-h-[42px]" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">Minutes</label>
              <input required type="number" min={10} step={5} value={srvDuration} onChange={(e) => setSrvDuration(e.target.value)} className="input-token w-full px-3 py-2 text-sm font-mono-num min-h-[42px]" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">Description</label>
            <textarea rows={2} value={srvDesc} onChange={(e) => setSrvDesc(e.target.value)} className="input-token w-full px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={srvActive} onChange={(e) => setSrvActive(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
            <span>Visible for customer booking</span>
          </label>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => setSrvModal(false)} className="btn-secondary flex-1 py-2.5 text-sm">Cancel</button>
            <button type="submit" className="btn-primary flex-1 py-2.5 text-sm">Save Service</button>
          </div>
        </form>
      </Modal>

      {/* Offer Modal */}
      <Modal
        open={offModal}
        onClose={() => setOffModal(false)}
        title={editOffId ? 'Edit Offer' : 'Add Offer Code'}
      >
        <form onSubmit={saveOffer} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">Code</label>
              <input required value={offCode} onChange={(e) => setOffCode(e.target.value.toUpperCase())} placeholder="ATUL20" className="input-token w-full px-3 py-2 text-sm font-mono-num uppercase min-h-[42px]" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink block">Discount %</label>
              <input required type="number" min={1} max={90} value={offPct} onChange={(e) => setOffPct(e.target.value)} className="input-token w-full px-3 py-2 text-sm font-mono-num min-h-[42px]" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">Title</label>
            <input required value={offTitle} onChange={(e) => setOffTitle(e.target.value)} className="input-token w-full px-3 py-2 text-sm min-h-[42px]" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">Applies to</label>
            <select value={offTarget} onChange={(e) => setOffTarget(e.target.value)} className="input-token w-full px-3 py-2 text-sm min-h-[42px]">
              <option value="all">All Services</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink block">Description</label>
            <textarea rows={2} value={offDesc} onChange={(e) => setOffDesc(e.target.value)} className="input-token w-full px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={offActive} onChange={(e) => setOffActive(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
            <span>Active</span>
          </label>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => setOffModal(false)} className="btn-secondary flex-1 py-2.5 text-sm">Cancel</button>
            <button type="submit" className="btn-primary flex-1 py-2.5 text-sm">Save Offer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
