import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatSleepTimer,
  getSleepTimerRemaining,
  SLEEP_TIMER_PRESETS
} from './sleepTimer.js';

test('sleep timer presets offer common listening durations', () => {
  assert.deepEqual(SLEEP_TIMER_PRESETS, [15, 30, 45, 60, 90]);
});

test('remaining time rounds up and reaches zero at the deadline', () => {
  assert.equal(getSleepTimerRemaining(20_000, 10_001), 10);
  assert.equal(getSleepTimerRemaining(20_000, 20_000), 0);
  assert.equal(getSleepTimerRemaining(10_000, 20_000), 0);
  assert.equal(getSleepTimerRemaining(null, 0), 0);
});

test('countdown formats minutes and hours for the button label', () => {
  assert.equal(formatSleepTimer(59), '00:59');
  assert.equal(formatSleepTimer(3661), '01:01:01');
});
