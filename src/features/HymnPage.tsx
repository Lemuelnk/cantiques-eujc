import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Flag,
  Headphones,
  Heart,
  Share2,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import {lazy, Suspense, useEffect, useMemo, useState} from 'react';
import {CANONICAL_SITE_ORIGIN, syncRouteSeoMetadata} from '../core/seo';
import {canonicalLanguageCode, canonicalLanguageLabel, computeRouteKey} from '../core/text';
import type {CanonicalCorpus, CanonicalLanguageCode, Hymn} from '../core/types';
import {useApp} from '../services/AppContext';
import {useAudio} from '../services/AudioContext';
import {
  getAllPlayableTracksForHymn,
  getOtherAudioVersions,
  getTracksForHymnVersion,
} from '../services/audioService';
import {findHymnInCorpus, loadCorpusByCategory} from '../services/catalogService';
import {useWakeLock} from '../services/pwaHooks';
import {HymnAudioPlayerCard} from '../ui/AudioPlayerComponents';
import {ReaderPreferencesPanel} from '../ui/ReaderPreferencesPanel';
import {ReaderSettingsSheet} from '../ui/ReaderSettingsSheet';
import {Link, useRouter} from '../ui/router';

const ShareSheetModal = lazy(() =>
  import('../ui/ShareSheetModal').then((mod) => ({default: mod.ShareSheetModal})),
);

