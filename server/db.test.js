'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { connectionOptions } = require('./db');

test('Render private-network PostgreSQL connections do not require TLS', () => {
  const options = connectionOptions('postgres://user:secret@dpg-internal/samtube');
  assert.equal(options.ssl, false);
});

test('Render internal URLs stay plaintext even if they carry sslmode=require', () => {
  const options = connectionOptions('postgres://user:secret@dpg-example-a/samtube?sslmode=require');
  assert.equal(options.ssl, false);
  assert.equal(new URL(options.connectionString).searchParams.has('sslmode'), false);
});

test('hosted PostgreSQL verifies certificates even when URL requests sslmode=require', () => {
  const options = connectionOptions(
    'postgres://user:secret@dpg-example.oregon-postgres.render.com/samtube?sslmode=require'
  );
  assert.equal(options.ssl.rejectUnauthorized, true);
  assert.equal(new URL(options.connectionString).searchParams.has('sslmode'), false);
});

test('custom database CA is normalized and used for certificate verification', () => {
  const previousCa = process.env.DATABASE_SSL_CA;
  process.env.DATABASE_SSL_CA = '-----BEGIN CERTIFICATE-----\\nexample\\n-----END CERTIFICATE-----';
  try {
    const options = connectionOptions('postgres://user:secret@localhost/samtube');
    assert.equal(options.ssl.rejectUnauthorized, true);
    assert.equal(options.ssl.ca, '-----BEGIN CERTIFICATE-----\nexample\n-----END CERTIFICATE-----');
  } finally {
    if (previousCa === undefined) delete process.env.DATABASE_SSL_CA;
    else process.env.DATABASE_SSL_CA = previousCa;
  }
});
