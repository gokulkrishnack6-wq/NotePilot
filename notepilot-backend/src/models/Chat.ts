export interface IChat {
  id: string;
  _id: string;
  userId: string;
  sessionId?: string;
  type: 'question' | 'summary' | 'quiz' | 'image' | 'flashcard';
  input: {
    text?: string;
    type?: string;
    imagePrompt?: string;
    pdfContent?: string;
    numberOfQuestions?: number;
    difficulty?: string;
    questionType?: string;
  };
  output: {
    text?: string;
    imageUrl?: string;
    quiz?: {
      questions: Array<{
        question: string;
        options?: string[];
        correctAnswer: string;
        explanation?: string;
      }>;
    };
    flashcards?: Array<{
      front: string;
      back: string;
    }>;
  };
  metadata: {
    model?: string;
    tokensUsed?: number;
    responseTime?: number;
    confidence?: number;
  };
  tags: string[];
  isBookmarked: boolean;
  createdAt: string;
  updatedAt?: string;
}

export const mapChatRow = (row: any): IChat => ({
  id: row.id,
  _id: row.id,
  userId: row.user_id,
  sessionId: row.session_id ?? undefined,
  type: row.type,
  input: row.input ?? {},
  output: row.output ?? {},
  metadata: row.metadata ?? {},
  tags: row.tags ?? [],
  isBookmarked: row.is_bookmarked ?? false,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});
