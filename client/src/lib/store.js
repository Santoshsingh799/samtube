import { useSyncExternalStore } from 'react';

const PREFIX = 'samtube.v1.';

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or disabled — app still works in-memory */
  }
}

function createStore(key, initialValue) {
  let value = read(key, initialValue);
  const listeners = new Set();

  const emit = () => listeners.forEach(listener => listener());

  const store = {
    key,
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? next(value) : next;
      write(key, value);
      emit();
      return value;
    },
    subscribe(listener) {
      listeners.add(listener);
      const onStorage = event => {
        if (event.key !== PREFIX + key) return;
        try {
          value = event.newValue ? JSON.parse(event.newValue) : initialValue;
          emit();
        } catch {
          /* ignore malformed cross-tab data */
        }
      };
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', onStorage);
      };
    }
  };

  return store;
}

export const HISTORY_LIMIT = 200;
export const LIKED_LIMIT = 500;

export const prefsStore = createStore('prefs', {
  language: 'all',
  captionLanguage: 'hi',
  category: 'All',
  sort: 'smart',
  topic: 'general'
});
export const GRID_SIZE_OPTIONS = Object.freeze([
  { id: 'small', label: 'Small', minWidth: 160 },
  { id: 'medium', label: 'Medium', minWidth: 272 },
  { id: 'large', label: 'Large', minWidth: 360 }
]);
export const gridSizeStore = createStore('grid_size', 'medium');
export const DEFAULT_AMBIENT_SETTINGS = Object.freeze({
  intensity: 80,
  leftColor: '#ff485c',
  rightColor: '#5278ff',
  useLiveVideoColors: true,
  blur: 85,
  spread: 100,
  saturation: 180,
  brightness: 100,
  animation: true,
  animationSpeed: 20,
  vignette: 40,
  fullScreen: true
});
export const ambientSettingsStore = createStore('ambient_settings', DEFAULT_AMBIENT_SETTINGS);
// Local cache of the signed-in user (source of truth is the httpOnly session cookie + /api/auth/me)
export const userStore = createStore('session_user', null);
export const historyStore = createStore('history', []);
export const seenVideosStore = createStore('seen_videos', []);
export const likedStore = createStore('liked', []);
export const playlistsStore = createStore('playlists', []);
export const notesStore = createStore('notes', []);
export const clipsStore = createStore('clips', []);
export const blockedChannelsStore = createStore('blocked_channels', []);
export const hiddenSeenStore = createStore('hide_seen', false);
export const pinnedSearchesStore = createStore('pinned_searches', []);
export const learningStore = createStore('learning', { totalXp: 0, sessions: 0, dailyXp: {} });
export const studyTimerStore = createStore('study_timer', { status: 'idle', endAt: null, minutes: 0 });

