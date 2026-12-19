import { Volume2, VolumeX, Music4, Play } from 'lucide-react';
import { AMBIENT_IDS, audioEngine } from '@/lib/audio';
import type { AmbientId } from '@/lib/audio';
import type { Lang, T } from '@/lib/i18n';

interface SoundsViewProps {
  t: T;
  lang: Lang;
  volumes: Record<AmbientId, number>;
  active: Record<AmbientId, boolean>;
  onToggle: (id: AmbientId, on: boolean) => void;
  onVolume: (id: AmbientId, vol: number) => void;
  masterMuted: boolean;
  onMasterMute: () => void;
  chimeVolume: number;
  setChimeVolume: (v: number) => void;
  previewChime: () => void;
}

const LABEL_KEYS: Record<AmbientId, 'gentleRain' | 'brownNoise' | 'whiteNoise' | 'windNature'> = {
  rain: 'gentleRain',
  brown: 'brownNoise',
  white: 'whiteNoise',
  wind: 'windNature',
};

const DESCRIPTIONS: Record<AmbientId, { ar: string; en: string }> = {
  rain: { ar: 'همهمة مطر ناعمة تخفف التشتت', en: 'Soft rainfall texture that hushes distractions' },
  brown: { ar: 'صوت عميق يهدئ الصمت المحيط', en: 'Deep, low hum that softens silence' },
  white: { ar: 'درع صوتي يغطي الضجيج الخارجي', en: 'A sonic shield that covers outside noise' },
  wind: { ar: 'هبّات رياح بطيئة كأنها في وادٍ', en: 'Slow gusts, like wind through a valley' },
};

export default function SoundsView(props: SoundsViewProps) {
  const { t, lang, volumes, active, onToggle, onVolume, masterMuted, onMasterMute, chimeVolume, setChimeVolume, previewChime } = props;

  return (
    <div className="space-y-4 px-5 pb-8 pt-2">
      <header className="animate-fade-up">
        <h2 className="text-xl font-bold">{t('soundMixer')}</h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--c-text-soft)' }}>
          {t('soundMixerHint')}
        </p>
      </header>

      <div className="flex justify-center">
        <button
          onClick={onMasterMute}
          className="flex items-center gap-2.5 rounded-full px-6 py-3 text-sm font-bold shadow-md transition-all active:scale-95"
          style={{
            background: masterMuted ? 'var(--c-danger)' : 'var(--c-accent)',
            color: masterMuted ? '#fff' : 'var(--c-accent-text)',
          }}
        >
          {masterMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          {t('masterMute')}
        </button>
      </div>

      <div className="space-y-3">
        {AMBIENT_IDS.map((id, i) => {
          const on = active[id];
          return (
            <div
              key={id}
              className="rounded-3xl p-4 shadow-sm animate-fade-up"
              style={{
                background: 'var(--c-surface)',
                border: on ? '1.5px solid var(--c-accent)' : '1.5px solid var(--c-border)',
                animationDelay: `${i * 60}ms`,
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold">{t(LABEL_KEYS[id])}</h3>
                  <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--c-text-soft)' }}>
                    {DESCRIPTIONS[id][lang]}
                  </p>
                </div>
                <button
                  onClick={() => onToggle(id, !on)}
                  role="switch"
                  aria-checked={on}
                  className="relative h-8 w-14 shrink-0 rounded-full transition-colors duration-300"
                  style={{ background: on ? 'var(--c-accent)' : 'var(--c-surface-2)' }}
                >
                  <span
                    className="absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all duration-300"
                    style={{ insetInlineStart: on ? 28 : 4 }}
                  />
                </button>
              </div>
              {on && (
                <div className="mt-3 flex items-center gap-3">
                  <Volume2 size={16} style={{ color: 'var(--c-text-soft)' }} />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={volumes[id]}
                    onChange={(e) => onVolume(id, Number(e.target.value))}
                    className="flex-1"
                    aria-label={`${t(LABEL_KEYS[id])} ${t('sessions')}`}
                  />
                  <span className="w-10 text-end text-xs font-bold tabular-nums" style={{ color: 'var(--c-text-soft)' }}>
                    {Math.round(volumes[id] * 100)}%
                  </span>
                </div>
              )}
            </div>
          );
        })}

        <div
          className="rounded-3xl p-4 shadow-sm animate-fade-up"
          style={{ background: 'var(--c-surface)', border: '1.5px solid var(--c-border)', animationDelay: '240ms' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold">{t('sessionChime')}</h3>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--c-text-soft)' }}>
                {t('autoTransitionHint')}
              </p>
            </div>
            <button
              onClick={previewChime}
              aria-label={t('previewChime')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{ background: 'var(--c-accent-soft)', color: 'var(--c-accent)' }}
            >
              <Play size={16} />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <Music4 size={16} style={{ color: 'var(--c-text-soft)' }} />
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
            <span className="w-10 text-end text-xs font-bold tabular-nums" style={{ color: 'var(--c-text-soft)' }}>
              {Math.round(chimeVolume * 100)}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
