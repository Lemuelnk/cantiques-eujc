import {Monitor, Moon, Smartphone, Sun} from 'lucide-react';
import type {FontPreference, TextScaleOption, ThemePreference} from '../core/types';
import {useApp} from '../services/AppContext';

export function ReaderPreferencesPanel({
  wakeLockSwitchId = 'wake-lock-switch',
}: {
  wakeLockSwitchId?: string;
}) {
  const {preferences, t, updatePreferences} = useApp();

  const themeOptions: Array<{id: ThemePreference; label: string; icon: typeof Sun}> = [
    {id: 'system', label: t('theme.system'), icon: Monitor},
    {id: 'light', label: t('theme.light'), icon: Sun},
    {id: 'dark', label: t('theme.dark'), icon: Moon},
  ];

  const scaleOptions: Array<{value: TextScaleOption; label: string; sample: string}> = [
    {value: 0.85, label: t('prefs.scaleSm'), sample: 'A'},
    {value: 1, label: t('prefs.scaleMd'), sample: 'A'},
    {value: 1.15, label: t('prefs.scaleLg'), sample: 'A'},
    {value: 1.3, label: t('prefs.scaleXl'), sample: 'A'},
  ];

  const fontOptions: Array<{id: FontPreference; label: string; desc: string}> = [
    {id: 'open-sans', label: 'Open Sans', desc: t('prefs.fontOpenSansDesc')},
    {id: 'lora', label: 'Lora', desc: t('prefs.fontLoraDesc')},
    {id: 'atkinson', label: 'Atkinson', desc: t('prefs.fontAtkinsonDesc')},
    {id: 'system', label: t('prefs.fontSystem'), desc: t('prefs.fontSystemDesc')},
  ];

  return (
    <div className="space-y-6">
      {/* Live Typography Preview */}
      <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] px-4 py-3.5">
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
          {t('prefs.previewLabel')}
        </p>
        <p
          className="font-reader leading-relaxed text-[var(--text-primary)]"
          style={{fontSize: 'calc(16px * var(--reader-scale))'}}
        >
          {t('prefs.previewSample')}
        </p>
      </div>

      {/* Theme */}
      <div>
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
          {t('prefs.appearance')}
        </p>
        <div className="grid grid-cols-1 gap-2 min-[320px]:grid-cols-3">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = preferences.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => updatePreferences({theme: opt.id})}
                className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition sm:gap-2 sm:px-3 sm:text-sm ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary)]'
                    : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Text Scale */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
            {t('prefs.textSize')}
          </p>
          <span className="text-xs font-semibold tabular-nums text-[var(--accent-primary)]">
            {Math.round(preferences.textScale * 100)} %
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 min-[320px]:grid-cols-4 sm:gap-2">
          {scaleOptions.map((opt) => {
            const active = preferences.textScale === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => updatePreferences({textScale: opt.value})}
                className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-1.5 py-2 text-center transition sm:px-2 ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  className="font-semibold leading-none"
                  style={{fontSize: `${Math.round(16 * opt.value)}px`}}
                >
                  {opt.sample}
                </span>
                <span className="mt-1 text-[10px] leading-tight sm:text-[11px]">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Font Family */}
      <div>
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
          {t('prefs.fontTitle')}
        </p>
        <div className="grid grid-cols-1 gap-2 min-[320px]:grid-cols-2">
          {fontOptions.map((opt) => {
            const active = preferences.font === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => updatePreferences({font: opt.id})}
                className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition sm:px-3.5 ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-soft)] bg-[var(--bg-page-alt)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span className="text-xs font-semibold sm:text-sm">{opt.label}</span>
                <span className="text-[11px] leading-snug text-[var(--text-secondary)] sm:text-xs">
                  {opt.desc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Wake Lock */}
      <label
        htmlFor={wakeLockSwitchId}
        className="flex min-h-[56px] cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page-alt)] px-4 py-3"
      >
        <div className="flex items-center gap-3">
          <Smartphone className="h-5 w-5 shrink-0 text-[var(--accent-primary)]" />
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {t('hymn.keepScreenOn')}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {t('prefs.wakeLockDesc')}
            </p>
          </div>
        </div>
        <input
          id={wakeLockSwitchId}
          type="checkbox"
          checked={preferences.keepScreenOn}
          onChange={(e) => updatePreferences({keepScreenOn: e.target.checked})}
          className="h-5 w-5 shrink-0 accent-[var(--accent-primary)]"
        />
      </label>
    </div>
  );
}