function useStore(store) {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export const usePrefs = () => useStore(prefsStore);
export const useGridSize = () => useStore(gridSizeStore);
export const useAmbientSettings = () => useStore(ambientSettingsStore);
export const useHistory = () => useStore(historyStore);
export const useSeenVideos = () => useStore(seenVideosStore);
export const useLikes = () => useStore(likedStore);
export const usePlaylists = () => useStore(playlistsStore);
export const useUser = () => useStore(userStore);
export const useNotes = () => useStore(notesStore);
export const useClips = () => useStore(clipsStore);
export const useBlockedChannels = () => useStore(blockedChannelsStore);
export const useHideSeen = () => useStore(hiddenSeenStore);
export const usePinnedSearches = () => useStore(pinnedSearchesStore);
export const useLearning = () => useStore(learningStore);
export const useStudyTimer = () => useStore(studyTimerStore);

export function setUser(user) {
  userStore.set(user || null);
}

export function slimVideo(video) {
  return {
    id: video.id,
    title: video.title || '',
    channel: video.channel || '',
    channelId: video.channelId || '',
    description: video.description || '',
    thumbnail: video.thumbnail || `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
    publishedAt: video.publishedAt || '',
    publishedText: video.publishedText || '',
    duration: video.duration || '',
    views: video.views || ''
  };
}

export function setPreference(key, value) {
  prefsStore.set(current => ({ ...current, [key]: value }));
}

export function setGridSize(size) {
  if (!GRID_SIZE_OPTIONS.some(option => option.id === size)) return;
  gridSizeStore.set(size);
}

export function setAmbientSettings(settings) {
  ambientSettingsStore.set(current => ({ ...DEFAULT_AMBIENT_SETTINGS, ...current, ...settings }));
}

export function addToHistory(video) {
  if (!video?.id) return;
  const entry = { ...slimVideo(video), watchedAt: Date.now() };
  historyStore.set(current => [entry, ...current.filter(item => item.id !== entry.id)].slice(0, HISTORY_LIMIT));
  const seenEntry = { id: entry.id, watchedAt: entry.watchedAt };
  seenVideosStore.set(current => [seenEntry, ...current.filter(item => item.id !== entry.id)].slice(0, 1500));
}

export function removeFromHistory(id) {
  historyStore.set(current => current.filter(item => item.id !== id));
}

export function clearHistory() {
  historyStore.set([]);
}

export function clearSeenVideos() {
  seenVideosStore.set([]);
}

export function isLiked(id) {
  return likedStore.get().some(item => item.id === id);
}

export function toggleLike(video) {
  if (!video?.id) return false;
  const exists = isLiked(video.id);
  if (exists) {
    likedStore.set(current => current.filter(item => item.id !== video.id));
    return false;
  }
  likedStore.set(current =>
    [{ ...slimVideo(video), likedAt: Date.now() }, ...current.filter(item => item.id !== video.id)].slice(0, LIKED_LIMIT)
  );
  return true;
}

export function clearLikes() {
  likedStore.set([]);
}

export function createPlaylist(name) {
  const cleanName = String(name || '').trim().slice(0, 60);
  if (!cleanName) return null;
  const playlist = {
    id: `pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    createdAt: Date.now(),
    videos: []
  };
  playlistsStore.set(current => [...current, playlist]);
  return playlist;
}

export function deletePlaylist(id) {
  playlistsStore.set(current => current.filter(playlist => playlist.id !== id));
}

export function renamePlaylist(id, name) {
  const cleanName = String(name || '').trim().slice(0, 60);
  if (!cleanName) return;
  playlistsStore.set(current =>
    current.map(playlist => (playlist.id === id ? { ...playlist, name: cleanName } : playlist))
  );
}

export function addVideoToPlaylist(playlistId, video) {
  if (!video?.id) return false;
  let added = false;
  playlistsStore.set(current =>
    current.map(playlist => {
      if (playlist.id !== playlistId) return playlist;
      if (playlist.videos.some(item => item.id === video.id)) return playlist;
      added = true;
      return { ...playlist, videos: [...playlist.videos, slimVideo(video)] };
    })
  );
  return added;
}

export function removeVideoFromPlaylist(playlistId, videoId) {
  playlistsStore.set(current =>
    current.map(playlist =>
      playlist.id === playlistId
        ? { ...playlist, videos: playlist.videos.filter(item => item.id !== videoId) }
        : playlist
    )
  );
}

function createId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function addVideoNote(video, text, timeSeconds) {
  const cleanText = String(text || '').trim().slice(0, 1000);
  const time = Number(timeSeconds);
  if (!video?.id || !cleanText || !Number.isFinite(time) || time < 0 || time > 86400) return null;
  const note = {
    id: createId('note'),
    video: { ...slimVideo(video), description: '' },
    text: cleanText,
    timeSeconds: Math.floor(time),
    createdAt: Date.now()
  };
  notesStore.set(current => [note, ...current].slice(0, 1000));
  return note;
}

export function removeVideoNote(id) {
  notesStore.set(current => current.filter(note => note.id !== id));
}

export function addVideoClip(video, title, startSeconds, endSeconds) {
  const start = Number(startSeconds);
  const end = Number(endSeconds);
  if (!video?.id || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end > 86400) {
    return null;
  }
  const clip = {
    id: createId('clip'),
    video: { ...slimVideo(video), description: '' },
    title: String(title || '').trim().slice(0, 100) || 'Saved clip',
    startSeconds: Math.floor(start),
    endSeconds: Math.floor(end),
    createdAt: Date.now()
  };
  clipsStore.set(current => [clip, ...current].slice(0, 500));
  return clip;
}

export function removeVideoClip(id) {
  clipsStore.set(current => current.filter(clip => clip.id !== id));
}

export function blockChannel(video) {
  if (!video?.channelId && !video?.channel) return false;
  const key = video.channelId || String(video.channel).trim().toLowerCase();
  if (!key) return false;
  const exists = blockedChannelsStore.get().some(channel => channel.key === key);
  if (exists) return false;
  blockedChannelsStore.set(current => [
    { key, label: String(video.channel || key).trim().slice(0, 120), blockedAt: Date.now() },
    ...current
  ].slice(0, 500));
  return true;
}

export function unblockChannel(key) {
  blockedChannelsStore.set(current => current.filter(channel => channel.key !== key));
}

export function isChannelBlocked(video, blockedChannels = blockedChannelsStore.get()) {
  if (!video) return false;
  const channelId = String(video.channelId || '');
  const channelName = String(video.channel || '').trim().toLowerCase();
  return blockedChannels.some(channel =>
    (channelId && channel.key === channelId) ||
    (channelName && channel.key === channelName)
  );
}

export function isVideoHidden(video, { blockedChannels, hideSeen = false, seenVideos = seenVideosStore.get() } = {}) {
  if (isChannelBlocked(video, blockedChannels)) return true;
  return Boolean(hideSeen && video?.id && seenVideos.some(item => item.id === video.id));
}

export function pinSearch(search) {
  const query = String(search?.query || '').trim().slice(0, 120);
  if (!query) return null;
  const item = {
    id: createId('search'),
    query,
    language: ['all', 'hi', 'en'].includes(search.language) ? search.language : 'all',
    topic: ['general', 'bhagwan', 'audiobook', 'trading'].includes(search.topic) ? search.topic : 'general',
    category: String(search.category || 'All').slice(0, 60),
    sort: ['smart', 'popular', 'newest', 'oldest'].includes(search.sort) ? search.sort : 'smart',
    createdAt: Date.now()
  };
  pinnedSearchesStore.set(current => {
    const withoutDuplicate = current.filter(existing =>
      !(existing.query.toLowerCase() === query.toLowerCase() &&
        existing.language === item.language &&
        existing.topic === item.topic &&
        existing.category === item.category)
    );
    return [item, ...withoutDuplicate].slice(0, 8);
  });
  return item;
}

export function removePinnedSearch(id) {
  pinnedSearchesStore.set(current => current.filter(item => item.id !== id));
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function recordStudySession(points = 20) {
  const xp = Math.min(60, Math.max(1, Math.round(Number(points) || 0)));
  const today = localDateKey();
  learningStore.set(current => ({
    totalXp: Math.max(0, Number(current.totalXp) || 0) + xp,
    sessions: Math.max(0, Number(current.sessions) || 0) + 1,
    dailyXp: {
      ...(current.dailyXp || {}),
      [today]: (Number(current.dailyXp?.[today]) || 0) + xp
    }
  }));
}

export function startStudyTimer(minutes) {
  const duration = Number(minutes);
  if (!Number.isInteger(duration) || duration < 1 || duration > 300) return false;
  studyTimerStore.set({ status: 'running', minutes: duration, endAt: Date.now() + duration * 60000 });
  return true;
}

export function stopStudyTimer() {
  studyTimerStore.set({ status: 'idle', endAt: null, minutes: 0 });
}

export function completeStudyTimer(now = Date.now()) {
  const current = studyTimerStore.get();
  if (current.status !== 'running' || !Number.isFinite(current.endAt) || current.endAt > now) return false;
  let awardedXp = 0;
  studyTimerStore.set(current => {
    if (current.status !== 'running' || !Number.isFinite(current.endAt) || current.endAt > now) return current;
    awardedXp = Math.min(60, Math.max(1, Math.round(Number(current.minutes) / 5)));
    return { status: 'idle', endAt: null, minutes: 0 };
  });
  if (awardedXp) recordStudySession(awardedXp);
  return awardedXp;
}
