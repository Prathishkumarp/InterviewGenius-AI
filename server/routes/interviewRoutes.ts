import { Router, type Response } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { aiRateLimiter } from '../middleware/rateLimit.js';
import {
  evaluateInterviewAnswer,
  generateImprovementPlan,
  generateInterviewQuestion,
  generateInterviewReport,
} from '../services/geminiService.js';

const router = Router();

const interviewTypeSchema = z.enum(['technical', 'hr', 'mixed']);
const experienceLevelSchema = z.enum(['fresher', 'beginner', 'intermediate', 'experienced']);
const difficultySchema = z.enum(['easy', 'medium', 'hard']);

const generateQuestionSchema = z.object({
  jobRole: z.string().trim().min(1).max(120),
  interviewType: interviewTypeSchema,
  experienceLevel: experienceLevelSchema,
  difficulty: difficultySchema,
  questionNumber: z.number().int().min(1).max(15),
  totalQuestions: z.number().int().min(5).max(15),
  userSkills: z.array(z.string().trim().max(80)).max(25).default([]),
  previousQA: z
    .array(
      z.object({
        question: z.string().max(2000),
        answer: z.string().max(8000),
        category: z.string().max(80),
        score: z.number().min(0).max(100),
      })
    )
    .max(15)
    .default([]),
});

const evaluateAnswerSchema = z.object({
  jobRole: z.string().trim().min(1).max(120),
  interviewType: interviewTypeSchema,
  experienceLevel: experienceLevelSchema,
  difficulty: difficultySchema,
  question: z.string().trim().min(1).max(2000),
  questionCategory: z.string().trim().min(1).max(80),
  answer: z.string().trim().min(1, 'Answer cannot be empty.').max(8000),
});

const generateReportSchema = z.object({
  jobRole: z.string().trim().min(1).max(120),
  interviewType: interviewTypeSchema,
  experienceLevel: experienceLevelSchema,
  difficulty: difficultySchema,
  responses: z
    .array(
      z.object({
        questionNumber: z.number().int().min(1).max(15),
        question: z.string().max(2000),
        questionCategory: z.string().max(80),
        answer: z.string().max(8000),
        score: z.number().min(0).max(100),
        technicalScore: z.number().min(0).max(100),
        communicationScore: z.number().min(0).max(100),
        relevanceScore: z.number().min(0).max(100),
        strengths: z.array(z.string().max(500)).max(10),
        improvements: z.array(z.string().max(500)).max(10),
        missingPoints: z.array(z.string().max(500)).max(10),
      })
    )
    .min(1, 'At least one answered question is required to generate a report.')
    .max(15),
});

const improvementPlanSchema = z.object({
  professionalRole: z.string().trim().max(120).default(''),
  experienceLevel: experienceLevelSchema,
  skills: z.array(z.string().trim().max(80)).max(25).default([]),
  interviews: z
    .array(
      z.object({
        jobRole: z.string().max(120),
        interviewType: interviewTypeSchema,
        difficulty: difficultySchema,
        overallScore: z.number().min(0).max(100),
        technicalScore: z.number().min(0).max(100),
        communicationScore: z.number().min(0).max(100),
        improvementAreas: z.array(z.string().max(500)).max(10).default([]),
        studyTopics: z.array(z.string().max(500)).max(10).default([]),
        missedConcepts: z.array(z.string().max(500)).max(30).default([]),
      })
    )
    .min(1, 'Complete at least one interview before generating an improvement plan.')
    .max(20),
});

function handleRouteError(res: Response, error: unknown, fallbackMessage: string): void {
  if (error instanceof z.ZodError) {
    res.status(400).json({
      error: error.issues[0]?.message || 'Invalid request parameters.',
    });
    return;
  }

  const message = error instanceof Error ? error.message : String(error);
  console.error(fallbackMessage, message);

  if (message.includes('GEMINI_API_KEY')) {
    res.status(503).json({
      error: 'AI service key is not configured. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    res.status(502).json({
      error: 'Gemini API authentication failed. Please check GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error: 'AI quota or rate limit reached temporarily. Please wait a moment and retry.',
    });
    return;
  }

  res.status(502).json({
    error: `${fallbackMessage} Your progress has been preserved—please retry.`,
  });
}

router.get('/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

router.post('/auth/verify', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({
    uid: req.user?.uid,
    email: req.user?.email ?? null,
    emailVerified: req.user?.emailVerified ?? false,
  });
});

router.post(
  '/interview/generate-question',
  requireAuth,
  aiRateLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = generateQuestionSchema.parse(req.body);
      const question = await generateInterviewQuestion(parsed);
      res.json(question);
    } catch (error) {
      handleRouteError(res, error, 'Failed to generate the next interview question.');
    }
  }
);

router.post(
  '/interview/evaluate-answer',
  requireAuth,
  aiRateLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = evaluateAnswerSchema.parse(req.body);
      const evaluation = await evaluateInterviewAnswer(parsed);
      res.json(evaluation);
    } catch (error) {
      handleRouteError(res, error, 'Failed to evaluate your answer.');
    }
  }
);

router.post(
  '/interview/generate-report',
  requireAuth,
  aiRateLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = generateReportSchema.parse(req.body);
      const result = await generateInterviewReport(parsed);
      res.json(result);
    } catch (error) {
      handleRouteError(res, error, 'Failed to generate the final interview report.');
    }
  }
);

router.post(
  '/analytics/improvement-plan',
  requireAuth,
  aiRateLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = improvementPlanSchema.parse(req.body);
      const plan = await generateImprovementPlan(parsed);
      res.json(plan);
    } catch (error) {
      handleRouteError(res, error, 'Failed to generate your improvement plan.');
    }
  }
);

export default router;
