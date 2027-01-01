'use strict';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function csrfGuard(allowedOrigins = []) {
  const trustedOrigins = new Set(allowedOrigins);

  return (req, res, next) => {
    if (!MUTATING_METHODS.has(req.method)) return next();

    const origin = req.get('origin');
    if (!origin) {
      return res.status(403).json({ error: 'Request origin is required.', code: 'CSRF_BLOCKED' });
    }

    let normalizedOrigin;
    let requestOrigin;
    try {
      normalizedOrigin = new URL(origin).origin;
      requestOrigin = new URL(`${req.protocol}://${req.get('host')}`).origin;
    } catch {
      return res.status(403).json({ error: 'Invalid request origin.', code: 'CSRF_BLOCKED' });
    }

    if (normalizedOrigin !== requestOrigin && !trustedOrigins.has(normalizedOrigin)) {
      return res.status(403).json({ error: 'Cross-origin request blocked.', code: 'CSRF_BLOCKED' });
    }

    next();
  };
}

module.exports = { csrfGuard };
