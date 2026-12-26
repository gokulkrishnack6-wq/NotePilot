

import { Request, Response, NextFunction } from 'express';

const isDev = process.env.NODE_ENV !== 'production';


const MAX_REQUESTS = isDev ? 10000 : 100;  
const WINDOW_MS = isDev ? 60 * 1000 : 24 * 60 * 60 * 1000; 

const requestCounts = new Map<string, { count: number; startTime: number }>();

export const simpleRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  const ip = req.ip;

  if (!ip) {
    return res.status(400).json({ error: 'Could not identify IP address.' });
  }

  const record = requestCounts.get(ip);
  const now = Date.now();

  if (!record || now - record.startTime > WINDOW_MS) {
    requestCounts.set(ip, { count: 1, startTime: now });
    return next();
  }

  if (record.count >= MAX_REQUESTS) {
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  }

  record.count++;
  requestCounts.set(ip, record);
  next();
};
