import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearWatchMediaSession,
  configureWatchMediaSession,
  createWatchMediaActions
} from './watchMediaSession.js';

test('lock-screen seek actions seek safely and honor requested offsets', () => {
  let currentTime = 30;
  const seeks = [];
  const player = {
    getCurrentTime: () => currentTime,
    seekTo: value => {
      currentTime = value;
      seeks.push(value);
    }
  };
  const actions = createWatchMediaActions(player);

  actions.seekbackward({ seekOffset: 12 });
  actions.seekbackward();
  actions.seekforward({ seekOffset: 15 });
  actions.seekto({ seekTime: 90 });
  actions.seekto({ seekTime: NaN });

  assert.deepEqual(seeks, [18, 8, 23, 90]);
});

test('configures media metadata and supported lock-screen actions', () => {
  const actions = new Map();
  class FakeMediaMetadata {
    constructor(details) {
      Object.assign(this, details);
    }
  }
  const mediaSession = {
    setActionHandler: (name, handler) => actions.set(name, handler)
  };
  const player = {
    playVideo() {},
    pauseVideo() {},
    seekTo() {},
    getCurrentTime: () => 0
  };

  assert.equal(
    configureWatchMediaSession(mediaSession, FakeMediaMetadata, player, {
      title: 'Song',
      channel: 'Artist',
      thumbnail: 'https://i.ytimg.com/vi/test/hqdefault.jpg'
    }),
    true
  );
  assert.equal(mediaSession.metadata.title, 'Song');
  assert.equal(mediaSession.metadata.artist, 'Artist');
  assert.equal(actions.has('play'), true);
  assert.equal(actions.has('pause'), true);
  assert.equal(actions.has('seekto'), true);
});

test('skips media metadata where the browser does not support Media Session', () => {
  assert.equal(configureWatchMediaSession(undefined, undefined, {}, {}), false);
});

test('clears metadata and lock-screen actions when leaving a watch page', () => {
  const actions = new Map();
  const mediaSession = {
    playbackState: 'playing',
    metadata: { title: 'Song' },
    setActionHandler: (name, handler) => actions.set(name, handler)
  };

  clearWatchMediaSession(mediaSession);
  assert.equal(mediaSession.playbackState, 'none');
  assert.equal(mediaSession.metadata, null);
  assert.equal([...actions.values()].every(handler => handler === null), true);
});
