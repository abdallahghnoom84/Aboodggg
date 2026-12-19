import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Timer, Music4, History as HistoryIcon, Settings as SettingsIcon, Languages, Coffee, Brain, VolumeX, Sun, Moon } from 'lucide-react';
import TimerView from '@/views/TimerView';
import SoundsView from '@/views/SoundsView';
import HistoryView from '@/views/HistoryView';
import SettingsView from '@/views/SettingsView';
import { createT, type Lang } from '@/lib/i18n';
import { THEMES, themeClass, type ThemeId } from '@/lib/themes';
import { audioEngine, type AmbientId } from '@/lib/audio';
import { usePersistentState, usePersistentList } from '@/lib/storage';
import { useWakeLock } from '@/lib/wakelock';
import type { SessionEntry, QuickNote } from '@/lib/types';

type Tab = 'timer' | 'sounds' | 'history' | 'settings';

interface PersistedSettings {
  focusMinutes: number;
  breakMinutes: number;
  totalSessions: number;
  subject: string;
  themeId: ThemeId;
  lang: Lang;
  dark: boolean;
  autoTransition: boolean;
  wakeLockEnabled: boolean;
  chimeVolume: number;
  dailyGoal: number;
  masterMuted: boolean;
  volumes: Record<AmbientId, number>;
  active: Record<AmbientId, boolean>;
}

const DEFAULT_SETTINGS: PersistedSettings = {
  focusMinutes: 25,
  breakMinutes: 5,
  totalSessions: 4,
  subject: '',
  themeId: 'navy',
  lang: 'ar',
  dark: false,
  autoTransition: true,
  wakeLockEnabled: true,
  chimeVolume: 0.6,
  dailyGoal: 120,
  masterMuted: false,
  volumes: { rain: 0.5, brown: 0.5, white: 0.4, wind: 0.5 },
  active: { rain: false, brown: false, white: false, wind: false },
};

