import {X} from 'lucide-react';
import {useApp} from '../services/AppContext';
import {ReaderPreferencesPanel} from './ReaderPreferencesPanel';
import {ModalPortal, useModalAccessibility} from './useModalAccessibility';
import {useSheetDragDismiss} from './useSheetDragDismiss';

export function ReaderSettingsSheet({open, onClose}: {open: boolean; onClose: () => void}) {
  const {t} = useApp();
  const dialogRef = useModalAccessibility(open, onClose);
  const {isDragging, sheetStyle, backdropStyle, dragZoneProps} = useSheetDragDismiss({
    open,
    onClose,
    sheetRef: dialogRef,
  });

  if (!open) return null;

  return (
    <ModalPortal>
      <div
        className="fold-span-modal fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reader-settings-title"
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
          className="relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[var(--border-soft)] bg-[var(--bg-sheet)] shadow-2xl outline-none sm:rounded-3xl"
        >
        <div
          {...dragZoneProps}
          className="flex min-h-[36px] shrink-0 cursor-grab touch-none select-none items-center justify-center px-4 pt-3 pb-1 active:cursor-grabbing sm:hidden"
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
          className="flex shrink-0 touch-none select-none items-center justify-between gap-2 px-4 pt-1 pb-4 sm:touch-auto sm:px-6 sm:pt-6 sm:pb-5"
        >
          <div>
            <h2
              id="reader-settings-title"
              className="font-display text-xl font-semibold text-[var(--text-primary)]"
            >
              {t('prefs.sheetTitle')}
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              {t('prefs.sheetSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-page-alt)]"
            aria-label={t('prefs.sheetClose')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
          <ReaderPreferencesPanel wakeLockSwitchId="sheet-wake-lock-switch" />
        </div>
        </div>
      </div>
    </ModalPortal>
  );
}
