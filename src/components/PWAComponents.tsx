import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  PlusSquare,
  Share,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

function IOSInstallGuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-[#141122]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl border border-[#EAE6F5] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="VYBEMATE icon"
              className="w-11 h-11 rounded-2xl shadow-sm"
            />
            <div>
              <h3 className="font-display text-base font-extrabold text-[#141122]">
                Install VYBEMATE on iOS
              </h3>
              <p className="text-xs text-[#5B5675]">Safari · Add to Home Screen</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[#F7F4FF] text-[#5B5675] flex items-center justify-center cursor-pointer"
            aria-label="Close instructions"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="space-y-3 text-xs text-[#3F3A56]">
          <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FAFAFC] border border-[#EAE6F5]">
            <div className="w-8 h-8 rounded-xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center shrink-0">
              <Share className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-[#141122]">1. Tap Share in Safari</p>
              <p className="text-[#5B5675] mt-0.5">
                Tap the Share icon at the bottom (or top) of your Safari browser bar.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FAFAFC] border border-[#EAE6F5]">
            <div className="w-8 h-8 rounded-xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center shrink-0">
              <PlusSquare className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-[#141122]">2. Tap &ldquo;Add to Home Screen&rdquo;</p>
              <p className="text-[#5B5675] mt-0.5">
                Scroll down the share sheet, choose <strong>Add to Home Screen</strong>, and tap <strong>Add</strong>.
              </p>
            </div>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 rounded-2xl bg-[#7047EB] text-white text-xs font-bold hover:bg-[#5E35D8] transition-colors cursor-pointer"
        >
          Got It
        </button>
      </div>
    </div>
  );
}

export const PWAInstallBanner: React.FC<{ hasBottomNav?: boolean }> = ({
  hasBottomNav = false,
}) => {
  const { isInstallable, isInstalled, isIOS, bannerDismissed, dismissBanner, install } =
    usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || bannerDismissed || (!isInstallable && !isIOS)) {
    return null;
  }

  return (
    <>
      <div
        className={`fixed left-4 right-4 sm:left-auto sm:right-6 sm:w-[380px] z-40 bg-white/95 backdrop-blur-md border border-[#EAE6F5] rounded-2xl p-3.5 shadow-[0_18px_45px_-16px_rgba(20,17,34,0.28)] flex items-center justify-between gap-3 ${
          hasBottomNav ? 'bottom-20 lg:bottom-6' : 'bottom-4 sm:bottom-6'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="VYBEMATE"
            className="w-10 h-10 rounded-xl shrink-0 shadow-sm"
          />
          <div className="min-w-0">
            <p className="font-display text-xs sm:text-sm font-extrabold text-[#141122] truncate">
              Install VYBEMATE App
            </p>
            <p className="text-[11px] text-[#5B5675] truncate">
              {isIOS
                ? 'Tap Share → Add to Home Screen'
                : 'Full-screen experience & instant alerts'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="px-3.5 py-2 rounded-xl bg-[#7047EB] text-white text-xs font-bold hover:bg-[#5E35D8] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Install VYBEMATE
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="px-3.5 py-2 rounded-xl bg-[#7047EB] text-white text-xs font-bold hover:bg-[#5E35D8] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share className="w-3.5 h-3.5" />
              Install VYBEMATE
            </button>
          )}
          <button
            type="button"
            onClick={dismissBanner}
            className="w-8 h-8 rounded-xl hover:bg-[#F7F4FF] text-[#8A84A3] hover:text-[#141122] flex items-center justify-center cursor-pointer"
            aria-label="Dismiss install banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <IOSInstallGuideModal open={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
    </>
  );
};

export const PWAInstallSettingsCard: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [hintMsg, setHintMsg] = useState<string | null>(null);

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#F4F1FA]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#141122]">
              Install VYBEMATE App
            </h2>
            <p className="text-xs text-[#5B5675] mt-0.5">
              {isInstalled
                ? 'Installed and running in standalone full-screen app mode.'
                : isIOS
                  ? 'Add VYBEMATE to your iPhone or iPad Home Screen via Safari Share → Add to Home Screen.'
                  : 'Install VYBEMATE directly to your device for faster launch, offline shell, and push alerts.'}
            </p>
            {hintMsg && (
              <p className="text-xs font-medium text-[#7047EB] mt-1">{hintMsg}</p>
            )}
          </div>
        </div>

        {isInstalled ? (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Installed
          </span>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={() => void install()}
            className="px-4 py-2.5 rounded-xl bg-[#7047EB] text-white text-xs font-semibold hover:bg-[#5E35D8] transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Install VYBEMATE
          </button>
        ) : isIOS ? (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="px-4 py-2.5 rounded-xl bg-[#7047EB] text-white text-xs font-semibold hover:bg-[#5E35D8] transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Share className="w-3.5 h-3.5" />
            iPhone / iPad Guide
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              setHintMsg(
                'Open your browser menu (⋮ or address bar install icon) and select "Install VYBEMATE" or "Add to Home Screen".'
              )
            }
            className="px-4 py-2.5 rounded-xl bg-[#F1ECFF] text-[#4E2BC4] text-xs font-semibold hover:bg-[#E7DFFF] transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Install App
          </button>
        )}
      </div>

      <IOSInstallGuideModal open={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
    </>
  );
};

export const OfflineStatusBanner: React.FC<{
  isOnline: boolean;
  pendingCount?: number;
  justSyncedCount?: number;
}> = ({ isOnline, pendingCount = 0, justSyncedCount = 0 }) => {
  if (isOnline && justSyncedCount === 0) return null;

  if (!isOnline) {
    return (
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs font-semibold text-amber-900 flex items-center justify-center gap-2">
        <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
        <span>
          You&apos;re offline — cached profiles &amp; chats remain viewable.
          {pendingCount > 0
            ? ` ${pendingCount} queued message${pendingCount > 1 ? 's' : ''} will send automatically when connected.`
            : ' New messages will queue safely until you reconnect.'}
        </span>
      </div>
    );
  }

  return (
    <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs font-semibold text-emerald-800 flex items-center justify-center gap-2">
      <Wifi className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      <span>
        Back online — synced {justSyncedCount} queued message{justSyncedCount > 1 ? 's' : ''}.
      </span>
    </div>
  );
};
