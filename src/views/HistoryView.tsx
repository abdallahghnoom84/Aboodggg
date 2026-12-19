import { useMemo, useState } from 'react';
import { Flame, Clock, CalendarDays, PieChart, History, Trash2, Award } from 'lucide-react';
import type { T } from '@/lib/i18n';
import type { SessionEntry } from '@/lib/types';
import { isSameDay } from '@/lib/storage';

interface HistoryViewProps {
  t: T;
  isRTL: boolean;
  sessions: SessionEntry[];
  onDeleteSession: (id: string) => void;
  dailyGoal: number;
  setDailyGoal: (v: number) => void;
}

const WEEKDAY_AR = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
const WEEKDAY_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function fmtDuration(mins: number, t: T) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}${t('hoursShort')} ${m}${t('minutesShort')}`;
  if (h) return `${h}${t('hoursShort')}`;
  return `${m}${t('minutesShort')}`;
}

function startOfWeek(d: Date) {
  const copy = new Date(d);
  const day = copy.getDay(); // 0 = Sunday
  copy.setDate(copy.getDate() - day);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export default function HistoryView({ t, isRTL, sessions, onDeleteSession, dailyGoal, setDailyGoal }: HistoryViewProps) {
  const [monthOffset, setMonthOffset] = useState(0);

  const focusSessions = useMemo(() => sessions.filter((s) => s.duration > 0), [sessions]);

  const byDay = useMemo(() => {
    const map = new Map<string, number>();
    focusSessions.forEach((s) => {
      const key = s.endedAt.slice(0, 10);
      map.set(key, (map.get(key) ?? 0) + s.duration);
    });
    return map;
  }, [focusSessions]);

  const todayMinutes = byDay.get(new Date().toISOString().slice(0, 10)) ?? 0;

  const weekMinutes = useMemo(() => {
    const start = startOfWeek(new Date()).getTime();
    let total = 0;
    byDay.forEach((mins, key) => {
      const d = new Date(`${key}T12:00:00`);
      if (d.getTime() >= start) total += mins;
    });
    return total;
  }, [byDay]);

  const streak = useMemo(() => {
    let count = 0;
    const cursor = new Date();
    // today counts only if goal-progress exists; otherwise start from yesterday
    if ((byDay.get(cursor.toISOString().slice(0, 10)) ?? 0) > 0) count++;
    for (let i = 1; i < 366; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      if ((byDay.get(d.toISOString().slice(0, 10)) ?? 0) > 0) count++;
      else break;
    }
    return count;
  }, [byDay]);

  const subjectTotals = useMemo(() => {
    const map = new Map<string, number>();
    focusSessions.forEach((s) => {
      const name = s.subject.trim() || (isRTL ? 'بدون عنوان' : 'Untitled');
      map.set(name, (map.get(name) ?? 0) + s.duration);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [focusSessions, isRTL]);

  const subjectTotalAll = subjectTotals.reduce((a, [, v]) => a + v, 0) || 1;

  const calView = useMemo(() => {
    const now = new Date();
    const view = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const year = view.getFullYear();
    const month = view.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; minutes: number; date: Date | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, minutes: 0, date: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, minutes: byDay.get(key) ?? 0, date });
    }
    return {
      label: isRTL ? `${MONTHS_AR[month]} ${year}` : `${MONTHS_EN[month]} ${year}`,
      cells,
      thisMonth: month === now.getMonth() && year === now.getFullYear(),
    };
  }, [monthOffset, byDay, isRTL]);

  const goalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, dailyGoal)) * 100));

  const heat = (mins: number) => {
    if (mins <= 0) return { background: 'var(--c-surface-2)' };
    const ratio = Math.min(1, mins / Math.max(30, dailyGoal));
    const alpha = 0.25 + ratio * 0.75;
    return { background: `color-mix(in srgb, var(--c-accent) ${Math.round(alpha * 100)}%, var(--c-surface-2))` };
  };

  const weekdays = isRTL ? WEEKDAY_AR : WEEKDAY_EN;

  return (
    <div className="space-y-5 px-5 pb-8 pt-2">
      {/* hero stats */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className="rounded-3xl p-4 shadow-sm animate-fade-up"
          style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}
        >
          <div className="flex items-center gap-2">
            <Flame size={18} style={{ color: 'var(--c-warn)' }} />
            <span className="text-xs font-bold" style={{ color: 'var(--c-text-soft)' }}>
              {t('streak')}
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold" style={{ color: 'var(--c-accent)' }}>
            {streak}
            <span className="ms-1.5 text-sm font-bold" style={{ color: 'var(--c-text-soft)' }}>
              {streak === 1 ? t('dayStreak') : t('daysStreak')}
            </span>
          </p>
        </div>
        <div
          className="rounded-3xl p-4 shadow-sm animate-fade-up"
          style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', animationDelay: '60ms' }}
        >
          <div className="flex items-center gap-2">
            <Clock size={18} style={{ color: 'var(--c-accent)' }} />
            <span className="text-xs font-bold" style={{ color: 'var(--c-text-soft)' }}>
              {t('todayFocus')}
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold" style={{ color: 'var(--c-accent)' }}>
            {fmtDuration(todayMinutes, t)}
          </p>
        </div>
      </div>

      {/* daily goal progress */}
      <div
        className="rounded-3xl p-5 shadow-sm animate-fade-up"
        style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', animationDelay: '100ms' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award size={18} style={{ color: 'var(--c-accent)' }} />
            <span className="text-sm font-bold">{t('dailyGoal')}</span>
          </div>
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
        <div className="mt-4">
          <div className="h-3 w-full overflow-hidden rounded-full" style={{ background: 'var(--c-surface-2)' }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${goalPct}%`, background: 'var(--c-accent)' }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--c-text-soft)' }}>
            <span>
              {fmtDuration(todayMinutes, t)} {t('ofGoal')} {dailyGoal}{t('goalMinutes')}
            </span>
            {goalPct >= 100 && (
              <span style={{ color: 'var(--c-success)' }} className="font-bold">
                {t('goalReached')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* this week */}
      <div
        className="flex items-center justify-between rounded-3xl p-5 shadow-sm animate-fade-up"
        style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', animationDelay: '140ms' }}
      >
        <div className="flex items-center gap-2.5">
          <CalendarDays size={20} style={{ color: 'var(--c-accent)' }} />
          <span className="text-sm font-bold">{t('weekFocus')}</span>
        </div>
        <span className="text-xl font-extrabold" style={{ color: 'var(--c-accent)' }}>
          {fmtDuration(weekMinutes, t)}
        </span>
      </div>

      {/* calendar heatmap */}
      <div
        className="rounded-3xl p-5 shadow-sm animate-fade-up"
        style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', animationDelay: '180ms' }}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">{t('monthlyCalendar')}</h3>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setMonthOffset((m) => m - 1)}
              className="rounded-full px-3 py-1 text-sm font-bold"
              style={{ background: 'var(--c-surface-2)', color: 'var(--c-text-soft)' }}
            >
              {isRTL ? '›' : '‹'}
            </button>
            <button
              onClick={() => setMonthOffset((m) => m + 1)}
              disabled={calView.thisMonth}
              className="rounded-full px-3 py-1 text-sm font-bold disabled:opacity-30"
              style={{ background: 'var(--c-surface-2)', color: 'var(--c-text-soft)' }}
            >
              {isRTL ? '‹' : '›'}
            </button>
          </div>
        </div>
        <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--c-text-soft)' }}>
          {calView.label}
        </p>
        <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
          {weekdays.map((w, i) => (
            <span key={i} className="text-[10px] font-bold" style={{ color: 'var(--c-text-soft)' }}>
              {w}
            </span>
          ))}
          {calView.cells.map((cell, i) => (
            <div
              key={i}
              className="flex aspect-square items-center justify-center rounded-lg text-[11px] font-semibold"
              style={{
                ...heat(cell.minutes),
                color: cell.minutes > 0 ? 'var(--c-accent-text)' : 'var(--c-text-soft)',
                opacity: cell.day === null ? 0 : cell.date && isSameDay(cell.date, new Date()) ? 1 : 0.9,
                outline:
                  cell.date && isSameDay(cell.date, new Date())
                    ? '2px solid var(--c-accent)'
                    : 'none',
              }}
              title={cell.date ? `${cell.minutes}${t('minutesShort')}` : undefined}
            >
              {cell.day ?? ''}
            </div>
          ))}
        </div>
      </div>

      {/* per-subject breakdown */}
      <div
        className="rounded-3xl p-5 shadow-sm animate-fade-up"
        style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', animationDelay: '220ms' }}
      >
        <div className="flex items-center gap-2">
          <PieChart size={18} style={{ color: 'var(--c-accent)' }} />
          <h3 className="text-sm font-bold">{t('perSubject')}</h3>
        </div>
        {subjectTotals.length === 0 ? (
          <p className="mt-3 text-xs" style={{ color: 'var(--c-text-soft)' }}>
            {t('noSessions')}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {subjectTotals.map(([name, mins]) => (
              <div key={name}>
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="truncate">{name}</span>
                  <span style={{ color: 'var(--c-text-soft)' }}>{fmtDuration(mins, t)}</span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--c-surface-2)' }}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(mins / subjectTotalAll) * 100}%`, background: 'var(--c-accent)' }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* recent sessions */}
      <div
        className="rounded-3xl p-5 shadow-sm animate-fade-up"
        style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)', animationDelay: '260ms' }}
      >
        <div className="flex items-center gap-2">
          <History size={18} style={{ color: 'var(--c-accent)' }} />
          <h3 className="text-sm font-bold">{t('recentSessions')}</h3>
        </div>
        {focusSessions.length === 0 ? (
          <p className="mt-3 text-xs" style={{ color: 'var(--c-text-soft)' }}>
            {t('noSessions')}
          </p>
        ) : (
          <ul className="mt-3 divide-y" style={{ borderColor: 'var(--c-border)' }}>
            {focusSessions.slice(0, 30).map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{s.subject.trim() || (isRTL ? 'جلسة تركيز' : 'Focus session')}</p>
                  <p className="text-xs" style={{ color: 'var(--c-text-soft)' }}>
                    {new Date(s.endedAt).toLocaleDateString(isRTL ? 'ar' : 'en', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {' · '}
                    {fmtDuration(s.duration, t)}
                  </p>
                </div>
                <button
                  onClick={() => onDeleteSession(s.id)}
                  aria-label={t('deleteEntry')}
                  className="rounded-full p-2 transition-colors"
                  style={{ color: 'var(--c-danger)' }}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
