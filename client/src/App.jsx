import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Topbar from './components/Topbar';
import Sidebar from './components/Sidebar';
import HomePage from './components/HomePage';
import WatchPage from './components/WatchPage';
import LibraryPage from './components/LibraryPage';
import PlaylistsPage from './components/PlaylistsPage';
import PlaylistDetailPage from './components/PlaylistDetailPage';
import AboutPage from './components/AboutPage';
import AuthPage from './components/AuthPage';
import SectionsPage from './components/SectionsPage';
import SectionBuilder from './components/SectionBuilder';
import SectionFeedPage from './components/SectionFeedPage';
import TodayPage from './components/TodayPage';
import FeatureLibraryPage from './components/FeatureLibraryPage';
import { api } from './lib/api';
import { navigate, useHashRoute } from './lib/router';
import { completeStudyTimer, GRID_SIZE_OPTIONS, setPreference, setUser, useGridSize, usePrefs, useStudyTimer, useUser } from './lib/store';
import { useToast } from './components/Toast';

export default function App() {
  const route = useHashRoute();
  const prefs = usePrefs();
  const gridSize = useGridSize();
  const studyTimer = useStudyTimer();
  const user = useUser();
  const notify = useToast();
  const [searchText, setSearchText] = useState('');
  const [query, setQuery] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState(null);
  const [ambientVisual, setAmbientVisual] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const ambientScreenRef = useRef(null);
  const ambientLivePaletteRef = useRef(null);

  useEffect(() => {
    const displayMode = window.matchMedia('(display-mode: standalone)');
    const updateInstalled = () => setIsInstalled(displayMode.matches || window.navigator.standalone === true);
    const rememberInstallPrompt = event => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const markInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      notify('SamTube is ready on your home screen.', 'success');
    };

    updateInstalled();
    displayMode.addEventListener?.('change', updateInstalled);
    window.addEventListener('beforeinstallprompt', rememberInstallPrompt);
    window.addEventListener('appinstalled', markInstalled);
    return () => {
      displayMode.removeEventListener?.('change', updateInstalled);
      window.removeEventListener('beforeinstallprompt', rememberInstallPrompt);
      window.removeEventListener('appinstalled', markInstalled);
    };
  }, [notify]);

  const handleInstallApp = useCallback(async () => {
    if (isInstalled) {
      notify('SamTube is already installed.', 'success');
      return;
    }
    if (!installPrompt) {
      notify('Android: open the browser menu and choose Install app. iPhone: tap Share, then Add to Home Screen.');
      return;
    }

    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') setIsInstalled(true);
      setInstallPrompt(null);
    } catch (error) {
      console.error('[pwa] app installation prompt failed:', error);
      notify('Could not open the install prompt. Use your browser menu to add SamTube to the home screen.');
    }
  }, [installPrompt, isInstalled, notify]);

  const language = prefs.language || 'all';
  const sort = prefs.sort || 'smart';
  const topic = prefs.topic || 'general';
  const captionLanguage = prefs.captionLanguage || (language === 'all' ? 'hi' : language);
  const category = prefs.category || 'All';
  const gridSizeOption = GRID_SIZE_OPTIONS.find(option => option.id === gridSize) || GRID_SIZE_OPTIONS[1];
  const theme = prefs.theme === 'light' ? 'light' : 'dark';

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      theme === 'light' ? '#f6f7fb' : '#0d1220'
    );
  }, [theme]);

  const handleThemeToggle = useCallback(() => {
    setPreference('theme', theme === 'dark' ? 'light' : 'dark');
  }, [theme]);

  useEffect(() => {
    if (studyTimer.status !== 'running') return undefined;
    const checkCompletion = () => {
      const awardedXp = completeStudyTimer();
      if (awardedXp) notify(`Focus session complete — you earned ${awardedXp} XP!`, 'success');
    };
    checkCompletion();
    const timer = window.setInterval(checkCompletion, 1000);
    return () => window.clearInterval(timer);
  }, [studyTimer.status, studyTimer.endAt, notify]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function check() {
      try {
        const data = await api.health({ signal: controller.signal });
        if (active) setHealth({ ok: true, ...data });
      } catch {
        if (active) setHealth({ ok: false, mode: 'offline' });
      }
    }

    check();
    const timer = setInterval(check, 45000);
    return () => {
      active = false;
      clearInterval(timer);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    api.me().then(data => {
      if (active) setUser(data.user);
    }).catch(() => {
      if (active) setUser(null);
    });
    return () => { active = false; };
  }, []);

  useLayoutEffect(() => {
    setSidebarOpen(false);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [route.view, route.id]);

  const handleSearch = useCallback((text, options = {}) => {
    setSearchText(text);
    setQuery(text);
    if (options.topic) setPreference('topic', options.topic);
    if (options.category) setPreference('category', options.category);
    setRefreshKey(value => value + 1);
    if (window.location.hash !== '#/' && window.location.hash !== '') navigate('/');
  }, []);

  const handleApplySearch = useCallback(search => {
    const text = String(search?.query || '').trim();
    setSearchText(text);
    setQuery(text);
    setPreference('language', search?.language || 'all');
    if (search?.language && search.language !== 'all') setPreference('captionLanguage', search.language);
    setPreference('topic', search?.topic || 'general');
    setPreference('category', search?.category || 'All');
    setPreference('sort', search?.sort || 'smart');
    setRefreshKey(value => value + 1);
    navigate('/');
  }, []);

  const handleAmbientChange = useCallback(visual => {
    setAmbientVisual(visual || null);
    if (!visual) {
      ambientLivePaletteRef.current = null;
      ambientScreenRef.current?.classList.remove('has-live-video-colors');
    }
  }, []);

  const handleAmbientPaletteChange = useCallback(palette => {
    ambientLivePaletteRef.current = palette;
    const layer = ambientScreenRef.current;
    if (!layer) return;

    if (palette) {
      layer.style.setProperty('--ambient-live-left-color', palette.left);
      layer.style.setProperty('--ambient-live-right-color', palette.right);
      layer.classList.add('has-live-video-colors');
    } else {
      layer.style.removeProperty('--ambient-live-left-color');
      layer.style.removeProperty('--ambient-live-right-color');
      layer.classList.remove('has-live-video-colors');
    }
  }, []);

  useLayoutEffect(() => {
    const layer = ambientScreenRef.current;
    const palette = ambientLivePaletteRef.current;
    if (!layer) return;
    if (ambientVisual?.settings.useLiveVideoColors && palette) {
      layer.style.setProperty('--ambient-live-left-color', palette.left);
      layer.style.setProperty('--ambient-live-right-color', palette.right);
      layer.classList.add('has-live-video-colors');
    } else {
      layer.style.removeProperty('--ambient-live-left-color');
      layer.style.removeProperty('--ambient-live-right-color');
      layer.classList.remove('has-live-video-colors');
    }
  }, [ambientVisual]);

  const handleLanguage = useCallback(value => {
    setPreference('language', value);
    // 'all' is not a real caption track — keep a concrete caption preference.
    if (value !== 'all') setPreference('captionLanguage', value);
  }, []);

  const handleSort = useCallback(value => {
    setPreference('sort', value);
  }, []);

  const handleTopic = useCallback(value => {
    setPreference('topic', value);
    setRefreshKey(v => v + 1);
  }, []);

  const handleCategory = useCallback(value => {
    setPreference('category', value);
  }, []);

  const handleHome = useCallback(() => {
    setQuery('');
    setPreference('category', 'All');
    setPreference('topic', 'general');
    setRefreshKey(value => value + 1);
    navigate('/');
  }, []);

  const handleExplore = useCallback(() => {
    setPreference('category', 'Documentary');
    setPreference('topic', 'general');
    setQuery('');
    setRefreshKey(value => value + 1);
    navigate('/');
  }, []);

  const handleBhagwan = useCallback(() => {
    setPreference('topic', 'bhagwan');
    setPreference('category', 'All');
    setQuery('');
    setSearchText('');
    setRefreshKey(value => value + 1);
    navigate('/');
  }, []);

  const handleAudiobook = useCallback(() => {
    setPreference('topic', 'audiobook');
    setPreference('category', 'All');
    setQuery('');
    setSearchText('');
    setRefreshKey(value => value + 1);
    navigate('/');
  }, []);

  const handleTrading = useCallback(() => {
    setPreference('topic', 'trading');
    setPreference('category', 'All');
    setQuery('');
    setSearchText('');
    setRefreshKey(value => value + 1);
    navigate('/');
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      navigate('/');
    }
  }, []);

  const handleClearQuery = useCallback(() => {
    setQuery('');
    setRefreshKey(value => value + 1);
  }, []);

  const sectionsRoute = ['sections', 'section-builder', 'section-feed'].includes(route.view);
  // Sections are database-backed and per-user — send anonymous visitors to login.
  const needsAuth = sectionsRoute && !user;

  return (
    <div
      className="app-shell"
      data-grid-size={gridSizeOption.id}
      style={{ '--video-card-min-width': `${gridSizeOption.minWidth}px` }}
    >
      {ambientVisual?.settings.fullScreen ? (
        <div
          ref={ambientScreenRef}
          className="ambient-screen-layer"
          style={{
            '--ambient-intensity': ambientVisual.settings.intensity / 100,
            '--ambient-left-color': ambientVisual.settings.useLiveVideoColors && ambientVisual.palette
              ? ambientVisual.palette.left
              : ambientVisual.settings.leftColor,
            '--ambient-right-color': ambientVisual.settings.useLiveVideoColors && ambientVisual.palette
              ? ambientVisual.palette.right
              : ambientVisual.settings.rightColor,
            '--ambient-blur': `${ambientVisual.settings.blur}px`,
            '--ambient-spread': ambientVisual.settings.spread / 100,
            '--ambient-saturation': ambientVisual.settings.saturation / 100,
            '--ambient-brightness': ambientVisual.settings.brightness / 100,
            '--ambient-speed': `${ambientVisual.settings.animationSpeed}s`,
            '--ambient-motion': ambientVisual.settings.animation ? 'running' : 'paused',
            '--ambient-vignette': ambientVisual.settings.vignette / 100
          }}
          aria-hidden="true"
        >
          <img className="ambient-screen-art ambient-screen-main" src={ambientVisual.thumbnail} alt="" />
          <img className="ambient-screen-art ambient-screen-warm" src={ambientVisual.thumbnail} alt="" />
          <img className="ambient-screen-art ambient-screen-cool" src={ambientVisual.thumbnail} alt="" />
          <span className="ambient-screen-color-wash" />
          <span className="ambient-screen-vignette" />
        </div>
      ) : null}
      <Topbar
        searchText={searchText}
        onSearchTextChange={setSearchText}
        onSubmitSearch={handleSearch}
        language={language}
        topic={topic}
        onLanguageChange={handleLanguage}
        onMenuClick={() => setSidebarOpen(open => !open)}
        theme={theme}
        onThemeToggle={handleThemeToggle}
      />

      <div className="layout">
        <Sidebar
          route={route}
          health={health}
          open={sidebarOpen}
          language={language}
          topic={topic}
          user={user}
          onLanguageChange={handleLanguage}
          onNavigate={() => setSidebarOpen(false)}
          onHome={handleHome}
          onExplore={handleExplore}
          onBhagwan={handleBhagwan}
          onAudiobook={handleAudiobook}
          onTrading={handleTrading}
          onLogout={handleLogout}
          onInstall={handleInstallApp}
        />
        {sidebarOpen ? (
          <button className="mobile-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close menu" />
        ) : null}

        <main className="main-content">
          {route.view === 'home' ? (
            <HomePage
              query={query}
              language={language}
              sort={sort}
              topic={topic}
              category={category}
              health={health}
              refreshKey={refreshKey}
              onLanguageChange={handleLanguage}
              onSortChange={handleSort}
              onTopicChange={handleTopic}
              onCategoryChange={handleCategory}
              onClearQuery={handleClearQuery}
            />
          ) : null}

          {route.view === 'watch' ? (
            <WatchPage
              key={`${route.id}-${route.startAt}`}
              id={route.id}
              startAt={route.startAt}
              language={language}
              topic={topic}
              captionLanguage={captionLanguage}
              onSearch={handleSearch}
              onAmbientChange={handleAmbientChange}
              onAmbientPaletteChange={handleAmbientPaletteChange}
              onCaptionLanguageChange={value => setPreference('captionLanguage', value)}
            />
          ) : null}

          {route.view === 'today' ? <TodayPage onApplySearch={handleApplySearch} /> : null}
          {route.view === 'library' ? <FeatureLibraryPage /> : null}

          {route.view === 'login' ? <AuthPage /> : null}
          {needsAuth ? <AuthPage /> : null}
          {!needsAuth && route.view === 'sections' ? <SectionsPage /> : null}
          {!needsAuth && route.view === 'section-builder' ? <SectionBuilder key={route.id || 'new'} id={route.id} /> : null}
          {!needsAuth && route.view === 'section-feed' ? <SectionFeedPage key={route.id} id={route.id} /> : null}

          {route.view === 'history' ? <LibraryPage type="history" /> : null}
          {route.view === 'liked' ? <LibraryPage type="liked" /> : null}
          {route.view === 'playlists' ? <PlaylistsPage /> : null}
          {route.view === 'playlist' ? <PlaylistDetailPage id={route.id} /> : null}
          {route.view === 'about' ? <AboutPage health={health} /> : null}

          <footer className="site-footer">
            <span>
              © {new Date().getFullYear()} SamTube · Videos embedded from YouTube · Made for Hindi &amp; English
            </span>
            <span className="footer-links">
              <a href="#/about">About</a>
              <a href="https://www.youtube.com" target="_blank" rel="noreferrer">
                YouTube
              </a>
              <a href="#/playlists">Playlists</a>
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
