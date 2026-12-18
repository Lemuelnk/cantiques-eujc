import {
  CloudCheck,
  Download,
  Headphones,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {canonicalLanguageLabel} from '../core/text';
import type {AudioTrack} from '../core/types';
import {useApp} from '../services/AppContext';
import {type AudioTrackContextInfo, useAudio} from '../services/AudioContext';
import {
  formatDurationSec,
  getAudioTrackKey,
  hasAudioCacheSupport,
  resolveAudioVariantI18nKey,
} from '../services/audioService';
import {Link, useRouter} from './router';

function formatSpeedLabel(speed: number): string {
  if (speed < 0.95) return '0.85×';
  if (speed > 1.15) return '1.25×';
  return '1×';
}

export function HymnAudioPlayerCard({
  tracks,
  trackContext,
}: {
  tracks: AudioTrack[];
  trackContext: AudioTrackContextInfo;
}) {
  const {t, showToast} = useApp();
  const {
    currentTrack,
    trackContext: activeCtx,
    isPlaying,
    isBuffering,
    positionSec,
    durationSec,
    playbackSpeed,
    errorMessage,
    offlineTrackIds,
    downloadingProgress,
    playTrack,
    togglePlayPause,
    seekTo,
    skipToNext,
    skipToPrevious,
    cyclePlaybackSpeed,
    downloadTrackOffline,
    removeOfflineTrack,
  } = useAudio();

  const [selectedIdx, setSelectedIdx] = useState<number>(() => {
    if (currentTrack && activeCtx?.hymnId === trackContext.hymnId) {
      const activeKey = getAudioTrackKey(currentTrack);
      const found = tracks.findIndex((trk) => getAudioTrackKey(trk) === activeKey);
      if (found >= 0) return found;
    }
    return 0;
  });

  useEffect(() => {
    if (!currentTrack || activeCtx?.hymnId !== trackContext.hymnId) {
      setSelectedIdx(0);
      return;
    }
    const activeKey = getAudioTrackKey(currentTrack);
    const found = tracks.findIndex((trk) => getAudioTrackKey(trk) === activeKey);
    if (found >= 0) {
      setSelectedIdx(found);
    }
  }, [currentTrack, activeCtx?.hymnId, trackContext.hymnId, tracks]);

  const displayedTrack = tracks[selectedIdx] || tracks[0];
  const [draggingValue, setDraggingValue] = useState<number | null>(null);

  if (!displayedTrack) return null;

  const displayedKey = getAudioTrackKey(displayedTrack);
  const isThisTrackLoaded =
    Boolean(currentTrack) &&
    getAudioTrackKey(currentTrack!) === displayedKey &&
    activeCtx?.hymnId === trackContext.hymnId;
  const isPlayingThis = isThisTrackLoaded && isPlaying;
  const isBufferingThis = isThisTrackLoaded && isBuffering;

  const isOffline = offlineTrackIds.has(displayedKey);
  const downloadFraction = downloadingProgress[displayedKey];
  const isDownloading = typeof downloadFraction === 'number';
  const cacheSupported = hasAudioCacheSupport();

  const effectiveDuration =
    isThisTrackLoaded && durationSec > 0
      ? durationSec
      : displayedTrack.duration_sec && displayedTrack.duration_sec > 0
        ? displayedTrack.duration_sec
        : 0;
  const effectivePosition = isThisTrackLoaded ? positionSec : 0;
  const sliderVal =
    draggingValue !== null ? draggingValue : effectiveDuration > 0 ? effectivePosition : 0;

  const primaryTitle = displayedTrack.title?.trim() || trackContext.hymnTitle;
  const langLabel = canonicalLanguageLabel(
    displayedTrack.language_code || trackContext.languageCode,
    trackContext.languageLabel || undefined,
  );
  const variantLabel = t(resolveAudioVariantI18nKey(displayedTrack.variant));
  const metaLine = [langLabel, variantLabel].filter(Boolean).join(' · ');
  const credits = [displayedTrack.attribution?.trim(), displayedTrack.license?.trim()]
    .filter(Boolean)
    .join(' · ');

  const tracksCountLabel =
    tracks.length === 1
      ? t('audio.tracksCountSingular', {count: tracks.length})
      : t('audio.tracksCount', {count: tracks.length});

  const handleToggleOffline = async () => {
    if (isDownloading) return;
    if (isOffline) {
      await removeOfflineTrack(displayedTrack);
      showToast(t('audio.removedOfflineToast'), 'info');
    } else {
      const ok = await downloadTrackOffline(displayedTrack);
      showToast(
        ok ? t('audio.downloadedToast') : t('audio.downloadErrorToast'),
        ok ? 'success' : 'error',
      );
    }
  };

  return (
    <section
      aria-label={t('audio.sectionTitle')}
      className={`my-5 rounded-2xl border bg-[var(--bg-page-alt)] p-3 transition-colors sm:p-4 ${
        isPlayingThis ? 'border-[var(--accent-teal)]/50' : 'border-[var(--border-soft)]'
      }`}
    >
      {/* Header row: clean unboxed typography */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-[var(--accent-teal)]">
          <Headphones className="h-4 w-4 shrink-0" />
          <span className="truncate text-xs font-semibold tracking-wide">
            {t('audio.sectionTitle')}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs sm:gap-3">
          {isOffline && (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-teal)]">
              <CloudCheck className="h-3.5 w-3.5 shrink-0" />
              <span>{t('audio.offlineAvailable')}</span>
            </span>
          )}

          {isThisTrackLoaded ? (
            <button
              type="button"
              onClick={cyclePlaybackSpeed}
              aria-label={`Vitesse de lecture ${formatSpeedLabel(playbackSpeed)}`}
              className="inline-flex min-h-[36px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold tabular-nums text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              {formatSpeedLabel(playbackSpeed)}
            </button>
          ) : (
            tracks.length > 1 && (
              <span className="text-xs font-medium tabular-nums text-[var(--text-tertiary)]">
                {tracksCountLabel}
              </span>
            )
          )}
        </div>
      </div>

      {/* Interactive variant tabs when >= 2 tracks */}
      {tracks.length > 1 && (
        <div
          className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto pb-0.5"
          role="group"
          aria-label={tracksCountLabel}
        >
          {tracks.map((track, idx) => {
            const active = idx === selectedIdx;
            const vLabel = t(resolveAudioVariantI18nKey(track.variant));
            const customTitle = track.title?.trim();
            const label =
              customTitle && customTitle.toLowerCase() !== vLabel.toLowerCase()
                ? `${vLabel} · ${customTitle}`
                : vLabel;
            const durText =
              track.duration_sec && track.duration_sec > 0
                ? ` (${formatDurationSec(track.duration_sec)})`
                : '';
            const trackOffline = offlineTrackIds.has(getAudioTrackKey(track));

            return (
              <button
                key={getAudioTrackKey(track)}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedIdx(idx);
                  if (activeCtx?.hymnId === trackContext.hymnId && isPlaying) {
                    void playTrack(track, tracks, trackContext);
                  }
                }}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-inverse)]'
                    : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {trackOffline && (
                  <CloudCheck
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? 'text-[var(--text-inverse)]' : 'text-[var(--accent-teal)]'
                    }`}
                  />
                )}
                <span>
                  {label}
                  {durText}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => {
            if (isThisTrackLoaded) {
              void togglePlayPause();
            } else {
              void playTrack(displayedTrack, tracks, trackContext);
            }
          }}
          aria-label={t(isPlayingThis ? 'audio.pause' : 'audio.play')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--text-inverse)] shadow-sm transition hover:bg-[var(--accent-primary-hover)] active:scale-95 sm:h-12 sm:w-12"
        >
          {isBufferingThis && !isPlayingThis ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : isPlayingThis ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{primaryTitle}</p>
          <p className="truncate text-xs text-[var(--text-secondary)]">
            {isBufferingThis && !isPlayingThis ? t('audio.loading') : metaLine}
          </p>

          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={effectiveDuration > 0 ? effectiveDuration : 1}
              step={0.5}
              value={Math.min(sliderVal, effectiveDuration > 0 ? effectiveDuration : 1)}
              disabled={!isThisTrackLoaded || effectiveDuration <= 0}
              onChange={(e) => setDraggingValue(Number(e.target.value))}
              onMouseUp={() => {
                if (draggingValue !== null) {
                  seekTo(draggingValue);
                  setDraggingValue(null);
                }
              }}
              onTouchEnd={() => {
                if (draggingValue !== null) {
                  seekTo(draggingValue);
                  setDraggingValue(null);
                }
              }}
              onKeyUp={(e) => {
                if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') {
                  seekTo(Number((e.target as HTMLInputElement).value));
                  setDraggingValue(null);
                }
              }}
              aria-label={`Position de lecture · ${primaryTitle}`}
              aria-valuetext={
                effectiveDuration > 0
                  ? `${formatDurationSec(sliderVal)} sur ${formatDurationSec(effectiveDuration)}`
                  : formatDurationSec(sliderVal)
              }
              className="h-2 w-full cursor-pointer accent-[var(--accent-primary)] disabled:cursor-default disabled:opacity-40"
            />
          </div>

          <div className="mt-0.5 flex items-center justify-between text-[11px] font-medium tabular-nums text-[var(--text-tertiary)]">
            <span>{formatDurationSec(sliderVal)}</span>
            <span>{effectiveDuration > 0 ? formatDurationSec(effectiveDuration) : '--:--'}</span>
          </div>
        </div>

        {cacheSupported && (
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => void handleToggleOffline()}
            aria-label={
              isDownloading
                ? t('audio.downloading')
                : t(isOffline ? 'audio.removeOffline' : 'audio.downloadOffline')
            }
            title={
              isDownloading
                ? t('audio.downloading')
                : t(isOffline ? 'audio.removeOffline' : 'audio.downloadOffline')
            }
            className={`flex min-h-[44px] min-w-[44px] shrink-0 flex-col items-center justify-center rounded-xl transition hover:bg-[var(--bg-elevated)] sm:min-h-[48px] sm:min-w-[48px] ${
              isOffline ? 'text-[var(--accent-teal)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            {isDownloading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-primary)]" />
                {downloadFraction >= 0 && (
                  <span className="mt-0.5 text-[10px] font-semibold tabular-nums text-[var(--accent-primary)]">
                    {Math.round(downloadFraction * 100)}%
                  </span>
                )}
              </>
            ) : isOffline ? (
              <CloudCheck className="h-5 w-5" />
            ) : (
              <Download className="h-5 w-5" />
            )}
          </button>
        )}
      </div>

      {/* Multi-track prev / next row when active */}
      {tracks.length > 1 && isThisTrackLoaded && (
        <div className="mt-2 flex items-center justify-between border-t border-[var(--border-soft)] pt-2">
          <button
            type="button"
            onClick={() => void skipToPrevious()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] whitespace-nowrap"
          >
            <SkipBack className="h-4 w-4 shrink-0" />
            <span>{t('hymn.prev')}</span>
          </button>
          <button
            type="button"
            onClick={() => void skipToNext()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] whitespace-nowrap"
          >
            <span>{t('hymn.next')}</span>
            <SkipForward className="h-4 w-4 shrink-0" />
          </button>
        </div>
      )}

      {credits && (
        <p className="mt-2 text-[11px] leading-snug text-[var(--text-tertiary)]">{credits}</p>
      )}

      {isThisTrackLoaded && errorMessage && (
        <p role="alert" className="mt-2 text-xs font-medium text-[#B4303A] dark:text-[#FF8A93]">
          {t('audio.playbackErrorToast')}
        </p>
      )}
    </section>
  );
}

