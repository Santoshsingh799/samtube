import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  ArrowLeft,
  Ban,
  BookmarkPlus,
  Check,
  Copy,
  ExternalLink,
  Film,
  Heart,
  Languages,
  ListVideo,
  Mic,
  Music2,
  NotebookPen,
  Plus,
  RefreshCw,
  RotateCcw,
  ScreenShare,
  Sparkles,
  SlidersHorizontal,
  Timer,
  WifiOff,
  X
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { AppLauncher } from '@capacitor/app-launcher';
import { api } from '../lib/api';
import { formatTimestamp, initials, parseTimestamp, safeDescription, timeAgo } from '../lib/format';
import { goBack } from '../lib/router';
import {
  addVideoClip,
  addVideoNote,
  addToHistory,
  addVideoToPlaylist,
  blockChannel,
  createPlaylist,
  historyStore,
  isChannelBlocked,
  isVideoHidden,
  likedStore,
  removeVideoFromPlaylist,
  DEFAULT_AMBIENT_SETTINGS,
  setAmbientSettings,
  unblockChannel,
  useAmbientSettings,
  toggleLike,
  useBlockedChannels,
  useHideSeen,
  useSeenVideos,
  useLikes,
  usePlaylists
} from '../lib/store';
import { getRememberedVideo, rememberVideo, rememberVideos } from '../lib/videoCache';
import { formatSleepTimer, getSleepTimerRemaining, SLEEP_TIMER_PRESETS } from '../lib/sleepTimer';
import { clearWatchMediaSession, configureWatchMediaSession } from '../lib/watchMediaSession';
import { useToast } from './Toast';
import VideoCard from './VideoCard';
import { WatchSkeleton } from './Skeleton';
import EmptyState from './EmptyState';

let iframeApiPromise = null;

function loadYouTubeIframeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (iframeApiPromise) return iframeApiPromise;

  iframeApiPromise = new Promise((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    const scriptUrl = 'https://www.youtube.com/iframe_api';
    let script = document.querySelector(`script[src="${scriptUrl}"]`);
    const restoreCallback = () => {
      window.onYouTubeIframeAPIReady = previousCallback;
    };
    const fail = error => {
      clearTimeout(timeout);
      restoreCallback();
      iframeApiPromise = null;
      reject(error);
    };
    const timeout = window.setTimeout(() => {
      fail(new Error('YouTube IFrame API did not load in time.'));
    }, 15000);

    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      restoreCallback();
      try {
        previousCallback?.();
      } catch (error) {
        console.warn('[media] Existing YouTube API callback failed:', error);
      }
      if (window.YT?.Player) resolve(window.YT);
      else fail(new Error('YouTube IFrame API loaded without a player.'));
    };

    if (!script) {
      script = document.createElement('script');
      script.src = scriptUrl;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('error', () => fail(new Error('YouTube IFrame API failed to load.')), { once: true });
  });

  return iframeApiPromise;
}

function sampleThumbnailPalette(image) {
  const canvas = document.createElement('canvas');
  canvas.width = 36;
  canvas.height = 20;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas 2D context is unavailable.');

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const averageEdge = (startX, endX) => {
    let red = 0;
    let green = 0;
    let blue = 0;
    let count = 0;

    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = startX; x < endX; x += 1) {
        const offset = (y * canvas.width + x) * 4;
        red += pixels[offset];
        green += pixels[offset + 1];
        blue += pixels[offset + 2];
        count += 1;
      }
    }

    const hex = value => Math.round(value / count).toString(16).padStart(2, '0');
    return `#${hex(red)}${hex(green)}${hex(blue)}`;
  };

  return {
    left: averageEdge(0, 4),
    right: averageEdge(canvas.width - 4, canvas.width)
  };
}

