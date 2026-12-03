import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AnswerEvaluation,
  ExperienceLevel,
  ImprovementPlan,
  InputMode,
  Interview,
  InterviewConfigInput,
  InterviewReport,
  InterviewResponse,
  UserProfile,
} from '../types/interview';

function clampString(val: string | undefined | null, maxLen: number, fallback = ''): string {
  if (!val) return fallback;
  return val.trim().slice(0, maxLen);
}

function sanitizeStringList(list: string[] | undefined, maxItems: number, maxLen = 450): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => item.trim().slice(0, maxLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

function generateDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function formatFirestoreDate(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    return (value as Timestamp).toDate().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  if (value instanceof Date) {
    return value.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  return '—';
}

export function toMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    return (value as Timestamp).toMillis();
  }
  if (value instanceof Date) {
    return value.getTime();
  }
  return 0;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(
  user: User,
  overrides?: { name?: string; experienceLevel?: ExperienceLevel }
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const displayName = clampString(
    overrides?.name || user.displayName || user.email?.split('@')[0],
    100,
    'Candidate'
  );
  const email = clampString(user.email, 200, 'user@example.com');
  const experienceLevel: ExperienceLevel = overrides?.experienceLevel || 'fresher';

  const payload = {
    uid: user.uid,
    name: displayName,
    email,
    professionalRole: '',
    experienceLevel,
    skills: [] as string[],
    careerInterests: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', user.uid), payload);
    const created = await getDoc(doc(db, 'users', user.uid));
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    name: string;
    professionalRole: string;
    experienceLevel: ExperienceLevel;
    skills: string[];
    careerInterests: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      name: clampString(updates.name, 100, 'Candidate'),
      professionalRole: clampString(updates.professionalRole, 120),
      experienceLevel: updates.experienceLevel,
      skills: sanitizeStringList(updates.skills, 25, 80),
      careerInterests: clampString(updates.careerInterests, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createInterviewSession(
  userId: string,
  config: InterviewConfigInput,
  firstQuestion: string,
  firstCategory: string
): Promise<Interview> {
  const interviewId = generateDocId('int');
  const path = `interviews/${interviewId}`;

  const docData = {
    interviewId,
    userId,
    jobRole: clampString(config.jobRole, 120, 'Software Engineer'),
    interviewType: config.interviewType,
    experienceLevel: config.experienceLevel,
    difficulty: config.difficulty,
    questionCount: config.questionCount,
    durationMinutes: config.durationMinutes,
    completedQuestions: 0,
    overallScore: 0,
    technicalScore: 0,
    communicationScore: 0,
    relevanceScore: 0,
    status: 'in_progress' as const,
    currentQuestion: clampString(firstQuestion, 2000),
    currentQuestionCategory: clampString(firstCategory, 80, 'General'),
    startedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'interviews', interviewId), docData);
    const created = await getDoc(doc(db, 'interviews', interviewId));
    return created.data() as Interview;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveInterviewResponse(params: {
  interviewId: string;
  userId: string;
  questionNumber: number;
  question: string;
  answer: string;
  questionCategory: string;
  inputMode: InputMode;
  evaluation: AnswerEvaluation;
}): Promise<InterviewResponse> {
  const responseId = generateDocId('resp');
  const path = `interviews/${params.interviewId}/responses/${responseId}`;

  const docData = {
    responseId,
    interviewId: params.interviewId,
    userId: params.userId,
    questionNumber: params.questionNumber,
    question: clampString(params.question, 2000),
    answer: clampString(params.answer, 8000),
    questionCategory: clampString(params.questionCategory, 80, 'General'),
    inputMode: params.inputMode,
    score: clampScore(params.evaluation.score),
    relevanceScore: clampScore(params.evaluation.relevanceScore),
    technicalScore: clampScore(params.evaluation.technicalScore),
    clarityScore: clampScore(params.evaluation.clarityScore),
    communicationScore: clampScore(params.evaluation.communicationScore),
    strengths: sanitizeStringList(params.evaluation.strengths, 10),
    improvements: sanitizeStringList(params.evaluation.improvements, 10),
    missingPoints: sanitizeStringList(params.evaluation.missingPoints, 10),
    suggestedAnswer: clampString(params.evaluation.suggestedAnswer, 5000, 'No suggestion provided.'),
    practicalAdvice: clampString(params.evaluation.practicalAdvice, 2000, 'Keep practicing.'),
    submittedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'interviews', params.interviewId, 'responses', responseId), docData);
    const created = await getDoc(
      doc(db, 'interviews', params.interviewId, 'responses', responseId)
    );
    return created.data() as InterviewResponse;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInterviewProgress(
  interviewId: string,
  updates: {
    completedQuestions: number;
    overallScore: number;
    technicalScore: number;
    communicationScore: number;
    relevanceScore: number;
    currentQuestion: string;
    currentQuestionCategory: string;
  }
): Promise<void> {
  const path = `interviews/${interviewId}`;
  try {
    await updateDoc(doc(db, 'interviews', interviewId), {
      completedQuestions: updates.completedQuestions,
      overallScore: clampScore(updates.overallScore),
      technicalScore: clampScore(updates.technicalScore),
      communicationScore: clampScore(updates.communicationScore),
      relevanceScore: clampScore(updates.relevanceScore),
      currentQuestion: clampString(updates.currentQuestion, 2000),
      currentQuestionCategory: clampString(updates.currentQuestionCategory, 80, 'General'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeInterviewSession(
  interviewId: string,
  payload: {
    status: 'completed' | 'abandoned';
    completedQuestions: number;
    overallScore: number;
    technicalScore: number;
    communicationScore: number;
    relevanceScore: number;
    report: InterviewReport;
  }
): Promise<void> {
  const path = `interviews/${interviewId}`;
  const sanitizedReport: InterviewReport = {
    summary: clampString(payload.report.summary, 3000, 'Interview completed.'),
    strongestAnswers: sanitizeStringList(payload.report.strongestAnswers, 5),
    weakestAnswers: sanitizeStringList(payload.report.weakestAnswers, 5),
    improvementAreas: sanitizeStringList(payload.report.improvementAreas, 10),
    recommendations: sanitizeStringList(payload.report.recommendations, 10),
    studyTopics: sanitizeStringList(payload.report.studyTopics, 10),
  };

  try {
    await updateDoc(doc(db, 'interviews', interviewId), {
      completedQuestions: payload.completedQuestions,
      overallScore: clampScore(payload.overallScore),
      technicalScore: clampScore(payload.technicalScore),
      communicationScore: clampScore(payload.communicationScore),
      relevanceScore: clampScore(payload.relevanceScore),
      status: payload.status,
      currentQuestion: '',
      currentQuestionCategory: '',
      report: sanitizedReport,
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getUserInterviews(userId: string, maxRows = 50): Promise<Interview[]> {
  const path = 'interviews';
  try {
    const q = query(
      collection(db, 'interviews'),
      where('userId', '==', userId),
      orderBy('startedAt', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Interview);
  } catch (error) {
    // Fallback if composite index on (userId, startedAt) is still building
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(
          collection(db, 'interviews'),
          where('userId', '==', userId),
          limit(maxRows)
        );
        const snap = await getDocs(fallbackQ);
        const items = snap.docs.map((d) => d.data() as Interview);
        return items.sort((a, b) => toMillis(b.startedAt) - toMillis(a.startedAt));
      } catch (innerErr) {
        handleFirestoreError(innerErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getInterviewById(interviewId: string): Promise<Interview | null> {
  const path = `interviews/${interviewId}`;
  try {
    const snap = await getDoc(doc(db, 'interviews', interviewId));
    if (!snap.exists()) return null;
    return snap.data() as Interview;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getInterviewResponses(
  interviewId: string,
  userId: string
): Promise<InterviewResponse[]> {
  const path = `interviews/${interviewId}/responses`;
  try {
    const q = query(
      collection(db, 'interviews', interviewId, 'responses'),
      where('userId', '==', userId),
      limit(20)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as InterviewResponse);
    return items.sort((a, b) => a.questionNumber - b.questionNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteInterviewWithResponses(
  interviewId: string,
  userId: string
): Promise<void> {
  const responsesPath = `interviews/${interviewId}/responses`;
  try {
    const responses = await getInterviewResponses(interviewId, userId);
    for (const r of responses) {
      await deleteDoc(doc(db, 'interviews', interviewId, 'responses', r.responseId));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, responsesPath);
  }

  const interviewPath = `interviews/${interviewId}`;
  try {
    await deleteDoc(doc(db, 'interviews', interviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, interviewPath);
  }
}

export async function getImprovementPlan(userId: string): Promise<ImprovementPlan | null> {
  const path = `improvementPlans/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'improvementPlans', userId));
    if (!snap.exists()) return null;
    return snap.data() as ImprovementPlan;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveImprovementPlan(
  userId: string,
  basedOnInterviewCount: number,
  plan: Omit<ImprovementPlan, 'userId' | 'basedOnInterviewCount' | 'updatedAt'>
): Promise<ImprovementPlan> {
  const path = `improvementPlans/${userId}`;
  const docData = {
    userId,
    basedOnInterviewCount: Math.max(0, Math.min(10000, Math.round(basedOnInterviewCount))),
    strongSkills: sanitizeStringList(plan.strongSkills, 15),
    weakSkills: sanitizeStringList(plan.weakSkills, 15),
    frequentlyMissedConcepts: sanitizeStringList(plan.frequentlyMissedConcepts, 15),
    recommendedTechnicalTopics: sanitizeStringList(plan.recommendedTechnicalTopics, 15),
    communicationSuggestions: sanitizeStringList(plan.communicationSuggestions, 15),
    recommendedPracticeQuestions: sanitizeStringList(plan.recommendedPracticeQuestions, 15),
    nextPreparationPriorities: sanitizeStringList(plan.nextPreparationPriorities, 15),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'improvementPlans', userId), docData);
    const saved = await getDoc(doc(db, 'improvementPlans', userId));
    return saved.data() as ImprovementPlan;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
