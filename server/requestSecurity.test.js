'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { csrfGuard } = require('./requestSecurity');

function runGuard({ method = 'POST', origin, host = 'samtube.example', protocol = 'https' }, allowedOrigins = []) {
  let continued = false;
  let statusCode = 200;
  let responseBody;
  const req = {
    method,
    protocol,
    get(name) {
      return name === 'origin' ? origin : name === 'host' ? host : undefined;
    }
  };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    }
  };

  csrfGuard(allowedOrigins)(req, res, () => {
    continued = true;
  });
  return { continued, statusCode, responseBody };
}

test('allows same-origin state-changing requests', () => {
  assert.equal(runGuard({ origin: 'https://samtube.example' }).continued, true);
});

test('allows explicitly configured development frontend origins', () => {
  assert.equal(
    runGuard(
      { origin: 'http://localhost:5173', host: 'localhost:5000', protocol: 'http' },
      ['http://localhost:5173']
    ).continued,
    true
  );
});

test('rejects untrusted, malformed, and missing origins for state-changing requests', () => {
  for (const origin of ['https://evil.example', 'not a URL', undefined]) {
    const result = runGuard({ origin });
    assert.equal(result.continued, false);
    assert.equal(result.statusCode, 403);
    assert.equal(result.responseBody.code, 'CSRF_BLOCKED');
  }
});

test('does not require an origin for safe requests', () => {
  assert.equal(runGuard({ method: 'GET' }).continued, true);
});