export function HymnPage({
  categoryId,
  routeKey,
}: {
  categoryId: string;
  routeKey: string;
}) {
  const {params, navigate} = useRouter();
  const {
    catalog,
    preferences,
    t,
    updatePreferences,
    isFavorite,
    toggleFavorite,
    recordRecent,
    showToast,
  } = useApp();
  const {syncOfflineStateForTracks} = useAudio();

  const [corpus, setCorpus] = useState<CanonicalCorpus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [versionIndex, setVersionIndex] = useState(0);
  const [preferredLangCode, setPreferredLangCode] = useState<CanonicalLanguageCode | null>(() => {
    const langParam = params.get('lang');
    return langParam ? canonicalLanguageCode(langParam) : null;
  });
  const [showSettings, setShowSettings] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [railComfortOpen, setRailComfortOpen] = useState(true);

  useEffect(() => {
    const langParam = params.get('lang');
    if (langParam) {
      setPreferredLangCode(canonicalLanguageCode(langParam));
    }
  }, [params]);

  const wakeLock = useWakeLock(preferences.keepScreenOn);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setVersionIndex(0);

    loadCorpusByCategory(categoryId)
      .then((data) => {
        if (!active) return;
        setCorpus(data);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || 'Cantique introuvable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [categoryId]);

  const match = useMemo(() => {
    if (!corpus) return null;
    return findHymnInCorpus(corpus, routeKey);
  }, [corpus, routeKey]);

  const redirectTarget = match?.redirect || null;
  useEffect(() => {
    if (!redirectTarget?.categoryId || !redirectTarget?.hymnId) return;
    navigate(
      `/cantique/${encodeURIComponent(redirectTarget.categoryId)}/${encodeURIComponent(redirectTarget.hymnId)}`,
      {replace: true},
    );
  }, [redirectTarget, navigate]);

  const hymn: Hymn | null = match?.hymn || null;
  const hymns = corpus?.hymns || [];
  const currentIdx = match?.index ?? -1;
  const prevHymn = currentIdx > 0 ? hymns[currentIdx - 1] : null;
  const nextHymn = currentIdx >= 0 && currentIdx < hymns.length - 1 ? hymns[currentIdx + 1] : null;

  const hymnId = hymn?.id || null;
  useEffect(() => {
    if (!hymnId) return;
    recordRecent(hymnId, categoryId);
  }, [hymnId, categoryId, recordRecent]);

  useEffect(() => {
    if (!hymn) return;
    if (preferredLangCode) {
      const matchedIdx = (hymn.versions || []).findIndex(
        (v) => canonicalLanguageCode(v.language?.code) === preferredLangCode,
      );
      setVersionIndex(matchedIdx >= 0 ? matchedIdx : 0);
    } else {
      setVersionIndex(0);
    }
  }, [hymn, preferredLangCode]);

  const categoryMeta = useMemo(
    () => catalog?.categories.find((c) => c.id === categoryId),
    [catalog, categoryId],
  );

  const categoryLabel =
    categoryMeta?.title || corpus?.taxonomy?.category_label || categoryId;

  const activeVersion =
    hymn?.versions?.[versionIndex] || hymn?.versions?.[0] || null;

  const versionAudioTracks = useMemo(
    () => getTracksForHymnVersion(hymn, activeVersion),
    [hymn, activeVersion],
  );
  const allPlayableHymnTracks = useMemo(() => getAllPlayableTracksForHymn(hymn), [hymn]);
  const otherAudioVersions = useMemo(
    () => getOtherAudioVersions(hymn, activeVersion),
    [hymn, activeVersion],
  );

  useEffect(() => {
    if (allPlayableHymnTracks.length > 0) {
      void syncOfflineStateForTracks(allPlayableHymnTracks);
    }
  }, [allPlayableHymnTracks, syncOfflineStateForTracks]);

  const resolvedRouteKey = match?.routeKey || routeKey;
  useEffect(() => {
    if (!activeVersion || !hymn) return;
    const title = activeVersion.title || hymn.title;
    const num = activeVersion.source?.number;
    const prefix = num != null && String(num).trim() !== '' ? `N° ${String(num).trim()} · ` : '';
    const langLabel = canonicalLanguageLabel(
      activeVersion.language?.code,
      activeVersion.language?.label,
    );
    const firstLine =
      activeVersion.content?.find((b) => Array.isArray(b.lines) && b.lines.length > 0)?.lines?.[0] ||
      '';
    const canonicalPath = `/cantique/${encodeURIComponent(categoryId)}/${encodeURIComponent(resolvedRouteKey)}`;

    syncRouteSeoMetadata({
      title: `${title} - Cantiques EUJC`,
      description: `${prefix}${title} (${langLabel} · ${categoryLabel})${firstLine ? ` : ${firstLine}` : ''}`,
      canonicalPath,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'MusicComposition',
        name: title,
        inLanguage: canonicalLanguageCode(activeVersion.language?.code),
        url: `${CANONICAL_SITE_ORIGIN}${canonicalPath}`,
        isPartOf: {
          '@type': 'CollectionPage',
          name: categoryLabel,
          url: `${CANONICAL_SITE_ORIGIN}/categorie/${encodeURIComponent(categoryId)}`,
        },
      },
    });
  }, [activeVersion, hymn, categoryId, categoryLabel, resolvedRouteKey]);

  // Desktop ArrowLeft / ArrowRight quick navigation when no sheet is open
  useEffect(() => {
    if (showSettings || showShare) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft' && prevHymn) {
        e.preventDefault();
        const rk = computeRouteKey(prevHymn, hymns);
        navigate(`/cantique/${encodeURIComponent(categoryId)}/${encodeURIComponent(rk)}`, {
          replace: true,
        });
      } else if (e.key === 'ArrowRight' && nextHymn) {
        e.preventDefault();
        const rk = computeRouteKey(nextHymn, hymns);
        navigate(`/cantique/${encodeURIComponent(categoryId)}/${encodeURIComponent(rk)}`, {
          replace: true,
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSettings, showShare, prevHymn, nextHymn, hymns, categoryId, navigate]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-sm text-[var(--text-secondary)]">
        {t('hymn.loading')}
      </div>
    );
  }

  if (error || !hymn || !activeVersion) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-4">
        <p className="font-display text-xl font-semibold text-[var(--text-primary)]">
          {error || t('hymn.notFound')}
        </p>
        <div className="flex justify-center gap-3">
          <Link
            to={`/categorie/${encodeURIComponent(categoryId)}`}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--text-inverse)]"
          >
            {t('hymn.viewCategory')}
          </Link>
          <Link
            to="/recherche"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--text-primary)]"
          >
            {t('nav.search')}
          </Link>
        </div>
      </div>
    );
  }

  const fav = isFavorite(hymn.id);
  const sourceNum = activeVersion.source?.number;
  const languageLabel = canonicalLanguageLabel(
    activeVersion.language?.code,
    activeVersion.language?.label,
  );
  const displayTitle = activeVersion.title || hymn.title;

  let verseCounter = 0;

  return (
    <div className="mx-auto max-w-3xl px-3 py-4 sm:px-6 sm:py-6 lg:max-w-7xl 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      {/* Compact Reading Action Bar */}
      <div className="no-print mb-4 flex items-center justify-between gap-2 border-b border-[var(--border-soft)] pb-2.5 sm:mb-6 sm:pb-3">
        <Link
          to={`/categorie/${encodeURIComponent(categoryId)}`}
          aria-label={t('hymn.openCategoryAria', {category: categoryMeta?.title || categoryLabel})}
          className="inline-flex min-h-[44px] min-w-0 items-center gap-2 rounded-xl px-2 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-page-alt)] hover:text-[var(--text-primary)] sm:px-2.5"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span className="truncate">{categoryMeta?.shortLabel || t('hymn.categoryFallback')}</span>
        </Link>

        <div className="flex shrink-0 items-center gap-1 lg:hidden">
          {wakeLock.supported && (
            <button
              type="button"
              aria-pressed={preferences.keepScreenOn}
              onClick={() => {
                const next = !preferences.keepScreenOn;
                updatePreferences({keepScreenOn: next});
                showToast(
                  next ? t('hymn.wakeLockOnToast') : t('hymn.wakeLockOffToast'),
                  'info',
                );
              }}
              aria-label={t('hymn.keepScreenOn')}
              title={t('hymn.keepScreenOn')}
              className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition ${
                preferences.keepScreenOn
                  ? 'bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-page-alt)]'
              }`}
            >
              <Smartphone className="h-5 w-5 shrink-0" />
              <span className="hidden sm:inline">
                {preferences.keepScreenOn ? t('hymn.screenActive') : t('hymn.screenAuto')}
              </span>
            </button>
          )}

          {/* On narrow phones (< sm), Favori / Partager / Confort live in the docked bottom worship bar */}
          <button
            type="button"
            aria-pressed={fav}
            onClick={() => {
              const added = toggleFavorite(hymn.id, categoryId);
              showToast(added ? t('hymn.favAddedToast') : t('hymn.favRemovedToast'), added ? 'success' : 'info');
            }}
            aria-label={fav ? t('hymn.favRemove') : t('hymn.favAdd')}
            title={fav ? t('hymn.favRemove') : t('hymn.favAdd')}
            className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-[var(--bg-page-alt)] sm:flex"
          >
            <Heart
              className={`h-5 w-5 ${
                fav ? 'fill-[var(--accent-brass)] text-[var(--accent-brass)]' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setShowShare(true)}
            aria-label={t('hymn.share')}
            title={t('hymn.share')}
            className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-[var(--bg-page-alt)] sm:flex"
          >
            <Share2 className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            aria-label={t('prefs.sheetTitle')}
            title={t('prefs.sheetTitle')}
            className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-[var(--bg-page-alt)] sm:flex"
          >
            <SlidersHorizontal className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="fold-split-2col lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="min-w-0 lg:col-span-8">
          {/* Editorial Reading Canvas */}
          <article className="mx-auto max-w-2xl rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-6 shadow-[var(--shadow-card)] sm:px-10 sm:py-10">
        <header className="space-y-3 border-b border-[var(--border-soft)] pb-6">
          {sourceNum != null && String(sourceNum).trim() !== '' && (
            <p className="text-xs font-bold uppercase tracking-[0.16em] tabular-nums text-[var(--accent-primary)]">
              N° {String(sourceNum).trim()}
            </p>
          )}
          <h1 className="font-display text-balance text-2xl font-bold leading-tight text-[var(--text-primary)] sm:text-3xl">
            {displayTitle}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {languageLabel} · {categoryLabel}
          </p>

          {hymn.versions.length > 1 && (
            <div className="flex flex-wrap gap-2 pt-2" role="group" aria-label={t('hymn.versionsAria')}>
              {hymn.versions.map((ver, idx) => {
                const active = idx === versionIndex;
                const label = canonicalLanguageLabel(ver.language?.code, ver.language?.label);
                return (
                  <button
                    key={ver.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setVersionIndex(idx);
                      setPreferredLangCode(canonicalLanguageCode(ver.language?.code));
                    }}
                    className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-inverse)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {versionAudioTracks.length > 0 ? (
          <HymnAudioPlayerCard
            tracks={versionAudioTracks}
            trackContext={{
              hymnId: hymn.id,
              hymnTitle: displayTitle,
              hymnNumber: sourceNum != null ? String(sourceNum).trim() : null,
              categoryId,
              routeKey: resolvedRouteKey,
              versionId: activeVersion.id,
              languageCode: canonicalLanguageCode(activeVersion.language?.code),
              languageLabel,
            }}
          />
        ) : (
          otherAudioVersions.length > 0 && (
            <div className="my-5 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] px-3.5 py-2.5">
              <Headphones className="h-4 w-4 shrink-0 text-[var(--accent-teal)]" />
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t('audio.otherVersionHint')}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {otherAudioVersions.map(({index, version}) => (
                  <button
                    key={version.id}
                    type="button"
                    onClick={() => {
                      setVersionIndex(index);
                      setPreferredLangCode(canonicalLanguageCode(version.language?.code));
                    }}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent-teal-soft)] px-3 text-xs font-semibold text-[var(--accent-teal)] transition hover:opacity-85 whitespace-nowrap"
                  >
                    {canonicalLanguageLabel(version.language?.code, version.language?.label)}
                  </button>
                ))}
              </div>
            </div>
          )
        )}

        {/* Lyrics Blocks */}
        <div
          className="font-reader mt-6 space-y-6 break-words text-[var(--text-primary)] sm:mt-7"
          style={{
            fontSize: 'calc(17px * var(--reader-scale))',
            lineHeight: 1.68,
          }}
        >
          {(activeVersion.content || []).map((block) => {
            const lines = (block.lines || []).filter((l) => String(l ?? '').trim().length > 0);
            if (lines.length === 0) return null;

            if (block.type === 'refrain') {
              return (
                <section
                  key={block.id}
                  className="rounded-2xl border border-[var(--accent-brass)]/25 bg-[var(--accent-brass-soft)] px-4 py-3.5 sm:px-5 sm:py-4"
                >
                  <p className="mb-1.5 font-sans text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent-brass)]">
                    {t('hymn.refrain')}
                  </p>
                  <div className="space-y-1 font-medium text-[var(--text-primary)]">
                    {lines.map((line, idx) => (
                      <p key={idx}>{line}</p>
                    ))}
                  </div>
                </section>
              );
            }

            if (block.type === 'comment') {
              return (
                <aside
                  key={block.id}
                  className="rounded-xl bg-[var(--bg-page-alt)] px-4 py-3 text-[0.92em] italic text-[var(--text-secondary)]"
                >
                  <p className="mb-1 not-italic font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-tertiary)]">
                    {t('hymn.note')}
                  </p>
                  <div className="space-y-1">
                    {lines.map((line, idx) => (
                      <p key={idx}>{line}</p>
                    ))}
                  </div>
                </aside>
              );
            }

            verseCounter++;
            const numLabel =
              block.number != null && String(block.number).trim()
                ? String(block.number).trim()
                : String(verseCounter);

            return (
              <section key={block.id} className="flex items-baseline gap-2.5 sm:gap-4">
                <span className="w-5 shrink-0 select-none text-right font-sans text-sm font-bold tabular-nums text-[var(--accent-primary)] sm:w-6">
                  {numLabel}.
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  {lines.map((line, idx) => (
                    <p key={idx}>{line}</p>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* Report CTA */}
        <footer className="no-print mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-soft)] pt-6 text-xs text-[var(--text-tertiary)]">
          <span>{t('hymn.reportPrompt')}</span>
          <Link
            to={`/signaler?scope=cantique&category=${encodeURIComponent(categoryId)}&hymn=${encodeURIComponent(hymn.id)}&version=${encodeURIComponent(activeVersion.id)}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--accent-primary-soft)]"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>{t('hymn.reportAction')}</span>
          </Link>
        </footer>
      </article>

      {/* Desktop Previous / Next Hymn Navigation (mobile uses fixed thumb bar below) */}
      {(prevHymn || nextHymn) && (
        <nav
          className="no-print mx-auto mt-6 hidden max-w-2xl grid-cols-2 gap-3 lg:grid"
          aria-label={`${t('hymn.prevAria')} / ${t('hymn.nextAria')}`}
        >
          {prevHymn ? (
            <button
              type="button"
              onClick={() => {
                const rk = computeRouteKey(prevHymn, hymns);
                navigate(`/cantique/${encodeURIComponent(categoryId)}/${encodeURIComponent(rk)}`, {
                  replace: true,
                });
              }}
              className="flex min-h-[56px] min-w-0 items-center gap-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-3 py-3 text-left transition hover:border-[var(--border-strong)] sm:gap-2.5 sm:px-4"
            >
              <ArrowLeft className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium text-[var(--text-tertiary)]">{t('hymn.prev')}</p>
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {prevHymn.versions?.[0]?.title || prevHymn.title}
                </p>
              </div>
            </button>
          ) : (
            <div />
          )}

          {nextHymn ? (
            <button
              type="button"
              onClick={() => {
                const rk = computeRouteKey(nextHymn, hymns);
                navigate(`/cantique/${encodeURIComponent(categoryId)}/${encodeURIComponent(rk)}`, {
                  replace: true,
                });
              }}
              className="flex min-h-[56px] min-w-0 items-center justify-end gap-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-3 py-3 text-right transition hover:border-[var(--border-strong)] sm:gap-2.5 sm:px-4"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium text-[var(--text-tertiary)]">{t('hymn.next')}</p>
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {nextHymn.versions?.[0]?.title || nextHymn.title}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            </button>
          ) : (
            <div />
          )}
        </nav>
      )}
        </div>

        {/* Desktop Sticky Reading Rail */}
        <aside className="fold-rail-pane no-print hidden lg:col-span-4 lg:sticky lg:top-22 lg:flex lg:flex-col lg:gap-4">
          <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
              {t('hymn.desktopRailActions')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={fav}
                onClick={() => {
                  const added = toggleFavorite(hymn.id, categoryId);
                  showToast(
                    added ? t('hymn.favAddedToast') : t('hymn.favRemovedToast'),
                    added ? 'success' : 'info',
                  );
                }}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition whitespace-nowrap ${
                  fav
                    ? 'border-[var(--accent-brass)]/40 bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                    : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <Heart className={`h-4 w-4 shrink-0 ${fav ? 'fill-current' : ''}`} />
                <span>{fav ? t('hymn.favorite') : t('hymn.favAdd')}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowShare(true)}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] whitespace-nowrap"
              >
                <Share2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <span>{t('hymn.share')}</span>
              </button>

              {wakeLock.supported && (
                <button
                  type="button"
                  aria-pressed={preferences.keepScreenOn}
                  onClick={() => {
                    const next = !preferences.keepScreenOn;
                    updatePreferences({keepScreenOn: next});
                    showToast(
                      next ? t('hymn.wakeLockOnToast') : t('hymn.wakeLockOffToast'),
                      'info',
                    );
                  }}
                  className={`col-span-2 flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition ${
                    preferences.keepScreenOn
                      ? 'border-[var(--accent-brass)]/40 bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                      : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>
                    {preferences.keepScreenOn ? t('hymn.screenActive') : t('hymn.keepScreenOn')}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] space-y-4">
            <button
              type="button"
              aria-expanded={railComfortOpen}
              onClick={() => setRailComfortOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>{t('prefs.sheetTitle')}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-tertiary)]">
                <span>{railComfortOpen ? t('hymn.comfortCollapse') : t('hymn.comfortExpand')}</span>
                {railComfortOpen ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </span>
            </button>

            {railComfortOpen && (
              <ReaderPreferencesPanel wakeLockSwitchId="rail-wake-lock-switch" />
            )}
          </div>

          <p className="px-2 text-center text-[11px] text-[var(--text-tertiary)]">
            {t('hymn.keyboardHint')}
          </p>
        </aside>
      </div>

      {/* Mobile Docked Thumb-Zone Worship Bar */}
      <nav
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-soft)] bg-[var(--bg-translucent)] backdrop-blur-md px-safe lg:hidden"
        aria-label={t('nav.mobileAria')}
      >
        <div className="chrome-bottom-bar fold-worship-bar mx-auto grid h-14 max-w-lg grid-cols-5 items-center pb-safe md:max-w-2xl">
          <button
            type="button"
            disabled={!prevHymn}
            onClick={() => {
              if (!prevHymn) return;
              const rk = computeRouteKey(prevHymn, hymns);
              navigate(`/cantique/${encodeURIComponent(categoryId)}/${encodeURIComponent(rk)}`, {
                replace: true,
              });
            }}
            aria-label={t('hymn.prevAria')}
            className="flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[var(--text-secondary)] disabled:opacity-30"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" />
            <span className="chrome-bottom-label max-w-full truncate text-[9px] font-medium leading-none min-[340px]:text-[10px]">
              {t('hymn.prev')}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={fav}
            onClick={() => {
              const added = toggleFavorite(hymn.id, categoryId);
              showToast(added ? t('hymn.favAddedToast') : t('hymn.favRemovedToast'), added ? 'success' : 'info');
            }}
            aria-label={fav ? t('hymn.favRemove') : t('hymn.favAdd')}
            className={`flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 ${
              fav ? 'text-[var(--accent-brass)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Heart className={`h-5 w-5 shrink-0 ${fav ? 'fill-[var(--accent-brass)]' : ''}`} />
            <span className="chrome-bottom-label max-w-full truncate text-[9px] font-medium leading-none min-[340px]:text-[10px]">
              {t('hymn.favorite')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowShare(true)}
            aria-label={t('hymn.share')}
            className="flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[var(--text-secondary)]"
          >
            <Share2 className="h-5 w-5 shrink-0" />
            <span className="chrome-bottom-label max-w-full truncate text-[9px] font-medium leading-none min-[340px]:text-[10px]">
              {t('hymn.share')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            aria-label={t('prefs.sheetTitle')}
            className="flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[var(--text-secondary)]"
          >
            <SlidersHorizontal className="h-5 w-5 shrink-0" />
            <span className="chrome-bottom-label max-w-full truncate text-[9px] font-medium leading-none min-[340px]:text-[10px]">
              {t('hymn.comfort')}
            </span>
          </button>

          <button
            type="button"
            disabled={!nextHymn}
            onClick={() => {
              if (!nextHymn) return;
              const rk = computeRouteKey(nextHymn, hymns);
              navigate(`/cantique/${encodeURIComponent(categoryId)}/${encodeURIComponent(rk)}`, {
                replace: true,
              });
            }}
            aria-label={t('hymn.nextAria')}
            className="flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[var(--text-secondary)] disabled:opacity-30"
          >
            <ArrowRight className="h-5 w-5 shrink-0" />
            <span className="chrome-bottom-label max-w-full truncate text-[9px] font-medium leading-none min-[340px]:text-[10px]">
              {t('hymn.next')}
            </span>
          </button>
        </div>
      </nav>

      <ReaderSettingsSheet open={showSettings} onClose={() => setShowSettings(false)} />
      {showShare && (
        <Suspense fallback={null}>
          <ShareSheetModal
            open={showShare}
            onClose={() => setShowShare(false)}
            hymn={hymn}
            version={activeVersion}
            categoryLabel={categoryLabel}
          />
        </Suspense>
      )}
    </div>
  );
}
