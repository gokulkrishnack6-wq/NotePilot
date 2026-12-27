import bcrypt from 'bcryptjs';

export interface IUserProfile {
  firstName?: string;
  lastName?: string;
  avatar?: string;
  studyGoals?: string[];
  preferences: {
    aiPersonality: 'friendly' | 'professional' | 'casual';
    difficultyLevel: 'beginner' | 'intermediate' | 'advanced';
    studyReminders: boolean;
  };
}

export interface IUserSubscription {
  plan: 'free' | 'premium';
  expiresAt?: string;
  usage: {
    aiQueries: number;
    pdfUploads: number;
    imagesGenerated: number;
  };
}

export interface IUser {
  id: string;
  _id: string;
  username: string;
  email: string;
  password?: string;
  profile: IUserProfile;
  subscription: IUserSubscription;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_USER_PREFERENCES: IUserProfile['preferences'] = {
  aiPersonality: 'friendly',
  difficultyLevel: 'intermediate',
  studyReminders: true
};

export const DEFAULT_USER_SUBSCRIPTION: IUserSubscription = {
  plan: 'free',
  usage: {
    aiQueries: 0,
    pdfUploads: 0,
    imagesGenerated: 0
  }
};

export const hashPassword = async (plainPassword: string): Promise<string> => {
  return bcrypt.hash(plainPassword, 12);
};

export const comparePassword = async (
  candidatePassword: string,
  hashedPassword: string
): Promise<boolean> => {
  return bcrypt.compare(candidatePassword, hashedPassword);
};

export const mapUserRow = (row: any, includePassword = false): IUser => {
  const profile: IUserProfile = {
    firstName: row.profile?.firstName,
    lastName: row.profile?.lastName,
    avatar: row.profile?.avatar,
    studyGoals: row.profile?.studyGoals || [],
    preferences: {
      aiPersonality: row.profile?.preferences?.aiPersonality || DEFAULT_USER_PREFERENCES.aiPersonality,
      difficultyLevel: row.profile?.preferences?.difficultyLevel || DEFAULT_USER_PREFERENCES.difficultyLevel,
      studyReminders:
        row.profile?.preferences?.studyReminders !== undefined
          ? row.profile.preferences.studyReminders
          : DEFAULT_USER_PREFERENCES.studyReminders
    }
  };

  const subscription: IUserSubscription = {
    plan: row.subscription?.plan || DEFAULT_USER_SUBSCRIPTION.plan,
    expiresAt: row.subscription?.expiresAt,
    usage: {
      aiQueries: row.subscription?.usage?.aiQueries ?? 0,
      pdfUploads: row.subscription?.usage?.pdfUploads ?? 0,
      imagesGenerated: row.subscription?.usage?.imagesGenerated ?? 0
    }
  };

  const mapped: IUser = {
    id: row.id,
    _id: row.id,
    username: row.username,
    email: row.email,
    profile,
    subscription,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };

  if (includePassword && row.password) {
    mapped.password = row.password;
  }

  return mapped;
};
