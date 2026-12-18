import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Leaf,
  Moon,
  Share2,
  Sun,
  TreePine,
  X,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {
  autoShareFormatFor,
  canvasToBlob,
  renderShareImage,
  SHARE_FORMATS,
  SHARE_THEMES,
} from '../core/shareCanvas';
import {formatHymnPlainText, getShareFilename} from '../core/shareFormat';
import type {Hymn, HymnVersion, ShareFormatId, ShareThemeId} from '../core/types';
import {useApp} from '../services/AppContext';
import {ModalPortal, useModalAccessibility} from './useModalAccessibility';
import {useSheetDragDismiss} from './useSheetDragDismiss';

const THEME_ICON_MAP: Record<ShareThemeId, typeof Sun> = {
  cream: Sun,
  midnight: Moon,
  forest: TreePine,
  botanical: Leaf,
};

export function ShareSheetModal({
  open,
  onClose,
  hymn,
  version,
  categoryLabel,
}: {
  open: boolean;
  onClose: () => void;
  hymn: Hymn;
  version: HymnVersion;
  categoryLabel: string;
}) {
  const {preferences, effectiveTheme, t, showToast} = useApp();
  const [formatId, setFormatId] = useState<ShareFormatId>(() => autoShareFormatFor(version));
  const [themeId, setThemeId] = useState<ShareThemeId>(() =>
    effectiveTheme === 'dark' ? 'midnight' : 'cream',
  );
  const activeFormatSpec =
    SHARE_FORMATS.find((f) => f.id === formatId) || SHARE_FORMATS[0];
  const [canvasDims, setCanvasDims] = useState<{width: number; height: number}>({
    width: activeFormatSpec.width,
    height: activeFormatSpec.height,
  });
  const [rendering, setRendering] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialogRef = useModalAccessibility(open, onClose);
  const {isDragging, sheetStyle, backdropStyle, dragZoneProps} = useSheetDragDismiss({
    open,
    onClose,
    sheetRef: dialogRef,
  });

  const canonicalUrl =
    typeof window !== 'undefined'
      ? window.location.hostname === 'localhost' ||
        window.location.hostname.startsWith('127.') ||
        window.location.hostname.endsWith('.run.app')
        ? `https://cantiques-eujc.lnk-studio.com${window.location.pathname}${window.location.search}${window.location.hash}`
        : window.location.href
      : 'https://cantiques-eujc.lnk-studio.com';

  useEffect(() => {
    if (!open) return;
    setFormatId(autoShareFormatFor(version));
  }, [open, version]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    setCanvasDims({width: activeFormatSpec.width, height: activeFormatSpec.height});
    setRendering(true);
    renderShareImage(canvasRef.current, hymn, version, formatId, themeId, preferences.font)
      .then((dims) => {
        if (!cancelled && dims) {
          setCanvasDims(dims);
        }
      })
      .catch((err) => {
        console.error('[ShareSheet] Canvas render error:', err);
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, hymn, version, formatId, activeFormatSpec, themeId, preferences.font]);

  if (!open) return null;

  const plainText = formatHymnPlainText(hymn, version, categoryLabel, canonicalUrl);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopiedText(true);
      showToast(t('share.copiedLyricsToast'), 'success');
      window.setTimeout(() => setCopiedText(false), 2000);
    } catch {
      showToast(t('share.copyErrorToast'), 'error');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopiedLink(true);
      showToast(t('share.copiedLinkToast'), 'success');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast(t('share.copyErrorToast'), 'error');
    }
  };

  const handleDownloadImage = async () => {
    if (!canvasRef.current) return;
    const blob = await canvasToBlob(canvasRef.current);
    if (!blob) return;
    const filename = getShareFilename(hymn, version, formatId, themeId);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(t('share.downloadedToast'), 'success');
  };

  const handleNativeShareImage = async () => {
    if (!canvasRef.current) return;
    const blob = await canvasToBlob(canvasRef.current);
    if (!blob) return;
    const filename = getShareFilename(hymn, version, formatId, themeId);
    const file = new File([blob], filename, {type: 'image/png'});
    if (navigator.canShare?.({files: [file]})) {
      try {
        await navigator.share({
          files: [file],
          title: version.title || hymn.title,
          text: `${version.title || hymn.title} - Cantiques EUJC`,
        });
        return;
      } catch {
        // Fallback to download if cancelled or unsupported
      }
    }
    await handleDownloadImage();
  };

  return (
    <ModalPortal>
      <div
        className="fold-span-modal fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-sheet-title"
      >
        <div
          aria-hidden="true"
          style={backdropStyle}
          className="pointer-events-none absolute inset-0 bg-black/55 backdrop-blur-sm"
        />
        <div
          ref={dialogRef}
          tabIndex={-1}
          style={sheetStyle}
          className="relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[var(--border-soft)] bg-[var(--bg-sheet)] shadow-2xl outline-none sm:rounded-3xl"
        >
        <div
          {...dragZoneProps}
          className="flex min-h-[32px] cursor-grab touch-none select-none items-center justify-center pt-2.5 pb-1 active:cursor-grabbing sm:hidden"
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
          className="flex touch-none select-none items-center justify-between gap-2 border-b border-[var(--border-soft)] px-4 pt-1.5 pb-3.5 sm:touch-auto sm:px-6 sm:py-4"
        >
          <div className="min-w-0">
            <h2
              id="share-sheet-title"
              className="font-display text-base font-semibold text-[var(--text-primary)] sm:text-lg"
            >
              {t('share.title')}
            </h2>
            <p className="truncate text-xs text-[var(--text-secondary)]">
              {version.title || hymn.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-page-alt)]"
            aria-label={t('share.close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5 sm:p-6 sm:space-y-6">
          {/* Quick text & link copy */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={handleCopyText}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-primary-soft)] hover:text-[var(--accent-primary)] sm:gap-2 sm:px-4 sm:text-sm"
            >
              {copiedText ? <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" /> : <Copy className="h-4 w-4 shrink-0" />}
              <span className="truncate">{copiedText ? t('share.copiedLyrics') : t('share.copyLyrics')}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-primary-soft)] hover:text-[var(--accent-primary)] sm:gap-2 sm:px-4 sm:text-sm"
            >
              {copiedLink ? <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" /> : <Share2 className="h-4 w-4 shrink-0" />}
              <span className="truncate">{copiedLink ? t('share.copiedLink') : t('share.copyLink')}</span>
            </button>
          </div>

          {/* Image Share Studio */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                <ImageIcon className="h-4 w-4" />
                {t('share.cardLabel')}
              </span>
              <button
                type="button"
                onClick={() => setFormatId(autoShareFormatFor(version))}
                className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                {t('share.autoFormat')}
              </button>
            </div>

            {/* Theme swatches */}
            <div className="grid grid-cols-1 gap-2 min-[320px]:grid-cols-2 sm:grid-cols-4">
              {SHARE_THEMES.map((theme) => {
                const active = themeId === theme.id;
                const ThemeIcon = THEME_ICON_MAP[theme.id] || Sun;
                const iconColor =
                  theme.id === 'cream' || theme.id === 'forest'
                    ? theme.accentLight
                    : theme.accent;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setThemeId(theme.id)}
                    className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ring-1 ring-black/10 dark:ring-white/15"
                      style={{backgroundColor: theme.background, color: iconColor}}
                      aria-hidden="true"
                    >
                      <ThemeIcon className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate">{theme.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Format selector */}
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {SHARE_FORMATS.map((fmt) => {
                const active = formatId === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFormatId(fmt.id)}
                    className={`min-h-[44px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-semibold text-[var(--text-inverse)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {fmt.id} · {fmt.label}
                  </button>
                );
              })}
            </div>

            {/* Canvas preview (strictly preserves aspect ratio without flex stretching) */}
            {(() => {
              const isExtraTall = canvasDims.height / canvasDims.width > 2.15;
              return (
                <div
                  className={`relative flex max-h-[46dvh] min-h-[200px] justify-center overflow-y-auto overflow-x-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] p-3 sm:max-h-[460px] sm:p-4 ${
                    isExtraTall ? 'items-start' : 'items-center'
                  }`}
                >
                  {rendering && (
                    <span
                      aria-live="polite"
                      className="pointer-events-none absolute right-3 top-3 z-10 rounded-lg bg-[var(--bg-sheet)]/90 px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] shadow-sm"
                    >
                      {t('share.rendering')}
                    </span>
                  )}
                  <canvas
                    ref={canvasRef}
                    className={`block shrink-0 rounded-xl shadow-md transition-opacity ${
                      isExtraTall
                        ? 'h-auto w-full max-w-[300px] sm:max-w-[340px]'
                        : 'h-auto w-auto max-w-full max-h-[calc(46dvh-1.5rem)] sm:max-h-[428px]'
                    } ${rendering ? 'opacity-60' : 'opacity-100'}`}
                    style={{
                      aspectRatio: `${canvasDims.width} / ${canvasDims.height}`,
                    }}
                  />
                </div>
              );
            })()}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-soft)] px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:gap-3 sm:px-6 sm:py-4">
          <button
            type="button"
            disabled={rendering}
            onClick={handleDownloadImage}
            className="flex min-h-[46px] min-w-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)] disabled:opacity-50 sm:gap-2 sm:px-4 sm:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('share.download')}</span>
          </button>
          <button
            type="button"
            disabled={rendering}
            onClick={handleNativeShareImage}
            className="flex min-h-[46px] min-w-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-2.5 text-xs font-semibold text-[var(--text-inverse)] transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 sm:gap-2 sm:px-4 sm:text-sm"
          >
            <Share2 className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('share.shareButton')}</span>
          </button>
        </div>
        </div>
      </div>
    </ModalPortal>
  );
}