function loadSettings(): PersistedSettings {
  try {
    const raw = localStorage.getItem('focus.settings');
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<PersistedSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [settings, setSettings] = useState<PersistedSettings>(loadSettings);
  const [tab, setTab] = useState<Tab>('timer');
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [sessionIndex, setSessionIndex] = useState(0); // completed focus sessions in current cycle
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(settings.focusMinutes * 60);
  const [zen, setZen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const { items: sessions, setItems: setSessions } = usePersistentList<SessionEntry>('focus.sessions', []);
  const { items: notes, setItems: setNotes } = usePersistentList<QuickNote>('focus.notes', []);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const isRTL = settings.lang === 'ar';
  const t = useMemo(() => createT(settings.lang), [settings.lang]);
  const activeTheme = THEMES.find((th) => th.id === settings.themeId) ?? THEMES[0];

  const patch = useCallback((p: Partial<PersistedSettings>) => {
    setSettings((s) => ({ ...s, ...p }));
  }, []);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((m) => (m === msg ? null : m)), 2600);
  }, []);

  // persist settings
  useEffect(() => {
    localStorage.setItem('focus.settings', JSON.stringify(settings));
  }, [settings]);

  // apply theme + language to document
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-navy', 'theme-sage', 'theme-lavender', 'theme-slate', 'theme-sand',
      'theme-navy-dark', 'theme-sage-dark', 'theme-lavender-dark', 'theme-slate-dark', 'theme-sand-dark');
    const cls = themeClass(settings.themeId, settings.dark);
    root.classList.add(cls);
    root.lang = settings.lang;
    root.dir = isRTL ? 'rtl' : 'ltr';
    document.body.classList.toggle('font-latin', !isRTL);
    const meta = document.querySelector<HTMLMetaElement>('#meta-theme-color');
    if (meta) meta.content = activeTheme.metaColor;
    document.title = isRTL ? 'فوكَس — مؤقت التركيز' : 'Focus — Study Timer';
  }, [settings.themeId, settings.dark, settings.lang, isRTL, activeTheme.metaColor]);

  // register service worker (offline support)
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  // master mute -> audio engine
  useEffect(() => {
    audioEngine.setMasterMuted(settings.masterMuted);
  }, [settings.masterMuted]);

  const totalSeconds =
    (phase === 'focus' ? settings.focusMinutes : settings.breakMinutes) * 60;

  const resetToPhase = useCallback((p: 'focus' | 'break') => {
    const s = settingsRef.current;
    setPhase(p);
    setRemaining((p === 'focus' ? s.focusMinutes : s.breakMinutes) * 60);
    setRunning(false);
  }, []);

  const logFocusSession = useCallback(
    (minutes: number, subject: string) => {
      if (minutes < 1) return;
      const entry: SessionEntry = {
        id: crypto.randomUUID(),
        endedAt: new Date().toISOString(),
        duration: minutes,
        subject: subject.trim(),
      };
      setSessions([entry, ...sessions]);
    },
    [sessions, setSessions]
  );

  const advance = useCallback(() => {
    const s = settingsRef.current;
    if (phase === 'focus') {
      logFocusSession(s.focusMinutes, s.subject);
      const nextIndex = sessionIndex + 1;
      setSessionIndex(nextIndex);
      if (nextIndex >= s.totalSessions) {
        toast(t('toastSessionDone'));
        setSessionIndex(0);
        resetToPhase('focus');
        setRunning(false);
        return;
      }
      if (s.autoTransition) {
        toast(t('toastSessionDone'));
        setPhase('break');
        setRemaining(s.breakMinutes * 60);
        audioEngine.playChime(s.chimeVolume);
        setRunning(true);
      } else {
        toast(t('toastSessionDone'));
        audioEngine.playChime(s.chimeVolume);
        setPhase('break');
        setRemaining(s.breakMinutes * 60);
        setRunning(false);
      }
    } else {
      // break finished
      audioEngine.playChime(s.chimeVolume);
      if (s.autoTransition) {
        toast(t('toastBreakDone'));
        setPhase('focus');
        setRemaining(s.focusMinutes * 60);
        setRunning(true);
      } else {
        toast(t('toastBreakDone'));
        setPhase('focus');
        setRemaining(s.focusMinutes * 60);
        setRunning(false);
      }
    }
  }, [phase, sessionIndex, logFocusSession, resetToPhase, t, toast]);

  // countdown tick
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          window.setTimeout(advance, 0);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, advance]);

  // keep screen awake while running and enabled
  const wake = useWakeLock(running && settings.wakeLockEnabled);
  useEffect(() => {
    if (running && settings.wakeLockEnabled && !wake.supported) {
      // surface once per run
      toast(t('wakeLockUnsupported'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, settings.wakeLockEnabled, wake.supported]);

  const start = useCallback(() => {
    audioEngine.unlock();
    setRunning(true);
  }, []);

  const handleSkip = useCallback(() => {
    if (phase === 'focus') {
      // skip to break without logging
      setPhase('break');
      setRemaining(settingsRef.current.breakMinutes * 60);
      setRunning(false);
    } else {
      setPhase('focus');
      setRemaining(settingsRef.current.focusMinutes * 60);
      setRunning(false);
    }
  }, [phase]);

  // restart countdown when durations change while paused
  useEffect(() => {
    if (!running) {
      setRemaining((phase === 'focus' ? settings.focusMinutes : settings.breakMinutes) * 60);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.focusMinutes, settings.breakMinutes]);

  const handleToggleAmbient = useCallback(
    (id: AmbientId, on: boolean) => {
      audioEngine.unlock();
      audioEngine.setAmbient(id, on, settingsRef.current.volumes[id]);
      patch({ active: { ...settingsRef.current.active, [id]: on } });
    },
    [patch]
  );

  const handleVolumeAmbient = useCallback(
    (id: AmbientId, vol: number) => {
      audioEngine.setVolume(id, vol);
      patch({ volumes: { ...settingsRef.current.volumes, [id]: vol } });
    },
    [patch]
  );

  const handleToggleNote = useCallback(
    (id: string) => {
      setNotes(notes.map((n) => (n.id === id ? { ...n, done: !n.done } : n)));
    },
    [notes, setNotes]
  );

  const handleDeleteNote = useCallback(
    (id: string) => setNotes(notes.filter((n) => n.id !== id)),
    [notes, setNotes]
  );

  const handleAddNote = useCallback(
    (note: QuickNote) => setNotes([note, ...notes]),
    [notes, setNotes]
  );

  const headerVisible = !zen;
  const isBreak = phase === 'break';

  const tabs: Array<{ id: Tab; label: string; icon: typeof Timer }> = [
    { id: 'timer', label: t('timer'), icon: Timer },
    { id: 'sounds', label: t('sounds'), icon: Music4 },
    { id: 'history', label: t('history'), icon: HistoryIcon },
    { id: 'settings', label: t('settings'), icon: SettingsIcon },
  ];

  return (
    <div
      className="min-h-[100dvh] transition-theme"
      style={{
        background: isBreak && running
          ? `linear-gradient(180deg, var(--c-break-soft), var(--c-bg) 45%)`
          : `linear-gradient(180deg, var(--c-accent-soft), var(--c-bg) 40%)`,
      }}
    >
      {/* header */}
      {headerVisible && (
        <header
          className="sticky top-0 z-40 flex items-center justify-between px-5 pb-3 pt-[calc(env(safe-area-inset-top)+12px)]"
          style={{ backdropFilter: 'blur(12px)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-[color:var(--c-accent-text)]"
              style={{ background: isBreak ? 'var(--c-break)' : 'var(--c-accent)' }}
            >
              {isBreak ? <Coffee size={19} /> : <Brain size={19} />}
            </div>
            <div>
              <h1 className="text-lg font-extrabold leading-tight">{t('appName')}</h1>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--c-text-soft)' }}>
                {isBreak ? t('breakTitle') : t('focusTitle')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {settings.masterMuted && (
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full"
                style={{ background: 'var(--c-surface-2)', color: 'var(--c-danger)' }}
                title={t('masterMute')}
              >
                <VolumeX size={16} />
              </span>
            )}
            <button
              onClick={() => patch({ lang: settings.lang === 'ar' ? 'en' : 'ar' })}
              className="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors"
              style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', color: 'var(--c-text)' }}
            >
              <Languages size={14} />
              {settings.lang === 'ar' ? 'EN' : 'ع'}
            </button>
            <button
              onClick={() => patch({ dark: !settings.dark })}
              aria-label={t('darkMode')}
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors"
              style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', color: 'var(--c-text)' }}
            >
              {settings.dark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </header>
      )}

      {/* main */}
      <main className="mx-auto w-full max-w-md px-0 pb-32" style={{ paddingTop: zen ? 'calc(env(safe-area-inset-top)+24px)' : 0 }}>
        {tab === 'timer' && (
          <TimerView
            t={t}
            isRTL={isRTL}
            phase={phase}
            running={running}
            remaining={remaining}
            totalSeconds={totalSeconds}
            sessionIndex={sessionIndex}
            totalSessions={settings.totalSessions}
            subject={settings.subject}
            setSubject={(v) => patch({ subject: v })}
            focusMinutes={settings.focusMinutes}
            setFocusMinutes={(v) => patch({ focusMinutes: v })}
            breakMinutes={settings.breakMinutes}
            setBreakMinutes={(v) => patch({ breakMinutes: v })}
            totalSessionsSet={(v) => patch({ totalSessions: v })}
            zen={zen}
            setZen={setZen}
            onStart={start}
            onPause={() => setRunning(false)}
            onReset={() => {
              setRunning(false);
              resetToPhase(phase);
            }}
            onSkip={handleSkip}
            onToggleMasterMute={() => patch({ masterMuted: !settings.masterMuted })}
            masterMuted={settings.masterMuted}
            notes={notes}
            onAddNote={handleAddNote}
            onToggleNote={handleToggleNote}
            onDeleteNote={handleDeleteNote}
            toast={toast}
          />
        )}

        {tab === 'sounds' && (
          <SoundsView
            t={t}
            lang={settings.lang}
            volumes={settings.volumes}
            active={settings.active}
            onToggle={handleToggleAmbient}
            onVolume={handleVolumeAmbient}
            masterMuted={settings.masterMuted}
            onMasterMute={() => patch({ masterMuted: !settings.masterMuted })}
            chimeVolume={settings.chimeVolume}
            setChimeVolume={(v) => patch({ chimeVolume: v })}
            previewChime={() => {
              audioEngine.unlock();
              audioEngine.playChime(settings.chimeVolume);
            }}
          />
        )}

        {tab === 'history' && (
          <HistoryView
            t={t}
            isRTL={isRTL}
            sessions={sessions}
            onDeleteSession={(id) => setSessions(sessions.filter((s) => s.id !== id))}
            dailyGoal={settings.dailyGoal}
            setDailyGoal={(v) => patch({ dailyGoal: v })}
          />
        )}

        {tab === 'settings' && (
          <SettingsView
            t={t}
            lang={settings.lang}
            setLang={(l) => patch({ lang: l })}
            themeId={settings.themeId}
            setThemeId={(id) => patch({ themeId: id })}
            dark={settings.dark}
            setDark={(v) => patch({ dark: v })}
            autoTransition={settings.autoTransition}
            setAutoTransition={(v) => patch({ autoTransition: v })}
            wakeLockEnabled={settings.wakeLockEnabled}
            setWakeLockEnabled={(v) => patch({ wakeLockEnabled: v })}
            wakeLockSupported={wake.supported}
            chimeVolume={settings.chimeVolume}
            setChimeVolume={(v) => patch({ chimeVolume: v })}
            dailyGoal={settings.dailyGoal}
            setDailyGoal={(v) => patch({ dailyGoal: v })}
            onPreviewChime={() => {
              audioEngine.unlock();
              audioEngine.playChime(settings.chimeVolume);
            }}
          />
        )}
      </main>

      {/* toast */}
      {toastMsg && (
        <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+70px)] z-50 flex justify-center px-6">
          <div
            className="rounded-2xl px-5 py-3 text-sm font-bold shadow-xl animate-pop-in"
            style={{ background: 'var(--c-accent)', color: 'var(--c-accent-text)' }}
          >
            {toastMsg}
          </div>
        </div>
      )}

      {/* bottom nav */}
      {!zen && (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-md items-stretch justify-around px-2 pb-[calc(env(safe-area-inset-bottom)+6px)] pt-2"
          style={{
            background: 'color-mix(in srgb, var(--c-surface) 92%, transparent)',
            backdropFilter: 'blur(14px)',
            borderTop: '1px solid var(--c-border)',
          }}
        >
          {tabs.map(({ id, label, icon: Icon }) => {
            const activeTab = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className="flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 transition-colors duration-300"
                style={{ color: activeTab ? 'var(--c-accent)' : 'var(--c-text-soft)' }}
              >
                <span
                  className="flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300"
                  style={{ background: activeTab ? 'var(--c-accent-soft)' : 'transparent' }}
                >
                  <Icon size={20} strokeWidth={activeTab ? 2.4 : 2} />
                </span>
                <span className="text-[10px] font-bold">{label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
