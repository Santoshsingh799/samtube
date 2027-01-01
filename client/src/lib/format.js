export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'S';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

export function timeAgo(timestamp) {
  if (!timestamp) return '';
  const seconds = Math.max(1, Math.round((Date.now() - timestamp) / 1000));
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60]
  ];
  for (const [unit, size] of units) {
    if (seconds >= size) {
      const amount = Math.floor(seconds / size);
      return `${amount} ${unit}${amount > 1 ? 's' : ''} ago`;
    }
  }
  return 'just now';
}

export function metaLine(video) {
  return [video.views, video.publishedText, video.publishedAt ? new Date(video.publishedAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : '']
    .filter(Boolean)
    .join(' • ');
}

export function handleThumbError(event, id) {
  const img = event.currentTarget;
  if (!img) return;
  // Try lighter variants once, then hide the broken image (dark placeholder stays, no broken icon).
  if (!img.dataset.fallback1) {
    img.dataset.fallback1 = '1';
    img.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  } else if (!img.dataset.fallback2) {
    img.dataset.fallback2 = '1';
    img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  } else {
    img.style.visibility = 'hidden';
  }
}

export function safeDescription(text = '') {
  return String(text)
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatTimestamp(value) {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
    : `${minutes}:${String(remainder).padStart(2, '0')}`;
}

export function parseTimestamp(value) {
  const text = String(value ?? '').trim();
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const seconds = Number(text);
    return Number.isFinite(seconds) && seconds >= 0 && seconds <= 86400 ? Math.floor(seconds) : null;
  }
  const parts = text.split(':');
  if ((parts.length !== 2 && parts.length !== 3) || parts.some(part => !/^\d{1,2}$/.test(part))) return null;
  const numbers = parts.map(Number);
  if (numbers.slice(1).some(part => part > 59)) return null;
  const seconds = parts.length === 2
    ? numbers[0] * 60 + numbers[1]
    : numbers[0] * 3600 + numbers[1] * 60 + numbers[2];
  return seconds <= 86400 ? seconds : null;
}