export function MiniAudioPlayerBar() {
  const {pathname} = useRouter();
  const {t} = useApp();
  const {
    currentTrack,
    trackContext,
    isPlaying,
    isBuffering,
    positionSec,
    durationSec,
    togglePlayPause,
    stopPlayback,
  } = useAudio();

  const sameHymnPath = useMemo(() => {
    if (!trackContext) return false;
    const expected = `/cantique/${encodeURIComponent(trackContext.categoryId)}/${encodeURIComponent(trackContext.routeKey)}`;
    return pathname === expected;
  }, [pathname, trackContext]);

  // Avoid duplicate player chrome and keep sticky height < 15% on mobile when already reading that hymn
  if (!currentTrack || !trackContext || sameHymnPath) {
    return null;
  }

  const progressPct =
    durationSec > 0 ? Math.min(100, Math.max(0, (positionSec / durationSec) * 100)) : 0;

  const primaryTitle = currentTrack.title?.trim() || trackContext.hymnTitle;
  const langLabel = canonicalLanguageLabel(
    currentTrack.language_code || trackContext.languageCode,
    trackContext.languageLabel || undefined,
  );
  const timeStr =
    durationSec > 0
      ? `${formatDurationSec(positionSec)} / ${formatDurationSec(durationSec)}`
      : formatDurationSec(positionSec);
  const sub = [
    trackContext.hymnTitle !== primaryTitle ? trackContext.hymnTitle : null,
    langLabel || null,
    timeStr,
  ]
    .filter(Boolean)
    .join(' · ');

  const targetHref = `/cantique/${encodeURIComponent(trackContext.categoryId)}/${encodeURIComponent(
    trackContext.routeKey,
  )}${
    trackContext.languageCode ? `?lang=${encodeURIComponent(trackContext.languageCode)}` : ''
  }`;
  const isHymnRoute = pathname.startsWith('/cantique/');
  return (
    <aside
      aria-label={t('audio.nowPlaying')}
      className={`chrome-mini-player ${
        isHymnRoute ? 'chrome-mini-player-hymn lg:bottom-0' : 'chrome-mini-player-nav md:bottom-0'
      } no-print fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom))] left-0 right-0 z-40 border-t border-[var(--border-soft)] bg-[var(--bg-elevated)]/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(16,23,38,0.08)] px-safe`}
    >
      <div className="h-[2px] w-full bg-[var(--bg-page-alt)]">
        <div
          className="h-full bg-[var(--accent-primary)] transition-[width] duration-150"
          style={{width: `${progressPct}%`}}
        />
      </div>

      <div className="chrome-mini-player-inner mx-auto flex h-13 max-w-7xl items-center gap-2.5 px-3 sm:px-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
        <Link
          to={targetHref}
          aria-label={t('audio.openHymn')}
          className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 pr-2 transition hover:bg-[var(--bg-page-alt)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]">
            {isPlaying ? <Volume2 className="h-4 w-4" /> : <Headphones className="h-4 w-4" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
              {primaryTitle}
            </span>
            <span className="block truncate text-[11px] tabular-nums text-[var(--text-secondary)]">
              {sub}
            </span>
          </span>
        </Link>

        <button
          type="button"
          onClick={() => void togglePlayPause()}
          aria-label={t(isPlaying ? 'audio.pause' : 'audio.play')}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--accent-primary)] transition hover:bg-[var(--bg-page-alt)]"
        >
          {isBuffering && !isPlaying ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="h-5 w-5 fill-current" />
          )}
        </button>

        <button
          type="button"
          onClick={stopPlayback}
          aria-label={t('audio.stop')}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--text-tertiary)] transition hover:bg-[var(--bg-page-alt)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
