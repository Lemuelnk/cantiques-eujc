import {ArrowRight, Flag, Lock, Search, X} from 'lucide-react';
import {useMemo, useRef, useState} from 'react';
import {formatCount} from '../core/i18n';
import {canonicalLanguageLabel, normalizeText} from '../core/text';
import type {DomainId} from '../core/types';
import {useApp} from '../services/AppContext';
import {Link, useRouter} from '../ui/router';

export function LibraryPage() {
  const {params, navigate} = useRouter();
  const {catalog, uiLanguage, t} = useApp();
  const [filterText, setFilterText] = useState('');
  const tabRefs = useRef<Partial<Record<DomainId, HTMLButtonElement | null>>>({});

  const activeDomain = (params.get('domain') as DomainId) || 'lessons';

  const domains = catalog?.domains || [];

  const activeCountsByDomain = useMemo(() => {
    const counts = new Map<DomainId, number>();
    for (const c of catalog?.categories || []) {
      if (c.status === 'active') {
        counts.set(c.domain, (counts.get(c.domain) || 0) + 1);
      }
    }
    return counts;
  }, [catalog]);

  const categories = useMemo(() => {
    const list = (catalog?.categories || [])
      .filter((c) => c.domain === activeDomain)
      .sort((a, b) => a.order - b.order);
    const norm = normalizeText(filterText.trim());
    if (!norm) return list;
    return list.filter(
      (c) =>
        normalizeText(c.title).includes(norm) ||
        normalizeText(c.shortLabel).includes(norm) ||
        normalizeText(c.label).includes(norm),
    );
  }, [catalog, activeDomain, filterText]);

  const currentDomainObj = domains.find((d) => d.id === activeDomain);

  const reportScope =
    activeDomain === 'lessons'
      ? 'liste-lessons'
      : activeDomain === 'sunday'
        ? 'liste-dimanche'
        : activeDomain === 'prayer'
          ? 'liste-priere'
          : 'liste-autres';

  const selectDomainTab = (domainId: DomainId, moveFocus = false) => {
    setFilterText('');
    navigate(`/bibliotheque?domain=${domainId}`);
    if (moveFocus) {
      window.requestAnimationFrame(() => {
        tabRefs.current[domainId]?.focus();
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
          {t('library.title')}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {currentDomainObj ? t(`domains.${currentDomainObj.id}.description`) : t('library.subtitleFallback')}
        </p>
      </div>

      {/* Domain Switcher Tabs + Quick Filter */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="no-scrollbar flex gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label={t('search.domainLabel')}
        >
          {domains.map((dom, idx) => {
            const active = dom.id === activeDomain;
            const activeCount = activeCountsByDomain.get(dom.id) || 0;
            return (
              <button
                key={dom.id}
                ref={(el) => {
                  tabRefs.current[dom.id] = el;
                }}
                id={`domain-tab-${dom.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`domain-panel-${dom.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => selectDomainTab(dom.id)}
                onKeyDown={(e) => {
                  if (domains.length === 0) return;
                  let nextIdx = -1;
                  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % domains.length;
                  else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + domains.length) % domains.length;
                  else if (e.key === 'Home') nextIdx = 0;
                  else if (e.key === 'End') nextIdx = domains.length - 1;
                  if (nextIdx >= 0) {
                    e.preventDefault();
                    selectDomainTab(domains[nextIdx].id, true);
                  }
                }}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition whitespace-nowrap ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-semibold text-[var(--text-inverse)]'
                    : 'border-[var(--border-soft)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span>{t(`domains.${dom.id}.label`)}</span>
                <span className="tabular-nums text-xs opacity-80">({formatCount(uiLanguage, activeCount)})</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-1 focus-within:border-[var(--accent-primary)] lg:w-72">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder={t('library.filterPlaceholder')}
            aria-label={t('library.filterAria')}
            className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => setFilterText('')}
              className="p-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              aria-label={t('search.clear')}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Categories Grid */}
      <div
        id={`domain-panel-${activeDomain}`}
        role="tabpanel"
        aria-labelledby={`domain-tab-${activeDomain}`}
      >
        {categories.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center space-y-2">
            <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
              {filterText.trim() ? t('library.emptyFilter') : t('library.emptyDomain')}
            </p>
            {filterText.trim() ? (
              <button
                type="button"
                onClick={() => setFilterText('')}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent-primary-soft)] px-4 text-sm font-semibold text-[var(--accent-primary)]"
              >
                {t('library.showAll')}
              </button>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">
                Ajoutez vos fichiers JSON dans{' '}
                <code className="rounded bg-[var(--bg-page-alt)] px-1.5 py-0.5 font-mono text-xs">
                  legacy-pwa/app/data/canonical/
                </code>{' '}
                puis exécutez{' '}
                <code className="rounded bg-[var(--bg-page-alt)] px-1.5 py-0.5 font-mono text-xs">
                  npm run data:build
                </code>
                .
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[2560px]:grid-cols-5">
            {categories.map((cat) => {
              if (cat.status === 'planned') {
                return (
                  <div
                    key={cat.id}
                    aria-disabled="true"
                    className="flex min-h-[84px] items-center justify-between gap-4 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-page-alt)]/70 p-4 opacity-70"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                        {cat.shortLabel}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-[var(--text-secondary)]">
                        {cat.title}
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-tertiary)]">{t('library.comingSoon')}</p>
                    </div>
                    <Lock className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
                  </div>
                );
              }

              const langs = cat.languages.map((code) => canonicalLanguageLabel(code)).join(', ');

              return (
                <Link
                  key={cat.id}
                  to={`/categorie/${encodeURIComponent(cat.id)}`}
                  className="group flex min-h-[84px] items-center justify-between gap-4 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-soft)] transition hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-card)]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                      {cat.shortLabel}
                    </p>
                    <h2 className="mt-0.5 truncate font-display text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                      {cat.title}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-tertiary)] tabular-nums">
                      {t(cat.hymnCount > 1 ? 'library.hymnPlural' : 'library.hymnSingular', {
                        count: formatCount(uiLanguage, cat.hymnCount),
                      })}
                      {langs ? ` · ${langs}` : ''}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-primary)]" />
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-soft)] pt-5 text-xs text-[var(--text-tertiary)]">
        <span>{t('library.reportPrompt')}</span>
        <Link
          to={`/signaler?scope=${reportScope}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--accent-primary-soft)]"
        >
          <Flag className="h-3.5 w-3.5" />
          <span>{t('library.reportAction')}</span>
        </Link>
      </footer>
    </div>
  );
}
