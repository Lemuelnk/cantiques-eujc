import {
  ArrowRight,
  Clock,
  Code2,
  ExternalLink,
  Flag,
  Globe,
  Handshake,
  Heart,
  Info,
  Languages,
  Mail,
  Mic,
  Music,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {formatCount} from '../core/i18n';
import {SOURCE_REPO_URL} from '../core/seo';
import {useApp} from '../services/AppContext';
import {AndroidDownloadButton} from '../ui/AndroidDownloadButton';
import {Link} from '../ui/router';

export function MorePage() {
  const {favorites, recents, uiLanguage, t} = useApp();

  const items = [
    {
      to: '/favoris',
      icon: Heart,
      title: t('nav.favorites'),
      subtitle: t(favorites.length > 1 ? 'favorites.countPlural' : 'favorites.count', {
        count: formatCount(uiLanguage, favorites.length),
      }),
    },
    {
      to: '/historique',
      icon: Clock,
      title: t('more.history'),
      subtitle: t(recents.length > 1 ? 'more.recentCountPlural' : 'more.recentCountSingular', {
        count: formatCount(uiLanguage, recents.length),
      }),
    },
    {
      to: '/parametres',
      icon: Settings,
      title: t('nav.settings'),
      subtitle: t('more.settingsSub'),
    },
    {
      to: '/signaler?scope=global',
      icon: Flag,
      title: t('more.report'),
      subtitle: t('more.reportSub'),
    },
    {
      to: '/contribuer',
      icon: Users,
      title: t('more.contribute'),
      subtitle: t('more.contributeSub'),
    },
    {
      to: '/apropos',
      icon: Info,
      title: t('more.about'),
      subtitle: t('more.aboutSub'),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
          {t('more.title')}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t('more.subtitle')}
        </p>
      </div>

      <div className="divide-y divide-[var(--border-soft)] overflow-hidden rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)] sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent sm:shadow-none">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="flex min-h-[72px] items-center justify-between gap-4 px-5 py-4 transition hover:bg-[var(--bg-page-alt)] sm:rounded-2xl sm:border sm:border-[var(--border-soft)] sm:bg-[var(--bg-elevated)] sm:shadow-[var(--shadow-soft)] sm:hover:border-[var(--border-strong)]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</p>
                  <p className="truncate text-xs text-[var(--text-secondary)]">{item.subtitle}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function AboutPage() {
  const {stats, effectiveTheme, uiLanguage, t} = useApp();

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-8 text-center shadow-[var(--shadow-card)] space-y-4">
        <img
          src={
            effectiveTheme === 'dark'
              ? '/assets/logo/logo-cantiques-eujc-dark.svg'
              : '/assets/logo/logo-cantiques-eujc.svg'
          }
          alt="EUJC"
          className="mx-auto h-20 w-20 rounded-full object-contain"
        />
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            {t('app.name')}
          </h1>
          <p className="text-sm font-medium text-[var(--accent-primary)]">
            {t('about.version')}
          </p>
        </div>
        <p className="mx-auto max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {t('about.mission')}
        </p>
      </div>

      {stats && (
        <div className="grid grid-cols-1 gap-2 min-[320px]:grid-cols-3 sm:gap-3">
          <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-3 text-center sm:p-5">
            <p className="font-display text-xl font-bold tabular-nums text-[var(--accent-primary)] sm:text-2xl">
              {formatCount(uiLanguage, stats.uniqueHymns)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[var(--text-secondary)] sm:text-xs">
              {t('about.hymns')}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-3 text-center sm:p-5">
            <p className="font-display text-xl font-bold tabular-nums text-[var(--accent-primary)] sm:text-2xl">
              {formatCount(uiLanguage, stats.activeCategories)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[var(--text-secondary)] sm:text-xs">
              {t('about.activeCategories')}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-3 text-center sm:p-5">
            <p className="font-display text-xl font-bold tabular-nums text-[var(--accent-primary)] sm:text-2xl">
              {formatCount(uiLanguage, stats.knownLanguagesCount)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[var(--text-secondary)] sm:text-xs">
              {t('about.languages')}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {stats && (
          <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 space-y-3 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              {t('about.byLanguage')}
            </h2>
            <div className="divide-y divide-[var(--border-soft)]">
              {stats.languages.map((lang) => (
                <div key={lang.code} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-[var(--text-primary)]">{lang.label}</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {t('about.versions', {count: formatCount(uiLanguage, lang.count)})}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className={`space-y-6 ${stats ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
          <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              {t('about.editionTitle')}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {t('about.editionDesc')}
            </p>
          </section>

          <div className="divide-y divide-[var(--border-soft)] overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)]">
            <AndroidDownloadButton variant="row" />
            <a
              href="https://cantiques-eujc.lnk-studio.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[56px] items-center justify-between gap-3 px-5 py-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Globe className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate">{t('about.onlineApp')}</span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            </a>
            <a
              href={SOURCE_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[56px] items-center justify-between gap-3 px-5 py-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Code2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate">{t('about.sourceCode')}</span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            </a>
            <a
              href="https://lnk-studio.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[56px] items-center justify-between gap-3 px-5 py-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Code2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate">{t('about.developedBy')}</span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            </a>
            <a
              href="mailto:contact@lnk-studio.com"
              className="flex min-h-[56px] items-center justify-between gap-3 px-5 py-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Mail className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate">{t('about.contact')}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            </a>
            <Link
              to="/signaler?scope=global"
              className="flex min-h-[56px] items-center justify-between gap-3 px-5 py-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page-alt)]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Flag className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <span>{t('more.report')}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            </Link>
          </div>
        </div>
      </div>

      <p className="text-center text-xs leading-relaxed text-[var(--text-tertiary)]">
        {t('about.footer')}
      </p>
    </div>
  );
}

export function ContributePage() {
  const {t} = useApp();

  const tracks = [
    {
      icon: Code2,
      title: t('contribute.trackDevTitle'),
      desc: t('contribute.trackDevDesc'),
    },
    {
      icon: Music,
      title: t('contribute.trackContentTitle'),
      desc: t('contribute.trackContentDesc'),
    },
    {
      icon: Languages,
      title: t('contribute.trackTranslationTitle'),
      desc: t('contribute.trackTranslationDesc'),
    },
    {
      icon: Mic,
      title: t('contribute.trackAudioTitle'),
      desc: t('contribute.trackAudioDesc'),
    },
    {
      icon: ShieldCheck,
      title: t('contribute.trackModerationTitle'),
      desc: t('contribute.trackModerationDesc'),
    },
    {
      icon: Handshake,
      title: t('contribute.trackSupportTitle'),
      desc: t('contribute.trackSupportDesc'),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-8 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
          {t('contribute.title')}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          {t('contribute.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tracks.map((tr) => {
          const Icon = tr.icon;
          return (
            <div
              key={tr.title}
              className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-5 space-y-2.5"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                {tr.title}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{tr.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          {t('contribute.quickActions')}
        </h2>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/signaler?scope=global&type=nouveau_cantique"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--text-inverse)]"
          >
            <Music className="h-4 w-4" />
            <span>{t('contribute.proposeHymn')}</span>
          </Link>
          <Link
            to="/signaler?scope=global"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-4 text-sm font-semibold text-[var(--text-primary)]"
          >
            <Flag className="h-4 w-4" />
            <span>{t('contribute.reportOrFix')}</span>
          </Link>
          <a
            href={SOURCE_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-4 text-sm font-semibold text-[var(--text-primary)]"
          >
            <span>{t('contribute.githubRepo')}</span>
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
