import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Coffee,
  Brain,
  Maximize2,
  Minimize2,
  ChevronDown,
  Plus,
  Check,
  Trash2,
} from 'lucide-react';
import type { T } from '@/lib/i18n';
import type { QuickNote } from '@/lib/types';
import { usePersistentList, isSameDay } from '@/lib/storage';

const PRESET_FOCUS = [25, 45, 50, 60];
const PRESET_BREAK = [5, 10, 15];

interface TimerViewProps {
  t: T;
  isRTL: boolean;
  // timer state
  phase: 'focus' | 'break';
  running: boolean;
  remaining: number;
  totalSeconds: number;
  sessionIndex: number; // 0-based within cycle
  totalSessions: number;
  subject: string;
  setSubject: (v: string) => void;
  focusMinutes: number;
  setFocusMinutes: (v: number) => void;
  breakMinutes: number;
  setBreakMinutes: (v: number) => void;
  totalSessionsSet: (v: number) => void;
  zen: boolean;
  setZen: (v: boolean) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSkip: () => void;
  onToggleMasterMute: () => void;
  masterMuted: boolean;
  notes: QuickNote[];
  onAddNote: (note: QuickNote) => void;
  onToggleNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
  toast: (msg: string) => void;
}

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

function Ring({
  progress,
  isBreak,
  children,
}: {
  progress: number;
  isBreak: boolean;
  children: React.ReactNode;
}) {
  const R = 140;
  const CIRC = 2 * Math.PI * R;
  return (
    <div className="relative mx-auto h-[300px] w-[300px] max-w-[78vw]">
      <svg viewBox="0 0 300 300" className="h-full w-full -rotate-90">
        <circle cx="150" cy="150" r={R} fill="none" stroke="var(--c-ring-track)" strokeWidth="14" />
        <circle
          cx="150"
          cy="150"
          r={R}
          fill="none"
          stroke={isBreak ? 'var(--c-break)' : 'var(--c-accent)'}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - progress)}
          style={{ transition: 'stroke-dashoffset 0.6s linear, stroke 0.45s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export default function TimerView(props: TimerViewProps) {
  const {
    t,
    isRTL,
    phase,
    running,
    remaining,
    totalSeconds,
    sessionIndex,
    totalSessions,
    subject,
    setSubject,
    focusMinutes,
    setFocusMinutes,
    breakMinutes,
    setBreakMinutes,
    totalSessionsSet,
    zen,
    setZen,
    onStart,
    onPause,
    onReset,
    onSkip,
    notes,
    toast,
  } = props;

  const [showNotes, setShowNotes] = useState(false);
  const [noteText, setNoteText] = useState('');
  const { items: quickSubjects, setItems: setQuickSubjects } = usePersistentList<string>(
    'focus.subjectChips',
    []
  );
  const { onToggleNote, onDeleteNote } = props;

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const progress = totalSeconds > 0 ? 1 - remaining / totalSeconds : 0;
  const isBreak = phase === 'break';

  const todayCount = useMemo(
    () => notes.filter((n) => !n.done && isSameDay(new Date(n.createdAt), new Date())).length,
    [notes]
  );

  const noteInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (showNotes) noteInputRef.current?.focus();
  }, [showNotes]);

  const commitSubject = (value: string) => {
    setSubject(value);
    const v = value.trim();
    if (v.length < 2) return;
    setQuickSubjects([v, ...quickSubjects.filter((s) => s !== v)].slice(0, 6));
  };

  const addNote = () => {
    const text = noteText.trim();
    if (!text) return;
    props.onAddNote({
      id: crypto.randomUUID(),
      text,
      done: false,
      createdAt: new Date().toISOString(),
    });
    setNoteText('');
  };

  if (zen) {
    return (
      <div className="flex min-h-[calc(100dvh-140px)] flex-col items-center justify-center gap-8 px-6 animate-fade-in">
        <Ring progress={progress} isBreak={isBreak}>
          <span
            className="text-6xl font-bold tabular-nums"
            style={{ color: isBreak ? 'var(--c-break)' : 'var(--c-accent)' }}
          >
            {pad(minutes)}:{pad(seconds)}
          </span>
          <div className="mt-4 flex items-center gap-2">
            {Array.from({ length: totalSessions }).map((_, i) => (
              <span
                key={i}
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  background:
                    i < sessionIndex
                      ? isBreak
                        ? 'var(--c-break)'
                        : 'var(--c-accent)'
                      : i === sessionIndex
                        ? isBreak
                          ? 'var(--c-break)'
                          : 'var(--c-accent)'
                        : 'var(--c-ring-track)',
                  opacity: i === sessionIndex ? 1 : i < sessionIndex ? 0.55 : 0.6,
                }}
              />
            ))}
          </div>
          {subject.trim() && (
            <span
              className="mt-4 rounded-full px-4 py-1.5 text-sm font-semibold"
              style={{ background: 'var(--c-accent-soft)', color: isBreak ? 'var(--c-break)' : 'var(--c-accent)' }}
            >
              {subject.trim()}
            </span>
          )}
        </Ring>
        <div className="flex items-center gap-4">
          <button
            onClick={running ? onPause : onStart}
            aria-label={running ? t('pause') : t('resume')}
            className="flex h-14 w-14 items-center justify-center rounded-full text-[color:var(--c-accent-text)] shadow-lg transition-transform active:scale-95"
            style={{ background: isBreak ? 'var(--c-break)' : 'var(--c-accent)' }}
          >
            {running ? <Pause size={22} /> : <Play size={22} className="ms-0.5" />}
          </button>
          <button
            onClick={() => setZen(false)}
            aria-label={t('exitZen')}
            className="flex h-14 w-14 items-center justify-center rounded-full border text-[color:var(--c-text-soft)] transition-colors"
            style={{ borderColor: 'var(--c-border)', color: 'var(--c-text-soft)' }}
          >
            <Minimize2 size={20} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 pb-6 pt-2">
      {/* phase pill */}
      <div
        className="mx-auto flex w-fit items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold transition-colors duration-500"
        style={{
          background: isBreak ? 'var(--c-break-soft)' : 'var(--c-accent-soft)',
          color: isBreak ? 'var(--c-break)' : 'var(--c-accent)',
        }}
      >
        {isBreak ? <Coffee size={16} /> : <Brain size={16} />}
        {isBreak ? t('shortBreak') : t('focus')}
        <span className="opacity-60">
          · {t('session')} {Math.min(sessionIndex + 1, totalSessions)} {t('sessionOf')} {totalSessions}
        </span>
      </div>

      <div className="mt-6">
        <Ring progress={progress} isBreak={isBreak}>
          <span
            className="text-[64px] font-bold leading-none tabular-nums"
            style={{ color: isBreak ? 'var(--c-break)' : 'var(--c-accent)' }}
          >
            {pad(minutes)}:{pad(seconds)}
          </span>
          <div className="mt-5 flex items-center gap-2">
            {Array.from({ length: totalSessions }).map((_, i) => (
              <span
                key={i}
                className="h-2.5 w-2.5 rounded-full transition-all duration-500"
                style={{
                  background:
                    i < sessionIndex
                      ? isBreak
                        ? 'var(--c-break)'
                        : 'var(--c-accent)'
                      : i === sessionIndex
                        ? isBreak
                          ? 'var(--c-break)'
                          : 'var(--c-accent)'
                        : 'var(--c-ring-track)',
                  transform: i === sessionIndex ? 'scale(1.25)' : 'scale(1)',
                }}
              />
            ))}
          </div>
          {subject.trim() && (
            <span
              className="mt-4 max-w-[200px] truncate rounded-full px-4 py-1.5 text-sm font-semibold"
              style={{
                background: isBreak ? 'var(--c-break-soft)' : 'var(--c-accent-soft)',
                color: isBreak ? 'var(--c-break)' : 'var(--c-accent)',
              }}
            >
              {subject.trim()}
            </span>
          )}
        </Ring>
      </div>

      {/* controls */}
      <div className="mt-8 flex items-center justify-center gap-4">
        <button
          onClick={onReset}
          aria-label={t('reset')}
          className="flex h-12 w-12 items-center justify-center rounded-full border transition-colors"
          style={{ borderColor: 'var(--c-border)', color: 'var(--c-text-soft)' }}
        >
          <RotateCcw size={18} />
        </button>
        <button
          onClick={running ? onPause : onStart}
          className="flex h-20 w-20 items-center justify-center rounded-full text-lg font-bold shadow-lg transition-all active:scale-95"
          style={{
            background: isBreak ? 'var(--c-break)' : 'var(--c-accent)',
            color: 'var(--c-accent-text)',
          }}
        >
          {running ? <Pause size={30} /> : <Play size={30} className="ms-1" />}
        </button>
        <button
          onClick={onSkip}
          aria-label={isBreak ? t('skipToFocus') : t('skipToBreak')}
          className="flex h-12 w-12 items-center justify-center rounded-full border transition-colors rtl:scale-x-[-1]"
          style={{ borderColor: 'var(--c-border)', color: 'var(--c-text-soft)' }}
        >
          <SkipForward size={18} />
        </button>
      </div>

      <div className="mt-4 flex justify-center">
        <button
          onClick={() => setZen(true)}
          className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors"
          style={{ background: 'var(--c-surface-2)', color: 'var(--c-text-soft)' }}
        >
          <Maximize2 size={15} />
          {t('zenMode')}
        </button>
      </div>

      {/* setup card */}
      <div
        className="mt-8 rounded-3xl p-5 shadow-sm"
        style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}
      >
        <label className="block text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--c-text-soft)' }}>
          {t('subjectLabel')}
        </label>
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          onBlur={(e) => commitSubject(e.target.value)}
          placeholder={t('subjectPlaceholder')}
          className="mt-2 w-full rounded-xl px-4 py-3 text-base outline-none transition-colors"
          style={{
            background: 'var(--c-surface-2)',
            border: '1px solid transparent',
            color: 'var(--c-text)',
          }}
          onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--c-accent)')}
          onBlurCapture={(e) => (e.currentTarget.style.borderColor = 'transparent')}
        />

        {quickSubjects.length > 0 && (
          <div className="mt-3">
            <span className="text-xs font-semibold" style={{ color: 'var(--c-text-soft)' }}>
              {t('quickFill')}
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {quickSubjects.map((s) => (
                <span
                  key={s}
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold"
                  style={{ background: 'var(--c-accent-soft)', color: 'var(--c-accent)' }}
                >
                  <button onClick={() => setSubject(s)}>{s}</button>
                  <button
                    aria-label={t('deleteEntry')}
                    onClick={() => setQuickSubjects(quickSubjects.filter((x) => x !== s))}
                    className="opacity-50 transition-opacity hover:opacity-100"
                  >
                    <Trash2 size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--c-text-soft)' }}>
              {t('focusDuration')}
            </label>
            <span className="text-sm font-bold" style={{ color: 'var(--c-accent)' }}>
              {focusMinutes} {t('minutes')}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRESET_FOCUS.map((m) => (
              <button
                key={m}
                onClick={() => setFocusMinutes(m)}
                className="rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors"
                style={{
                  background: focusMinutes === m ? 'var(--c-accent)' : 'var(--c-surface-2)',
                  color: focusMinutes === m ? 'var(--c-accent-text)' : 'var(--c-text-soft)',
                }}
              >
                {m}
              </button>
            ))}
            <input
              type="number"
              min={5}
              max={120}
              value={focusMinutes}
              onChange={(e) => {
                const v = Math.min(120, Math.max(5, Number(e.target.value) || 5));
                setFocusMinutes(v);
              }}
              className="w-16 rounded-full px-3 py-1.5 text-center text-xs font-bold outline-none"
              style={{ background: 'var(--c-surface-2)', color: 'var(--c-text)' }}
              aria-label={t('custom')}
            />
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--c-text-soft)' }}>
              {t('shortBreakDuration')}
            </label>
            <span className="text-sm font-bold" style={{ color: 'var(--c-break)' }}>
              {breakMinutes} {t('minutes')}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRESET_BREAK.map((m) => (
              <button
                key={m}
                onClick={() => setBreakMinutes(m)}
                className="rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors"
                style={{
                  background: breakMinutes === m ? 'var(--c-break)' : 'var(--c-surface-2)',
                  color: breakMinutes === m ? '#fff' : 'var(--c-text-soft)',
                }}
              >
                {m}
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={30}
              value={breakMinutes}
              onChange={(e) => {
                const v = Math.min(30, Math.max(1, Number(e.target.value) || 1));
                setBreakMinutes(v);
              }}
              className="w-16 rounded-full px-3 py-1.5 text-center text-xs font-bold outline-none"
              style={{ background: 'var(--c-surface-2)', color: 'var(--c-text)' }}
              aria-label={t('custom')}
            />
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--c-text-soft)' }}>
              {t('sessionsCount')}
            </label>
            <span className="text-sm font-bold" style={{ color: 'var(--c-accent)' }}>
              {totalSessions} {totalSessions === 1 ? t('sessionWord') : t('sessionsWord')}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={8}
            step={1}
            value={totalSessions}
            onChange={(e) => totalSessionsSet(Number(e.target.value))}
            className="mt-3 w-full"
          />
          <div className="mt-1 flex justify-between text-[10px] font-semibold" style={{ color: 'var(--c-text-soft)' }}>
            <span>1</span>
            <span>8</span>
          </div>
        </div>
      </div>

      {/* brain dump — floating collapsible */}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4">
        <div
          className="pointer-events-auto w-full max-w-md overflow-hidden rounded-3xl shadow-xl transition-all duration-300"
          style={{
            background: 'var(--c-surface)',
            border: '1px solid var(--c-border)',
            maxHeight: showNotes ? 420 : 0,
            opacity: showNotes ? 1 : 0,
            transform: showNotes ? 'translateY(0)' : 'translateY(16px)',
          }}
        >
          <div className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{t('quickNotes')}</h3>
              <button
                onClick={() => setShowNotes(false)}
                aria-label="close"
                className="rounded-full p-1.5"
                style={{ color: 'var(--c-text-soft)' }}
              >
                <ChevronDown size={18} />
              </button>
            </div>
            <p className="mt-1 text-xs" style={{ color: 'var(--c-text-soft)' }}>
              {t('notesHint')}
            </p>
            <div className="mt-3 flex gap-2">
              <input
                ref={noteInputRef}
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addNote()}
                placeholder={t('notePlaceholder')}
                className="flex-1 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                style={{ background: 'var(--c-surface-2)', color: 'var(--c-text)' }}
              />
              <button
                onClick={addNote}
                aria-label={t('addNote')}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[color:var(--c-accent-text)]"
                style={{ background: 'var(--c-accent)' }}
              >
                <Plus size={18} />
              </button>
            </div>
            <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto">
              {notes.length === 0 ? (
                <p className="py-4 text-center text-xs" style={{ color: 'var(--c-text-soft)' }}>
                  {t('noNotes')}
                </p>
              ) : (
                notes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2"
                    style={{ background: 'var(--c-surface-2)' }}
                  >
                    <button
                      onClick={() => onToggleNote(n.id)}
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors"
                      style={{
                        borderColor: n.done ? 'var(--c-success)' : 'var(--c-border)',
                        background: n.done ? 'var(--c-success)' : 'transparent',
                        color: '#fff',
                      }}
                    >
                      {n.done && <Check size={12} />}
                    </button>
                    <span
                      className="flex-1 truncate text-sm"
                      style={{
                        color: 'var(--c-text)',
                        textDecoration: n.done ? 'line-through' : 'none',
                        opacity: n.done ? 0.5 : 1,
                      }}
                    >
                      {n.text}
                    </span>
                    <button
                      onClick={() => onDeleteNote(n.id)}
                      aria-label={t('deleteEntry')}
                      className="p-1"
                      style={{ color: 'var(--c-danger)' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {!showNotes && (
        <button
          onClick={() => setShowNotes(true)}
          className="fixed bottom-24 z-30 flex items-center gap-2 rounded-full px-4 py-3 text-sm font-bold shadow-xl ltr:right-5 rtl:left-5"
          style={{ background: 'var(--c-surface)', color: 'var(--c-accent)', border: '1px solid var(--c-border)' }}
        >
          <Brain size={17} />
          {t('quickNotes')}
          {todayCount > 0 && (
            <span
              className="flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] text-white"
              style={{ background: 'var(--c-accent)' }}
            >
              {todayCount}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
