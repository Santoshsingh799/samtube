'use strict';

// PostgreSQL access for the SamTube account/sections system.
// Falls back gracefully: if DATABASE_URL is not set, every route that needs the
// database returns 503 with a clear setup message instead of crashing.

require('dotenv').config();
const { Pool } = require('pg');

function isConfigured() {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) return false;
  // Treat placeholder/example values as not configured so a fresh clone
  // does not try to connect with a fake password and crash on startup.
  if (/CHANGE_ME|your_password/i.test(url)) return false;
  return true;
}

function connectionOptions(connectionString) {
  const url = new URL(connectionString);
  const sslMode = url.searchParams.get('sslmode')?.toLowerCase();
  const hostedProvider = /supabase|render\.com|neon|pooler/i.test(url.hostname);
  const renderInternal = /^dpg-[a-z\d-]+$/i.test(url.hostname);
  const ca = (process.env.DATABASE_SSL_CA || '').replace(/\\n/g, '\n').trim();
  const ssl = renderInternal || (!hostedProvider && (!sslMode || sslMode === 'disable') && !ca)
    ? false
    : { rejectUnauthorized: true, ...(ca ? { ca } : {}) };

  // pg-connection-string may translate sslmode=require into verification bypass.
  // Remove it so the explicit, certificate-verifying SSL options below win.
  url.searchParams.delete('sslmode');
  return { connectionString: url.toString(), ssl };
}

let pool = null;

function getPool() {
  if (!isConfigured()) {
    throw new Error('DATABASE_URL is not set');
  }
  if (!pool) {
    const connectionString = process.env.DATABASE_URL.trim();
    const options = connectionOptions(connectionString);
    pool = new Pool({
      ...options,
      // Render private-network URLs don't require TLS. For hosted endpoints that do,
      // verify the server certificate; DATABASE_SSL_CA supports private provider CAs.
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 8000
    });
    pool.on('error', error => {
      console.error('[db] unexpected idle client error:', error.message);
    });
  }
  return pool;
}

async function query(text, params) {
  return getPool().query(text, params);
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { isConfigured, getPool, query, closePool, connectionOptions };
