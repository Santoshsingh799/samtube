import { Clock3, Heart, Trash2 } from 'lucide-react';
import {
  clearHistory,
  clearLikes,
  likedStore,
  removeFromHistory,
  useHistory,
  useLikes
} from '../lib/store';
import { useToast } from './Toast';
import VideoCard from './VideoCard';
import EmptyState from './EmptyState';

export default function LibraryPage({ type }) {
  const history = useHistory();
  const liked = useLikes();
  const notify = useToast();

  const isHistory = type === 'history';
  const items = isHistory ? history : liked;
  const title = isHistory ? 'Watch history' : 'Liked videos';
  const subtitle = isHistory
    ? 'Videos you watched — all saved in your browser.'
    : 'Videos you liked — watch them again here.';
  const Icon = isHistory ? Clock3 : Heart;

  function clearAll() {
    if (!items.length) return;
    const label = isHistory ? 'Full watch history' : 'All liked videos';
    if (!window.confirm(`${label} — clear it? This action cannot be undone.`)) return;
    if (isHistory) clearHistory();
    else clearLikes();
    notify(`${label} cleared.`, 'success');
  }

  function removeItem(video) {
    if (isHistory) {
      removeFromHistory(video.id);
    } else {
      likedStore.set(current => current.filter(item => item.id !== video.id));
    }
    notify(isHistory ? 'Removed from history.' : 'Removed from liked videos.');
  }

  return (
    <div className="page">
      <header className="library-head">
        <div className="library-title">
          <span className="library-icon">
            <Icon size={24} />
          </span>
          <div>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
        </div>
        <div className="heading-actions">
          <span className="result-count">{items.length} videos</span>
          {items.length ? (
            <button className="btn btn-ghost small" onClick={clearAll}>
              <Trash2 size={15} /> Clear all
            </button>
          ) : null}
        </div>
      </header>

      {items.length ? (
        <div className="video-grid">
          {items.map(video => (
            <VideoCard key={video.id} video={video} onRemove={removeItem} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Icon size={30} />}
          title={isHistory ? 'History is empty' : 'No liked videos yet'}
          message={
            isHistory
              ? 'Whenever you open a video, it will appear here automatically.'
              : 'Tap the heart on a video — it will be saved here.'
          }
          actionLabel="Explore videos"
          onAction={() => {
            window.location.hash = '#/';
          }}
        />
      )}
    </div>
  );
}
