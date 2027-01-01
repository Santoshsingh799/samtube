import { useEffect, useRef, useState } from 'react';
import { Languages, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { api } from '../lib/api';
import Brand from './Brand';

export default function Topbar({
  searchText,
  onSearchTextChange,
  onSubmitSearch,
  language,
  topic = 'general',
  onLanguageChange,
  onMenuClick,
  theme = 'dark',
  onThemeToggle
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const term = searchText.trim();
    if (!open || term.length < 2) {
      setSuggestions([]);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .suggest(term, language, topic, { signal: controller.signal })
        .then(data => setSuggestions(data.suggestions || []))
        .catch(() => {});
    }, 260);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchText, language, topic, open]);

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onPointerDown = event => {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  function submit(event, value) {
    event?.preventDefault();
    setOpen(false);
    setActive(-1);
    onSubmitSearch(String(value ?? searchText).trim());
  }

  function onKeyDown(event) {
    if (!open || !suggestions.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(current => (current + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(current => (current <= 0 ? suggestions.length - 1 : current - 1));
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      const value = suggestions[active];
      onSearchTextChange(value);
      submit(event, value);
    }
  }

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenuClick} aria-label="Toggle sidebar">
        <Menu size={22} />
      </button>

      <Brand />

      <form
        className="search-box"
        onSubmit={submit}
        role="search"
        ref={wrapperRef}
      >
        {searchText ? (
          <button
            type="button"
            className="search-clear"
            onClick={() => {
              onSearchTextChange('');
              setSuggestions([]);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        ) : null}
        <input
          ref={inputRef}
          value={searchText}
          onChange={event => {
            onSearchTextChange(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={topic === 'bhagwan' ? 'Mahabharat, Ramayan, Geeta search...' : topic === 'audiobook' ? 'Audiobook search — human voice only...' : topic === 'trading' ? 'Trading search — share market, analysis, options...' : language === 'hi' ? 'Search videos...' : 'Search videos...'}
          aria-label="Search videos"
          autoComplete="off"
        />
        <button className="search-submit" type="submit" aria-label="Search">
          <Search size={19} />
        </button>

        {open && suggestions.length ? (
          <ul className="suggest-list">
            {suggestions.map((suggestion, index) => (
              <li key={`${suggestion}-${index}`}>
                <button
                  type="button"
                  className={index === active ? 'active' : ''}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => {
                    onSearchTextChange(suggestion);
                    submit(null, suggestion);
                  }}
                >
                  <Search size={14} />
                  <span>{suggestion}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </form>

      <div className="top-actions">
        <button
          className="icon-btn theme-toggle"
          type="button"
          onClick={onThemeToggle}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <label className="language-control" title="Preferred video language">
          <Languages size={16} />
          <span className="language-label">Language</span>
          <select value={language} onChange={event => onLanguageChange(event.target.value)} aria-label="Language">
            <option value="all">All</option>
            <option value="hi">Hindi</option>
            <option value="en">English</option>
          </select>
        </label>
        <a className="icon-btn help-btn" href="#/about" aria-label="About SamTube" title="About SamTube">
          ?
        </a>
      </div>
    </header>
  );
}
