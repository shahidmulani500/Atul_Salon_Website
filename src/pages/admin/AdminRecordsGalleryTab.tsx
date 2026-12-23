import React, {useState} from 'react';
import {Eye, EyeOff, ImagePlus, Trash2} from 'lucide-react';
import {LookbookArtwork} from '../../components/LookbookArtwork';
import {formatCurrency, formatDateReadable} from '../../lib/time';
import {cloudApi} from '../../repositories/cloudApiRepo';
import type {
  BookingRecord,
  GalleryItem,
  PublicUserSummary,
  SalonSettings,
} from '../../types/salon';

interface Props {
  customers: PublicUserSummary[];
  bookings: BookingRecord[];
  gallery: GalleryItem[];
  settings: SalonSettings;
  toast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onRefresh: () => void;
}

/** Compress uploaded photo client-side for fast uploads and storage efficiency */
function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => reject(new Error('Could not read uploaded image.'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export const AdminRecordsGalleryTab: React.FC<Props> = ({
  customers,
  bookings,
  gallery,
  settings,
  toast,
  onRefresh,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GalleryItem['category']>('Haircuts');
  const [caption, setCaption] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please choose a valid image file (JPG, PNG, WebP).', 'error');
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      setPreviewUrl(compressed);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    }
  };

  const handleAddGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    try {
      await cloudApi.admin.saveGalleryItem({
        title,
        category,
        caption,
        imageUrl: previewUrl || undefined,
        lookbookStyle: 'shear',
        visible: true,
      });
      setTitle('');
      setCaption('');
      setPreviewUrl('');
      toast('Gallery item saved.');
      onRefresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save gallery item.', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Gallery Photo Upload Manager */}
      <section className="space-y-4">
        <div>
          <h2 className="font-sans text-lg font-bold text-ink">Gallery & Photo Uploads</h2>
          <p className="text-xs text-ink-muted">
            Upload real photos from your salon or keep clean lookbook cards. Photos are automatically resized for fast loading.
          </p>
        </div>

        <form onSubmit={handleAddGallery} className="card-surface p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g. Textured Crop Fade)"
              className="input-token px-3.5 py-2.5 text-sm min-h-[42px]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GalleryItem['category'])}
              className="input-token px-3 py-2.5 text-sm min-h-[42px]"
            >
              <option value="Haircuts">Haircuts</option>
              <option value="Beard">Beard</option>
              <option value="Facials">Facials</option>
              <option value="Hair Spa">Hair Spa</option>
              <option value="Studio">Studio</option>
            </select>
            <label className="btn-secondary inline-flex items-center justify-center gap-2 px-3 py-2 text-xs min-h-[42px] cursor-pointer">
              <ImagePlus className="w-4 h-4 text-accent" />
              <span>{previewUrl ? 'Change Photo' : 'Upload Photo'}</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
            </label>
          </div>
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Short caption describing the style or service"
            className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
          />
          {previewUrl && (
            <div className="flex items-center gap-3">
              <img src={previewUrl} alt="Upload preview" className="w-24 h-18 object-cover rounded-xl border border-token" />
              <button type="button" onClick={() => setPreviewUrl('')} className="text-xs text-[var(--status-danger)] hover:underline">
                Remove photo
              </button>
            </div>
          )}
          <div className="flex justify-end">
            <button type="submit" disabled={uploading} className="btn-primary px-5 py-2 text-xs min-h-[40px]">
              {uploading ? 'Saving…' : 'Add to Gallery'}
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {gallery.map((item) => (
            <div key={item.id} className="card-surface overflow-hidden flex flex-col">
              {item.imageUrl ? (
                <div className="aspect-[4/3] w-full overflow-hidden bg-elevated">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <LookbookArtwork styleKey={item.lookbookStyle} title={item.title} category={item.category} />
              )}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-[11px] text-ink-muted">
                    {item.category}
                    {!item.visible && ' · Hidden'}
                  </div>
                  <div className="text-sm font-bold text-ink">{item.title}</div>
                </div>
                <div className="flex gap-2 pt-2 border-t border-token">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await cloudApi.admin.saveGalleryItem({...item, visible: !item.visible});
                        toast(item.visible ? 'Hidden from public gallery.' : 'Visible on public gallery.');
                        onRefresh();
                      } catch (err) {
                        toast(err instanceof Error ? err.message : 'Could not update item.', 'error');
                      }
                    }}
                    className="btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs min-h-[34px]"
                  >
                    {item.visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{item.visible ? 'Hide' : 'Show'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await cloudApi.admin.deleteGalleryItem(item.id);
                        toast('Gallery item deleted.');
                        onRefresh();
                      } catch (err) {
                        toast(err instanceof Error ? err.message : 'Could not delete item.', 'error');
                      }
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs min-h-[34px] text-[var(--status-danger)]"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Customers Directory (Admin-only) */}
      <section className="space-y-3 pt-4 border-t border-token">
        <h2 className="font-sans text-lg font-bold text-ink">Customers ({customers.length})</h2>
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-token bg-elevated text-ink-muted">
              <tr>
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">Mobile</th>
                <th className="py-3 px-4 font-semibold">Email</th>
                <th className="py-3 px-4 font-semibold text-right">Bookings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-ink-muted">No customers registered yet.</td>
                </tr>
              ) : (
                customers.map((c) => {
                  const count = bookings.filter((b) => b.customerId === c.id).length;
                  return (
                    <tr key={c.id} className="hover:bg-elevated/50">
                      <td className="py-3 px-4 font-semibold text-ink whitespace-nowrap">{c.name}</td>
                      <td className="py-3 px-4 font-mono-num text-ink-muted whitespace-nowrap">{c.mobile}</td>
                      <td className="py-3 px-4 text-ink-muted whitespace-nowrap">{c.email}</td>
                      <td className="py-3 px-4 font-mono-num text-right text-ink">{count}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment Records Ledger */}
      <section className="space-y-3 pt-4 border-t border-token">
        <h2 className="font-sans text-lg font-bold text-ink">Payment Records ({bookings.length})</h2>
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-token bg-elevated text-ink-muted">
              <tr>
                <th className="py-3 px-4 font-semibold">Ref</th>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Customer</th>
                <th className="py-3 px-4 font-semibold">Method</th>
                <th className="py-3 px-4 font-semibold">UTR</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-elevated/50">
                  <td className="py-3 px-4 font-mono-num font-semibold text-ink whitespace-nowrap">{b.reference}</td>
                  <td className="py-3 px-4 font-mono-num text-ink-muted whitespace-nowrap">{formatDateReadable(b.date)}</td>
                  <td className="py-3 px-4 text-ink whitespace-nowrap">{b.customerName}</td>
                  <td className="py-3 px-4 uppercase font-mono-num text-ink-muted">{b.paymentMethod}</td>
                  <td className="py-3 px-4 font-mono-num text-ink-muted whitespace-nowrap">{b.utrNumber || '—'}</td>
                  <td className="py-3 px-4 capitalize whitespace-nowrap">{b.paymentStatus.replace('_', ' ')}</td>
                  <td className="py-3 px-4 font-mono-num font-semibold text-right text-accent whitespace-nowrap">
                    {formatCurrency(b.finalAmount, settings.currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
