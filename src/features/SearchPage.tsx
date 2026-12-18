import {ArrowRight, Filter, Headphones, Search, X} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {formatCount} from '../core/i18n';
import {computeSearchCounts, filterSearchItems, resolveSearchMatchVersion} from '../core/search';
import {normalizeText} from '../core/text';
import type {CanonicalLanguageCode, DomainId, SearchMode} from '../core/types';
import {useApp} from '../services/AppContext';
import {HighlightText} from '../ui/HighlightText';
import {Link, useRouter} from '../ui/router';

function extractLyricSnippet(normalizedLyrics: string, rawQuery: string): string | null {
  const normQ = normalizeText(rawQuery.trim());
  if (normQ.length < 2 || !normalizedLyrics) return null;
  const idx = normalizedLyrics.indexOf(normQ);
  if (idx === -1) return null;

  let start = Math.max(0, idx - 28);
  if (start > 0) {
    const nextSpace = normalizedLyrics.indexOf(' ', start);
    if (nextSpace !== -1 && nextSpace < idx) start = nextSpace + 1;
  }

  let end = Math.min(normalizedLyrics.length, idx + normQ.length + 48);
  if (end < normalizedLyrics.length) {
    const lastSpace = normalizedLyrics.lastIndexOf(' ', end);
    if (lastSpace > idx + normQ.length) end = lastSpace;
  }

  let slice = normalizedLyrics.slice(start, end).trim();
  if (!slice) return null;
  if (start > 0) slice = `… ${slice}`;
  if (end < normalizedLyrics.length) slice = `${slice} …`;
  return slice;
}

