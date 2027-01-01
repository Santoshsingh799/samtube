export function createWatchMediaActions(player) {
  return {
    play: () => player.playVideo(),
    pause: () => player.pauseVideo(),
    seekbackward: details => {
      const offset = Number.isFinite(details?.seekOffset) ? details.seekOffset : 10;
      player.seekTo(Math.max(0, player.getCurrentTime() - offset), true);
    },
    seekforward: details => {
      const offset = Number.isFinite(details?.seekOffset) ? details.seekOffset : 10;
      player.seekTo(player.getCurrentTime() + offset, true);
    },
    seekto: details => {
      if (Number.isFinite(details?.seekTime)) player.seekTo(details.seekTime, true);
    }
  };
}

export function configureWatchMediaSession(mediaSession, MediaMetadataConstructor, player, video) {
  if (!mediaSession || !MediaMetadataConstructor) return false;

  try {
    mediaSession.metadata = new MediaMetadataConstructor({
      title: video.title || 'SamTube video',
      artist: video.channel || 'YouTube',
      album: 'SamTube',
      artwork: video.thumbnail
        ? [
            { src: video.thumbnail, sizes: '480x360', type: 'image/jpeg' },
            { src: video.thumbnail, sizes: 'max', type: 'image/jpeg' }
          ]
        : []
    });
  } catch (error) {
    console.warn('[media] Could not set lock-screen metadata:', error.message);
  }

  const actions = createWatchMediaActions(player);
  for (const [action, handler] of Object.entries(actions)) {
    try {
      mediaSession.setActionHandler(action, handler);
    } catch (error) {
      console.warn(`[media] Lock-screen action "${action}" is unavailable:`, error.message);
    }
  }

  return true;
}

export function clearWatchMediaSession(mediaSession) {
  if (!mediaSession) return;
  for (const action of ['play', 'pause', 'seekbackward', 'seekforward', 'seekto']) {
    try {
      mediaSession.setActionHandler(action, null);
    } catch (error) {
      console.warn(`[media] Could not clear lock-screen action "${action}":`, error.message);
    }
  }
  mediaSession.playbackState = 'none';
  mediaSession.metadata = null;
}
