import {ArrowRight, Clock, Headphones, Heart, Trash2} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {formatCount} from '../core/i18n';
import type {SearchIndexItem} from '../core/types';
import {useApp} from '../services/AppContext';
import {Link} from '../ui/router';

export function FavoritesPage() {
  const {
    favorites,
    catalog,
    searchItems,
    searchLoading,
    uiLanguage,
    t,
    ensureSearchIndexLoaded,
    toggleFavorite,
    clearFavorites,
    showToast,
  } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (favorites.length > 0 && searchItems.length === 0) {
      void ensureSearchIndexLoaded();
    }
  }, [favorites.length, searchItems.length, ensureSearchIndexLoaded]);

  const byId = useMemo(() => {
    const map = new Map<string, SearchIndexItem>();
    for (const item of searchItems) map.set(item.id, item);
    return map;
  }, [searchItems]);

  const categoryLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of catalog?.categories || []) map.set(c.id, c.shortLabel || c.title);
    return map;
  }, [catalog]);

  const resolvedFavorites = useMemo(() => {
    if (searchItems.length === 0) return [];
    return favorites
      .map((ref) => ({ref, item: byId.get(ref.id)}))
      .filter((entry): entry is {ref: typeof entry.ref; item: SearchIndexItem} => Boolean(entry.item));
  }, [favorites, byId, searchItems.length]);

  const displayCount =
    searchItems.length > 0 ? resolvedFavorites.length : favorites.length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            {t('favorites.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t(displayCount > 1 ? 'favorites.countPlural' : 'favorites.count', {
              count: formatCount(uiLanguage, displayCount),
            })}
          </p>
        </div>

        {favorites.length > 0 &&
          (!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t('favorites.clearAll')}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearFavorites();
                  setConfirmClear(false);
                  showToast(t('favorites.clearedToast'), 'info');
                }}
                className="min-h-[44px] rounded-xl bg-[#B4303A] px-3.5 text-xs font-semibold text-white"
              >
                {t('favorites.confirm')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[44px] rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-3.5 text-xs font-medium text-[var(--text-secondary)]"
              >
                {t('favorites.cancel')}
              </button>
            </div>
          ))}
      </div>

      {favorites.length === 0 || (searchItems.length > 0 && resolvedFavorites.length === 0) ? (
        <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-10 text-center space-y-4">
          <Heart className="mx-auto h-8 w-8 text-[var(--accent-brass)]" />
          <div className="space-y-1">
            <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
              {t('favorites.emptyTitle')}
            </p>
            <p className="text-sm text-[var(--text-secondary)]">
              {t('favorites.emptyDesc')}
            </p>
          </div>
          <Link
            to="/bibliotheque"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--text-inverse)]"
          >
            {t('favorites.browseLibrary')}
          </Link>
        </div>
      ) : searchLoading && searchItems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center text-sm text-[var(--text-secondary)]">
          {t('favorites.loading')}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-soft)] overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)] md:grid md:grid-cols-2 md:gap-3 md:divide-y-0 md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:shadow-none xl:grid-cols-3 min-[2560px]:grid-cols-4">
          {resolvedFavorites.map(({ref, item}) => {
            const targetCat = ref.category || item.primaryCategory;
            return (
              <div
                key={ref.id}
                className="flex min-h-[68px] items-center gap-2 pr-2 transition hover:bg-[var(--bg-page-alt)] md:rounded-2xl md:border md:border-[var(--border-soft)] md:bg-[var(--bg-elevated)] md:shadow-[var(--shadow-soft)] md:hover:border-[var(--border-strong)]"
              >
                <Link
                  to={`/cantique/${encodeURIComponent(targetCat)}/${encodeURIComponent(item.routeKey)}`}
                  className="flex min-w-0 flex-1 items-center gap-3.5 px-4 py-3.5 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      {item.number && (
                        <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--accent-primary)]">
                          N° {item.number}
                        </span>
                      )}
                      <h2 className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                        {item.title}
                      </h2>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-tertiary)]">
                      {categoryLabels.get(targetCat) || targetCat} ·{' '}
                      {item.languages.map((l) => l.label).join(', ')}
                    </p>
                  </div>
                  {item.hasAudio && (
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
                    toggleFavorite(item.id, targetCat);
                    showToast(t('hymn.favRemovedToast'), 'info');
                  }}
                  aria-label={t('hymn.favRemove')}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--accent-brass)] hover:bg-[var(--bg-page)]"
                >
                  <Heart className="h-4 w-4 fill-current" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function HistoryPage() {
  const {
    recents,
    catalog,
    searchItems,
    searchLoading,
    t,
    ensureSearchIndexLoaded,
    clearRecents,
    showToast,
  } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (recents.length > 0 && searchItems.length === 0) {
      void ensureSearchIndexLoaded();
    }
  }, [recents.length, searchItems.length, ensureSearchIndexLoaded]);

  const byId = useMemo(() => {
    const map = new Map<string, SearchIndexItem>();
    for (const item of searchItems) map.set(item.id, item);
    return map;
  }, [searchItems]);

  const categoryLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of catalog?.categories || []) map.set(c.id, c.shortLabel || c.title);
    return map;
  }, [catalog]);

  const resolvedRecents = useMemo(() => {
    if (searchItems.length === 0) return [];
    return recents
      .map((ref) => ({ref, item: byId.get(ref.id)}))
      .filter((entry): entry is {ref: typeof entry.ref; item: SearchIndexItem} => Boolean(entry.item));
  }, [recents, byId, searchItems.length]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            {t('history.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t('history.subtitle')}
          </p>
        </div>

        {recents.length > 0 &&
          (!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t('favorites.clearAll')}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearRecents();
                  setConfirmClear(false);
                  showToast(t('history.clearedToast'), 'info');
                }}
                className="min-h-[44px] rounded-xl bg-[#B4303A] px-3.5 text-xs font-semibold text-white"
              >
                {t('favorites.confirm')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[44px] rounded-xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-3.5 text-xs font-medium text-[var(--text-secondary)]"
              >
                {t('favorites.cancel')}
              </button>
            </div>
          ))}
      </div>

      {recents.length === 0 || (searchItems.length > 0 && resolvedRecents.length === 0) ? (
        <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-10 text-center space-y-4">
          <Clock className="mx-auto h-8 w-8 text-[var(--text-tertiary)]" />
          <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {t('history.emptyTitle')}
          </p>
          <Link
            to="/recherche"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--text-inverse)]"
          >
            {t('history.searchHymn')}
          </Link>
        </div>
      ) : searchLoading && searchItems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center text-sm text-[var(--text-secondary)]">
          {t('history.loading')}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-soft)] overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)] md:grid md:grid-cols-2 md:gap-3 md:divide-y-0 md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:shadow-none xl:grid-cols-3 min-[2560px]:grid-cols-4">
          {resolvedRecents.map(({ref, item}) => {
            const targetCat = ref.category || item.primaryCategory;
            return (
              <Link
                key={`${ref.id}-${ref.ts}`}
                to={`/cantique/${encodeURIComponent(targetCat)}/${encodeURIComponent(item.routeKey)}`}
                className="flex min-h-[68px] items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-[var(--bg-page-alt)] sm:px-5 md:rounded-2xl md:border md:border-[var(--border-soft)] md:bg-[var(--bg-elevated)] md:shadow-[var(--shadow-soft)] md:hover:border-[var(--border-strong)]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    {item.number && (
                      <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--accent-primary)]">
                        N° {item.number}
                      </span>
                    )}
                    <h2 className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                      {item.title}
                    </h2>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--text-tertiary)]">
                    {categoryLabels.get(targetCat) || targetCat} ·{' '}
                    {item.languages.map((l) => l.label).join(', ')}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.hasAudio && (
                    <Headphones
                      className="h-4 w-4 shrink-0 text-[var(--accent-teal)]"
                      aria-label={t('audio.badgeLabel')}
                    />
                  )}
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
