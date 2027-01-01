export const SLEEP_TIMER_PRESETS = Object.freeze([15, 30, 45, 60, 90]);

export function getSleepTimerRemaining(endAt, now = Date.now()) {
  if (!Number.isFinite(endAt)) return 0;
  return Math.max(0, Math.ceil((endAt - now) / 1000));
}

export function formatSleepTimer(seconds) {
  const remaining = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const rest = remaining % 60;
  const pad = value => String(value).padStart(2, '0');
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`;
}
