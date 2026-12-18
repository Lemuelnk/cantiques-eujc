import {Download, ExternalLink, Moon, Share, ShieldCheck, Sun, WifiOff, X} from 'lucide-react';
import React, {useCallback, useState} from 'react';
import {useApp} from '../../services/AppContext';
import {useOnlineStatus, usePWAInstall} from '../../services/pwaHooks';
import {ModalPortal, useModalAccessibility} from '../../ui/useModalAccessibility';
import {useSheetDragDismiss} from '../../ui/useSheetDragDismiss';

function AdminPWAInstallButton({compact = false}: {compact?: boolean}) {
  const {canInstallNatively, isIOSInstallable, isInstalled, promptInstall} = usePWAInstall();
  const {showToast} = useApp();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const closeIOSGuide = useCallback(() => setShowIOSGuide(false), []);
  const dialogRef = useModalAccessibility(showIOSGuide, closeIOSGuide);
  const {isDragging, sheetStyle, backdropStyle, dragZoneProps} = useSheetDragDismiss({
    open: showIOSGuide,
    onClose: closeIOSGuide,
    sheetRef: dialogRef,
  });

  if (isInstalled || (!canInstallNatively && !isIOSInstallable)) return null;

  const handleClick = async () => {
    if (canInstallNatively) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        showToast('Cantiques EUJC Admin est en cours d’installation.', 'success');
      }
      return;
    }
    if (isIOSInstallable) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--accent-primary)] hover:text-[var(--text-inverse)] whitespace-nowrap"
        title="Installer l’application Admin sur cet appareil"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'Installer' : 'Installer Admin'}</span>
      </button>

      {showIOSGuide && (
        <ModalPortal>
          <div
            className="fold-span-modal fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeIOSGuide();
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-ios-install-title"
          >
            <div
              aria-hidden="true"
              style={backdropStyle}
              className="pointer-events-none absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <div
              ref={dialogRef}
              tabIndex={-1}
              style={sheetStyle}
              className="relative z-10 w-full max-w-md rounded-t-3xl border border-[var(--border-soft)] bg-[var(--bg-sheet)] px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl outline-none sm:rounded-2xl sm:p-6"
            >
            <div
              {...dragZoneProps}
              className="-mx-5 -mt-5 mb-1 flex min-h-[36px] cursor-grab touch-none select-none items-center justify-center px-5 pt-3 pb-1.5 active:cursor-grabbing sm:hidden"
            >
              <div
                className={`h-1.5 rounded-full transition-all duration-150 ${
                  isDragging
                    ? 'w-12 bg-[var(--text-tertiary)]'
                    : 'w-10 bg-[var(--border-strong)]'
                }`}
              />
            </div>
            <div
              {...dragZoneProps}
              className="mb-4 flex touch-none select-none items-start justify-between gap-3 sm:touch-auto"
            >
              <div>
                <h2
                  id="admin-ios-install-title"
                  className="font-display text-lg font-semibold text-[var(--text-primary)]"
                >
                  Installer EUJC Admin sur iOS
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Indispensable sur iPhone/iPad pour recevoir les notifications push Admin.
                </p>
              </div>
              <button
                type="button"
                onClick={closeIOSGuide}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-page-alt)]"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ol className="space-y-3 text-sm text-[var(--text-primary)]">
              <li className="flex items-center gap-3 rounded-xl bg-[var(--bg-page-alt)] p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-xs font-bold text-[var(--text-inverse)]">
                  1
                </span>
                <span>
                  Touchez{' '}
                  <Share className="mx-1 inline h-4 w-4 align-text-bottom text-[var(--accent-primary)]" />{' '}
                  <strong>Partager</strong> dans Safari.
                </span>
              </li>
              <li className="flex items-center gap-3 rounded-xl bg-[var(--bg-page-alt)] p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-xs font-bold text-[var(--text-inverse)]">
                  2
                </span>
                <span>
                  Choisissez <strong>Sur l’écran d’accueil</strong> puis{' '}
                  <strong>Ajouter</strong>.
                </span>
              </li>
            </ol>
          </div>
        </div>
        </ModalPortal>
      )}
    </>
  );
}

export function AdminShell({children}: {children: React.ReactNode}) {
  const {effectiveTheme, updatePreferences, toasts, dismissToast} = useApp();
  const isOnline = useOnlineStatus();

  const toggleTheme = () => {
    updatePreferences({theme: effectiveTheme === 'dark' ? 'light' : 'dark'});
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[var(--bg-translucent)] backdrop-blur-md pt-safe px-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/admin-favicon.svg"
              alt="EUJC Admin"
              className="h-8 w-8 shrink-0 rounded-lg object-contain"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-sm font-bold tracking-tight text-[var(--text-primary)] sm:text-base">
                  EUJC Admin
                </span>
                <span className="hidden rounded-md border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--text-secondary)] sm:inline-block">
                  PWA
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <AdminPWAInstallButton compact />
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] sm:inline-flex"
              title="Ouvrir le recueil public dans un nouvel onglet"
            >
              <span>Recueil</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-[var(--bg-page-alt)] hover:text-[var(--text-primary)]"
              aria-label={effectiveTheme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}
            >
              {effectiveTheme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>
      </header>

      {!isOnline && (
        <div
          className="border-b border-[var(--border-soft)] bg-[var(--bg-page-alt)] py-2 text-xs px-safe"
          role="status"
          aria-live="polite"
        >
          <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 text-[var(--text-secondary)] sm:px-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
            <WifiOff className="h-4 w-4 shrink-0 text-[var(--accent-brass)]" />
            <span>Hors ligne : la connexion réseau est requise pour modérer les signalements.</span>
          </div>
        </div>
      )}

      <main className="flex-1 pb-10 px-safe">{children}</main>

      {toasts.length > 0 && (
        <div
          className="pointer-events-none fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-0 right-0 z-50 flex flex-col items-center gap-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] shadow-lg"
            >
              {toast.tone === 'success' && (
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
              )}
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="ml-1 rounded-lg p-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
