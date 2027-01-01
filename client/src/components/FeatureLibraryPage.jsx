import { useState } from 'react';
import { Ban, Bookmark, Clock3, Film, History, NotebookPen, Trash2 } from 'lucide-react';
import {
  clearSeenVideos,
  hiddenSeenStore,
  removeVideoClip,
  removeVideoNote,
  unblockChannel,
  useBlockedChannels,
  useClips,
  useHideSeen,
  useNotes,
  useSeenVideos
} from '../lib/store';
import { formatTimestamp } from '../lib/format';
import { useToast } from './Toast';

const TABS = [
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'clips', label: 'Clips', icon: Film },
  { id: 'blocked', label: 'Blocked & seen', icon: Ban }
];

export default function FeatureLibraryPage() {
  const [tab, setTab] = useState('notes');
  const notes = useNotes();
  const clips = useClips();
  const blocked = useBlockedChannels();
  const hideSeen = useHideSeen();
  const seenVideos = useSeenVideos();
  const notify = useToast();

  function clearSeen() {
    if (!seenVideos.length || !window.confirm('Clear the saved seen-video list? This does not remove your watch history.')) return;
    clearSeenVideos();
    notify('Seen-video list cleared.', 'success');
  }

  const active = TABS.find(item => item.id === tab);
  const Icon = active.icon;

  return (
    <div className="page feature-library-page">
      <header className="library-head">
        <div className="library-title">
          <span className="library-icon"><Bookmark size={24} /></span>
          <div>
            <h1>My Library</h1>
            <p>Timestamp notes, saved clips, and channels you chose to hide.</p>
          </div>
        </div>
      </header>

      <div className="feature-tabs" role="tablist" aria-label="Library collections">
        {TABS.map(item => {
          const TabIcon = item.icon;
          return (
            <button
              key={item.id}
              className={`feature-tab ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
              role="tab"
              aria-selected={tab === item.id}
            >
              <TabIcon size={16} /> {item.label}
              <span>{item.id === 'notes' ? notes.length : item.id === 'clips' ? clips.length : blocked.length}</span>
            </button>
          );
        })}
      </div>

      {tab === 'notes' ? (
        notes.length ? (
          <div className="saved-items-list">
            {notes.map(note => (
              <article className="saved-item" key={note.id}>
                <a className="saved-item-thumb" href={`#/watch/${note.video.id}?t=${note.timeSeconds}`}>
                  <img src={note.video.thumbnail} alt="" loading="lazy" />
                  <span>{formatTimestamp(note.timeSeconds)}</span>
                </a>
                <div className="saved-item-copy">
                  <a href={`#/watch/${note.video.id}?t=${note.timeSeconds}`}><strong>{note.video.title}</strong></a>
                  <span className="muted small">{note.video.channel}</span>
                  <p>{note.text}</p>
                  <small className="muted">Saved {new Date(note.createdAt).toLocaleDateString()}</small>
                </div>
                <button className="icon-btn danger" onClick={() => { removeVideoNote(note.id); notify('Note deleted.'); }} aria-label="Delete note">
                  <Trash2 size={16} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="feature-empty"><NotebookPen size={26} /><strong>No notes yet</strong><span>Open a video and save a note at a timestamp.</span></div>
        )
      ) : null}

      {tab === 'clips' ? (
        clips.length ? (
          <div className="saved-items-list">
            {clips.map(clip => (
              <article className="saved-item" key={clip.id}>
                <a className="saved-item-thumb" href={`#/watch/${clip.video.id}?t=${clip.startSeconds}`}>
                  <img src={clip.video.thumbnail} alt="" loading="lazy" />
                  <span>{formatTimestamp(clip.startSeconds)}–{formatTimestamp(clip.endSeconds)}</span>
                </a>
                <div className="saved-item-copy">
                  <a href={`#/watch/${clip.video.id}?t=${clip.startSeconds}`}><strong>{clip.title}</strong></a>
                  <span className="muted small">{clip.video.title} · {clip.video.channel}</span>
                  <small className="muted">Saved {new Date(clip.createdAt).toLocaleDateString()}</small>
                </div>
                <button className="icon-btn danger" onClick={() => { removeVideoClip(clip.id); notify('Clip deleted.'); }} aria-label="Delete clip">
                  <Trash2 size={16} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="feature-empty"><Film size={26} /><strong>No clips yet</strong><span>Save a start and end time from a video page.</span></div>
        )
      ) : null}

      {tab === 'blocked' ? (
        <div className="blocked-settings">
          <section className="feature-panel">
            <div className="feature-panel-head">
              <div>
                <p className="eyebrow">Feed controls</p>
                <h2><History size={20} /> Hide videos you have seen</h2>
              </div>
              <label className="switch-control">
                <input type="checkbox" checked={hideSeen} onChange={event => hiddenSeenStore.set(event.target.checked)} />
                <span>{hideSeen ? 'On' : 'Off'}</span>
              </label>
            </div>
            <p className="muted small">Videos you open are hidden from Home and custom-section feeds. Your watch history stays separate.</p>
            {seenVideos.length ? (
              <button className="btn btn-ghost small seen-clear" onClick={clearSeen}>
                <Clock3 size={15} /> Clear seen list ({seenVideos.length})
              </button>
            ) : null}
          </section>

          <section className="feature-panel">
            <div className="feature-panel-head">
              <div>
                <p className="eyebrow">Your choices</p>
                <h2><Ban size={20} /> Blocked channels</h2>
              </div>
              <span className="result-count">{blocked.length}</span>
            </div>
            {blocked.length ? (
              <div className="blocked-channel-list">
                {blocked.map(channel => (
                  <div className="blocked-channel" key={channel.key}>
                    <span>{channel.label}</span>
                    <button className="btn btn-ghost small" onClick={() => { unblockChannel(channel.key); notify(`${channel.label} unblocked.`); }}>
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            ) : <p className="muted small">No blocked channels. Use the block button on a video to hide its channel.</p>}
          </section>
        </div>
      ) : null}

      <div className="feature-library-footer">
        <Icon size={14} />
        <span>These collections are saved locally in this browser.</span>
      </div>
    </div>
  );
}