export function SearchPage() {
  const {params, navigate} = useRouter();
  const {catalog, searchItems, searchLoading, searchError, uiLanguage, t, ensureSearchIndexLoaded} =
    useApp();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const languageFilters: Array<{code: CanonicalLanguageCode | ''; label: string; shortLabel: string}> = [
    {code: '', label: t('search.langAllFull'), shortLabel: t('search.langAll')},
    {code: 'lua', label: 'Tshiluba', shortLabel: 'Tshiluba'},
    {code: 'sw', label: 'Swahili', shortLabel: 'Swahili'},
    {code: 'ln', label: 'Lingala', shortLabel: 'Lingala'},
    {code: 'fr', label: 'Français', shortLabel: 'Français'},
    {code: 'autres', label: t('search.langOthers'), shortLabel: t('search.langOthers')},
  ];

  const [query, setQuery] = useState<string>(() => params.get('q') || '');
  const [mode, setMode] = useState<SearchMode>(() => {
    const m = params.get('mode');
    return m === 'title' || m === 'content' ? m : 'all';
  });
  const [domain, setDomain] = useState<DomainId | ''>(
    () => (params.get('domain') as DomainId) || '',
  );
  const [category, setCategory] = useState<string>(() => params.get('category') || '');
  const [language, setLanguage] = useState<CanonicalLanguageCode | ''>(
    () => (params.get('lang') as CanonicalLanguageCode) || '',
  );
  const [showFilters, setShowFilters] = useState<boolean>(() =>
    Boolean(params.get('domain') || params.get('category')),
  );
  const [visibleLimit, setVisibleLimit] = useState<number>(50);

  useEffect(() => {
    void ensureSearchIndexLoaded();
  }, [ensureSearchIndexLoaded]);

  // Only focus search input on fine-pointer desktop when entering without a query,
  // avoiding abrupt virtual keyboard popups on mobile touch navigation.
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: fine)').matches &&
      !params.get('q')
    ) {
      inputRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync URL query params silently when query or filters change
  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (query.trim()) nextParams.set('q', query.trim());
    if (mode !== 'all') nextParams.set('mode', mode);
    if (domain) nextParams.set('domain', domain);
    if (category) nextParams.set('category', category);
    if (language) nextParams.set('lang', language);
    const qs = nextParams.toString();
    navigate(`/recherche${qs ? `?${qs}` : ''}`, {replace: true});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, mode, domain, category, language]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleLimit(50);
  }, [query, mode, domain, category, language]);

  const categoryLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of catalog?.categories || []) {
      map.set(c.id, c.shortLabel || c.title);
    }
    return map;
  }, [catalog]);

  const availableCategories = useMemo(() => {
    const active = (catalog?.categories || []).filter((c) => c.status === 'active');
    return domain ? active.filter((c) => c.domain === domain) : active;
  }, [catalog, domain]);

  const counts = useMemo(
    () =>
      computeSearchCounts(searchItems, {
        query,
        domain,
        category,
        language,
      }),
    [searchItems, query, domain, category, language],
  );

  const results = useMemo(
    () =>
      filterSearchItems(searchItems, {
        query,
        mode,
        domain,
        category,
        language,
      }),
    [searchItems, query, mode, domain, category, language],
  );

  const activeFilterCount = [domain, category, language].filter(Boolean).length;

  const resetFilters = () => {
    setDomain('');
    setCategory('');
    setLanguage('');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      <div className="fold-split-2col grid grid-cols-1 gap-6 md:grid-cols-12 md:gap-6 md:items-start lg:gap-8">
        {/* Left Sticky Workspace Sidebar on Tablet & Desktop */}
        <aside className="space-y-4 md:col-span-4 md:sticky md:top-20 lg:top-22">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              {t('search.title')}
            </h1>
            <button
              type="button"
              aria-expanded={showFilters}
              onClick={() => setShowFilters((s) => !s)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition md:hidden ${
                showFilters || domain || category
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              <Filter className="h-4 w-4" />
              <span>
                {t('search.filtersButton')}
                {domain || category ? ` (${[domain, category].filter(Boolean).length})` : ''}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-1.5 shadow-[var(--shadow-soft)] focus-within:border-[var(--accent-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary-soft)]">
            <Search className="h-5 w-5 shrink-0 text-[var(--text-tertiary)]" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('search.placeholder')}
              aria-label={t('search.inputAria')}
              className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--text-tertiary)] hover:bg-[var(--bg-page-alt)] hover:text-[var(--text-primary)]"
                aria-label={t('search.clear')}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Mode Switcher with Exact Counts */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between md:flex-col md:items-stretch">
            <div
              className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible"
              role="group"
              aria-label={t('search.title')}
            >
              {[
                {id: 'all' as const, label: t('search.modeAll'), count: counts.all},
                {id: 'title' as const, label: t('search.modeTitle'), count: counts.title},
                {id: 'content' as const, label: t('search.modeContent'), count: counts.content},
              ].map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMode(tab.id)}
                    className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition whitespace-nowrap md:flex-1 ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-semibold text-[var(--text-inverse)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="tabular-nums opacity-80">({formatCount(uiLanguage, tab.count)})</span>
                  </button>
                );
              })}
            </div>

            {/* 1-tap Language Switcher (grid on tablet/desktop sidebar, horizontal scroll on mobile) */}
            <div
              className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 md:grid md:grid-cols-2 md:overflow-visible"
              role="group"
              aria-label={t('search.langAllFull')}
            >
              {languageFilters.map((lang) => {
                const active = language === lang.code;
                return (
                  <button
                    key={lang.code || 'all'}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLanguage(lang.code)}
                    className={`min-h-[42px] shrink-0 rounded-xl border px-3 text-xs font-semibold transition whitespace-nowrap ${
                      active
                        ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {lang.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Combinable Collection Filters (collapsible on mobile, always accessible on tablet/desktop) */}
          <div
            className={`grid-cols-1 gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 sm:grid-cols-2 md:grid-cols-1 ${
              showFilters ? 'grid' : 'hidden md:grid'
            }`}
          >
            <div className="min-w-0">
              <label
                htmlFor="filter-domain"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-tertiary)]"
              >
                {t('search.domainLabel')}
              </label>
              <select
                id="filter-domain"
                value={domain}
                onChange={(e) => {
                  const val = e.target.value as DomainId | '';
                  setDomain(val);
                  if (category) setCategory('');
                }}
                className="min-h-[44px] w-full truncate rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="">{t('search.allDomains')}</option>
                {(catalog?.domains || []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {t(`domains.${d.id}.label`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="filter-category"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-tertiary)]"
              >
                {t('search.categoryLabel')}
              </label>
              <select
                id="filter-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[44px] w-full truncate rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="">{t('search.allCategories')}</option>
                {availableCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {activeFilterCount > 0 && (
              <div className="flex justify-end sm:col-span-2 lg:col-span-1">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-[44px] items-center px-3 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  {t('search.resetFilters')}
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Right Results Pane */}
        <section className="min-w-0 md:col-span-8">
          {searchLoading ? (
            <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center text-sm text-[var(--text-secondary)]">
              {t('search.loadingIndex')}
            </div>
          ) : searchError ? (
            <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center space-y-2">
              <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {t('search.indexUnavailable')}
              </p>
              <p className="text-sm text-[var(--text-secondary)]">{searchError}</p>
            </div>
          ) : searchItems.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center space-y-2">
              <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {t('search.indexUnavailable')}
              </p>
              <p className="text-sm text-[var(--text-secondary)]">
                Ajoutez vos fichiers dans{' '}
                <code className="rounded bg-[var(--bg-page-alt)] px-1.5 py-0.5 font-mono text-xs">
                  legacy-pwa/app/data/canonical/
                </code>{' '}
                puis exécutez{' '}
                <code className="rounded bg-[var(--bg-page-alt)] px-1.5 py-0.5 font-mono text-xs">
                  npm run data:build
                </code>
                .
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {t('search.emptyTitle')}
              </p>
              <p className="text-sm text-[var(--text-secondary)]">
                {t('search.emptyDesc')}
              </p>
              {(activeFilterCount > 0 || query.trim()) && (
                <div className="flex flex-wrap justify-center gap-2">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent-primary-soft)] px-4 text-sm font-semibold text-[var(--accent-primary)]"
                    >
                      {t('search.clearFilters')}
                    </button>
                  )}
                  {query.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        resetFilters();
                      }}
                      className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-4 text-sm font-semibold text-[var(--text-primary)]"
                    >
                      {t('search.newSearch')}
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-medium text-[var(--text-tertiary)] tabular-nums" role="status">
                {t(results.length > 1 ? 'search.resultPlural' : 'search.resultSingular', {
                  count: formatCount(uiLanguage, results.length),
                })}
              </p>

              <div className="divide-y divide-[var(--border-soft)] overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)] lg:grid lg:grid-cols-2 lg:gap-3 lg:divide-y-0 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none 2xl:grid-cols-3">
                {results.slice(0, visibleLimit).map((item) => {
                  const targetCat =
                    category && item.categories.includes(category)
                      ? category
                      : item.primaryCategory;
                  const catLabel = categoryLabels.get(targetCat) || targetCat;
                  const langs = item.languages.map((l) => l.label).join(', ');
                  const matchedVersion = resolveSearchMatchVersion(item, query, language);
                  const displayTitle = matchedVersion?.title || item.title;
                  const displayNumber = matchedVersion?.number || item.number;
                  const displayPreview = matchedVersion?.previewLine || item.previewLine;
                  const normDisplayTitle = normalizeText(displayTitle);
                  const otherTitles = (item.versions || [])
                    .filter((v) => v.normalizedTitle && v.normalizedTitle !== normDisplayTitle)
                    .map((v) => v.title)
                    .filter((titleVal, idx, arr) => arr.indexOf(titleVal) === idx);
                  const normQ = normalizeText(query.trim());
                  const previewHasQuery = normQ && normalizeText(displayPreview).includes(normQ);
                  const titleHasQuery = normQ && normDisplayTitle.includes(normQ);
                  const lyricSnippet =
                    normQ && !previewHasQuery && !titleHasQuery
                      ? extractLyricSnippet(item.normalizedLyrics, query)
                      : null;
                  const linkTarget = `/cantique/${encodeURIComponent(targetCat)}/${encodeURIComponent(item.routeKey)}${
                    matchedVersion ? `?lang=${encodeURIComponent(matchedVersion.languageCode)}` : ''
                  }`;

                  return (
                    <Link
                      key={item.id}
                      to={linkTarget}
                      className="flex min-h-[68px] items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-[var(--bg-page-alt)] sm:px-5 lg:rounded-2xl lg:border lg:border-[var(--border-soft)] lg:bg-[var(--bg-elevated)] lg:shadow-[var(--shadow-soft)] lg:hover:border-[var(--border-strong)]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          {displayNumber && (
                            <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--accent-primary)]">
                              N° <HighlightText text={displayNumber} query={query} />
                            </span>
                          )}
                          <h2 className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                            <HighlightText text={displayTitle} query={query} />
                          </h2>
                        </div>

                        {otherTitles.length > 0 && (
                          <p className="truncate text-xs font-medium text-[var(--text-secondary)]">
                            {matchedVersion ? `Version ${matchedVersion.languageLabel} de : ` : 'Aussi : '}
                            <HighlightText text={otherTitles.join(' · ')} query={query} />
                          </p>
                        )}

                        {lyricSnippet ? (
                          <p className="truncate text-xs italic text-[var(--text-secondary)]">
                            <HighlightText text={lyricSnippet} query={query} />
                          </p>
                        ) : (
                          displayPreview && (
                            <p className="truncate text-xs text-[var(--text-secondary)]">
                              <HighlightText text={displayPreview} query={query} />
                            </p>
                          )
                        )}

                        <p className="text-xs text-[var(--text-tertiary)]">
                          {catLabel} · {langs}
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
                  );
                })}
              </div>

              {results.length > visibleLimit && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + 50)}
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 text-sm font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--accent-primary-soft)]"
                  >
                    {t('search.showMore', {remaining: formatCount(uiLanguage, results.length - visibleLimit)})}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
