export interface IStudySession {
  id: string;
  _id: string;
  userId: string;
  title: string;
  subject: string;
  description?: string;
  documents: string[];
  chats: string[];
  progress: {
    completedTopics: string[];
    currentTopic?: string;
    studyGoals: Array<{
      goal: string;
      completed: boolean;
      dueDate?: string;
    }>;
    timeSpent: number; // in minutes
  };
  settings: {
    difficulty: 'easy' | 'medium' | 'hard';
    studyMode: 'reading' | 'practice' | 'review';
    reminderEnabled: boolean;
    reminderTime?: string;
  };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_SESSION_PROGRESS: IStudySession['progress'] = {
  completedTopics: [],
  studyGoals: [],
  timeSpent: 0
};

export const DEFAULT_SESSION_SETTINGS: IStudySession['settings'] = {
  difficulty: 'medium',
  studyMode: 'reading',
  reminderEnabled: false
};

export const mapStudySessionRow = (row: any): IStudySession => ({
  id: row.id,
  _id: row.id,
  userId: row.user_id,
  title: row.title,
  subject: row.subject,
  description: row.description ?? undefined,
  documents: row.documents ?? [],
  chats: row.chats ?? [],
  progress: {
    completedTopics: row.progress?.completedTopics ?? [],
    currentTopic: row.progress?.currentTopic,
    studyGoals: row.progress?.studyGoals ?? [],
    timeSpent: row.progress?.timeSpent ?? 0
  },
  settings: {
    difficulty: row.settings?.difficulty ?? 'medium',
    studyMode: row.settings?.studyMode ?? 'reading',
    reminderEnabled: row.settings?.reminderEnabled ?? false,
    reminderTime: row.settings?.reminderTime
  },
  isActive: row.is_active ?? true,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});
