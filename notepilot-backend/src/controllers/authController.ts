import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { supabase } from '../config/db';
import {
  DEFAULT_USER_PREFERENCES,
  DEFAULT_USER_SUBSCRIPTION,
  comparePassword,
  hashPassword,
  mapUserRow
} from '../models/User';
import { AuthRequest } from '../middlewares/authMiddleware';
import { authValidation } from '../utils/validation';

// Generate JWT Token
const generateToken = (userId: string): string => {
  const secret = process.env.JWT_SECRET as string;
  const expiresIn = process.env.JWT_EXPIRES_IN ? process.env.JWT_EXPIRES_IN : '7d';
  return jwt.sign({ userId }, secret, { expiresIn } as jwt.SignOptions);
};

// REGISTER
export const register = async (req: Request, res: Response) => {
  try {
    const { error, value } = authValidation.register.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { username, email, password, firstName, lastName } = value;
    const normalizedEmail = email.toLowerCase().trim();
    const trimmedUsername = username.trim();

    // Check if email or username already exists
    const { data: existingUser, error: lookupError } = await supabase
      .from('users')
      .select('id, email, username')
      .or(`email.eq.${normalizedEmail},username.eq.${trimmedUsername}`)
      .limit(1)
      .maybeSingle();

    if (lookupError) {
      throw lookupError;
    }

    if (existingUser) {
      return res.status(400).json({
        error: existingUser.email === normalizedEmail
          ? 'Email already registered'
          : 'Username already taken'
      });
    }

    const hashedPassword = await hashPassword(password);

    const { data: created, error: insertError } = await supabase
      .from('users')
      .insert({
        username: trimmedUsername,
        email: normalizedEmail,
        password: hashedPassword,
        profile: {
          firstName: firstName?.trim(),
          lastName: lastName?.trim(),
          studyGoals: [],
          preferences: DEFAULT_USER_PREFERENCES
        },
        subscription: DEFAULT_USER_SUBSCRIPTION
      })
      .select('id, username, email, profile, subscription, created_at, updated_at')
      .single();

    if (insertError || !created) {
      throw insertError || new Error('Failed to create user');
    }

    const user = mapUserRow(created, false);
    const token = generateToken(user.id);

    res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          _id: user._id,
          username: user.username,
          email: user.email,
          profile: user.profile,
          subscription: user.subscription
        }
      }
    });
  } catch (error) {
    console.error('Error in register:', error);
    res.status(500).json({ error: 'Failed to create account' });
  }
};

// LOGIN
export const login = async (req: Request, res: Response) => {
  try {
    const { error, value } = authValidation.login.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { email, password } = value;
    const normalizedEmail = email.toLowerCase().trim();

    const { data: userRow, error: lookupError } = await supabase
      .from('users')
      .select('id, username, email, password, profile, subscription, created_at, updated_at')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (lookupError) {
      throw lookupError;
    }

    if (!userRow || !(await comparePassword(password, userRow.password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = mapUserRow(userRow, false);
    const token = generateToken(user.id);

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          _id: user._id,
          username: user.username,
          email: user.email,
          profile: user.profile,
          subscription: user.subscription
        }
      }
    });
  } catch (error) {
    console.error('Error in login:', error);
    res.status(500).json({ error: 'Failed to login' });
  }
};

// GET PROFILE
export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!;

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          _id: user._id,
          username: user.username,
          email: user.email,
          profile: user.profile,
          subscription: user.subscription
        }
      }
    });
  } catch (error) {
    console.error('Error getting profile:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
};

// UPDATE PROFILE
export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { firstName, lastName, studyGoals, preferences } = req.body;

    const currentProfile = req.user!.profile;
    const updatedProfile = {
      ...currentProfile,
      ...(firstName !== undefined && { firstName }),
      ...(lastName !== undefined && { lastName }),
      ...(studyGoals !== undefined && { studyGoals }),
      preferences: {
        ...currentProfile.preferences,
        ...(preferences?.aiPersonality && { aiPersonality: preferences.aiPersonality }),
        ...(preferences?.difficultyLevel && { difficultyLevel: preferences.difficultyLevel }),
        ...(preferences?.studyReminders !== undefined && { studyReminders: preferences.studyReminders })
      }
    };

    const { data, error } = await supabase
      .from('users')
      .update({
        profile: updatedProfile,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select('id, username, email, profile, subscription, created_at, updated_at')
      .single();

    if (error || !data) {
      throw error || new Error('Failed to update profile');
    }

    res.json({
      success: true,
      data: { user: mapUserRow(data, false) }
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

// GET USAGE STATS
export const getUsageStats = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;

    const { data, error } = await supabase
      .from('users')
      .select('subscription')
      .eq('id', userId)
      .single();

    if (error || !data) {
      throw error || new Error('User not found');
    }

    const subscription = data.subscription || DEFAULT_USER_SUBSCRIPTION;

    const limits = {
      free: {
        aiQueries: 50,
        pdfUploads: 5,
        imagesGenerated: 10
      },
      premium: {
        aiQueries: -1,
        pdfUploads: -1,
        imagesGenerated: -1
      }
    };

    const plan: 'free' | 'premium' = subscription.plan === 'premium' ? 'premium' : 'free';

    res.json({
      success: true,
      data: {
        usage: subscription.usage ?? DEFAULT_USER_SUBSCRIPTION.usage,
        limits: limits[plan],
        plan
      }
    });
  } catch (error) {
    console.error('Error getting usage stats:', error);
    res.status(500).json({ error: 'Failed to get usage statistics' });
  }
};
