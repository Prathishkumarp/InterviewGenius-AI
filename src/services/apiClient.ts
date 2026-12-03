import { auth } from '../lib/firebase';
import type {
  AnswerEvaluation,
  ExperienceLevel,
  GeneratedQuestion,
  InterviewDifficulty,
  InterviewReport,
  InterviewType,
} from '../types/interview';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to perform this action.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function postJson<TResponse>(url: string, body: unknown): Promise<TResponse> {
  const headers = await getAuthHeaders();
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & TResponse;
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}.`);
  }
  return data;
}

export async function verifySessionWithServer(): Promise<{
  uid: string;
  email: string | null;
  emailVerified: boolean;
}> {
  return postJson('/api/auth/verify', {});
}

export async function requestNextQuestion(params: {
  jobRole: string;
  interviewType: InterviewType;
  experienceLevel: ExperienceLevel;
  difficulty: InterviewDifficulty;
  questionNumber: number;
  totalQuestions: number;
  userSkills: string[];
  previousQA: Array<{
    question: string;
    answer: string;
    category: string;
    score: number;
  }>;
}): Promise<GeneratedQuestion> {
  return postJson('/api/interview/generate-question', params);
}

export async function requestAnswerEvaluation(params: {
  jobRole: string;
  interviewType: InterviewType;
  experienceLevel: ExperienceLevel;
  difficulty: InterviewDifficulty;
  question: string;
  questionCategory: string;
  answer: string;
}): Promise<AnswerEvaluation> {
  return postJson('/api/interview/evaluate-answer', params);
}

export async function requestFinalReport(params: {
  jobRole: string;
  interviewType: InterviewType;
  experienceLevel: ExperienceLevel;
  difficulty: InterviewDifficulty;
  responses: Array<{
    questionNumber: number;
    question: string;
    questionCategory: string;
    answer: string;
    score: number;
    technicalScore: number;
    communicationScore: number;
    relevanceScore: number;
    strengths: string[];
    improvements: string[];
    missingPoints: string[];
  }>;
}): Promise<{
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  relevanceScore: number;
  report: InterviewReport;
}> {
  return postJson('/api/interview/generate-report', params);
}

export async function requestImprovementPlan(params: {
  professionalRole: string;
  experienceLevel: ExperienceLevel;
  skills: string[];
  interviews: Array<{
    jobRole: string;
    interviewType: InterviewType;
    difficulty: InterviewDifficulty;
    overallScore: number;
    technicalScore: number;
    communicationScore: number;
    improvementAreas: string[];
    studyTopics: string[];
    missedConcepts: string[];
  }>;
}): Promise<{
  strongSkills: string[];
  weakSkills: string[];
  frequentlyMissedConcepts: string[];
  recommendedTechnicalTopics: string[];
  communicationSuggestions: string[];
  recommendedPracticeQuestions: string[];
  nextPreparationPriorities: string[];
}> {
  return postJson('/api/analytics/improvement-plan', params);
}