export default function WatchPage({
  id,
  startAt = 0,
  language,
  topic = 'general',
  captionLanguage,
  onCaptionLanguageChange,
  onSearch,
  onAmbientChange,
  onAmbientPaletteChange
}) {
  const [video, setVideo] = useState(() => getRememberedVideo(id));
  const [related, setRelated] = useState([]);
  const [relatedStatus, setRelatedStatus] = useState('loading');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [descOpen, setDescOpen] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [newPlaylist, setNewPlaylist] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [noteText, setNoteText] = useState('');
  const [noteTime, setNoteTime] = useState(formatTimestamp(startAt || 0));
  const [clipTitle, setClipTitle] = useState('');
  const [clipStart, setClipStart] = useState(formatTimestamp(startAt || 0));
  const [clipEnd, setClipEnd] = useState(formatTimestamp((startAt || 0) + 30));
  const [ambient, setAmbient] = useState(false);
  const [ambientSettingsOpen, setAmbientSettingsOpen] = useState(false);
  const [thumbnailPaletteResult, setThumbnailPaletteResult] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recordingSetupOpen, setRecordingSetupOpen] = useState(false);
  const [includeMicrophone, setIncludeMicrophone] = useState(true);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [sleepTimerOpen, setSleepTimerOpen] = useState(false);
  const [sleepTimerEndAt, setSleepTimerEndAt] = useState(null);
  const [sleepTimerPreset, setSleepTimerPreset] = useState(null);
  const [sleepRemainingSeconds, setSleepRemainingSeconds] = useState(0);
  const popoverRef = useRef(null);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const microphoneStreamRef = useRef(null);
  const recordingAudioStreamRef = useRef(null);
  const recordingAudioContextRef = useRef(null);
  const recordingStartedAtRef = useRef(0);
  const chunksRef = useRef([]);
  const ambientStageRef = useRef(null);
  const ambientLivePaletteRef = useRef(null);
  const playerFrameRef = useRef(null);
  const youtubePlayerRef = useRef(null);
  const mediaPositionTimerRef = useRef(null);
  const playerLang = language === 'all' ? 'hi' : language;

  const storedAmbientSettings = useAmbientSettings();
  const ambientSettings = useMemo(
    () => ({ ...DEFAULT_AMBIENT_SETTINGS, ...storedAmbientSettings }),
    [storedAmbientSettings]
  );
  const liked = useLikes();
  const blockedChannels = useBlockedChannels();
  const hideSeen = useHideSeen();
  const seenVideos = useSeenVideos();
  const playlists = usePlaylists();
  const notify = useToast();
  const canOpenExternalBrowser = Capacitor.getPlatform() === 'android'
    && Capacitor.isPluginAvailable('AppLauncher');
  const isLiked = liked.some(item => item.id === id);
  const channelBlocked = isChannelBlocked(video, blockedChannels);
  const visibleRelated = related.filter(item => !isVideoHidden(item, { blockedChannels, hideSeen, seenVideos }));
  const thumbnailPalette = thumbnailPaletteResult && thumbnailPaletteResult.thumbnail === video?.thumbnail
    ? thumbnailPaletteResult.palette
    : null;

  async function openCurrentVideoInBrowser() {
    const url = new URL(window.location.href);
    url.hash = `/watch/${encodeURIComponent(id)}${startAt > 0 ? `?t=${Math.floor(startAt)}` : ''}`;

    try {
      await AppLauncher.openUrl({ url: url.href });
    } catch (error) {
      console.error('Unable to open the video in a browser.', error);
      notify('Could not open a browser. Check that one is installed and try again.');
    }
  }

  function startSleepTimer(minutes) {
    const endAt = Date.now() + minutes * 60 * 1000;
    setSleepTimerEndAt(endAt);
    setSleepTimerPreset(minutes);
    setSleepRemainingSeconds(minutes * 60);
    setSleepTimerOpen(false);
    notify(`Sleep timer set for ${minutes} minutes.`);
  }

  function cancelSleepTimer() {
    setSleepTimerEndAt(null);
    setSleepTimerPreset(null);
    setSleepRemainingSeconds(0);
    setSleepTimerOpen(false);
    notify('Sleep timer cancelled.');
  }

  useEffect(() => {
    setNoteTime(formatTimestamp(startAt || 0));
    setClipStart(formatTimestamp(startAt || 0));
    setClipEnd(formatTimestamp((startAt || 0) + 30));
  }, [id, startAt]);

  useEffect(() => {
    const thumbnail = video?.thumbnail;
    if (!thumbnail) return undefined;

    let active = true;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const palette = sampleThumbnailPalette(image);
        if (active) setThumbnailPaletteResult({ thumbnail, palette });
      } catch (error) {
        console.warn('Could not sample colors from the video thumbnail.', error);
        if (active) setThumbnailPaletteResult({ thumbnail, palette: null });
      }
    };
    image.onerror = error => {
      console.warn('Could not load the video thumbnail for Ambient colors.', error);
      if (active) setThumbnailPaletteResult({ thumbnail, palette: null });
    };
    image.src = thumbnail;

    return () => {
      active = false;
      image.onload = null;
      image.onerror = null;
    };
  }, [video?.thumbnail]);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
      streamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  useEffect(() => {
    const palette = thumbnailPalette;
    onAmbientChange?.(ambient && video?.thumbnail
      ? { thumbnail: video.thumbnail, palette, settings: ambientSettings }
      : null);
  }, [ambient, ambientSettings, thumbnailPalette, video?.thumbnail, onAmbientChange]);

  useEffect(() => {
    const applyPalette = palette => {
      const stage = ambientStageRef.current;
      if (stage) {
        if (palette) {
          stage.style.setProperty('--ambient-live-left-color', palette.left);
          stage.style.setProperty('--ambient-live-right-color', palette.right);
          stage.classList.add('has-live-video-colors');
        } else {
          stage.style.removeProperty('--ambient-live-left-color');
          stage.style.removeProperty('--ambient-live-right-color');
          stage.classList.remove('has-live-video-colors');
        }
      }
      onAmbientPaletteChange?.(palette);
    };

    if (!ambient || !ambientSettings.useLiveVideoColors) {
      ambientLivePaletteRef.current = null;
      applyPalette(null);
      return undefined;
    }

    const handleMessage = event => {
      if (event.origin !== 'https://www.youtube-nocookie.com') return;
      if (event.source !== playerFrameRef.current?.contentWindow) return;

      const message = event.data;
      if (
        message?.channel !== 'samtube-ambient-bridge' ||
        message.type !== 'palette' ||
        message.videoId !== id ||
        !/^#[\da-f]{6}$/i.test(message.left) ||
        !/^#[\da-f]{6}$/i.test(message.right)
      ) return;

      const palette = { left: message.left, right: message.right };
      ambientLivePaletteRef.current = palette;
      applyPalette(palette);
    };

    window.addEventListener('message', handleMessage);
    if (ambientLivePaletteRef.current) applyPalette(ambientLivePaletteRef.current);
    return () => window.removeEventListener('message', handleMessage);
  }, [ambient, ambientSettings.useLiveVideoColors, id, onAmbientPaletteChange]);

  useEffect(() => () => {
    onAmbientChange?.(null);
    onAmbientPaletteChange?.(null);
  }, [onAmbientChange, onAmbientPaletteChange]);

  useEffect(() => {
    if (!video) return undefined;
    let cancelled = false;
    let player = null;

    loadYouTubeIframeApi()
      .then(YT => {
        const iframe = playerFrameRef.current;
        if (cancelled || !iframe) return;

        const mediaSession = navigator.mediaSession;
        const updatePosition = () => {
          if (!mediaSession?.setPositionState || !player) return;
          const duration = player.getDuration();
          const position = player.getCurrentTime();
          if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position)) return;
          try {
            mediaSession.setPositionState({
              duration,
              position: Math.min(position, duration),
              playbackRate: player.getPlaybackRate() || 1
            });
          } catch (error) {
            console.warn('[media] Could not update lock-screen playback position:', error.message);
          }
        };
        const setPlaybackState = state => {
          if (!mediaSession) return;
          try {
            mediaSession.playbackState = state;
          } catch (error) {
            console.warn('[media] Could not update lock-screen playback state:', error.message);
          }
        };
        const clearPositionTimer = () => {
          if (mediaPositionTimerRef.current) {
            window.clearInterval(mediaPositionTimerRef.current);
            mediaPositionTimerRef.current = null;
          }
        };

        try {
          player = new YT.Player(iframe, {
            events: {
              onReady(event) {
                if (cancelled) return;
                youtubePlayerRef.current = event.target;
                playerFrameRef.current = event.target.getIframe();
                configureWatchMediaSession(mediaSession, window.MediaMetadata, event.target, video);
                setPlaybackState('none');
              },
              onStateChange(event) {
                if (event.data === YT.PlayerState.PLAYING) {
                  setPlaybackState('playing');
                  updatePosition();
                  clearPositionTimer();
                  mediaPositionTimerRef.current = window.setInterval(updatePosition, 1000);
                } else if (event.data === YT.PlayerState.PAUSED) {
                  clearPositionTimer();
                  setPlaybackState('paused');
                  updatePosition();
                } else if (event.data === YT.PlayerState.ENDED) {
                  clearPositionTimer();
                  setPlaybackState('none');
                  try {
                    mediaSession?.setPositionState?.();
                  } catch (error) {
                    console.warn('[media] Could not clear lock-screen playback position:', error.message);
                  }
                }
              },
              onError(event) {
                console.warn('[media] YouTube player reported an error:', event.data);
                clearPositionTimer();
                setPlaybackState('none');
              }
            }
          });
          youtubePlayerRef.current = player;
        } catch (error) {
          console.error('[media] Could not connect lock-screen controls to the YouTube player:', error);
          notify('Lock-screen controls are unavailable; the video player still works normally.');
        }
      })
      .catch(error => {
        if (cancelled) return;
        console.warn('[media] Lock-screen controls could not be enabled:', error.message);
        notify('Lock-screen controls are unavailable; the video player still works normally.');
      });

    return () => {
      cancelled = true;
      if (mediaPositionTimerRef.current) {
        window.clearInterval(mediaPositionTimerRef.current);
        mediaPositionTimerRef.current = null;
      }
      clearWatchMediaSession(navigator.mediaSession);
      if (youtubePlayerRef.current === player) youtubePlayerRef.current = null;
      try {
        player?.destroy();
      } catch (error) {
        console.warn('[media] Could not release the YouTube player:', error.message);
      }
    };
  }, [id, startAt, playerLang, captionLanguage, Boolean(video), notify]);

  useEffect(() => {
    if (!sleepTimerEndAt) return undefined;

    const checkDeadline = () => {
      const remaining = getSleepTimerRemaining(sleepTimerEndAt);
      setSleepRemainingSeconds(current => current === remaining ? current : remaining);
      if (remaining > 0) return;

      setSleepTimerEndAt(null);
      setSleepTimerPreset(null);
      setSleepRemainingSeconds(0);
      try {
        const player = youtubePlayerRef.current;
        if (typeof player?.pauseVideo !== 'function') {
          throw new Error('YouTube player is not available.');
        }
        player.pauseVideo();
        notify('Sleep timer finished; video paused.', 'success');
      } catch (error) {
        console.error('[sleep timer] Could not pause the YouTube player:', error);
        notify('Sleep timer finished, but the video could not be paused.', 'error');
      }
    };

    checkDeadline();
    const interval = window.setInterval(checkDeadline, 1000);
    document.addEventListener('visibilitychange', checkDeadline);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', checkDeadline);
    };
  }, [sleepTimerEndAt, notify]);

  useEffect(() => {
    if (!recording) return undefined;
    const updateElapsedTime = () => {
      setRecordingSeconds(Math.floor((Date.now() - recordingStartedAtRef.current) / 1000));
    };
    updateElapsedTime();
    const interval = window.setInterval(updateElapsedTime, 1000);
    return () => window.clearInterval(interval);
  }, [recording]);

  useEffect(() => () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    else releaseRecordingMedia();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const fallback =
      getRememberedVideo(id) ||
      historyStore.get().find(item => item.id === id) ||
      likedStore.get().find(item => item.id === id) ||
      null;

    setStatus('loading');
    setError('');
    setDescOpen(false);
    setPlaylistOpen(false);
    setVideo(fallback);
    if (fallback) addToHistory(fallback);
    window.scrollTo({ top: 0, behavior: 'auto' });

    api
      .video(id, { signal: controller.signal })
      .then(data => {
        const merged = {
          ...fallback,
          ...data.video,
          description: data.video.description || fallback?.description || ''
        };
        setVideo(merged);
        rememberVideo(merged);
        addToHistory(merged);
        setStatus('ready');
      })
      .catch(err => {
        if (err.name === 'AbortError') return;
        if (fallback) {
          setStatus('ready');
          notify('Could not refresh details. Showing saved info.');
        } else {
          setError(err.message);
          setStatus('error');
        }
      });

    return () => controller.abort();
  }, [id, language, attempt, notify]);

  useEffect(() => {
    if (!video?.title) return undefined;
    const controller = new AbortController();
    setRelatedStatus('loading');
    setRelated([]);

    const isAudiobookTitle = /audio[\s\-]*book|ऑडियो\s*बुक/i.test(video.title || '');
    const isTradingTitle = /\b(trading|stock\s*market|share\s*market|technical\s*analysis|candlestick)\b/i.test(video.title || '');
    const relatedTopic =
      topic === 'trading' || isTradingTitle
        ? 'trading'
        : topic === 'audiobook' || isAudiobookTitle
          ? 'audiobook'
          : topic === 'bhagwan'
            ? 'bhagwan'
            : 'general';

    api
      .related(
        { id, title: video.title, channel: video.channel || '', language, limit: 10, topic: relatedTopic },
        { signal: controller.signal }
      )
      .then(data => {
        rememberVideos(data.videos || []);
        setRelated(data.videos || []);
        setRelatedStatus('ready');
      })
      .catch(err => {
        if (err.name === 'AbortError') return;
        setRelatedStatus('error');
      });

    return () => controller.abort();
  }, [id, language, topic, video?.title, video?.channel]);

  useEffect(() => {
    const onPointerDown = event => {
      if (!popoverRef.current) return;
      if (!popoverRef.current.contains(event.target)) setPlaylistOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== 'Escape') return;
      if (playlistOpen) setPlaylistOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playlistOpen]);

  function handleLike() {
    if (!video) return;
    const nowLiked = toggleLike(video);
    notify(nowLiked ? 'Added to Liked videos.' : 'Removed from Liked videos.', nowLiked ? 'success' : 'info');
  }

  async function copyLink() {
    const url = `https://youtu.be/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Link copied.', 'success');
    } catch {
      notify(url, 'info');
    }
  }

  function handleCreatePlaylist(event) {
    event.preventDefault();
    const playlist = createPlaylist(newPlaylist);
    if (!playlist) return;
    if (video) addVideoToPlaylist(playlist.id, video);
    setNewPlaylist('');
    notify(`Playlist "${playlist.name}" created and video saved.`, 'success');
  }

  function saveNote(event) {
    event.preventDefault();
    const timestamp = parseTimestamp(noteTime);
    const note = timestamp === null ? null : addVideoNote(video, noteText, timestamp);
    if (!note) {
      notify('Add a note and a valid timestamp in seconds.', 'error');
      return;
    }
    setNoteText('');
    notify(`Note saved at ${formatTimestamp(note.timeSeconds)}.`, 'success');
  }

  function saveClip(event) {
    event.preventDefault();
    const start = parseTimestamp(clipStart);
    const end = parseTimestamp(clipEnd);
    const clip = start === null || end === null ? null : addVideoClip(video, clipTitle, start, end);
    if (!clip) {
      notify('Clip end time must be later than its start time.', 'error');
      return;
    }
    setClipTitle('');
    notify(`Clip saved (${formatTimestamp(clip.startSeconds)}–${formatTimestamp(clip.endSeconds)}).`, 'success');
  }

  function toggleBlockedChannel() {
    if (!video) return;
    if (channelBlocked) {
      unblockChannel(video.channelId || String(video.channel || '').trim().toLowerCase());
      notify('Channel unblocked.', 'success');
    } else if (blockChannel(video)) {
      notify(`${video.channel || 'Channel'} hidden from discovery feeds.`, 'success');
    } else {
      notify('This video does not include enough channel information to block it.', 'error');
    }
  }

  function searchSimilarSongs(kind) {
    if (!video) return;
    const query = kind === 'artist'
      ? `${video.channel} best songs`
      : kind === 'cover'
        ? `${video.title} acoustic cover`
        : `${video.title} similar songs`;
    onSearch?.(query, { topic: 'general', category: 'All' });
  }

  async function startRecording() {
    if (
      !window.isSecureContext ||
      !navigator.mediaDevices?.getDisplayMedia ||
      typeof window.MediaRecorder === 'undefined' ||
      typeof window.AudioContext === 'undefined'
    ) {
      notify('Screen and audio recording needs a current browser over HTTPS or localhost.', 'error');
      return;
    }
    let requestingMicrophone = false;
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      streamRef.current = screenStream;

      let microphoneStream = null;
      if (includeMicrophone) {
        if (!navigator.mediaDevices.getUserMedia) {
          throw new Error('Microphone recording is not supported by this browser.');
        }
        requestingMicrophone = true;
        microphoneStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false
        });
        requestingMicrophone = false;
        microphoneStreamRef.current = microphoneStream;
        if (!microphoneStream.getAudioTracks().length) {
          throw new Error('No microphone audio track was provided. Check your microphone permissions.');
        }
      }

      const screenAudioTracks = screenStream.getAudioTracks();
      const audioTracks = [...screenAudioTracks, ...(microphoneStream?.getAudioTracks() || [])];
      if (!audioTracks.length) {
        throw new Error('No audio was shared. Choose a tab and enable Share tab audio, or turn on the microphone.');
      }

      if (includeMicrophone && screenAudioTracks.length === 0) {
        notify('The browser did not share tab audio; this recording will contain microphone audio only.', 'info');
      }

      const AudioContextConstructor = window.AudioContext;
      if (!AudioContextConstructor) {
        throw new Error('This browser cannot combine screen and microphone audio. Try an up-to-date Chrome or Edge.');
      }
      const audioContext = new AudioContextConstructor();
      recordingAudioContextRef.current = audioContext;
      const mixedAudio = audioContext.createMediaStreamDestination();
      audioTracks.forEach(track => {
        const source = audioContext.createMediaStreamSource(new MediaStream([track]));
        source.connect(mixedAudio);
      });
      await audioContext.resume();
      recordingAudioStreamRef.current = mixedAudio.stream;
      const recordingStream = new MediaStream([
        ...screenStream.getVideoTracks(),
        ...mixedAudio.stream.getAudioTracks()
      ]);

      const Recorder = window.MediaRecorder;
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        .find(type => typeof Recorder.isTypeSupported === 'function' && Recorder.isTypeSupported(type));
      const recorder = mimeType ? new Recorder(recordingStream, { mimeType }) : new Recorder(recordingStream);
      let recordingFailed = false;
      chunksRef.current = [];
      recorderRef.current = recorder;
      recorder.ondataavailable = event => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        recordingFailed = true;
        notify('Recording failed. Try sharing the browser tab again.', 'error');
        if (recorder.state !== 'inactive') recorder.stop();
      };
      recorder.onstop = () => {
        const chunks = chunksRef.current;
        chunksRef.current = [];
        recorderRef.current = null;
        releaseRecordingMedia();
        setRecording(false);
        setRecordingSeconds(0);
        if (!chunks.length) {
          notify('No recording data was captured.', 'error');
          return;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeTitle = String(video?.title || 'SamTube recording').replace(/[^a-z0-9-]+/gi, '-').replace(/^-|-$/g, '').slice(0, 60);
        link.href = objectUrl;
        link.download = `${safeTitle || 'samtube-recording'}.webm`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        notify(
          recordingFailed
            ? 'A partial recording was saved as WebM after a recording error.'
            : 'Recording saved as WebM with the shared audio sources.',
          recordingFailed ? 'info' : 'success'
        );
      };
      screenStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, { once: true });
      recorder.start(1000);
      recordingStartedAtRef.current = Date.now();
      setRecordingSeconds(0);
      setRecording(true);
      setRecordingSetupOpen(false);
    } catch (err) {
      releaseRecordingMedia();
      if (recorderRef.current?.state !== 'recording') recorderRef.current = null;
      chunksRef.current = [];
      setRecording(false);
      if (err.name === 'NotAllowedError' && requestingMicrophone) {
        notify('Microphone permission was denied. Allow microphone access or turn off Include microphone.', 'error');
      } else if (err.name === 'NotAllowedError') {
        notify('Recording cancelled. Choose this browser tab and allow sharing to start.', 'info');
      } else {
        notify(err.message || 'Could not start screen recording.', 'error');
      }
    }
  }

  function releaseRecordingMedia() {
    [streamRef.current, microphoneStreamRef.current, recordingAudioStreamRef.current]
      .forEach(stream => stream?.getTracks().forEach(track => track.stop()));
    streamRef.current = null;
    microphoneStreamRef.current = null;
    recordingAudioStreamRef.current = null;

    const audioContext = recordingAudioContextRef.current;
    recordingAudioContextRef.current = null;
    if (audioContext && audioContext.state !== 'closed') {
      audioContext.close().catch(error => {
        console.error('[recording] Could not close the audio mixer:', error);
      });
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }

  function toggleAmbient() {
    if (ambient) setAmbientSettingsOpen(false);
    setAmbient(value => !value);
  }

  function updateAmbientSetting(key, value) {
    setAmbientSettings({ ...ambientSettings, [key]: value });
  }

  function resetAmbientSettings() {
    setAmbientSettings(DEFAULT_AMBIENT_SETTINGS);
  }

  if (status === 'loading' && !video) {
    return (
      <div className="page">
        <WatchSkeleton />
      </div>
    );
  }

  if (status === 'error' && !video) {
    return (
      <div className="page">
        <div className="error-panel standalone">
          <span className="error-icon">
            {error.includes('connect') ? <WifiOff size={26} /> : <RefreshCw size={26} />}
          </span>
          <div>
            <strong>Video could not load</strong>
            <p>{error}</p>
            <div className="inline-actions">
              <button className="btn btn-primary" onClick={() => setAttempt(value => value + 1)}>
                Try again
              </button>
              <button className="btn btn-ghost" onClick={goBack}>
                Go back
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!video) return null;

  const playerParams = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    cc_load_policy: '1',
    cc_lang_pref: captionLanguage,
    hl: playerLang,
    enablejsapi: '1',
    origin: window.location.origin
  });
  if (startAt > 0) playerParams.set('start', String(startAt));
  const playerSrc = `https://www.youtube-nocookie.com/embed/${id}?${playerParams.toString()}`;
  const description = safeDescription(video.description);

  return (
    <div className="page">
      <button className="back-link" onClick={goBack}>
        <ArrowLeft size={17} /> Back
      </button>

      <div className="watch-layout">
        <div className="player-column">
          <div
            ref={ambientStageRef}
            className={`ambient-stage ${ambient ? 'is-active' : ''}`}
            style={{
              '--ambient-intensity': ambientSettings.intensity / 100,
              '--ambient-left-color': ambientSettings.useLiveVideoColors && thumbnailPalette
                ? thumbnailPalette.left
                : ambientSettings.leftColor,
              '--ambient-right-color': ambientSettings.useLiveVideoColors && thumbnailPalette
                ? thumbnailPalette.right
                : ambientSettings.rightColor,
              '--ambient-blur': `${ambientSettings.blur}px`,
              '--ambient-spread': ambientSettings.spread / 100,
              '--ambient-saturation': ambientSettings.saturation / 100,
              '--ambient-brightness': ambientSettings.brightness / 100,
              '--ambient-speed': `${ambientSettings.animationSpeed}s`,
              '--ambient-motion': ambientSettings.animation ? 'running' : 'paused',
              '--ambient-vignette': ambientSettings.vignette / 100
            }}
          >
            {ambient ? (
              <div className="ambient-light" aria-hidden="true">
                <img className="ambient-art ambient-art-main" src={video.thumbnail} alt="" />
                <img className="ambient-art ambient-art-warm" src={video.thumbnail} alt="" />
                <img className="ambient-art ambient-art-cool" src={video.thumbnail} alt="" />
                <span className="ambient-wash" />
                <span className="ambient-local-vignette" />
              </div>
            ) : null}
            <div className="player-frame">
              <iframe
                key={`${id}-${startAt}`}
                ref={playerFrameRef}
                src={playerSrc}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </div>
          <p className="player-hint">
            Video not playing here?{' '}
            <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noreferrer">
              Open on YouTube ↗
            </a>
            {' '}Background playback depends on your phone, browser, and YouTube.
          </p>
          <details className="background-playback-help">
            <summary>Listen with your screen off</summary>
            <p>
              Brave's Android browser has its own background playback feature. The SamTube APK cannot use
              Brave's browser service from inside its WebView.
            </p>
            {canOpenExternalBrowser ? (
              <button className="pill-btn" type="button" onClick={openCurrentVideoInBrowser}>
                <ExternalLink size={16} /> Open this video in browser
              </button>
            ) : null}
            <ol>
              <li>Open this SamTube page in Brave. From a supported APK, tap <strong>Open this video in browser</strong> and choose Brave if Android asks; if another browser opens automatically, set Brave as your default browser.</li>
              <li>In Brave, enable <strong>Settings → Media → Background Play</strong>.</li>
              <li>Start the video in Brave, then lock your phone. If it pauses, resume it using the lock-screen controls.</li>
            </ol>
            <p>Playback still depends on Brave, Android, and YouTube; the APK itself cannot guarantee screen-off playback.</p>
          </details>

          <div className="watch-tools">
            <button
              className={`pill-btn ${sleepTimerOpen || sleepTimerEndAt ? 'active' : ''}`}
              onClick={() => setSleepTimerOpen(open => !open)}
              aria-expanded={sleepTimerOpen}
              aria-controls="sleep-timer-panel"
            >
              <Timer size={16} />
              {sleepTimerEndAt ? `Sleep ${formatSleepTimer(sleepRemainingSeconds)}` : 'Sleep timer'}
            </button>
            <button className={`pill-btn ${ambient ? 'active' : ''}`} onClick={toggleAmbient} aria-pressed={ambient}>
              <AudioLines size={16} /> Ambient {ambient ? 'on' : 'off'}
            </button>
            <button
              className={`pill-btn ${ambientSettingsOpen ? 'active' : ''}`}
              onClick={() => setAmbientSettingsOpen(open => !open)}
              aria-expanded={ambientSettingsOpen}
            >
              <SlidersHorizontal size={16} /> Ambient settings
            </button>
            <button
              className={`pill-btn ${recording ? 'active recording' : ''}`}
              onClick={recording ? stopRecording : () => setRecordingSetupOpen(open => !open)}
              aria-expanded={!recording && recordingSetupOpen}
              aria-controls="recording-setup-panel"
            >
              <ScreenShare size={16} />
              {recording ? (
                <>
                  Stop recording <span className="recording-time">{formatSleepTimer(recordingSeconds)}</span>
                </>
              ) : 'Record screen'}
            </button>
            <button className={`pill-btn ${channelBlocked ? 'active' : ''}`} onClick={toggleBlockedChannel} aria-pressed={channelBlocked}>
              <Ban size={16} /> {channelBlocked ? 'Unblock channel' : 'Block channel'}
            </button>
          </div>
          {recordingSetupOpen && !recording ? (
            <section className="recording-setup-panel" id="recording-setup-panel" aria-label="Screen recording settings">
              <div className="recording-setup-copy">
                <strong>Record screen with audio</strong>
                <span>Choose the SamTube tab and enable Share tab audio in the browser picker.</span>
              </div>
              <label className="recording-mic-option">
                <input
                  type="checkbox"
                  checked={includeMicrophone}
                  onChange={event => setIncludeMicrophone(event.target.checked)}
                />
                <Mic size={16} />
                Include microphone audio
              </label>
              <button className="btn btn-primary small" type="button" onClick={startRecording}>
                <ScreenShare size={15} /> Start recording
              </button>
            </section>
          ) : null}
          {sleepTimerOpen ? (
            <section className="sleep-timer-panel" id="sleep-timer-panel" aria-label="Sleep timer">
              <strong>Pause video after</strong>
              <div className="sleep-timer-presets">
                {SLEEP_TIMER_PRESETS.map(minutes => (
                  <button
                    className={`category-chip ${sleepTimerPreset === minutes ? 'selected' : ''}`}
                    key={minutes}
                    type="button"
                    onClick={() => startSleepTimer(minutes)}
                  >
                    {minutes} min
                  </button>
                ))}
              </div>
              {sleepTimerEndAt ? (
                <button className="btn btn-ghost small" type="button" onClick={cancelSleepTimer}>
                  Cancel timer
                </button>
              ) : null}
              <span className="sleep-timer-note">Background browser limits may delay the timer.</span>
            </section>
          ) : null}
          {ambientSettingsOpen ? (
            <section className="ambient-settings-panel" aria-label="Ambient effect settings">
              <div className="ambient-settings-header">
                <div>
                  <strong>Ambient settings</strong>
                  <span>Live frame colors need the SamTube bridge extension; thumbnail colors are the fallback.</span>
                </div>
                <button className="pill-btn ambient-reset" onClick={resetAmbientSettings}>
                  <RotateCcw size={14} /> Reset
                </button>
              </div>
              <div className="ambient-settings-grid">
                <label className="ambient-setting">
                  <span>Glow intensity <output>{ambientSettings.intensity}%</output></span>
                  <input type="range" min="0" max="100" step="5" value={ambientSettings.intensity}
                    onChange={event => updateAmbientSetting('intensity', Number(event.target.value))} />
                </label>
                <label className="ambient-setting">
                  <span>Blur <output>{ambientSettings.blur}px</output></span>
                  <input type="range" min="20" max="160" step="5" value={ambientSettings.blur}
                    onChange={event => updateAmbientSetting('blur', Number(event.target.value))} />
                </label>
                <label className="ambient-setting">
                  <span>Glow spread <output>{ambientSettings.spread}%</output></span>
                  <input type="range" min="50" max="180" step="5" value={ambientSettings.spread}
                    onChange={event => updateAmbientSetting('spread', Number(event.target.value))} />
                </label>
                <label className="ambient-setting">
                  <span>Saturation <output>{ambientSettings.saturation}%</output></span>
                  <input type="range" min="50" max="300" step="10" value={ambientSettings.saturation}
                    onChange={event => updateAmbientSetting('saturation', Number(event.target.value))} />
                </label>
                <label className="ambient-setting">
                  <span>Brightness <output>{ambientSettings.brightness}%</output></span>
                  <input type="range" min="50" max="150" step="5" value={ambientSettings.brightness}
                    onChange={event => updateAmbientSetting('brightness', Number(event.target.value))} />
                </label>
                <label className="ambient-setting">
                  <span>Edge darkness <output>{ambientSettings.vignette}%</output></span>
                  <input type="range" min="0" max="70" step="5" value={ambientSettings.vignette}
                    onChange={event => updateAmbientSetting('vignette', Number(event.target.value))} />
                </label>
                <label className="ambient-setting">
                  <span>Custom left color</span>
                  <input type="color" value={ambientSettings.leftColor}
                    onChange={event => updateAmbientSetting('leftColor', event.target.value)} />
                </label>
                <label className="ambient-setting">
                  <span>Custom right color</span>
                  <input type="color" value={ambientSettings.rightColor}
                    onChange={event => updateAmbientSetting('rightColor', event.target.value)} />
                </label>
                <label className="ambient-setting ambient-checkbox">
                  <input type="checkbox" checked={ambientSettings.useLiveVideoColors}
                    onChange={event => updateAmbientSetting('useLiveVideoColors', event.target.checked)} />
                  <span>Match colors to video frames</span>
                </label>
                <label className="ambient-setting ambient-checkbox">
                  <input type="checkbox" checked={ambientSettings.fullScreen}
                    onChange={event => updateAmbientSetting('fullScreen', event.target.checked)} />
                  <span>Glow across the whole screen</span>
                </label>
                <label className="ambient-setting ambient-checkbox">
                  <input type="checkbox" checked={ambientSettings.animation}
                    onChange={event => updateAmbientSetting('animation', event.target.checked)} />
                  <span>Animate the glow</span>
                </label>
                <label className="ambient-setting">
                  <span>Animation speed <output>{ambientSettings.animationSpeed}s</output></span>
                  <input type="range" min="4" max="36" step="1" value={ambientSettings.animationSpeed}
                    disabled={!ambientSettings.animation}
                    onChange={event => updateAmbientSetting('animationSpeed', Number(event.target.value))} />
                </label>
              </div>
            </section>
          ) : null}
          <h1 className="watch-title">{video.title}</h1>

          <div className="watch-meta-row">
            <div className="channel-info">
              <span className="avatar large">{initials(video.channel)}</span>
              <div>
                <strong>{video.channel}</strong>
                <span>
                  {[video.views, video.publishedText, video.publishedAt ? timeAgo(Date.parse(video.publishedAt)) : '']
                    .filter(Boolean)
                    .join(' • ')}
                </span>
              </div>
            </div>

            <div className="watch-actions">
              <button className={`pill-btn ${isLiked ? 'active' : ''}`} onClick={handleLike} aria-pressed={isLiked}>
                <Heart size={17} fill={isLiked ? 'currentColor' : 'none'} />
                {isLiked ? 'Liked' : 'Like'}
              </button>

              <div className="popover-anchor" ref={popoverRef}>
                <button
                  className={`pill-btn ${playlistOpen ? 'active' : ''}`}
                  onClick={() => setPlaylistOpen(open => !open)}
                  aria-expanded={playlistOpen}
                >
                  <ListVideo size={17} /> Save
                </button>

                {playlistOpen ? (
                  <div className="playlist-popover">
                    <div className="popover-head">
                      <strong>Save to playlist</strong>
                      <button className="icon-btn tiny" onClick={() => setPlaylistOpen(false)} aria-label="Close">
                        <X size={15} />
                      </button>
                    </div>

                    <div className="popover-list">
                      {playlists.length ? (
                        playlists.map(playlist => {
                          const saved = playlist.videos.some(item => item.id === id);
                          return (
                            <button
                              key={playlist.id}
                              className={`popover-item ${saved ? 'saved' : ''}`}
                              onClick={() => {
                                if (saved) {
                                  removeVideoFromPlaylist(playlist.id, id);
                                  notify(`Removed from "${playlist.name}".`);
                                } else {
                                  addVideoToPlaylist(playlist.id, video);
                                  notify(`Saved to "${playlist.name}".`, 'success');
                                }
                              }}
                            >
                              <span>{playlist.name}</span>
                              {saved ? <Check size={16} /> : <Plus size={16} />}
                            </button>
                          );
                        })
                      ) : (
                        <p className="popover-empty">No playlists yet — create one below.</p>
                      )}
                    </div>

                    <form className="popover-form" onSubmit={handleCreatePlaylist}>
                      <input
                        value={newPlaylist}
                        onChange={event => setNewPlaylist(event.target.value)}
                        placeholder="New playlist name"
                        maxLength={60}
                        aria-label="New playlist name"
                      />
                      <button type="submit" aria-label="Create playlist" disabled={!newPlaylist.trim()}>
                        <Plus size={16} />
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>

              <button className="pill-btn" onClick={copyLink}>
                <Copy size={17} /> Copy
              </button>

              <a
                className="pill-btn"
                href={`https://www.youtube.com/watch?v=${id}`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={17} /> YouTube
              </a>
            </div>
          </div>

          <div className="caption-bar">
            <span className="caption-label">
              <Languages size={16} /> Captions
            </span>
            <select
              value={captionLanguage}
              onChange={event => onCaptionLanguageChange(event.target.value)}
              aria-label="Caption language preference"
            >
              <option value="hi">Hindi</option>
              <option value="en">English</option>
            </select>
            <span className="caption-help">
              Captions appear only when the video has a track in the selected language.
            </span>
          </div>

          <div className={`description-box ${descOpen ? 'open' : ''}`}>
            <p>
              {description ||
                'No description is available for this video. Open it on YouTube for full details.'}
            </p>
            {description.length > 220 ? (
              <button className="desc-toggle" onClick={() => setDescOpen(open => !open)}>
                {descOpen ? 'Show less' : 'Show more'}
              </button>
            ) : null}
          </div>

          <section className="watch-feature-panel">
            <div className="feature-panel-head">
              <div>
                <p className="eyebrow">Learn from this video</p>
                <h2><NotebookPen size={20} /> Notes &amp; clips</h2>
              </div>
              <a className="btn btn-ghost small" href="#/library">Open library</a>
            </div>
            <div className="watch-feature-grid">
              <form className="watch-save-form" onSubmit={saveNote}>
                <h3><BookmarkPlus size={16} /> Timestamp note</h3>
                <label>
                  Note
                  <textarea value={noteText} onChange={event => setNoteText(event.target.value)} maxLength={1000} required placeholder="What do you want to remember?" />
                </label>
                <label>
                  Timestamp
                  <input type="text" inputMode="numeric" placeholder="mm:ss" maxLength={8} value={noteTime} onChange={event => setNoteTime(event.target.value)} required />
                </label>
                <span className="muted small">Opens at {formatTimestamp(parseTimestamp(noteTime) ?? 0)}.</span>
                <button className="btn btn-primary small" type="submit" disabled={!noteText.trim()}>Save note</button>
              </form>

              <form className="watch-save-form" onSubmit={saveClip}>
                <h3><Film size={16} /> Save a clip range</h3>
                <label>
                  Clip name
                  <input value={clipTitle} onChange={event => setClipTitle(event.target.value)} maxLength={100} placeholder="Optional title" />
                </label>
                <div className="clip-time-fields">
                  <label>
                    Start (mm:ss)
                    <input type="text" inputMode="numeric" placeholder="mm:ss" maxLength={8} value={clipStart} onChange={event => setClipStart(event.target.value)} required />
                  </label>
                  <label>
                    End (mm:ss)
                    <input type="text" inputMode="numeric" placeholder="mm:ss" maxLength={8} value={clipEnd} onChange={event => setClipEnd(event.target.value)} required />
                  </label>
                </div>
                <span className="muted small">{formatTimestamp(parseTimestamp(clipStart) ?? 0)}–{formatTimestamp(parseTimestamp(clipEnd) ?? 0)}</span>
                <button className="btn btn-primary small" type="submit">Save clip</button>
              </form>
            </div>
          </section>

          <section className="watch-feature-panel song-search-panel">
            <div>
              <p className="eyebrow">Explore music</p>
              <h2><Music2 size={20} /> Similar-song searches</h2>
            </div>
            <div className="inline-actions">
              <button className="btn btn-ghost small" onClick={() => searchSimilarSongs('similar')}><Sparkles size={15} /> Similar songs</button>
              <button className="btn btn-ghost small" onClick={() => searchSimilarSongs('artist')}><Music2 size={15} /> Artist's songs</button>
              <button className="btn btn-ghost small" onClick={() => searchSimilarSongs('cover')}><Film size={15} /> Acoustic covers</button>
            </div>
          </section>
        </div>

        <aside className="related-column">
          <div className="related-head">
            <h2>Up next</h2>
            <span>{related.length ? `${related.length} related` : 'Related videos'}</span>
          </div>

          {visibleRelated.length ? (
            <div className="related-list">
              {visibleRelated.map(item => (
                <VideoCard
                  key={item.id}
                  video={item}
                  compact
                  onBlockChannel={itemToBlock => {
                    if (blockChannel(itemToBlock)) notify(`${itemToBlock.channel || 'Channel'} hidden from discovery feeds.`, 'success');
                  }}
                />
              ))}
            </div>
          ) : relatedStatus === 'loading' ? (
            <p className="muted small">Loading related videos...</p>
          ) : (
            <EmptyState
              icon={<ListVideo size={24} />}
              title="No related videos"
              message="Go back to the home page to explore more videos."
              actionLabel="Go home"
              onAction={() => {
                window.location.hash = '#/';
              }}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
