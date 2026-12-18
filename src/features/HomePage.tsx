import {
  ArrowRight,
  BookOpen,
  Clock,
  Flame,
  FolderOpen,
  Headphones,
  Heart,
  Search,
  Sparkles,
  SunMedium,
  X,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {formatCount} from '../core/i18n';
import {filterSearchItems, resolveSearchMatchVersion} from '../core/search';
import type {DomainId, SearchIndexItem} from '../core/types';
import {useApp} from '../services/AppContext';
import {isAndroidDevice, isIOSDevice} from '../services/pwaHooks';
import {AndroidDownloadButton} from '../ui/AndroidDownloadButton';
import {HighlightText} from '../ui/HighlightText';
import {PWAInstallButton} from '../ui/PWAInstallButton';
import {Link, useRouter} from '../ui/router';

const DOMAIN_META: Record<
  DomainId,
  {icon: typeof BookOpen; accentClass: string; bgSoftClass: string}
> = {
  lessons: {
    icon: BookOpen,
    accentClass: 'text-[var(--accent-primary)]',
    bgSoftClass: 'bg-[var(--accent-primary-soft)]',
  },
  sunday: {
    icon: SunMedium,
    accentClass: 'text-[var(--accent-brass)]',
    bgSoftClass: 'bg-[var(--accent-brass-soft)]',
  },
  prayer: {
    icon: Flame,
    accentClass: 'text-[#3B4C86] dark:text-[#99A8EC]',
    bgSoftClass: 'bg-[#3B4C86]/10 dark:bg-[#99A8EC]/14',
  },
  'a-classer': {
    icon: FolderOpen,
    accentClass: 'text-[var(--accent-teal)]',
    bgSoftClass: 'bg-[#2C6B5E]/10 dark:bg-[#6EC0AE]/14',
  },
};

const STARTER_CATEGORY_IDS = ['dimanche-louange', 'priere-invocation', 'lesson-1-creation'];

export function HomePage() {
  const {navigate} = useRouter();
  const {catalog, stats, recents, favorites, searchItems, uiLanguage, t, ensureSearchIndexLoaded} =
    useApp();
  const [query, setQuery] = useState('');
  const isAndroid = isAndroidDevice();
  const isIOS = isIOSDevice();

  useEffect(() => {
    if ((recents.length > 0 || query.trim().length > 0) && searchItems.length === 0) {
      void ensureSearchIndexLoaded();
    }
  }, [recents.length, query, searchItems.length, ensureSearchIndexLoaded]);

  const byId = useMemo(() => {
    const map = new Map<string, SearchIndexItem>();
    for (const item of searchItems) map.set(item.id, item);
    return map;
  }, [searchItems]);

  const categoryLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of catalog?.categories || []) {
      map.set(c.id, c.shortLabel || c.title);
    }
    return map;
  }, [catalog]);

  const domainCounts = useMemo(() => {
    const counts = new Map<DomainId, {categories: number; hymns: number}>();
    for (const cat of catalog?.categories || []) {
      if (cat.status !== 'active') continue;
      const cur = counts.get(cat.domain) || {categories: 0, hymns: 0};
      cur.categories += 1;
      cur.hymns += cat.hymnCount;
      counts.set(cat.domain, cur);
    }
    return counts;
  }, [catalog]);

  const instantMatches = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed || searchItems.length === 0) return [];
    return filterSearchItems(searchItems, {query: trimmed, mode: 'all'});
  }, [query, searchItems]);

  const starterCategories = useMemo(() => {
    const active = (catalog?.categories || []).filter((c) => c.status === 'active');
    const picks = STARTER_CATEGORY_IDS.map((id) => active.find((c) => c.id === id)).filter(
      (c): c is NonNullable<typeof c> => Boolean(c),
    );
    if (picks.length >= 3) return picks.slice(0, 3);
    for (const cat of active) {
      if (picks.length >= 3) break;
      if (!picks.some((p) => p.id === cat.id)) picks.push(cat);
    }
    return picks;
  }, [catalog]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/recherche?q=${encodeURIComponent(trimmed)}` : '/recherche');
  };

  const recentEntries = useMemo(
    () =>
      recents
        .slice(0, 6)
        .map((r) => ({ref: r, item: byId.get(r.id)}))
        .filter((x): x is {ref: typeof x.ref; item: SearchIndexItem} => Boolean(x.item)),
    [recents, byId],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-10 space-y-8 sm:space-y-10 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      {/* Editorial Hero & Instant Search (12-col split on desktop) */}
      <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-card)] sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 lg:items-start">
          <div className="min-w-0 lg:col-span-7 xl:col-span-8">
            <div className="max-w-2xl space-y-2.5 sm:space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                {t('app.church')}
              </p>
              <h1 className="font-display text-balance text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
                {t('app.tagline')}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                {t('home.subtitle')}
              </p>
              {stats && stats.uniqueHymns > 0 && (
                <p className="pt-1 text-xs font-medium tracking-wide text-[var(--text-tertiary)] tabular-nums">
                  {t('home.statsSummary', {
                    hymns: formatCount(uiLanguage, stats.uniqueHymns),
                    categories: formatCount(uiLanguage, stats.activeCategories),
                    languages: formatCount(uiLanguage, stats.knownLanguagesCount),
                  })}
                </p>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 lg:hidden">
              {isIOS && <PWAInstallButton className="sm:hidden" />}
              {isAndroid && <AndroidDownloadButton variant="compact" />}
              <Link
                to="/favoris"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
              >
                <Heart className="h-4 w-4 text-[var(--accent-brass)]" />
                <span>{t('nav.favoritesCount', {count: formatCount(uiLanguage, favorites.length)})}</span>
              </Link>
            </div>

            {/* Instant Search Form */}
            <form onSubmit={handleSearchSubmit} className="mt-5 sm:mt-6" role="search">
              <div className="flex items-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-1.5 pl-3 sm:gap-2 sm:pl-4 focus-within:border-[var(--accent-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary-soft)]">
                <Search className="h-5 w-5 shrink-0 text-[var(--text-tertiary)]" />
                <input
                  type="search"
                  value={query}
                  onFocus={() => {
                    if (searchItems.length === 0) void ensureSearchIndexLoaded();
                  }}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('home.searchPlaceholder')}
                  aria-label={t('home.searchAria')}
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none sm:py-2.5 sm:text-base"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-[var(--text-tertiary)] hover:bg-[var(--bg-page-alt)] hover:text-[var(--text-primary)]"
                    aria-label={t('home.searchClear')}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label={t('home.searchSubmit')}
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-sm font-semibold text-[var(--text-inverse)] transition hover:bg-[var(--accent-primary-hover)] sm:px-4 whitespace-nowrap"
                >
                  <span className="hidden sm:inline">{t('home.searchSubmit')}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Live 1-tap instant results preview */}
              {query.trim().length > 0 && (
                <div className="mt-3 overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page)]">
                  {instantMatches.length === 0 ? (
                    <p
                      role="status"
                      aria-live="polite"
                      className="px-4 py-3 text-xs text-[var(--text-secondary)]"
                    >
                      {searchItems.length === 0 ? t('home.indexLoading') : t('home.noInstantMatch')}
                    </p>
                  ) : (
                    <>
                      <p role="status" aria-live="polite" className="sr-only">
                        {t(instantMatches.length > 1 ? 'search.resultPlural' : 'search.resultSingular', {
                          count: formatCount(uiLanguage, instantMatches.length),
                        })}
                      </p>
                      <div className="divide-y divide-[var(--border-soft)] md:grid md:grid-cols-2 md:gap-px md:divide-y-0 md:bg-[var(--border-soft)]">
                        {instantMatches.slice(0, 6).map((item) => {
                          const matchedVersion = resolveSearchMatchVersion(item, query);
                          const displayTitle = matchedVersion?.title || item.title;
                          const displayNumber = matchedVersion?.number || item.number;
                          const altTitles = Array.from(
                            new Set(
                              (item.versions || [])
                                .map((v) => v.title.trim())
                                .filter(
                                  (t) =>
                                    t.length > 0 &&
                                    t.toLowerCase() !== displayTitle.trim().toLowerCase(),
                                ),
                            ),
                          );
                          const href = matchedVersion
                            ? `/cantique/${encodeURIComponent(item.primaryCategory)}/${encodeURIComponent(item.routeKey)}?lang=${encodeURIComponent(matchedVersion.languageCode)}`
                            : `/cantique/${encodeURIComponent(item.primaryCategory)}/${encodeURIComponent(item.routeKey)}`;
                          return (
                            <Link
                              key={item.id}
                              to={href}
                              className="flex min-h-[54px] items-center justify-between gap-3 bg-[var(--bg-page)] px-4 py-2.5 transition hover:bg-[var(--bg-page-alt)]"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline gap-2">
                                  {displayNumber && (
                                    <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--accent-primary)]">
                                      N° <HighlightText text={displayNumber} query={query} />
                                    </span>
                                  )}
                                  <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                    <HighlightText text={displayTitle} query={query} />
                                  </span>
                                </div>
                                <p className="truncate text-xs text-[var(--text-tertiary)]">
                                  {altTitles.length > 0 && (
                                    <span className="text-[var(--text-secondary)]">
                                      {altTitles.slice(0, 2).join(' · ')} ·{' '}
                                    </span>
                                  )}
                                  {categoryLabels.get(item.primaryCategory) || item.primaryCategory} ·{' '}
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
                      {instantMatches.length > 6 && (
                        <Link
                          to={`/recherche?q=${encodeURIComponent(query.trim())}`}
                          className="flex min-h-[44px] items-center justify-center gap-1.5 border-t border-[var(--border-soft)] bg-[var(--bg-page-alt)] px-4 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                        >
                          <span>
                            {t('home.seeAllResults', {
                              count: formatCount(uiLanguage, instantMatches.length),
                            })}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </>
                  )}
                </div>
              )}
            </form>
          </div>

          {/* Desktop Companion Panel (Favorites + Android APK Download + PWA Install) */}
          <aside className="hidden lg:flex lg:col-span-5 xl:col-span-4 lg:flex-col lg:gap-3">
            <Link
              to="/favoris"
              className="flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
            >
              <span className="flex items-center gap-2.5">
                <Heart className="h-4 w-4 shrink-0 text-[var(--accent-brass)]" />
                <span>{t('nav.favoritesCount', {count: formatCount(uiLanguage, favorites.length)})}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            </Link>

            {isAndroid && <AndroidDownloadButton variant="panel" />}
            {isIOS && <PWAInstallButton className="w-full" />}
          </aside>
        </div>
      </section>

      {/* Notice if corpus files have not been built yet */}
      {catalog && catalog.categories.length === 0 && (
        <section className="rounded-2xl border border-[var(--border-strong)] bg-[var(--accent-brass-soft)] p-5 text-sm text-[var(--text-primary)] space-y-1.5">
          <p className="font-semibold">Recueil prêt pour la synchronisation des données</p>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Placez vos fichiers canoniques JSON dans{' '}
            <code className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono">
              legacy-pwa/app/data/canonical/
            </code>{' '}
            puis exécutez{' '}
            <code className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono">
              npm run data:build
            </code>{' '}
            pour peupler les recueils et l’index de recherche hors ligne.
          </p>
        </section>
      )}

      {/* Domains Grid */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
            {t('home.exploreTitle')}
          </h2>
          <Link
            to="/bibliotheque"
            className="inline-flex min-h-[40px] items-center gap-1 text-sm font-semibold text-[var(--accent-primary)] hover:underline whitespace-nowrap"
          >
            <span>{t('home.seeAll')}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(catalog?.domains || []).map((domain) => {
            const meta = DOMAIN_META[domain.id];
            const Icon = meta.icon;
            const counts = domainCounts.get(domain.id);

            return (
              <Link
                key={domain.id}
                to={`/bibliotheque?domain=${domain.id}`}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-card)]"
              >
                <div>
                  <div
                    className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl ${meta.bgSoftClass} ${meta.accentClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                    {t(`domains.${domain.id}.label`)}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {t(`domains.${domain.id}.description`)}
                  </p>
                </div>

                {counts && (
                  <div className="mt-5 flex items-center justify-between border-t border-[var(--border-soft)] pt-3 text-xs font-medium text-[var(--text-tertiary)] tabular-nums">
                    <span>
                      {t('home.domainCounts', {
                        categories: formatCount(uiLanguage, counts.categories),
                        hymns: formatCount(uiLanguage, counts.hymns),
                      })}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[var(--text-tertiary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-primary)]" />
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recents or Curated Quick Starts */}
      {(recentEntries.length > 0 || starterCategories.length > 0) && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
              {recentEntries.length > 0 ? t('home.recentReads') : t('home.quickStarts')}
            </h2>
            {recentEntries.length > 0 && (
              <Link
                to="/historique"
                className="inline-flex min-h-[40px] items-center gap-1 text-sm font-semibold text-[var(--accent-primary)] hover:underline whitespace-nowrap"
              >
                <span>{t('home.fullHistory')}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>

          {recentEntries.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {recentEntries.map(({ref, item}) => {
                const targetCat = ref.category || item.primaryCategory;
                return (
                  <Link
                    key={item.id}
                    to={`/cantique/${encodeURIComponent(targetCat)}/${encodeURIComponent(item.routeKey)}`}
                    className="flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-3.5 transition hover:border-[var(--border-strong)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        {item.number && (
                          <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--accent-primary)]">
                            N° {item.number}
                          </span>
                        )}
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </p>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                        {item.languages.map((l) => l.label).join(', ')} · {item.previewLine || t('home.open')}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.hasAudio && (
                        <Headphones
                          className="h-4 w-4 shrink-0 text-[var(--accent-teal)]"
                          aria-label={t('audio.badgeLabel')}
                        />
                      )}
                      <Clock className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {starterCategories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/categorie/${encodeURIComponent(cat.id)}`}
                  className="flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] px-4 py-3.5 transition hover:border-[var(--border-strong)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{cat.title}</p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
                      {cat.shortLabel} ·{' '}
                      {t(cat.hymnCount > 1 ? 'library.hymnPlural' : 'library.hymnSingular', {
                        count: formatCount(uiLanguage, cat.hymnCount),
                      })}
                    </p>
                  </div>
                  <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-brass)]" />
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
