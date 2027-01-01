const FORMAT = 'samtube-section@1';
const MAX_CODE_LENGTH = 16000;
const STRING_FIELDS = ['name', 'description', 'icon', 'coverUrl', 'mode', 'language', 'difficulty', 'sort'];
const ARRAY_FIELDS = [
  'includeTopics',
  'excludeTopics',
  'includeKeywords',
  'excludeKeywords',
  'preferredChannels',
  'blockedChannels'
];

function sectionSnapshot(section) {
  const snapshot = {};
  for (const field of STRING_FIELDS) {
    if (typeof section[field] === 'string') snapshot[field] = section[field];
  }
  for (const field of ARRAY_FIELDS) {
    snapshot[field] = Array.isArray(section[field]) ? section[field].slice(0, 200) : [];
  }
  for (const field of ['relevanceThreshold', 'minDurationSec', 'maxDurationSec']) {
    const value = section[field];
    if (value == null || Number.isFinite(Number(value))) snapshot[field] = value == null ? null : Number(value);
  }
  return snapshot;
}

function encodeBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(encoded) {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - encoded.length % 4) % 4);
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function createSectionShareCode(section) {
  if (!section || typeof section.name !== 'string' || !section.name.trim()) {
    throw new Error('This section cannot be shared because it has no name.');
  }
  const payload = JSON.stringify({ format: FORMAT, section: sectionSnapshot(section) });
  const code = `ST1:${encodeBase64Url(payload)}`;
  if (code.length > MAX_CODE_LENGTH) throw new Error('This section is too large to share as a code. Export it as JSON instead.');
  return code;
}

export function parseSectionShareCode(value) {
  const code = String(value || '').trim();
  if (code.length > MAX_CODE_LENGTH || !/^ST1:[A-Za-z0-9_-]+$/.test(code)) {
    throw new Error('Share code format is invalid. It should start with ST1:.');
  }
  let payload;
  try {
    payload = JSON.parse(decodeBase64Url(code.slice(4)));
  } catch {
    throw new Error('Share code could not be decoded. Check that it was copied completely.');
  }
  if (payload?.format !== FORMAT || !payload.section || typeof payload.section !== 'object') {
    throw new Error('This SamTube section code is not supported.');
  }
  return { format: FORMAT, section: sectionSnapshot(payload.section) };
}
