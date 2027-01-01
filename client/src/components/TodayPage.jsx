import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Clock3, Flame, Play, Plus, Search, Timer, Trash2, Trophy } from 'lucide-react';
import {
  pinSearch,
  removePinnedSearch,
  startStudyTimer,
  stopStudyTimer,
  useLearning,
  usePinnedSearches,
  usePrefs,
  useStudyTimer
} from '../lib/store';
import { useToast } from './Toast';

const DAILY_GOAL = 20;

function dayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getStreak(dailyXp) {
  const cursor = new Date();
  if (!(dailyXp[dayKey(cursor)] > 0)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (dailyXp[dayKey(cursor)] > 0) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function formatRemaining(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function TodayPage({ onApplySearch }) {
  const prefs = usePrefs();
  const learning = useLearning();
  const timer = useStudyTimer();
  const pinned = usePinnedSearches();
  const notify = useToast();
  const [now, setNow] = useState(Date.now());
  const [pinText, setPinText] = useState('');
  const [customMinutes, setCustomMinutes] = useState('30');

  useEffect(() => {
    if (timer.status !== 'running') return undefined;
    const tick = () => setNow(Date.now());
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [timer.status, timer.endAt]);

  const todayXp = learning.dailyXp?.[dayKey(new Date())] || 0;
  const streak = useMemo(() => getStreak(learning.dailyXp || {}), [learning.dailyXp]);
  const remaining = timer.status === 'running' ? Math.max(0, timer.endAt - now) : 0;
  const progress = Math.min(100, (todayXp / DAILY_GOAL) * 100);
  const badges = [
    { label: 'First focus', earned: learning.sessions >= 1, hint: 'Complete one timer' },
    { label: '3-day streak', earned: streak >= 3, hint: 'Earn XP on 3 days in a row' },
    { label: '7-day streak', earned: streak >= 7, hint: 'Earn XP on 7 days in a row' },
    { label: 'Focus regular', earned: learning.sessions >= 10, hint: 'Complete 10 timers' }
  ];

  function start(minutes) {
    if (!startStudyTimer(minutes)) {
      notify('Timer length must be between 1 and 300 minutes.', 'error');
      return;
    }
    setNow(Date.now());
    notify(`${minutes}-minute focus timer started.`, 'success');
  }

  function addPinned(event) {
    event.preventDefault();
    const item = pinSearch({
      query: pinText,
      language: prefs.language,
      topic: prefs.topic,
      category: prefs.category,
      sort: prefs.sort
    });
    if (!item) {
      notify('Enter a search to pin.', 'error');
      return;
    }
    setPinText('');
    notify('Search pinned for quick access.', 'success');
  }

  return (
    <div className="page today-page">
      <header className="library-head">
        <div className="library-title">
          <span className="library-icon"><Flame size={24} /></span>
          <div>
            <h1>Today</h1>
            <p>Your focus progress and saved searches stay in this browser.</p>
          </div>
        </div>
        <span className="result-count">{streak} day{streak === 1 ? '' : 's'} streak</span>
      </header>

      <div className="today-grid">
        <section className="feature-panel goal-panel">
          <div className="feature-panel-head">
            <div>
              <p className="eyebrow">Daily goal</p>
              <h2><Trophy size={20} /> {todayXp} / {DAILY_GOAL} XP</h2>
            </div>
            <span className="goal-percent">{Math.round(progress)}%</span>
          </div>
          <div className="goal-track" role="progressbar" aria-valuenow={Math.min(todayXp, DAILY_GOAL)} aria-valuemin="0" aria-valuemax={DAILY_GOAL}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="today-stats">
            <span><strong>{learning.totalXp || 0}</strong> total XP</span>
            <span><strong>{learning.sessions || 0}</strong> focus sessions</span>
            <span><strong>{streak}</strong> day streak</span>
          </div>
        </section>

        <section className="feature-panel timer-panel">
          <div className="feature-panel-head">
            <div>
              <p className="eyebrow">Study timer</p>
              <h2><Timer size={20} /> Focus session</h2>
            </div>
            {timer.status === 'running' ? <span className="timer-running">Running</span> : null}
          </div>
          <div className="timer-display" aria-live="polite">
            {timer.status === 'running' ? formatRemaining(remaining) : 'Ready when you are'}
          </div>
          {timer.status === 'running' ? (
            <button className="btn btn-ghost" onClick={stopStudyTimer}>Stop timer</button>
          ) : (
            <>
              <div className="timer-presets">
                {[15, 25, 50].map(minutes => (
                  <button key={minutes} className="btn btn-ghost small" onClick={() => start(minutes)}>{minutes} min</button>
                ))}
              </div>
              <form className="timer-custom" onSubmit={event => { event.preventDefault(); start(Number(customMinutes)); }}>
                <input
                  type="number"
                  min="1"
                  max="300"
                  step="1"
                  value={customMinutes}
                  onChange={event => setCustomMinutes(event.target.value)}
                  aria-label="Custom timer length in minutes"
                />
                <span>min</span>
                <button className="btn btn-primary small" type="submit">Start</button>
              </form>
            </>
          )}
          <p className="muted small">Earn 1 XP per 5 focus minutes, up to 60 XP per session. The timer continues if you leave this page.</p>
        </section>

        <section className="feature-panel badges-panel">
          <div className="feature-panel-head">
            <div>
              <p className="eyebrow">Milestones</p>
              <h2><BadgeCheck size={20} /> Badges</h2>
            </div>
          </div>
          <div className="badge-list">
            {badges.map(badge => (
              <div className={`badge-item ${badge.earned ? 'earned' : ''}`} key={badge.label} title={badge.hint}>
                <span className="badge-art"><BadgeCheck size={18} /></span>
                <span><strong>{badge.label}</strong><small>{badge.earned ? 'Unlocked' : badge.hint}</small></span>
              </div>
            ))}
          </div>
        </section>

        <section className="feature-panel pinned-panel">
          <div className="feature-panel-head">
            <div>
              <p className="eyebrow">Quick access</p>
              <h2><Search size={20} /> Pinned searches</h2>
            </div>
            <span className="result-count">{pinned.length} / 8</span>
          </div>
          <form className="pin-search-form" onSubmit={addPinned}>
            <input
              value={pinText}
              onChange={event => setPinText(event.target.value)}
              maxLength={120}
              placeholder="Add a search to revisit..."
              aria-label="Search to pin"
            />
            <button className="btn btn-primary small" type="submit" disabled={!pinText.trim() || pinned.length >= 8}>
              <Plus size={15} /> Pin
            </button>
          </form>
          {pinned.length ? (
            <div className="pinned-search-list">
              {pinned.map(item => (
                <div className="pinned-search-item" key={item.id}>
                  <button className="pinned-search-open" onClick={() => onApplySearch?.(item)} title={`Search ${item.query}`}>
                    <Play size={14} fill="currentColor" />
                    <span>{item.query}</span>
                    <small>{item.language === 'all' ? 'All' : item.language === 'hi' ? 'Hindi' : 'English'}</small>
                  </button>
                  <button
                    className="icon-btn tiny danger"
                    onClick={() => { removePinnedSearch(item.id); notify('Pinned search removed.'); }}
                    aria-label={`Remove ${item.query}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small pinned-empty"><Clock3 size={15} /> Pin a search here to open it again in one tap.</p>
          )}
        </section>
      </div>
    </div>
  );
}
