import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { supabase } from '../config/db';
import { IUser, mapUserRow } from '../models/User';

export interface AuthRequest extends Request {
  user?: IUser;
}

export const authenticateToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string };

    const { data, error } = await supabase
      .from('users')
      .select('id, username, email, profile, subscription, created_at, updated_at')
      .eq('id', decoded.userId)
      .maybeSingle();

    if (error || !data) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    req.user = mapUserRow(data, false);
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};

export const checkSubscription = (requiredPlan: 'free' | 'premium') => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (requiredPlan === 'premium' && req.user.subscription.plan !== 'premium') {
      return res.status(403).json({
        error: 'Premium subscription required',
        upgradeUrl: '/api/auth/upgrade'
      });
    }

    next();
  };
};
