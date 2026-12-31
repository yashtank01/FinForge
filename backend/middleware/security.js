/**
 * Sets baseline HTTP security headers without external dependencies.
 */
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

/**
 * Lightweight in-memory sliding-window rate limiter keyed by client IP.
 */
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 60, message = 'Too many requests, please try again later.' } = {}) {
  const hits = new Map();

  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;

    const timestamps = (hits.get(key) || []).filter((ts) => ts > cutoff);
    if (timestamps.length >= max) {
      const retryAfterSeconds = Math.ceil((timestamps[0] + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfterSeconds)));
      return res.status(429).json({ message });
    }

    timestamps.push(now);
    hits.set(key, timestamps);

    // Periodic pruning to avoid unbounded memory growth
    if (hits.size > 5000) {
      for (const [ip, list] of hits.entries()) {
        if (list.every((ts) => ts <= cutoff)) {
          hits.delete(ip);
        }
      }
    }

    return next();
  };
}

module.exports = { securityHeaders, createRateLimiter };
