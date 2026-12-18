import {CheckCircle2, Download, Globe, HardDriveDownload, Headphones, Trash2, Upload} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';
import {formatCount, isPartialLocale, UI_LANGUAGES} from '../core/i18n';
import type {UiLanguagePreference} from '../core/types';
import {useApp} from '../services/AppContext';
import {useAudio} from '../services/AudioContext';
import {formatAudioStorageSize} from '../services/audioService';
import {precacheAllOfflineData} from '../services/catalogService';
import {AndroidDownloadButton} from '../ui/AndroidDownloadButton';
import {PWAInstallButton} from '../ui/PWAInstallButton';
import {ReaderPreferencesPanel} from '../ui/ReaderPreferencesPanel';

export function SettingsPage() {
  const {
    stats,
    preferences,
    uiLanguage,
    t,
    updatePreferences,
    exportUserDataJson,
    importUserDataJson,
    showToast,
  } = useApp();
  const {storageStats, refreshStorageStats, clearStreamCache, clearAllAudio} = useAudio();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [offlineSyncing, setOfflineSyncing] = useState(false);
  const [offlineProgress, setOfflineProgress] = useState<{done: number; total: number} | null>(
    null,
  );

  useEffect(() => {
    void refreshStorageStats();
  }, [refreshStorageStats]);

  const selectedLangPref: UiLanguagePreference = preferences.uiLanguage ?? 'system';

  const handleExport = () => {
    const json = exportUserDataJson();
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cantiques-eujc-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(t('settings.exportSuccess'), 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importUserDataJson(text);
      showToast(t('settings.importSuccess'), 'success');
    } catch {
      showToast(t('settings.importError'), 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handlePrecacheAll = async () => {
    setOfflineSyncing(true);
    try {
      const result = await precacheAllOfflineData((done, total) => {
        setOfflineProgress({done, total});
      });
      showToast(
        t('settings.offlineDoneToast', {count: formatCount(uiLanguage, result.cached)}),
        'success',
      );
    } catch {
      showToast(t('settings.offlineErrorToast'), 'error');
    } finally {
      setOfflineSyncing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6 2xl:max-w-[1600px] min-[2560px]:max-w-[1920px]">
      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
          {t('settings.title')}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t('settings.subtitle')}
        </p>
      </div>

      <div className="fold-split-2col grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">

      {/* Interface Language */}
      <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-soft)] space-y-4 sm:p-6">
        <div className="flex items-center gap-2.5">
          <Globe className="h-5 w-5 shrink-0 text-[var(--accent-primary)]" />
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {t('settings.languageTitle')}
          </h2>
        </div>
        <p className="text-sm text-[var(--text-secondary)]">{t('settings.languageDesc')}</p>

        <div className="grid grid-cols-1 gap-2 min-[320px]:grid-cols-2 sm:grid-cols-3" role="radiogroup" aria-label={t('settings.languageTitle')}>
          <button
            type="button"
            role="radio"
            aria-checked={selectedLangPref === 'system'}
            onClick={() => updatePreferences({uiLanguage: 'system'})}
            className={`flex min-h-[52px] flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-left transition ${
              selectedLangPref === 'system'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
            }`}
          >
            <span className="text-sm font-semibold">{t('settings.languageSystem')}</span>
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
              {uiLanguage}
            </span>
          </button>

          {UI_LANGUAGES.map((lang) => {
            const active = selectedLangPref === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => updatePreferences({uiLanguage: lang.code})}
                className={`flex min-h-[52px] flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-left transition ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span className="text-sm font-semibold">{lang.nativeLabel}</span>
                <span className="text-[11px] text-[var(--text-secondary)]">{lang.englishLabel}</span>
              </button>
            );
          })}
        </div>

        {isPartialLocale(uiLanguage) && (
          <p className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
            {t('settings.languagePartialNotice')}
          </p>
        )}
      </section>

      {/* Appearance & Reading Comfort */}
      <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-soft)] space-y-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          {t('settings.displayTitle')}
        </h2>
        <ReaderPreferencesPanel wakeLockSwitchId="settings-wake-lock-switch" />
      </section>
        </div>

        <div className="space-y-6 lg:col-span-5 lg:sticky lg:top-22">
      {/* Offline, PWA & Android App */}
      <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-soft)] space-y-4 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          {t('settings.offlineTitle')}
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          {t('settings.offlineDesc', {
            categories: stats ? formatCount(uiLanguage, stats.activeCategories) : '-',
            hymns: stats ? formatCount(uiLanguage, stats.uniqueHymns) : '-',
          })}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={offlineSyncing}
            onClick={handlePrecacheAll}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--text-inverse)] transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 sm:w-auto"
          >
            <HardDriveDownload className="h-4 w-4 shrink-0" />
            <span>
              {offlineSyncing && offlineProgress
                ? t('settings.offlineProgress', {
                    done: formatCount(uiLanguage, offlineProgress.done),
                    total: formatCount(uiLanguage, offlineProgress.total),
                  })
                : t('settings.offlineButton')}
            </span>
          </button>

          <PWAInstallButton className="w-full sm:w-auto" />
        </div>

        {offlineProgress && offlineProgress.done === offlineProgress.total && !offlineSyncing && (
          <p className="flex items-center gap-2 text-xs font-medium text-[#1F6F50] dark:text-[#59C99B]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{t('settings.offlineReady')}</span>
          </p>
        )}

        <AndroidDownloadButton variant="panel" />
      </section>

      {/* User Data Export / Import */}
      <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-soft)] space-y-4 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          {t('settings.backupTitle')}
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">{t('settings.backupDesc')}</p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page)] sm:w-auto"
          >
            <Download className="h-4 w-4" />
            <span>{t('settings.exportJson')}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-page)] sm:w-auto"
          >
            <Upload className="h-4 w-4" />
            <span>{t('settings.importJson')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </section>
      {/* Audio & Offline Cache */}
      {storageStats.supported && (
        <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-soft)] space-y-4 sm:p-6">
          <div className="flex items-center gap-2.5">
            <Headphones className="h-5 w-5 shrink-0 text-[var(--accent-teal)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              {t('audio.settingsTitle')}
            </h2>
          </div>
          <p className="text-sm tabular-nums text-[var(--text-secondary)]">
            {t('audio.settingsDesc', {
              offlineCount: formatCount(uiLanguage, storageStats.offlineCount),
              offlineSize: formatAudioStorageSize(storageStats.offlineBytes),
              cacheSize: formatAudioStorageSize(storageStats.streamCacheBytes),
            })}
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={storageStats.streamCacheBytes <= 0 && storageStats.streamCacheCount <= 0}
              onClick={async () => {
                await clearStreamCache();
                showToast(t('audio.cacheClearedToast'), 'info');
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-4 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-page)] disabled:opacity-45"
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>{t('audio.clearStreamCache')}</span>
            </button>
            {(storageStats.offlineCount > 0 ||
              storageStats.streamCacheBytes > 0 ||
              storageStats.streamCacheCount > 0) && (
              <button
                type="button"
                onClick={async () => {
                  await clearAllAudio();
                  showToast(t('audio.allClearedToast'), 'info');
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page-alt)] px-4 text-sm font-semibold text-[#B4303A] transition hover:bg-[var(--bg-page)] dark:text-[#FF8A93]"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>{t('audio.clearAllAudio')}</span>
              </button>
            )}
          </div>
        </section>
      )}
        </div>
      </div>
    </div>
  );
}
