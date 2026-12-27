import { Request, Response, NextFunction } from 'express';

const isDev = process.env.NODE_ENV !== 'production';
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

interface RateLimiterOptions {
  max: number;
  windowMs: number;
}

const createRateLimiter = ({ max, windowMs }: RateLimiterOptions) => {
  const requestCounts = new Map<string, { count: number; startTime: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = requestCounts.get(ip);

    if (!record || now - record.startTime > windowMs) {
      requestCounts.set(ip, { count: 1, startTime: now });
      return next();
    }

    if (record.count >= max) {
      return res.status(429).json({
        error: 'Too many requests. Please try again later.',
      });
    }

    record.count++;
    requestCounts.set(ip, record);
    next();
  };
};

// General /api/* limiter: 300 requests per 15 min (high limit in dev)
export const apiRateLimiter = createRateLimiter({
  max: isDev ? 10000 : 300,
  windowMs: isDev ? 60 * 1000 : FIFTEEN_MINUTES_MS,
});

// Dedicated /api/ai/* limiter: 60 requests per 15 min (high limit in dev)
export const aiRateLimiter = createRateLimiter({
  max: isDev ? 10000 : 60,
  windowMs: isDev ? 60 * 1000 : FIFTEEN_MINUTES_MS,
});

// Backwards-compatible alias
export const simpleRateLimiter = aiRateLimiter;
