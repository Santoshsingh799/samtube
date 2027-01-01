import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Languages, Minus, Play, Plus, RefreshCw, SearchX, SlidersHorizontal, Sparkles, WifiOff, X } from 'lucide-react';
import { api } from '../lib/api';
import { rememberVideos } from '../lib/videoCache';
import { useToast } from './Toast';
import VideoCard from './VideoCard';
import { SkeletonGrid } from './Skeleton';
import EmptyState from './EmptyState';
import { blockChannel, GRID_SIZE_OPTIONS, isVideoHidden, setGridSize, useBlockedChannels, useGridSize, useHideSeen, useSeenVideos } from '../lib/store';

export const CATEGORIES = [
  'All',
  'Technology',
  'Science',
  'History',
  'Mystery',
  'Education',
  'Documentary',
  'Space',
  'AI',
  'Gaming',
  'Music'
];

export const BHAGWAN_SUBTOPICS = [
  { label: 'All', query: '' },
  { label: 'Mahabharat', query: 'Mahabharat Hindi' },
  { label: 'Ramayan', query: 'Ramayan Hindi' },
  { label: 'Upanishad', query: 'Upanishad Hindi' },
  { label: 'Ganga', query: 'Ganga documentary Hindi' },
  { label: 'Geeta', query: 'Bhagavad Geeta Hindi' },
  { label: 'Krishna', query: 'Krishna Leela Hindi' },
  { label: 'Shiv', query: 'Shiv Puran Hindi' },
  { label: 'Hanuman', query: 'Hanuman Hindi' }
];

export const AUDIOBOOK_SUBTOPICS = [
  { label: '🎧 All', query: '' },
  { label: 'Hindi Novels', query: 'Hindi upanyas audiobook full' },
  { label: 'Hindi Stories', query: 'Hindi kahani audiobook full' },
  { label: 'Premchand', query: 'Munshi Premchand audiobook Hindi' },
  { label: 'Classic Novels', query: 'classic literature audiobook full' },
  { label: 'English Novels', query: 'audiobook full novel unabridged' },
  { label: 'Detective / Mystery', query: 'Mystery audiobook full unabridged' },
  { label: 'Horror / Thriller', query: 'Horror audiobook full' },
  { label: 'History / Biography', query: 'History audiobook full' },
  { label: 'Self Help', query: 'Self help audiobook full' },
  { label: 'Mahabharat / Ramayan', query: 'Mahabharat audiobook Hindi narration full' }
];

// Step-by-step trading drill-down: groups first, then items, then Live/Course.
// Only one level is open at a time — no long flat list from the start.
export const TRADING_GROUPS = [
  {
    id: 'markets',
    label: 'Markets',
    options: [
      { label: 'Gold', query: 'Gold trading analysis' },
      { label: 'BTC / Crypto', query: 'Bitcoin BTC trading' },
      { label: 'Nifty / Sensex', query: 'Nifty Sensex trading' },
      { label: 'Stocks', query: 'stock market basics' }
    ]
  },
  {
    id: 'strategies',
    label: 'Strategies',
    options: [
      { label: 'Technical Analysis', query: 'technical analysis tutorial' },
      { label: 'Fundamental Analysis', query: 'fundamental analysis course' },
      { label: 'Price Action', query: 'price action trading' },
      { label: 'Chart Patterns', query: 'chart patterns explained' },
      { label: 'Candlesticks', query: 'candlestick pattern explained' },
      { label: 'Risk Management', query: 'risk management trading' }
    ]
  },
  {
    id: 'types',
    label: 'Trading Types',
    options: [
      { label: 'Intraday', query: 'intraday trading strategy' },
      { label: 'Swing', query: 'swing trading strategy' },
      { label: 'Options', query: 'options trading for beginners' },
      { label: 'Futures', query: 'futures trading explained' }
    ]
  }
];

export const TYPE_OPTIONS = [
  { id: 'any', label: 'Any' },
  { id: 'live', label: 'Live' },
  { id: 'course', label: 'Course' }
];

export const DURATION_OPTIONS = [
  { id: 'any', label: 'Any duration', min: null, max: null },
  { id: 'short', label: '< 4 min', min: 0, max: 240 },
  { id: 'medium', label: '4-20 min', min: 240, max: 1200 },
  { id: 'long', label: '20-60 min', min: 1200, max: 3600 },
  { id: 'xlong', label: '> 60 min', min: 3600, max: null }
];

