import React, {useState} from 'react';
import {Download, WifiOff} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';
import {Modal} from './Modal';

export const PWAInstallButton: React.FC<{compact?: boolean}> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`btn-secondary inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-xs min-h-[38px]' : 'px-4 py-2.5 text-sm min-h-[42px]'
        }`}
      >
        <Download className="w-4 h-4 text-accent" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`btn-secondary inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-2 text-xs min-h-[38px]' : 'px-4 py-2.5 text-sm min-h-[42px]'
          }`}
        >
          <Download className="w-4 h-4 text-accent" />
          <span>Install App</span>
        </button>
        <Modal
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Install Atul Salon"
          subtitle="Add to your iPhone or iPad Home Screen"
          maxWidthClass="max-w-sm"
        >
          <ol className="space-y-3 text-sm text-ink leading-relaxed">
            <li>1. Tap the <strong>Share</strong> icon in Safari's toolbar.</li>
            <li>2. Scroll down and select <strong>Add to Home Screen</strong>.</li>
            <li>3. Tap <strong>Add</strong> to launch Atul Salon like a native app.</li>
          </ol>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="btn-primary w-full mt-5 py-2.5 text-sm"
          >
            Got it
          </button>
        </Modal>
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-6 left-4 z-50 flex items-center gap-2 rounded-xl border border-token bg-surface px-3.5 py-2 text-xs font-medium text-ink shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 text-[var(--status-warn)]" />
      <span>Offline mode · Local data available</span>
    </div>
  );
};
