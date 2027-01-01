'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { cookieOptions } = require('./auth');

test('production session cookies are secure and use SameSite=Lax', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousVercel = process.env.VERCEL;
  process.env.NODE_ENV = 'production';
  delete process.env.VERCEL;

  try {
    const options = cookieOptions();
    assert.match(options, /SameSite=Lax/);
    assert.match(options, /; Secure/);
    assert.doesNotMatch(options, /SameSite=None/);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;
  }
});
