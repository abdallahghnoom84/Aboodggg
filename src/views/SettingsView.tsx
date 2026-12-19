import { Moon, Sun, Languages, Palette, Bell, Eye, Timer } from 'lucide-react';
import type { T } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n';
import { THEMES, type ThemeId } from '@/lib/themes';

interface SettingsViewProps {
  t: T;
  lang: Lang;
  setLang: (l: Lang) => void;
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  autoTransition: boolean;
  setAutoTransition: (v: boolean) => void;
  wakeLockEnabled: boolean;
  setWakeLockEnabled: (v: boolean) => void;
  wakeLockSupported: boolean;
  chimeVolume: number;
  setChimeVolume: (v: number) => void;
  dailyGoal: number;
  setDailyGoal: (v: number) => void;
  onPreviewChime: () => void;
}

function Toggle({
  checked,
  onChange,
  accent,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  accent: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="relative h-8 w-14 shrink-0 rounded-full transition-colors duration-300"
      style={{ background: checked ? accent : 'var(--c-surface-2)' }}
    >
      <span
        className="absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all duration-300"
        style={{ insetInlineStart: checked ? 28 : 4 }}
      />
    </button>
  );
}

export default function SettingsView(props: SettingsViewProps) {
  const {
    t, lang, setLang, themeId, setThemeId, dark, setDark,
    autoTransition, setAutoTransition, wakeLockEnabled, setWakeLockEnabled,
    wakeLockSupported, chimeVolume, setChimeVolume, dailyGoal, setDailyGoal,
    onPreviewChime,
  } = props;

  return (
    <div className="space-y-5 px-5 pb-8 pt-2">
      <header className="animate-fade-up">
        <h2 className="text-xl font-bold">{t('settings')}</h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--c-text-soft)' }}>
          {t('appTagline')}
        </p>
      </header>

      {/* language */}
      <section
        className="rounded-3xl p-5 shadow-sm animate-fade-up"
        style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}
      >
        <div className="flex items-center gap-2">
          <Languages size={18} style={{ color: 'var(--c-accent)' }} />
          <h3 className="text-sm font-bold">{t('language')}</h3>
        </div>
        <div className="mt-3 flex rounded-2xl p-1" style={{ background: 'var(--c-surface-2)' }}>
          {(['ar', 'en'] as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className="flex-1 rounded-xl py-2.5 text-sm font-bold transition-all duration-300"
              style={{
                background: lang === l ? 'var(--c-accent)' : 'transparent',
                color: lang === l ? 'var(--c-accent-text)' : 'var(--c-text-soft)',
              }}
            >
              {l === 'ar' ? 'العربية' : 'English'}
            </button>
          ))}
        </div>
      </section>

      {/* theme */}
      <section
        className="rounded-3xl p-5 shadow-sm animate-fade-up"
        style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', animationDelay: '60ms' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette size={18} style={{ color: 'var(--c-accent)' }} />
            <h3 className="text-sm font-bold">{t('theme')}</h3>
          </div>
          <button
            onClick={() => setDark(!dark)}
            className="flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold transition-colors"
            style={{ background: 'var(--c-surface-2)', color: 'var(--c-text-soft)' }}
          >
            {dark ? <Moon size={14} /> : <Sun size={14} />}
            {t('darkMode')}
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {THEMES.map((th) => {
            const selected = themeId === th.id;
            const swatch = dark ? th.swatchDark : th.swatch;
            return (
              <button
                key={th.id}
                onClick={() => setThemeId(th.id)}
                className="flex items-center gap-3 rounded-2xl p-3 text-start transition-all duration-300"
                style={{
                  border: selected ? '2px solid var(--c-accent)' : '2px solid var(--c-border)',
                  background: selected ? 'var(--c-accent-soft)' : 'transparent',
                }}
              >
                <span
                  className="h-9 w-9 shrink-0 rounded-full shadow-inner"
                  style={{
                    background: `linear-gradient(135deg, ${th.swatch} 50%, ${th.swatchDark} 50%)`,
                  }}
                />
                <span className="text-xs font-bold leading-tight" style={{ color: 'var(--c-text)' }}>
                  {t(th.nameKey)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* session behavior */}
      <section
        className="rounded-3xl p-5 shadow-sm animate-fade-up"
        style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', animationDelay: '120ms' }}
      >
        <div className="flex items-center gap-2">
          <Timer size={18} style={{ color: 'var(--c-accent)' }} />
          <h3 className="text-sm font-bold">{t('sessionsCount')}</h3>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">{t('autoTransition')}</p>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--c-text-soft)' }}>
              {t('autoTransitionHint')}
            </p>
          </div>
          <Toggle checked={autoTransition} onChange={setAutoTransition} accent="var(--c-accent)" />
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">{t('wakeLock')}</p>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--c-text-soft)' }}>
              {wakeLockSupported ? t('wakeLockHint') : t('wakeLockUnsupported')}
            </p>
          </div>
          <Toggle
            checked={wakeLockEnabled && wakeLockSupported}
            onChange={setWakeLockEnabled}
            accent={wakeLockSupported ? 'var(--c-accent)' : 'var(--c-border)'}
          />
        </div>

        <div className="mt-5 flex items-center gap-3">
          <Bell size={16} style={{ color: 'var(--c-text-soft)' }} />
          <span className="text-sm font-semibold">{t('chimeVolume')}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={chimeVolume}
            onChange={(e) => setChimeVolume(Number(e.target.value))}
            className="flex-1"
            aria-label={t('chimeVolume')}
          />
          <button
            onClick={onPreviewChime}
            className="rounded-full px-3 py-1.5 text-xs font-bold"
            style={{ background: 'var(--c-accent-soft)', color: 'var(--c-accent)' }}
          >
            {t('previewChime')}
          </button>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">{t('dailyGoal')}</p>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={10}
              max={600}
              step={10}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Math.min(600, Math.max(10, Number(e.target.value) || 10)))}
              className="w-20 rounded-xl px-3 py-1.5 text-center text-sm font-bold outline-none"
              style={{ background: 'var(--c-surface-2)', color: 'var(--c-text)' }}
            />
            <span className="text-xs font-semibold" style={{ color: 'var(--c-text-soft)' }}>
              {t('goalMinutes')}
            </span>
          </div>
        </div>
      </section>

      {/* screen wake section icon */}
      <div className="flex items-center justify-center gap-2 pt-1 text-xs" style={{ color: 'var(--c-text-soft)' }}>
        <Eye size={13} />
        <span>{t('appTagline')}</span>
      </div>
    </div>
  );
}
