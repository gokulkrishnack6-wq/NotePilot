
import apiClient from './apiClient';
import type { AuthResponse, SummaryData, QuizData, ImageData } from '../types';

// Auth
export const loginUser = (data: any) => apiClient.post<AuthResponse>('/auth/login', data);
export const registerUser = (data: any) => apiClient.post<AuthResponse>('/auth/register', data);
export const getProfile = () => apiClient.get('/auth/profile');

// AI Features
export const askQuestion = (question: string, context?: string, title?: string, documentId?: string) =>
	apiClient.post('/ai/chat', { question, message: question, context, title, documentId });
export const generateSummary = (
	text: string,
	type: 'paragraph' | 'keypoints' | 'bullets',
	instructions?: string,
	documentId?: string
) => apiClient.post<{data: SummaryData}>('/ai/summary', { text, type, instructions, documentId });
export const generateQuiz = (
	content: string,
	numberOfQuestions: number = 5,
	difficulty: 'easy' | 'medium' | 'hard' = 'medium',
	questionType: 'multiple-choice' | 'true-false' | 'short-answer' | 'mixed' = 'multiple-choice',
	instructions?: string,
	documentId?: string
) =>
	apiClient.post<{data: QuizData}>('/ai/quiz', {
		content,
		numberOfQuestions,
		difficulty,
		questionType,
		instructions,
		documentId
	});
export const generateImage = (prompt: string) => apiClient.post<{data: ImageData}>('/ai/image', { prompt });
export const generateFlashcards = (
	content: string,
	type: 'basic' | 'qa' | 'cloze' = 'basic',
	instructions?: string,
	documentId?: string
) =>
	apiClient.post<{data: {flashcards: string[]}}>('/ai/flashcards', { content, type, instructions, documentId });

// Cloud-synced Documents (Supabase)
export const fetchDocuments = () =>
	apiClient.get<{ data: { documents: any[]; totalStorageBytes: number } }>('/documents');
export const createDocument = (payload: {
	title: string;
	fileName: string;
	fileType: 'pdf' | 'txt' | 'note';
	sizeBytes: number;
	pageCount: number;
	content: string;
	tag?: string;
}) => apiClient.post<{ data: { document: any } }>('/documents', payload);
export const updateDocument = (id: string, payload: { content?: string; title?: string }) =>
	apiClient.put<{ data: { document: any } }>(`/documents/${id}`, payload);
export const fetchDocumentChats = (documentId: string) =>
	apiClient.get<{ data: { messages: any[] } }>(`/documents/${documentId}/chats`);
export const deleteDocumentApi = (id: string) =>
	apiClient.delete<{ success: boolean }>(`/documents/${id}`);

// Server-side PDF text extraction fallback
export const extractPdfText = (file: File) => {
	const formData = new FormData();
	formData.append('file', file);
	return apiClient.post<{ data: { text: string; pageCount: number; wordCount: number } }>(
		'/ai/extract-pdf',
		formData,
		{ headers: { 'Content-Type': 'multipart/form-data' } }
	);
};