import React, { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'compact';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'primary',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard may be unavailable inside restricted iframes
    }
  };

  const label = isInstallable ? 'INSTALL ON PHONE' : 'INSTALL APP ON PHONE';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'compact'
            ? `flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-bold text-emerald-300 transition-colors cursor-pointer whitespace-nowrap ${className}`
            : `w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-extrabold text-emerald-300 transition-colors cursor-pointer whitespace-nowrap ${className}`
        }
      >
        {isInstallable ? (
          <Download className="w-4 h-4 shrink-0" />
        ) : (
          <Smartphone className="w-4 h-4 shrink-0" />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0f131b] p-5 shadow-2xl text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="2K LIFESTYLE app icon"
                  className="w-12 h-12 rounded-xl border border-amber-500/40 shrink-0"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Install 2K LIFESTYLE on Phone
                  </h3>
                  <p className="text-xs text-slate-400">
                    Plays full-screen from your Home Screen (offline supported)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-slate-200">
              {isInIframe && (
                <div className="p-3 rounded-xl border border-amber-500/50 bg-amber-500/10 text-amber-200 space-y-2">
                  <p className="font-semibold">
                    Open this game directly in your phone&apos;s browser first (outside preview) to trigger one-tap installation:
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate rounded bg-[#090c12] px-2 py-1 text-[11px] text-amber-300 border border-slate-800">
                      {typeof window !== 'undefined' ? window.location.origin : ''}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-bold text-[11px] cursor-pointer shrink-0"
                    >
                      {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedUrl ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>
                </div>
              )}

              {(!isIOS || isAndroid) && (
                <div className="p-3 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-1.5">
                  <div className="font-bold text-emerald-400">Android (Chrome / Edge / Samsung)</div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300">
                    <li>Open the game URL in Chrome on your phone.</li>
                    <li>
                      Tap the <strong>⋮ Menu</strong> (top-right) and choose{' '}
                      <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    </li>
                    <li>Confirm <strong>Install</strong> to add the 2K LIFESTYLE icon to your phone.</li>
                  </ol>
                </div>
              )}

              {(isIOS || !isAndroid) && (
                <div className="p-3 rounded-xl border border-slate-800 bg-[#0b0e14] space-y-1.5">
                  <div className="font-bold text-sky-400 flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5" />
                    iPhone / iPad (Safari)
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300">
                    <li>Open the game URL in <strong>Safari</strong>.</li>
                    <li>
                      Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                    </li>
                    <li>
                      Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
                      <strong>Add</strong>.
                    </li>
                  </ol>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              GOT IT
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 z-[90] flex items-center gap-2 rounded-lg border border-amber-400/50 bg-[#0f131b]/95 px-3 py-1.5 text-xs font-semibold text-amber-300 shadow-lg pointer-events-none">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Playing from phone cache</span>
    </div>
  );
};
