import {ArrowLeft, ArrowRight, Flag, Headphones, Heart, Search, X} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {formatCount} from '../core/i18n';
import {type CategorySortMode, sortCategoryHymns} from '../core/search';
import {CANONICAL_SITE_ORIGIN, syncRouteSeoMetadata} from '../core/seo';
import {
  canonicalLanguageCode,
  canonicalLanguageLabel,
  computeAllRouteKeys,
  normalizeText,
} from '../core/text';
import type {CanonicalCorpus} from '../core/types';
import {useApp} from '../services/AppContext';
import {hymnHasPlayableAudio} from '../services/audioService';
import {loadCorpusByCategory} from '../services/catalogService';
import {HighlightText} from '../ui/HighlightText';
import {Link} from '../ui/router';

export function CategoryPage({categoryId}: {categoryId: string}) {
  const {catalog, favoriteIds, uiLanguage, t, toggleFavorite, showToast} = useApp();

  const [corpus, setCorpus] = useState<CanonicalCorpus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [sortBy, setSortBy] = useState<CategorySortMode>('source');

  const categoryMeta = useMemo(
    () => catalog?.categories.find((c) => c.id === categoryId),
    [catalog, categoryId],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    loadCorpusByCategory(categoryId)
      .then((data) => {
        if (!active) return;
        setCorpus(data);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || 'Impossible de charger cette catégorie.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categoryId]);

  const hymns = corpus?.hymns || [];

  const routeKeys = useMemo(() => computeAllRouteKeys(hymns), [hymns]);

  const filteredHymns = useMemo(() => {
    const sorted = sortCategoryHymns(hymns, sortBy, favoriteIds);
    const norm = normalizeText(filter.trim());
    const trimmed = filter.trim();
    const isNum = /^\d+$/.test(trimmed);

    if (!norm) return sorted;

    return sorted.filter((h) => {
      const primary = h.versions?.[0];
      const title = primary?.title || h.title || '';
      const num = primary?.source?.number != null ? String(primary.source.number) : '';
      if (normalizeText(title).includes(norm)) return true;
      if (isNum && num.startsWith(trimmed)) return true;
      return (h.versions || []).some((v) => {
        if (normalizeText(v.title || '').includes(norm)) return true;
        const vNum = v.source?.number != null ? String(v.source.number) : '';
        if (isNum && vNum.startsWith(trimmed)) return true;
        return (v.content || []).some((b) =>
          (b.lines || []).some((line) => normalizeText(line).includes(norm)),
        );
      });
    });
  }, [hymns, sortBy, favoriteIds, filter]);

  const title = categoryMeta?.label || corpus?.taxonomy?.category_label || categoryId;
  const displayTitle = categoryMeta?.title || corpus?.taxonomy?.category_label || title;

  useEffect(() => {
    const canonicalPath = `/categorie/${encodeURIComponent(categoryId)}`;
    const countLabel = hymns.length > 0 ? ` (${hymns.length} cantiques)` : '';
    syncRouteSeoMetadata({
      title: `${displayTitle} - Cantiques EUJC`,
      description: `${displayTitle}${countLabel} : Recueil numérique multilingue des cantiques de l’Église Universelle de Jésus-Christ.`,
      canonicalPath,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: displayTitle,
        url: `${CANONICAL_SITE_ORIGIN}${canonicalPath}`,
        isPartOf: {
          '@type': 'WebSite',
          name: 'Cantiques EUJC',
          url: `${CANONICAL_SITE_ORIGIN}/`,
        },
      },
    });
  }, [categoryId, displayTitle, hymns.length]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      {/* Header */}
      <div className="flex min-w-0 items-start gap-3">
        <Link
          to={`/bibliotheque?domain=${categoryMeta?.domain || 'lessons'}`}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          aria-label={t('category.backToLibrary')}
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {categoryMeta?.shortLabel || t('category.fallbackLabel')}
          </p>
          <h1 className="font-display text-balance text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            {displayTitle}
          </h1>
          {!loading && !error && (
            <p className="mt-1 text-xs font-medium text-[var(--text-tertiary)] tabular-nums">
              {filter.trim()
                ? `${t('category.filteredOf', {
                    filtered: formatCount(uiLanguage, filteredHymns.length),
                    total: formatCount(uiLanguage, hymns.length),
                  })} (${t(hymns.length > 1 ? 'library.hymnPlural' : 'library.hymnSingular', {
                    count: formatCount(uiLanguage, hymns.length),
                  })})`
                : t(hymns.length > 1 ? 'library.hymnPlural' : 'library.hymnSingular', {
                    count: formatCount(uiLanguage, hymns.length),
                  })}
              {categoryMeta?.languages?.length
                ? ` · ${categoryMeta.languages.map((c) => canonicalLanguageLabel(c)).join(', ')}`
                : ''}
            </p>
          )}
        </div>
      </div>

      {/* Filter & Sort Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-1 focus-within:border-[var(--accent-primary)]">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('category.filterPlaceholder')}
            aria-label={t('category.filterPlaceholder')}
            className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter('')}
              className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              aria-label={t('search.clear')}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="shrink-0">
          <label htmlFor="category-sort" className="sr-only">
            {t('category.sortLabel')}
          </label>
          <select
            id="category-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as CategorySortMode)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm font-medium text-[var(--text-primary)] sm:w-auto"
          >
            <option value="source">{t('category.sortSource')}</option>
            <option value="alpha">{t('category.sortAlpha')}</option>
            <option value="favorites">{t('category.sortFavorites')}</option>
          </select>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center text-sm text-[var(--text-secondary)]">
          {t('category.loading')}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[var(--text-primary)]">{error}</p>
          <Link
            to="/bibliotheque"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--text-inverse)]"
          >
            {t('category.backToLibrary')}
          </Link>
        </div>
      ) : filteredHymns.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center text-sm text-[var(--text-secondary)]">
          {t('category.emptyFilter')}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-soft)] overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)] md:grid md:grid-cols-2 md:gap-3 md:divide-y-0 md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:shadow-none xl:grid-cols-3 min-[2560px]:grid-cols-4">
          {filteredHymns.map((h) => {
            const primary = h.versions?.[0];
            const baseTitle = primary?.title || h.title;
            const baseNum = primary?.source?.number != null ? String(primary.source.number) : '';
            const normFilter = normalizeText(filter.trim());
            const trimmedFilter = filter.trim();
            const isNumFilter = /^\d+$/.test(trimmedFilter);
            const primaryMatchesFilter =
              normFilter &&
              (normalizeText(baseTitle).includes(normFilter) ||
                (isNumFilter && baseNum.startsWith(trimmedFilter)));
            const matchedOtherVersion =
              normFilter && !primaryMatchesFilter
                ? (h.versions || []).find((v) => {
                    const vTitle = v.title || '';
                    const vNum = v.source?.number != null ? String(v.source.number) : '';
                    return (
                      normalizeText(vTitle).includes(normFilter) ||
                      (isNumFilter && vNum.startsWith(trimmedFilter))
                    );
                  })
                : undefined;

            const activeCardVersion = matchedOtherVersion || primary;
            const hymnTitle = activeCardVersion?.title || baseTitle;
            const num =
              activeCardVersion?.source?.number != null
                ? String(activeCardVersion.source.number)
                : baseNum;
            const firstLine =
              activeCardVersion?.content?.find((b) => b.lines?.length)?.lines?.[0] || '';
            const normShownTitle = normalizeText(hymnTitle);
            const otherTitles = (h.versions || [])
              .map((v) => (v.title || '').trim())
              .filter(
                (tVal, idx, arr) =>
                  Boolean(tVal) &&
                  normalizeText(tVal) !== normShownTitle &&
                  arr.findIndex((x) => normalizeText(x) === normalizeText(tVal)) === idx,
              );
            const rk = routeKeys.get(h.id) || h.id;
            const targetUrl = `/cantique/${encodeURIComponent(categoryId)}/${encodeURIComponent(rk)}${
              matchedOtherVersion?.language?.code
                ? `?lang=${encodeURIComponent(canonicalLanguageCode(matchedOtherVersion.language.code))}`
                : ''
            }`;
            const fav = favoriteIds.has(h.id);
            const hasAudio = hymnHasPlayableAudio(h);
            const langs = (h.versions || [])
              .map((v) => canonicalLanguageLabel(v.language?.code, v.language?.label))
              .join(' / ');

            return (
              <div
                key={h.id}
                className="flex min-h-[68px] items-center gap-1 pr-1.5 transition hover:bg-[var(--bg-page-alt)] sm:gap-2 sm:pr-2 md:rounded-2xl md:border md:border-[var(--border-soft)] md:bg-[var(--bg-elevated)] md:shadow-[var(--shadow-soft)] md:hover:border-[var(--border-strong)]"
              >
                <Link
                  to={targetUrl}
                  className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3.5 sm:gap-3.5 sm:px-5"
                >
                  <div className="flex h-10 min-w-[3rem] shrink-0 items-center justify-center rounded-xl bg-[var(--bg-page-alt)] px-2 text-xs font-bold tabular-nums text-[var(--accent-primary)]">
                    {num ? `N° ${num}` : '-'}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                      <HighlightText text={hymnTitle} query={filter} />
                    </h2>
                    {otherTitles.length > 0 && (
                      <p className="mt-0.5 truncate text-xs font-medium text-[var(--text-secondary)]">
                        Aussi : <HighlightText text={otherTitles.join(' · ')} query={filter} />
                      </p>
                    )}
                    {firstLine && (
                      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                        {firstLine}
                      </p>
                    )}
                    <p className="mt-0.5 text-[11px] font-medium text-[var(--text-tertiary)]">
                      {langs}
                      {h.versions.length > 1
                        ? ` · ${t('category.versionsCount', {count: formatCount(uiLanguage, h.versions.length)})}`
                        : ''}
                    </p>
                  </div>

                  {hasAudio && (
                    <Headphones
                      className="h-4 w-4 shrink-0 text-[var(--accent-teal)]"
                      aria-label={t('audio.badgeLabel')}
                    />
                  )}
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    const added = toggleFavorite(h.id, categoryId);
                    showToast(added ? t('hymn.favAddedToast') : t('hymn.favRemovedToast'), added ? 'success' : 'info');
                  }}
                  aria-label={fav ? t('hymn.favRemove') : t('hymn.favAdd')}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--text-tertiary)] transition hover:bg-[var(--bg-page)]"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      fav ? 'fill-[var(--accent-brass)] text-[var(--accent-brass)]' : ''
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-soft)] pt-5 text-xs text-[var(--text-tertiary)]">
        <span>{t('category.reportPrompt')}</span>
        <Link
          to={`/signaler?scope=liste-cantiques&category=${encodeURIComponent(categoryId)}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--accent-primary-soft)]"
        >
          <Flag className="h-3.5 w-3.5" />
          <span>{t('category.reportAction')}</span>
        </Link>
      </footer>
    </div>
  );
}