export const YEAR_OPTIONS = [
  { id: 'any', label: 'Any year' },
  { id: 'before2023', label: 'Before 2023' },
  { id: '2023', label: '2023' },
  { id: '2024', label: '2024' },
  { id: '2025', label: '2025' },
  { id: '2026', label: '2026' }
];

function getVideoYear(video) {
  if (!video) return null;
  if (video.publishedAt) {
    const parsed = new Date(video.publishedAt);
    if (!Number.isNaN(parsed.getTime())) return parsed.getFullYear();
  }
  if (video.ageDays !== null && video.ageDays !== undefined && Number.isFinite(video.ageDays)) {
    return new Date().getFullYear() - Math.floor(video.ageDays / 365);
  }
  return null;
}

export const VIEWS_OPTIONS = [
  { id: 'any', label: 'Any views', min: null, max: null },
  { id: 'low', label: '< 10K views', min: 0, max: 10000 },
  { id: 'mid', label: '10K — 100K views', min: 10000, max: 100000 },
  { id: 'high', label: '100K — 1M views', min: 100000, max: 1000000 },
  { id: 'viral', label: '> 1M views', min: 1000000, max: null }
];

function parseViewCount(text) {
  const raw = String(text || '').toLowerCase();
  const match = raw.match(/([\d]+(?:[.,]\d+)*)\s*(crore|cr|lakh|l|k|m|b|thousand|million|billion)?/i);
  if (!match) return null;
  const num = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(num)) return null;
  const unit = (match[2] || '').toLowerCase();
  const mult = { k: 1e3, thousand: 1e3, l: 1e5, lakh: 1e5, m: 1e6, million: 1e6, cr: 1e7, crore: 1e7, b: 1e9, billion: 1e9 }[unit] || 1;
  return Math.round(num * mult);
}

