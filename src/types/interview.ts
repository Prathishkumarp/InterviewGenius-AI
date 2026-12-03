export type InterviewType = 'technical' | 'hr' | 'mixed';
export type ExperienceLevel = 'fresher' | 'beginner' | 'intermediate' | 'experienced';
export type InterviewDifficulty = 'easy' | 'medium' | 'hard';
export type InterviewStatus = 'in_progress' | 'completed' | 'abandoned';
export type InputMode = 'text' | 'voice';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  professionalRole?: string;
  experienceLevel: ExperienceLevel;
  skills: string[];
  careerInterests?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InterviewReport {
  summary: string;
  strongestAnswers: string[];
  weakestAnswers: string[];
  improvementAreas: string[];
  recommendations: string[];
  studyTopics: string[];
}

export interface Interview {
  interviewId: string;
  userId: string;
  jobRole: string;
  interviewType: InterviewType;
  experienceLevel: ExperienceLevel;
  difficulty: InterviewDifficulty;
  questionCount: 5 | 10 | 15;
  durationMinutes: 10 | 20 | 30;
  completedQuestions: number;
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  relevanceScore: number;
  status: InterviewStatus;
  currentQuestion?: string;
  currentQuestionCategory?: string;
  report?: InterviewReport;
  startedAt?: unknown;
  updatedAt?: unknown;
  completedAt?: unknown;
}

export interface InterviewResponse {
  responseId: string;
  interviewId: string;
  userId: string;
  questionNumber: number;
  question: string;
  answer: string;
  questionCategory: string;
  inputMode: InputMode;
  score: number;
  relevanceScore: number;
  technicalScore: number;
  clarityScore: number;
  communicationScore: number;
  strengths: string[];
  improvements: string[];
  missingPoints: string[];
  suggestedAnswer: string;
  practicalAdvice: string;
  submittedAt?: unknown;
}

export interface ImprovementPlan {
  userId: string;
  basedOnInterviewCount: number;
  strongSkills: string[];
  weakSkills: string[];
  frequentlyMissedConcepts: string[];
  recommendedTechnicalTopics: string[];
  communicationSuggestions: string[];
  recommendedPracticeQuestions: string[];
  nextPreparationPriorities: string[];
  updatedAt?: unknown;
}

export interface InterviewConfigInput {
  interviewType: InterviewType;
  jobRole: string;
  experienceLevel: ExperienceLevel;
  difficulty: InterviewDifficulty;
  questionCount: 5 | 10 | 15;
  durationMinutes: 10 | 20 | 30;
}

export interface GeneratedQuestion {
  question: string;
  category: string;
  focusArea: string;
}

export interface AnswerEvaluation {
  score: number;
  relevanceScore: number;
  technicalScore: number;
  clarityScore: number;
  communicationScore: number;
  strengths: string[];
  improvements: string[];
  missingPoints: string[];
  suggestedAnswer: string;
  practicalAdvice: string;
}
