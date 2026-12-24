import React, {useState} from 'react';
import {Eye, EyeOff, ImagePlus, Trash2} from 'lucide-react';
import {LookbookArtwork} from '../../components/LookbookArtwork';
import {useApp} from '../../context/AppContext';
import {trCategory, trGalleryTitle, trPaymentStatus} from '../../i18n/translations';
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
  const {lang, t} = useApp();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GalleryItem['category']>('Haircuts');
  const [caption, setCaption] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast(
        lang === 'mr'
          ? 'कृपया वैध इमेज फाइल निवडा (JPG, PNG, WebP).'
          : 'Please choose a valid image file (JPG, PNG, WebP).',
        'error'
      );
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      setPreviewUrl(compressed);
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'फोटो अपलोड अयशस्वी.'
            : 'Image upload failed.',
        'error'
      );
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
      toast(lang === 'mr' ? 'गॅलरी आयटम जतन झाला.' : 'Gallery item saved.');
      onRefresh();
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : lang === 'mr'
            ? 'गॅलरी आयटम जतन करता आला नाही.'
            : 'Could not save gallery item.',
        'error'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Gallery Photo Upload Manager */}
      <section className="space-y-4">
        <div>
          <h2 className="font-sans text-lg font-bold text-ink">
            {lang === 'mr' ? 'गॅलरी आणि फोटो अपलोड' : 'Gallery & Photo Uploads'}
          </h2>
          <p className="text-xs text-ink-muted">
            {lang === 'mr'
              ? 'तुमच्या सलूनचे खरे फोटो अपलोड करा किंवा लूकबुक कार्ड्स ठेवा. जलद लोडिंगसाठी फोटो आपोआप कॉम्प्रेस होतात.'
              : 'Upload real photos from your salon or keep clean lookbook cards. Photos are automatically resized for fast loading.'}
          </p>
        </div>

        <form onSubmit={handleAddGallery} className="card-surface p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={lang === 'mr' ? 'शीर्षक (उदा. टेक्सचर्ड क्रॉप फेड)' : 'Title (e.g. Textured Crop Fade)'}
              className="input-token px-3.5 py-2.5 text-sm min-h-[42px]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GalleryItem['category'])}
              className="input-token px-3 py-2.5 text-sm min-h-[42px]"
            >
              <option value="Haircuts">{trCategory('Haircuts', lang)}</option>
              <option value="Beard">{trCategory('Beard', lang)}</option>
              <option value="Facials">{trCategory('Facials', lang)}</option>
              <option value="Hair Spa">{trCategory('Hair Spa', lang)}</option>
              <option value="Studio">{trCategory('Studio', lang)}</option>
            </select>
            <label className="btn-secondary inline-flex items-center justify-center gap-2 px-3 py-2 text-xs min-h-[42px] cursor-pointer">
              <ImagePlus className="w-4 h-4 text-accent" />
              <span>
                {previewUrl
                  ? lang === 'mr'
                    ? 'फोटो बदला'
                    : 'Change Photo'
                  : lang === 'mr'
                    ? 'फोटो अपलोड करा'
                    : 'Upload Photo'}
              </span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
            </label>
          </div>
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={lang === 'mr' ? 'स्टाइल किंवा सेवेचे थोडक्यात वर्णन' : 'Short caption describing the style or service'}
            className="input-token w-full px-3.5 py-2.5 text-sm min-h-[42px]"
          />
          {previewUrl && (
            <div className="flex items-center gap-3">
              <img src={previewUrl} alt="Upload preview" className="w-24 h-18 object-cover rounded-xl border border-token" />
              <button type="button" onClick={() => setPreviewUrl('')} className="text-xs text-[var(--status-danger)] hover:underline">
                {lang === 'mr' ? 'फोटो काढा' : 'Remove photo'}
              </button>
            </div>
          )}
          <div className="flex justify-end">
            <button type="submit" disabled={uploading} className="btn-primary px-5 py-2 text-xs min-h-[40px]">
              {uploading
                ? lang === 'mr'
                  ? 'जतन होत आहे…'
                  : 'Saving…'
                : lang === 'mr'
                  ? 'गॅलरीत जोडा'
                  : 'Add to Gallery'}
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {gallery.map((item) => {
            const displayTitle = trGalleryTitle(item.title, lang);
            const displayCat = trCategory(item.category, lang);
            return (
              <div key={item.id} className="card-surface overflow-hidden flex flex-col">
                {item.imageUrl ? (
                  <div className="aspect-[4/3] w-full overflow-hidden bg-elevated">
                    <img
                      src={item.imageUrl}
                      alt={displayTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <LookbookArtwork styleKey={item.lookbookStyle} title={displayTitle} category={displayCat} />
                )}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-ink-muted">
                      {displayCat}
                      {!item.visible && ` · ${t.common.hidden}`}
                    </div>
                    <div className="text-sm font-bold text-ink">{displayTitle}</div>
                  </div>
                  <div className="flex gap-2 pt-2 border-t border-token">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await cloudApi.admin.saveGalleryItem({...item, visible: !item.visible});
                          toast(
                            item.visible
                              ? lang === 'mr'
                                ? 'सार्वजनिक गॅलरीतून लपवले.'
                                : 'Hidden from public gallery.'
                              : lang === 'mr'
                                ? 'सार्वजनिक गॅलरीत दृश्यमान केले.'
                                : 'Visible on public gallery.'
                          );
                          onRefresh();
                        } catch (err) {
                          toast(
                            err instanceof Error
                              ? err.message
                              : lang === 'mr'
                                ? 'अपडेट करता आले नाही.'
                                : 'Could not update item.',
                            'error'
                          );
                        }
                      }}
                      className="btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs min-h-[34px]"
                    >
                      {item.visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{item.visible ? t.common.hide : t.common.show}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await cloudApi.admin.deleteGalleryItem(item.id);
                          toast(lang === 'mr' ? 'गॅलरी आयटम हटवला.' : 'Gallery item deleted.');
                          onRefresh();
                        } catch (err) {
                          toast(
                            err instanceof Error
                              ? err.message
                              : lang === 'mr'
                                ? 'हटवता आले नाही.'
                                : 'Could not delete item.',
                            'error'
                          );
                        }
                      }}
                      className="btn-secondary px-3 py-1.5 text-xs min-h-[34px] text-[var(--status-danger)]"
                      aria-label={`${t.common.delete} ${displayTitle}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Customers Directory (Admin-only) */}
      <section className="space-y-3 pt-4 border-t border-token">
        <h2 className="font-sans text-lg font-bold text-ink">
          {lang === 'mr' ? `ग्राहक (${customers.length})` : `Customers (${customers.length})`}
        </h2>
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-token bg-elevated text-ink-muted">
              <tr>
                <th className="py-3 px-4 font-semibold">{lang === 'mr' ? 'नाव' : 'Name'}</th>
                <th className="py-3 px-4 font-semibold">{lang === 'mr' ? 'मोबाईल' : 'Mobile'}</th>
                <th className="py-3 px-4 font-semibold">{lang === 'mr' ? 'ईमेल' : 'Email'}</th>
                <th className="py-3 px-4 font-semibold text-right">{lang === 'mr' ? 'बुकिंग्ज' : 'Bookings'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-ink-muted">
                    {lang === 'mr' ? 'अद्याप कोणतेही ग्राहक नोंदणीकृत नाहीत.' : 'No customers registered yet.'}
                  </td>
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
        <h2 className="font-sans text-lg font-bold text-ink">
          {lang === 'mr' ? `पेमेंट नोंदी (${bookings.length})` : `Payment Records (${bookings.length})`}
        </h2>
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-token bg-elevated text-ink-muted">
              <tr>
                <th className="py-3 px-4 font-semibold">{lang === 'mr' ? 'संदर्भ' : 'Ref'}</th>
                <th className="py-3 px-4 font-semibold">{lang === 'mr' ? 'तारीख' : 'Date'}</th>
                <th className="py-3 px-4 font-semibold">{lang === 'mr' ? 'ग्राहक' : 'Customer'}</th>
                <th className="py-3 px-4 font-semibold">{lang === 'mr' ? 'पद्धत' : 'Method'}</th>
                <th className="py-3 px-4 font-semibold">UTR</th>
                <th className="py-3 px-4 font-semibold">{lang === 'mr' ? 'स्थिती' : 'Status'}</th>
                <th className="py-3 px-4 font-semibold text-right">{lang === 'mr' ? 'रक्कम' : 'Amount'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-elevated/50">
                  <td className="py-3 px-4 font-mono-num font-semibold text-ink whitespace-nowrap">{b.reference}</td>
                  <td className="py-3 px-4 font-mono-num text-ink-muted whitespace-nowrap">{formatDateReadable(b.date, lang)}</td>
                  <td className="py-3 px-4 text-ink whitespace-nowrap">{b.customerName}</td>
                  <td className="py-3 px-4 uppercase font-mono-num text-ink-muted">{b.paymentMethod}</td>
                  <td className="py-3 px-4 font-mono-num text-ink-muted whitespace-nowrap">{b.utrNumber || '—'}</td>
                  <td className="py-3 px-4 whitespace-nowrap">{trPaymentStatus(b.paymentStatus, lang)}</td>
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