function parseDurationSeconds(text) {
  if (!text || typeof text !== 'string') return null;
  const parts = text.trim().split(':').map(value => Number(value));
  if (parts.some(value => !Number.isFinite(value))) return null;
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export default function HomePage({
  query,
  language = 'all',
  sort = 'smart',
  topic = 'general',
  category,
  refreshKey = 0,
  onLanguageChange,
  onSortChange,
  onTopicChange,
  onCategoryChange,
  onClearQuery,
  health
}) {
  const [videos, setVideos] = useState([]);
  const [nextToken, setNextToken] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [mode, setMode] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [subtopic, setSubtopic] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [durationFilter, setDurationFilter] = useState('any');
  const [yearFilter, setYearFilter] = useState('any');
  const [viewsFilter, setViewsFilter] = useState('any');
  const [tradingGroup, setTradingGroup] = useState('');
  const [contentType, setContentType] = useState('any');
  const sentinelRef = useRef(null);
  const notify = useToast();
  const gridSize = useGridSize();
  const blockedChannels = useBlockedChannels();
  const hideSeen = useHideSeen();
  const seenVideos = useSeenVideos();

  const isBhagwan = topic === 'bhagwan';
  const isAudiobook = topic === 'audiobook';
  const isTrading = topic === 'trading';
  const isSpecial = isBhagwan || isAudiobook || isTrading;
  const effectiveQuery = (() => {
    if (isSpecial && !query) {
      if (isTrading && subtopic && contentType !== 'any') {
        return contentType === 'live' ? `${subtopic} live` : `${subtopic} full course`;
      }
      return subtopic;
    }
    return query;
  })();
  const activeCategory = isSpecial ? 'All' : category;

  const activeGroupConfig = useMemo(() => {
    if (!isTrading || !tradingGroup) return null;
    return TRADING_GROUPS.find(group => group.id === tradingGroup) || null;
  }, [isTrading, tradingGroup]);

  const activeItemLabel = useMemo(() => {
    if (!isTrading || !activeGroupConfig || !subtopic) return '';
    return activeGroupConfig.options.find(option => option.query === subtopic)?.label || '';
  }, [isTrading, activeGroupConfig, subtopic]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (language !== 'all') count += 1;
    if (topic !== 'general') count += 1;
    if (!isSpecial && category && category !== 'All') count += 1;
    if (sort !== 'smart') count += 1;
    if (durationFilter !== 'any') count += 1;
    if (yearFilter !== 'any') count += 1;
    if (viewsFilter !== 'any') count += 1;
    if (query) count += 1;
    if (isSpecial && subtopic) count += 1;
    if (isTrading && contentType !== 'any') count += 1;
    return count;
  }, [language, topic, category, isSpecial, sort, durationFilter, yearFilter, viewsFilter, query, subtopic, isTrading, contentType]);

  const durationConfig = useMemo(() => {
    return DURATION_OPTIONS.find(option => option.id === durationFilter) || DURATION_OPTIONS[0];
  }, [durationFilter]);

  const viewsConfig = useMemo(() => {
    return VIEWS_OPTIONS.find(option => option.id === viewsFilter) || VIEWS_OPTIONS[0];
  }, [viewsFilter]);

  const gridSizeIndex = Math.max(0, GRID_SIZE_OPTIONS.findIndex(option => option.id === gridSize));
  const activeGridSize = GRID_SIZE_OPTIONS[gridSizeIndex] || GRID_SIZE_OPTIONS[1];

  const displayVideos = useMemo(() => {
    return videos.filter(video => {
      if (isVideoHidden(video, { blockedChannels, hideSeen, seenVideos })) return false;
      if (durationFilter !== 'any') {
        const secs = parseDurationSeconds(video.duration);
        if (secs !== null) {
          const { min, max } = durationConfig;
          if (min !== null && secs < min) return false;
          if (max !== null && secs > max) return false;
        }
      }
      if (yearFilter !== 'any') {
        const year = getVideoYear(video);
        if (year !== null) {
          if (yearFilter === 'before2023') {
            if (year >= 2023) return false;
          } else if (year !== Number(yearFilter)) {
            return false;
          }
        } else if (yearFilter !== 'before2023') {
          // Unknown year cannot prove match for a specific year.
          return false;
        }
      }
      if (viewsFilter !== 'any') {
        const views = parseViewCount(video.views);
        if (views !== null) {
          const { min, max } = viewsConfig;
          if (min !== null && views < min) return false;
          if (max !== null && views > max) return false;
        }
      }
      return true;
    });
  }, [videos, blockedChannels, hideSeen, seenVideos, durationFilter, durationConfig, yearFilter, viewsFilter, viewsConfig]);

  function handleBlockChannel(video) {
    if (!blockChannel(video)) return;
    notify(`${video.channel || 'Channel'} hidden from discovery feeds.`, 'success');
  }

  function clearAllFilters() {
    onLanguageChange?.('all');
    onTopicChange?.('general');
    onCategoryChange?.('All');
    onSortChange?.('smart');
    setDurationFilter('any');
    setYearFilter('any');
    setViewsFilter('any');
    setSubtopic('');
    setTradingGroup('');
    setContentType('any');
    onClearQuery?.();
  }

  useEffect(() => {
    setSubtopic('');
    setTradingGroup('');
    setContentType('any');
  }, [topic, refreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setError('');
    setVideos([]);
    setNextToken(null);

    api
      .search({ q: effectiveQuery, language, sort, category: activeCategory, topic, limit: 24 }, { signal: controller.signal })
      .then(data => {
        rememberVideos(data.videos);
        setVideos(data.videos || []);
        setNextToken(data.nextPageToken || null);
        setMode(data.mode || '');
        setStatus('ready');
      })
      .catch(err => {
        if (err.name === 'AbortError') return;
        setError(err.message);
        setStatus('error');
      });

    return () => controller.abort();
  }, [effectiveQuery, language, sort, activeCategory, topic, attempt, refreshKey]);

  const loadMore = useCallback(async () => {
    if (!nextToken || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await api.search({ q: effectiveQuery, language, sort, category: activeCategory, topic, pageToken: nextToken, limit: 24 });
      rememberVideos(data.videos);
      setVideos(current => {
        const seen = new Set(current.map(video => video.id));
        const fresh = (data.videos || []).filter(video => !seen.has(video.id));
        return fresh.length ? [...current, ...fresh] : current;
      });
      setNextToken(data.nextPageToken || null);
      setMode(data.mode || mode);
    } catch (err) {
      if (err.status === 429) {
        notify('Server is busy. Wait 10 seconds, then tap Load more.', 'error');
      } else {
        notify(err.message || 'Could not load more videos.', 'error');
      }
    } finally {
      setLoadingMore(false);
    }
  }, [nextToken, loadingMore, effectiveQuery, language, sort, activeCategory, topic, mode, notify]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !nextToken || status !== 'ready') return undefined;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [nextToken, loadMore, status]);

  const heading = isTrading
    ? '📈 Trading — Learn Step by Step'
    : isAudiobook
      ? '🎧 Audiobooks — Human Voice Only'
      : isBhagwan
        ? 'Bhagwan Shows & Videos'
        : query
          ? `Results for “${query}”`
          : language === 'hi'
            ? 'Hindi videos'
            : language === 'en'
              ? 'English videos'
              : 'Hindi + English videos';

  const languageLabel = isTrading
    ? '📈 Trading — Learn the Market • Hindi + English'
    : isAudiobook
      ? '🎧 Audiobooks — Hindi + English • No AI voice'
      : isBhagwan
        ? 'Bhagwan — Mahabharat • Ramayan • Upanishad'
        : language === 'hi'
          ? 'Hindi preference'
          : language === 'en'
            ? 'English preference'
            : 'Hindi + English mix';

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Discover • Learn • Explore</p>
          <h1>
            Watch what you <em>love.</em>
          </h1>
          <p className="hero-sub">
            {isTrading
              ? 'Learning videos only — share market, technical and fundamental analysis, candlesticks, options, risk management. Hindi and English. Live tips, paid courses, and telegram scams are removed.'
              : isAudiobook
                ? 'Hindi and English audiobooks — up to 2026 (all books so far), human voice only. No AI voice or AI-generated audiobooks.'
                : 'Hindi and English videos — all videos up to 2026, educational first. Search, watch, like, and make your playlists.'}
          </p>
          <div className="hero-chips">
            <span className="chip">
              <span
                className={`status-dot ${
                  health == null ? '' : health.ok ? (health.mode === 'live' ? 'live' : 'public') : 'off'
                }`}
              />
              {health == null
                ? 'Connecting…'
                : health.ok
                  ? health.mode === 'live'
                    ? 'Live YouTube API'
                    : 'Key-free mode'
                  : 'Server offline'}
            </span>
            <span className="chip">
              <Languages size={14} />
              {languageLabel}
            </span>
            <span className="chip" title={isAudiobook ? 'Audiobooks: all books up to 2026' : isTrading ? 'Trading videos: all up to 2026' : 'All videos up to 2026'}>
              {isAudiobook ? '📚 Up to 2026 • All books' : isTrading ? '📈 Up to 2026 • All videos' : '🕰️ Up to 2026 • All videos'}
            </span>
            <span className="chip" title={isAudiobook ? 'Human voice only — no AI voice' : isTrading ? 'Educational trading only — no tips or scams' : 'No login needed'}>
              {isAudiobook ? '🎙️ Human voice only • No AI voice' : isTrading ? '🎓 Learning videos only' : (
                <>
                  <Sparkles size={14} />
                  No login needed
                </>
              )}
            </span>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <span className="hero-glow" />
          <span className="hero-play">
            <Play size={38} fill="currentColor" />
          </span>
          <span className="float-pill float-a">▶ 4K docs</span>
          <span className="float-pill float-b">♪ music</span>
          <span className="float-pill float-c">🕰️ old docs</span>
        </div>
      </section>

      <div className="filter-bar">
        <div className="filter-left">
          <div className="lang-tabs" role="tablist" aria-label="Video language">
            {[
              { value: 'all', label: 'All', hint: 'Hindi + English mixed' },
              { value: 'hi', label: 'Hindi', hint: 'Hindi videos only' },
              { value: 'en', label: 'English', hint: 'English videos only' }
            ].map(tab => (
              <button
                key={tab.value}
                role="tab"
                aria-selected={language === tab.value}
                className={`lang-tab ${language === tab.value ? 'selected' : ''}`}
                onClick={() => onLanguageChange?.(tab.value)}
                title={tab.hint}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`bhagwan-tab ${isBhagwan ? 'selected' : ''}`}
            onClick={() => onTopicChange?.(isBhagwan ? 'general' : 'bhagwan')}
            aria-pressed={isBhagwan}
            title="Mahabharat, Ramayan, Upanishad, Ganga, Geeta, Krishna, Shiv and all Bhagwan shows/videos"
          >
            Bhagwan
          </button>

          <button
            type="button"
            className={`audio-tab ${isAudiobook ? 'selected' : ''}`}
            onClick={() => onTopicChange?.(isAudiobook ? 'general' : 'audiobook')}
            aria-pressed={isAudiobook}
            title="Hindi + English audiobooks, up to 2026 — human voice only, no AI voice"
          >
            <span aria-hidden="true">🎧</span> Audiobooks
          </button>

          <button
            type="button"
            className={`trading-tab ${isTrading ? 'selected' : ''}`}
            onClick={() => onTopicChange?.(isTrading ? 'general' : 'trading')}
            aria-pressed={isTrading}
            title="Share market, technical and fundamental analysis, candlesticks — learning trading videos only, up to 2026"
          >
            <span aria-hidden="true">📈</span> Trading
          </button>
        </div>

        <div className="filter-actions">
          <button
            type="button"
            className={`filters-button ${showFilters ? 'active' : ''} ${activeFilterCount ? 'has-filters' : ''}`}
            onClick={() => setShowFilters(open => !open)}
            aria-expanded={showFilters}
            aria-controls="advanced-filters"
            title={showFilters ? 'Hide filters' : 'Show filters'}
          >
            <SlidersHorizontal size={16} />
            <span>Filters</span>
            {activeFilterCount ? <span className="filters-badge">{activeFilterCount}</span> : null}
            <ChevronDown size={14} className={showFilters ? 'chevron-up' : ''} />
          </button>

          <label className="sort-control">
            <span>Sort</span>
            <select value={sort} onChange={event => onSortChange?.(event.target.value)} aria-label="Sort videos">
              <option value="smart">{isAudiobook ? 'Smart (books first)' : isTrading ? 'Smart (learning first)' : 'Educational + older'}</option>
              <option value="popular">Most viewed</option>
              <option value="oldest">Oldest first</option>
              <option value="newest">Newest first</option>
            </select>
          </label>
        </div>
      </div>

      {showFilters ? (
        <div id="advanced-filters" className="filters-panel" role="panel" aria-label="Advanced filters">
          <div className="filter-group">
            <span className="filter-group-label">Language</span>
            <div className="lang-tabs small" role="tablist" aria-label="Language filter">
              {[
                { value: 'all', label: 'All', hint: 'Hindi + English mixed' },
                { value: 'hi', label: 'Hindi', hint: 'Hindi only' },
                { value: 'en', label: 'English', hint: 'English only' }
              ].map(tab => (
                <button
                  key={tab.value}
                  role="tab"
                  aria-selected={language === tab.value}
                  className={`lang-tab ${language === tab.value ? 'selected' : ''}`}
                  onClick={() => onLanguageChange?.(tab.value)}
                  title={tab.hint}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <span className="filter-group-label">Topic</span>
            <div className="lang-tabs small" role="tablist" aria-label="Topic filter">
              {[
                { value: 'general', label: 'General' },
                { value: 'bhagwan', label: 'Bhagwan' },
                { value: 'audiobook', label: 'Audiobooks' },
                { value: 'trading', label: 'Trading' }
              ].map(tab => (
                <button
                  key={tab.value}
                  role="tab"
                  aria-selected={topic === tab.value}
                  className={`lang-tab ${topic === tab.value ? 'selected' : ''}`}
                  onClick={() => onTopicChange?.(tab.value)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <span className="filter-group-label">Duration</span>
            <div className="duration-row" role="tablist" aria-label="Duration filter">
              {DURATION_OPTIONS.map(option => (
                <button
                  key={option.id}
                  role="tab"
                  aria-selected={durationFilter === option.id}
                  className={`category-chip ${durationFilter === option.id ? 'selected' : ''}`}
                  onClick={() => setDurationFilter(option.id)}
                  title={`Show videos: ${option.label}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="filter-hint">Duration filters the loaded results instantly.</p>
          </div>

          <div className="filter-group">
            <span className="filter-group-label">Year</span>
            <div className="duration-row" role="tablist" aria-label="Year filter">
              {YEAR_OPTIONS.map(option => (
                <button
                  key={option.id}
                  role="tab"
                  aria-selected={yearFilter === option.id}
                  className={`category-chip ${yearFilter === option.id ? 'selected' : ''}`}
                  onClick={() => setYearFilter(option.id)}
                  title={`Show videos: ${option.label}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="filter-hint">Year filters the loaded results by upload year instantly.</p>
          </div>

          <div className="filter-group">
            <span className="filter-group-label">Views</span>
            <div className="duration-row" role="tablist" aria-label="Views filter">
              {VIEWS_OPTIONS.map(option => (
                <button
                  key={option.id}
                  role="tab"
                  aria-selected={viewsFilter === option.id}
                  className={`category-chip ${viewsFilter === option.id ? 'selected' : ''}`}
                  onClick={() => setViewsFilter(option.id)}
                  title={`Show videos: ${option.label}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="filter-hint">Views filters the loaded results by view count instantly.</p>
          </div>

          {isTrading ? (
            <div className="filter-group">
              <span className="filter-group-label">Content type</span>
              <div className="lang-tabs small" role="tablist" aria-label="Content type filter">
                {TYPE_OPTIONS.map(option => (
                  <button
                    key={option.id}
                    role="tab"
                    aria-selected={contentType === option.id}
                    className={`lang-tab ${contentType === option.id ? 'selected' : ''}`}
                    onClick={() => setContentType(option.id)}
                    title={option.id === 'live' ? 'Live trading sessions' : option.id === 'course' ? 'Full courses' : 'Any content type'}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="filter-hint">Live shows live sessions. Course shows full courses.</p>
            </div>
          ) : null}

          {!isSpecial ? (
            <div className="filter-group">
              <span className="filter-group-label">Category</span>
              <div className="category-row inline" role="tablist" aria-label="Category filter">
                {CATEGORIES.map(item => (
                  <button
                    key={item}
                    role="tab"
                    aria-selected={category === item}
                    className={`category-chip ${category === item ? 'selected' : ''}`}
                    onClick={() => onCategoryChange(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="filter-group">
            <span className="filter-group-label">Sort</span>
            <div className="lang-tabs small" role="tablist" aria-label="Sort filter">
              {[
                { value: 'smart', label: 'Smart' },
                { value: 'popular', label: 'Most viewed' },
                { value: 'oldest', label: 'Oldest' },
                { value: 'newest', label: 'Newest' }
              ].map(tab => (
                <button
                  key={tab.value}
                  role="tab"
                  aria-selected={sort === tab.value}
                  className={`lang-tab ${sort === tab.value ? 'selected' : ''}`}
                  onClick={() => onSortChange?.(tab.value)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="filters-footer">
            {activeFilterCount ? (
              <button type="button" className="btn btn-ghost small" onClick={clearAllFilters}>
                <X size={14} /> Clear all ({activeFilterCount})
              </button>
            ) : null}
            <a className="btn btn-primary small custom-filter-link" href="#/sections/new" title="Open full custom filter builder (login required)">
              <SlidersHorizontal size={14} /> Custom Filter Builder
            </a>
          </div>
        </div>
      ) : null}

      <p className="filter-note">
        {isTrading
          ? 'Trading mode: learning videos only — market basics, technical and fundamental analysis, candlestick charts, chart patterns, intraday, swing, options, futures, risk management. Hindi + English, up to 2026. Tips, guaranteed profit, and paid groups are removed. Language: All = Hindi + English mix.'
          : isAudiobook
            ? 'Audiobooks mode: Hindi + English, up to 2026 (all books so far) — human voice only. AI voice, AI-generated, and TTS audiobooks are removed. Language: All = Hindi + English mix.'
            : isBhagwan
              ? 'Bhagwan mode: Mahabharat, Ramayan, Upanishad, Ganga, Geeta, Krishna, Shiv, Hanuman — all videos up to 2026. AI, template, and logo videos are removed.'
              : 'All videos up to 2026. AI-generated, template, logo, intro, and status videos are removed. Educational videos first.'}
      </p>

      {isBhagwan ? (
        <div className="category-row bhagwan-row" role="tablist" aria-label="Bhagwan subtopics">
          {BHAGWAN_SUBTOPICS.map(item => (
            <button
              key={item.label}
              role="tab"
              aria-selected={subtopic === item.query}
              className={`category-chip ${subtopic === item.query ? 'selected bhagwan-chip' : ''}`}
              onClick={() => setSubtopic(item.query)}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : isAudiobook ? (
        <div className="category-row audio-row" role="tablist" aria-label="Audiobook subtopics">
          {AUDIOBOOK_SUBTOPICS.map(item => (
            <button
              key={item.label}
              role="tab"
              aria-selected={subtopic === item.query}
              className={`category-chip ${subtopic === item.query ? 'selected audio-chip' : ''}`}
              onClick={() => setSubtopic(item.query)}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : isTrading ? (
        <div className="drilldown" aria-label="Trading step filters">
          {!tradingGroup ? (
            <>
              <p className="drill-step">Step 1 — Pick a group. Only 3 groups are open, not all topics.</p>
              <div className="category-row" role="tablist" aria-label="Trading groups">
                <button
                  role="tab"
                  aria-selected={!subtopic && !tradingGroup}
                  className={`category-chip ${!subtopic && !tradingGroup ? 'selected trading-chip' : ''}`}
                  onClick={() => { setTradingGroup(''); setSubtopic(''); setContentType('any'); }}
                >
                  All Trading
                </button>
                {TRADING_GROUPS.map(group => (
                  <button
                    key={group.id}
                    role="tab"
                    aria-selected={tradingGroup === group.id}
                    className={`category-chip ${tradingGroup === group.id ? 'selected trading-chip' : ''}`}
                    onClick={() => { setTradingGroup(group.id); setSubtopic(''); setContentType('any'); }}
                  >
                    {group.label} →
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="drill-breadcrumb">
                <button type="button" className="btn btn-ghost small" onClick={() => { setTradingGroup(''); setSubtopic(''); setContentType('any'); }}>
                  ← All groups
                </button>
                <span className="drill-path">Trading &gt; {activeGroupConfig?.label}{activeItemLabel ? ` > ${activeItemLabel}` : ''}{contentType !== 'any' ? ` > ${TYPE_OPTIONS.find(t => t.id === contentType)?.label || contentType}` : ''}</span>
              </div>
              <p className="drill-step">Step 2 — Tap one option, for example Gold or BTC.</p>
              <div className="category-row" role="tablist" aria-label="Trading options">
                {(activeGroupConfig?.options || []).map(option => (
                  <button
                    key={option.label}
                    role="tab"
                    aria-selected={subtopic === option.query}
                    className={`category-chip ${subtopic === option.query ? 'selected trading-chip' : ''}`}
                    onClick={() => setSubtopic(option.query)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {subtopic ? (
                <>
                  <p className="drill-step">Step 3 — Tap Live or Course. Duration is in the Filters button above.</p>
                  <div className="duration-row" role="tablist" aria-label="Live or course">
                    {TYPE_OPTIONS.map(option => (
                      <button
                        key={option.id}
                        role="tab"
                        aria-selected={contentType === option.id}
                        className={`category-chip ${contentType === option.id ? 'selected trading-chip' : ''}`}
                        onClick={() => setContentType(option.id)}
                        title={option.id === 'live' ? 'Live trading sessions' : option.id === 'course' ? 'Full courses' : 'Any content type'}
                      >
                        {option.id === 'live' ? '🔴 Live' : option.id === 'course' ? '🎓 Course' : option.label}
                      </button>
                    ))}
                  </div>
                  <div className="duration-row" role="tablist" aria-label="Duration filter">
                    {DURATION_OPTIONS.map(option => (
                      <button
                        key={option.id}
                        role="tab"
                        aria-selected={durationFilter === option.id}
                        className={`category-chip ${durationFilter === option.id ? 'selected' : ''}`}
                        onClick={() => setDurationFilter(option.id)}
                        title={`Show videos: ${option.label}`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <div className="category-row" role="tablist" aria-label="Categories">
          {CATEGORIES.map(item => (
            <button
              key={item}
              role="tab"
              aria-selected={category === item}
              className={`category-chip ${category === item ? 'selected' : ''}`}
              onClick={() => onCategoryChange(item)}
            >
              {item}
            </button>
          ))}
        </div>
      )}

      <div className="section-heading">
        <div>
          <h2>{heading}</h2>
          <p>
            {isTrading
              ? tradingGroup
                ? `Trading > ${activeGroupConfig?.label || ''}${activeItemLabel ? ` > ${activeItemLabel}` : ''}${contentType !== 'any' ? ` > ${TYPE_OPTIONS.find(t => t.id === contentType)?.label || contentType}` : ''} · Up to 2026 · From YouTube`
                : 'Pick a group first — Markets / Strategies / Trading Types · From YouTube'
              : isAudiobook
                ? subtopic
                  ? `${subtopic} · human voice only · Up to 2026 · From YouTube`
                  : 'Hindi + English audiobooks · human voice only · Up to 2026 · From YouTube'
              : isBhagwan
                ? subtopic
                  ? `${subtopic} · older videos first · From YouTube`
                  : 'Mahabharat • Ramayan • Upanishad • Ganga • Geeta • Krishna • Shiv · From YouTube'
              : query || category !== 'All'
                ? `${[query, category !== 'All' ? category : ''].filter(Boolean).join(' • ')} · From YouTube`
                : 'Discovered on YouTube'}
          </p>
        </div>
        <div className="heading-actions">
          {query ? (
            <button className="btn btn-ghost small" onClick={onClearQuery}>
              Clear search
            </button>
          ) : null}
          {isBhagwan && subtopic ? (
            <button className="btn btn-ghost small" onClick={() => setSubtopic('')}>
              All Bhagwan videos
            </button>
          ) : null}
          {isTrading && (subtopic || tradingGroup || contentType !== 'any') ? (
            <button className="btn btn-ghost small" onClick={() => { setSubtopic(''); setTradingGroup(''); setContentType('any'); }}>
              All Trading videos
            </button>
          ) : null}
          {isAudiobook && subtopic ? (
            <button className="btn btn-ghost small" onClick={() => setSubtopic('')}>
              All Audiobooks
            </button>
          ) : null}
          <span className="result-count">{displayVideos.length} loaded{durationFilter !== 'any' ? ` (${videos.length})` : ''}</span>
          <div className="grid-size-control" role="group" aria-label="Video grid size">
            <span className="grid-size-label">Grid <span>{activeGridSize.label}</span></span>
            <button
              className="icon-btn small"
              type="button"
              onClick={() => setGridSize(GRID_SIZE_OPTIONS[gridSizeIndex - 1]?.id)}
              disabled={gridSizeIndex === 0}
              aria-label="Make video cards smaller"
              title="Make video cards smaller"
            >
              <Minus size={15} />
            </button>
            <button
              className="icon-btn small"
              type="button"
              onClick={() => setGridSize(GRID_SIZE_OPTIONS[gridSizeIndex + 1]?.id)}
              disabled={gridSizeIndex === GRID_SIZE_OPTIONS.length - 1}
              aria-label="Make video cards larger"
              title="Make video cards larger"
            >
              <Plus size={15} />
            </button>
          </div>
          <button
            className="icon-btn"
            onClick={() => setAttempt(value => value + 1)}
            aria-label="Refresh videos"
            title="Refresh"
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      {status === 'loading' ? <SkeletonGrid count={8} /> : null}

      {status === 'error' ? (
        <div className="error-panel">
          <span className="error-icon">
            {health?.ok === false ? <WifiOff size={26} /> : <SearchX size={26} />}
          </span>
          <div>
            <strong>Videos could not load</strong>
            <p>{error}</p>
            <ul className="error-hints">
              <li>Is the backend running? Run <code>npm run dev</code> from the root folder.</li>
              <li>Check your internet connection.</li>
              <li>Optional: Add <code>YOUTUBE_API_KEY</code> in <code>.env</code>.</li>
            </ul>
            <button className="btn btn-primary" onClick={() => setAttempt(value => value + 1)}>
              Try again
            </button>
          </div>
        </div>
      ) : null}

      {status === 'ready' && !displayVideos.length ? (
        <EmptyState
          icon={<SearchX size={30} />}
          title={
            durationFilter !== 'any' && videos.length
              ? 'No videos match this duration'
              : yearFilter !== 'any' && videos.length
                ? 'No videos match this year'
                : isTrading
                  ? 'No learning trading video found'
                  : isAudiobook
                    ? 'No human-voice audiobook found'
                    : videos.length && (hideSeen || blockedChannels.length)
                      ? 'Videos are hidden by your feed controls'
                    : 'No videos found'
          }
          message={
            durationFilter !== 'any' && videos.length
              ? 'Duration filter is hiding all loaded videos. Choose Any duration or Clear filters to see them again.'
              : yearFilter !== 'any' && videos.length
                ? 'Year filter is hiding all loaded videos. Choose Any year or Clear filters to see them again.'
                : isTrading
                  ? 'Tips and paid groups are removed — only educational trading videos are shown. Try a different search or keep Language as All.'
                  : isAudiobook
                    ? 'AI voice audiobooks are removed — only human-voice books are shown. Try a different search or keep Language as All.'
                    : videos.length && (hideSeen || blockedChannels.length)
                      ? 'Blocked channels and seen-video hiding are managed in My Library.'
                    : 'Try a different search or open the Bhagwan tab for old shows.'
          }
          actionLabel={videos.length && nextToken ? 'Load more' : hideSeen || blockedChannels.length ? 'Open My Library' : 'Clear all filters'}
          onAction={() => {
            if (videos.length && nextToken) loadMore();
            else if (hideSeen || blockedChannels.length) window.location.hash = '#/library';
            else clearAllFilters();
          }}
        />
      ) : null}

      {status === 'ready' && displayVideos.length ? (
        <>
          <div className="video-grid">
            {displayVideos.map(video => (
              <VideoCard key={video.id} video={video} onBlockChannel={handleBlockChannel} />
            ))}
          </div>

          <div className="load-more" ref={sentinelRef}>
            {nextToken ? (
              <button className="btn btn-ghost" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? 'Loading...' : 'Load more videos'}
              </button>
            ) : null}
          </div>

          {mode === 'public' ? (
            <p className="mode-note">
              Key-free public mode is running. For higher reliability, <a href="#/about">add an API key</a>.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
