import { BookOpen, CheckCircle2, Database, KeyRound, Languages, ListVideo, Search, Server, Sparkles, TrendingUp } from 'lucide-react';

const features = [
  {
    icon: Search,
    title: 'Smart search',
    text: 'Real results from YouTube with suggestions — Hindi or English preference.'
  },
  {
    icon: Languages,
    title: 'Hindi + English',
    text: 'Videos in your language first using relevanceLanguage preference.'
  },
  {
    icon: BookOpen,
    title: 'Audiobooks (human voice)',
    text: 'Hindi + English audiobooks, up to 2026 — no AI voice, human voice only.'
  },
  {
    icon: TrendingUp,
    title: 'Trading (learning videos)',
    text: 'Share market, technical and fundamental analysis, candlesticks, options — learning videos only, up to 2026.'
  },
  {
    icon: ListVideo,
    title: 'Playlists',
    text: 'Make your own collections, save videos, and play all.'
  },
  {
    icon: Sparkles,
    title: 'Liked + history',
    text: 'Like and review history — everything locally, no login needed.'
  }
];

export default function AboutPage({ health }) {
  const mode = health == null ? 'checking' : !health.ok ? 'offline' : health.mode;

  return (
    <div className="page about-page">
      <section className="about-hero">
        <p className="eyebrow">About</p>
        <h1>
          Sam<span>Tube</span>
        </h1>
        <p>
          A YouTube video discovery app — Hindi and English content, embedded playback, likes, history, and
          playlists. An account is optional: login is required only for Custom Sections (permanent and database-backed).
          Everything else works without login. No tracking; your data is yours.
        </p>
        <div className="about-status">
          <span
            className={`status-dot ${
              health == null ? '' : health.ok ? (health.mode === 'live' ? 'live' : 'public') : 'off'
            }`}
          />
          {mode === 'checking'
            ? 'Checking server status...'
            : mode === 'live'
              ? 'YouTube Data API key detected — live mode'
              : mode === 'public'
                ? 'Key-free public mode — running without an API key'
                : 'Backend offline — run `npm run dev`'}
        </div>
      </section>

      <section className="feature-grid">
        {features.map(feature => {
          const Icon = feature.icon;
          return (
            <article className="feature-card" key={feature.title}>
              <span className="feature-icon">
                <Icon size={20} />
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          );
        })}
      </section>

      <section className="about-block">
        <div className="about-block-head">
          <KeyRound size={20} />
          <h2>Optional: Add an API key</h2>
        </div>
        <p>
          The app also works without a key (public mode). For official quota and higher reliability, get a free
          YouTube Data API v3 key from Google Cloud:
        </p>
        <ol className="steps">
          <li>Create a project in Google Cloud Console and enable "YouTube Data API v3".</li>
          <li>Credentials → create an API key.</li>
          <li>
            Paste it in the <code>.env</code> file in the root folder:
            <pre>
              <code>YOUTUBE_API_KEY=your_key_here</code>
            </pre>
          </li>
          <li>Restart the server — "Live YouTube API" will show in the sidebar.</li>
        </ol>
        <p className="muted small">
          The key stays only on the server and never reaches the browser. <code>.env</code> is gitignored.
        </p>
      </section>

      <section className="about-block">
        <div className="about-block-head">
          <Database size={20} />
          <h2>Data &amp; privacy</h2>
        </div>
        <p>
          History, likes, and playlists are saved in browser <code>localStorage</code>. Clearing browser
          data will also remove them. There is no server-side user data beyond your login and saved sections.
        </p>
      </section>

      <section className="about-block">
        <div className="about-block-head">
          <Server size={20} />
          <h2>Tech &amp; scripts</h2>
        </div>
        <div className="tech-table">
          <div>
            <span>Frontend</span>
            <strong>React 18 + Vite</strong>
          </div>
          <div>
            <span>Backend</span>
            <strong>Express (Node.js)</strong>
          </div>
          <div>
            <span>Commands</span>
            <strong>
              <code>npm run dev</code> · <code>npm run build</code> · <code>npm start</code>
            </strong>
          </div>
          <div>
            <span>Health</span>
            <strong>
              <CheckCircle2 size={14} /> {health?.ok ? `API up (${health.mode})` : 'offline'}
            </strong>
          </div>
        </div>
      </section>

      <p className="legal-footer">
        SamTube is a learning/demo project. Videos are embedded from YouTube; all rights belong to their owners.
      </p>
    </div>
  );
}
