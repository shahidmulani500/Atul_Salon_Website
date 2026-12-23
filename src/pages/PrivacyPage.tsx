import React from 'react';
import {ShieldCheck} from 'lucide-react';
import {useApp} from '../context/AppContext';

export const PrivacyPage: React.FC<{navigate: (to: string) => void}> = ({navigate}) => {
  const {settings} = useApp();
  const brand = settings?.brandName || 'Atul Salon';
  const owner = settings?.ownerName || 'Atul Tathe';
  const mobile = settings?.mobile || '9028502770';

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-accent">
          <ShieldCheck className="w-4 h-4" />
          <span>Customer Privacy Policy</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-ink">
          Privacy at {brand}
        </h1>
        <p className="text-sm text-ink-muted">
          Effective immediately for online bookings at {brand}, Daund.
        </p>
      </div>

      <div className="card-surface p-6 md:p-8 space-y-6 text-sm md:text-[15px] leading-relaxed text-ink-muted">
        <section className="space-y-2">
          <h2 className="font-sans text-base font-bold text-ink">
            1. What appears on the live slot board
          </h2>
          <p>
            To prevent double-bookings while respecting your privacy, the live slot board displays only
            a slot's status (<strong className="text-ink">Free</strong>,{' '}
            <strong className="text-ink">Pending</strong>, or{' '}
            <strong className="text-ink">Booked</strong>) along with your{' '}
            <strong className="text-ink">first name only</strong>. Your mobile number, email address,
            booking service note, payment method, and UPI UTR reference are never shown to other customers.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-token">
          <h2 className="font-sans text-base font-bold text-ink">
            2. Information we collect
          </h2>
          <p>
            When you create an account to book a chair, we collect your name, mobile number, and email
            so {owner} can confirm appointments, notify you of schedule updates, and verify UPI payments
            when you choose to pay online.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-token">
          <h2 className="font-sans text-base font-bold text-ink">
            3. Payment privacy
          </h2>
          <p>
            {brand} never stores bank passwords, card numbers, or UPI PINs. For UPI payments, you pay
            directly inside your preferred UPI app and submit only the UTR reference number so the salon
            owner can verify receipt.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-token">
          <h2 className="font-sans text-base font-bold text-ink">
            4. Temporary local storage notice
          </h2>
          <p>
            In this version of the website, booking data, preferences, and accounts are stored locally
            in your browser's <span className="font-mono-num text-ink">localStorage</span> behind a
            swappable data layer. Only the salon owner can download an Excel backup spreadsheet from the
            Admin portal.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-token">
          <h2 className="font-sans text-base font-bold text-ink">
            5. Contact for privacy questions
          </h2>
          <p>
            To update or remove your details, please contact{' '}
            <strong className="text-ink">{owner}</strong> at{' '}
            <a href={`tel:+91${mobile}`} className="font-mono-num text-accent hover:underline">
              +91 {mobile}
            </a>{' '}
            or visit {settings?.address || 'Hutatma Chowk, Daund-413801, Maharashtra'}.
          </p>
        </section>
      </div>

      <div>
        <button
          type="button"
          onClick={() => navigate('/book')}
          className="btn-primary px-5 py-2.5 text-sm"
        >
          Back to Booking
        </button>
      </div>
    </div>
  );
};
