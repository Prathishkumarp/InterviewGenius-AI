import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type {
  AnswerEvaluation,
  GeneratedQuestion,
  InterviewReport,
  InterviewType,
  ExperienceLevel,
  InterviewDifficulty,
} from '../../src/types/interview.js';

const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(operation: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('ECONNRESET');
      if (!isTransient || attempt === maxRetries) {
        break;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function clampScore(val: unknown): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? val : 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function sanitizeStringList(list: unknown, maxItems: number, maxLength = 450): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxLength));
}

function clampText(val: unknown, fallback: string, maxLength: number): string {
  if (typeof val !== 'string' || !val.trim()) return fallback;
  return val.trim().slice(0, maxLength);
}

export interface GenerateQuestionParams {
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
}

export async function generateInterviewQuestion(
  params: GenerateQuestionParams
): Promise<GeneratedQuestion> {
  const ai = getGeminiClient();

  const historyContext =
    params.previousQA.length === 0
      ? 'This is the opening question of the interview.'
      : params.previousQA
          .map(
            (qa, idx) =>
              `Q${idx + 1} [${qa.category}] (Score: ${qa.score}/100): ${qa.question}\nCandidate Answer Summary: ${qa.answer.slice(0, 600)}`
          )
          .join('\n\n');

  const categoryGuidance =
    params.interviewType === 'technical'
      ? 'Ask a focused technical question (concepts, architecture, debugging, data modeling, trade-offs, or practical implementation).'
      : params.interviewType === 'hr'
        ? 'Ask a behavioral, situational, teamwork, ownership, conflict resolution, or career motivation HR question.'
        : params.questionNumber % 2 === 1
          ? 'Ask a technical question tailored to the role.'
          : 'Ask a behavioral or situational HR question tailored to the role.';

  const prompt = `
Conduct question ${params.questionNumber} of ${params.totalQuestions} in a mock job interview.

Candidate Target Role: ${params.jobRole}
Interview Type: ${params.interviewType}
Experience Level: ${params.experienceLevel}
Difficulty: ${params.difficulty}
Candidate Listed Skills: ${params.userSkills.length > 0 ? params.userSkills.join(', ') : 'Not specified'}

Guidance:
${categoryGuidance}

Previous Questions & Candidate Responses:
${historyContext}

Rules:
1. Ask exactly ONE clear, realistic interview question.
2. Do NOT repeat or closely paraphrase any previous question.
3. If previous answers showed a gap or strong point, smoothly adapt or probe deeper where appropriate.
4. Match the complexity strictly to the "${params.experienceLevel}" experience level and "${params.difficulty}" difficulty.
5. Never include the ideal answer, hints, or grading rubric in the question text.
`.trim();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a seasoned principal interviewer conducting a realistic, structured professional interview. Output concise, natural, high-signal interview questions in JSON.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            question: {
              type: Type.STRING,
              description: 'The single interview question to ask the candidate.',
            },
            category: {
              type: Type.STRING,
              description:
                'Short category label, e.g., System Design, Core Concepts, Behavioral, Debugging, Architecture, Leadership.',
            },
            focusArea: {
              type: Type.STRING,
              description: 'The specific skill or competency being assessed.',
            },
          },
          required: ['question', 'category', 'focusArea'],
        },
      },
    })
  );

  const raw = JSON.parse((response.text ?? '{}').trim()) as Partial<GeneratedQuestion>;
  return {
    question: clampText(
      raw.question,
      `Walk me through a challenging ${params.jobRole} problem you solved recently and the trade-offs you made.`,
      1900
    ),
    category: clampText(raw.category, params.interviewType === 'hr' ? 'Behavioral' : 'Technical', 75),
    focusArea: clampText(raw.focusArea, params.jobRole, 120),
  };
}

export interface EvaluateAnswerParams {
  jobRole: string;
  interviewType: InterviewType;
  experienceLevel: ExperienceLevel;
  difficulty: InterviewDifficulty;
  question: string;
  questionCategory: string;
  answer: string;
}

export async function evaluateInterviewAnswer(
  params: EvaluateAnswerParams
): Promise<AnswerEvaluation> {
  const ai = getGeminiClient();

  const rubricGuidance =
    params.interviewType === 'hr'
      ? 'Prioritize relevance to the question, STAR structure (Situation, Task, Action, Result), concrete personal ownership, and professional clarity.'
      : params.interviewType === 'technical'
        ? 'Prioritize technical correctness, depth of reasoning, awareness of edge cases/trade-offs, and clarity of explanation.'
        : 'Evaluate both technical accuracy (if applicable) and structured, clear professional communication.';

  const prompt = `
Evaluate the candidate's interview response using a strict, objective scoring rubric.

Target Role: ${params.jobRole}
Interview Type: ${params.interviewType}
Experience Level: ${params.experienceLevel}
Difficulty: ${params.difficulty}
Question Category: ${params.questionCategory}

Interview Question:
${params.question}

Candidate's Answer:
${params.answer}

Scoring Guidelines:
- ${rubricGuidance}
- Do NOT award high scores simply because an answer is long. Short, accurate, well-structured answers should score higher than long, vague, or inaccurate ones.
- If the answer is off-topic, placeholder text, or completely incorrect, give a low score (0-30) and clearly explain what was missing.
- Keep each bullet concise (under 300 characters).
`.trim();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an objective interview evaluation panelist. Provide honest, constructive, structured feedback and an exemplary model answer.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER, description: 'Overall score from 0 to 100.' },
            relevanceScore: { type: Type.INTEGER, description: 'Relevance to prompt (0-100).' },
            technicalScore: {
              type: Type.INTEGER,
              description: 'Technical or domain correctness (0-100).',
            },
            clarityScore: { type: Type.INTEGER, description: 'Clarity and structure (0-100).' },
            communicationScore: {
              type: Type.INTEGER,
              description: 'Communication quality and conciseness (0-100).',
            },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 specific things the candidate did well.',
            },
            improvements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 specific areas needing improvement.',
            },
            missingPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '1 to 4 important concepts, details, or examples omitted.',
            },
            suggestedAnswer: {
              type: Type.STRING,
              description: 'A well-structured model answer appropriate for this role and level.',
            },
            practicalAdvice: {
              type: Type.STRING,
              description: 'Concrete, actionable advice for answering similar questions better.',
            },
          },
          required: [
            'score',
            'relevanceScore',
            'technicalScore',
            'clarityScore',
            'communicationScore',
            'strengths',
            'improvements',
            'missingPoints',
            'suggestedAnswer',
            'practicalAdvice',
          ],
        },
      },
    })
  );

  const raw = JSON.parse((response.text ?? '{}').trim()) as Partial<AnswerEvaluation>;

  return {
    score: clampScore(raw.score),
    relevanceScore: clampScore(raw.relevanceScore),
    technicalScore: clampScore(raw.technicalScore),
    clarityScore: clampScore(raw.clarityScore),
    communicationScore: clampScore(raw.communicationScore),
    strengths: sanitizeStringList(raw.strengths, 10),
    improvements: sanitizeStringList(raw.improvements, 10),
    missingPoints: sanitizeStringList(raw.missingPoints, 10),
    suggestedAnswer: clampText(raw.suggestedAnswer, 'No model answer generated.', 4800),
    practicalAdvice: clampText(
      raw.practicalAdvice,
      'Structure your explanation clearly with concrete examples and measurable outcomes.',
      1900
    ),
  };
}

export interface GenerateReportParams {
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
}

export async function generateInterviewReport(params: GenerateReportParams): Promise<{
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  relevanceScore: number;
  report: InterviewReport;
}> {
  const ai = getGeminiClient();

  const count = Math.max(1, params.responses.length);
  const avg = (arr: number[]) => Math.round(arr.reduce((a, b) => a + b, 0) / count);

  const overallScore = clampScore(avg(params.responses.map((r) => r.score)));
  const technicalScore = clampScore(avg(params.responses.map((r) => r.technicalScore)));
  const communicationScore = clampScore(avg(params.responses.map((r) => r.communicationScore)));
  const relevanceScore = clampScore(avg(params.responses.map((r) => r.relevanceScore)));

  const transcript = params.responses
    .map(
      (r) =>
        `Q${r.questionNumber} [${r.questionCategory}] — Score: ${r.score}/100\nQuestion: ${r.question}\nStrengths: ${r.strengths.join('; ')}\nImprovements: ${r.improvements.join('; ')}\nMissing: ${r.missingPoints.join('; ')}`
    )
    .join('\n\n');

  const prompt = `
Generate a final post-interview assessment report based strictly on the candidate's actual evaluated responses below.

Role: ${params.jobRole}
Interview Type: ${params.interviewType}
Experience Level: ${params.experienceLevel}
Difficulty: ${params.difficulty}
Measured Scores: Overall ${overallScore}/100, Technical ${technicalScore}/100, Communication ${communicationScore}/100, Relevance ${relevanceScore}/100

Question-by-Question Evaluation Summary:
${transcript}

Instructions:
- Summarize overall performance objectively based only on the data above.
- Identify the strongest answers (reference question numbers and why) and weakest answers (reference question numbers and why).
- Provide concrete areas requiring improvement, personalized recommendations, and specific study topics.
- Keep each list item concise (under 350 characters).
`.trim();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a career coach and hiring committee lead synthesizing an objective post-interview evaluation report.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'Executive summary of the candidate performance across the interview.',
            },
            strongestAnswers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Up to 3 strongest answers with question numbers and reasons.',
            },
            weakestAnswers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Up to 3 weakest answers with question numbers and gaps.',
            },
            improvementAreas: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 6 key areas requiring targeted practice.',
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 6 actionable preparation recommendations.',
            },
            studyTopics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '4 to 8 concrete technical or behavioral study topics.',
            },
          },
          required: [
            'summary',
            'strongestAnswers',
            'weakestAnswers',
            'improvementAreas',
            'recommendations',
            'studyTopics',
          ],
        },
      },
    })
  );

  const raw = JSON.parse((response.text ?? '{}').trim()) as Partial<InterviewReport>;

  return {
    overallScore,
    technicalScore,
    communicationScore,
    relevanceScore,
    report: {
      summary: clampText(
        raw.summary,
        `Completed ${params.responses.length} questions for ${params.jobRole} with an overall score of ${overallScore}/100.`,
        2800
      ),
      strongestAnswers: sanitizeStringList(raw.strongestAnswers, 5),
      weakestAnswers: sanitizeStringList(raw.weakestAnswers, 5),
      improvementAreas: sanitizeStringList(raw.improvementAreas, 10),
      recommendations: sanitizeStringList(raw.recommendations, 10),
      studyTopics: sanitizeStringList(raw.studyTopics, 10),
    },
  };
}

export interface ImprovementPlanParams {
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
}

export interface GeneratedImprovementPlanData {
  strongSkills: string[];
  weakSkills: string[];
  frequentlyMissedConcepts: string[];
  recommendedTechnicalTopics: string[];
  communicationSuggestions: string[];
  recommendedPracticeQuestions: string[];
  nextPreparationPriorities: string[];
}

export async function generateImprovementPlan(
  params: ImprovementPlanParams
): Promise<GeneratedImprovementPlanData> {
  const ai = getGeminiClient();

  const historyDigest = params.interviews
    .map(
      (i, idx) =>
        `Session ${idx + 1}: ${i.jobRole} (${i.interviewType}, ${i.difficulty}) -> Overall ${i.overallScore}/100, Technical ${i.technicalScore}/100, Communication ${i.communicationScore}/100\nImprovement Areas: ${i.improvementAreas.join('; ')}\nStudy Topics: ${i.studyTopics.join('; ')}\nMissed Concepts: ${i.missedConcepts.join('; ')}`
    )
    .join('\n\n');

  const prompt = `
Create a personalized interview improvement plan strictly grounded in this user's actual completed interview history.

User Profile:
- Target/Current Role: ${params.professionalRole || 'Software Professional'}
- Experience Level: ${params.experienceLevel}
- Listed Skills: ${params.skills.length > 0 ? params.skills.join(', ') : 'Not specified'}

Completed Interview History (${params.interviews.length} sessions):
${historyDigest}

Instructions:
- Identify real strong skills and weak skills demonstrated across these sessions.
- Extract frequently missed concepts from the actual evaluation records.
- Recommend specific technical topics, communication habits, realistic practice questions, and prioritized next steps.
- Keep every list item concise (under 350 characters).
`.trim();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a senior career strategist synthesizing personalized interview coaching recommendations from real historical evaluation metrics.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            strongSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            weakSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            frequentlyMissedConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedTechnicalTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
            communicationSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedPracticeQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            nextPreparationPriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'strongSkills',
            'weakSkills',
            'frequentlyMissedConcepts',
            'recommendedTechnicalTopics',
            'communicationSuggestions',
            'recommendedPracticeQuestions',
            'nextPreparationPriorities',
          ],
        },
      },
    })
  );

  const raw = JSON.parse((response.text ?? '{}').trim()) as Partial<GeneratedImprovementPlanData>;

  return {
    strongSkills: sanitizeStringList(raw.strongSkills, 15),
    weakSkills: sanitizeStringList(raw.weakSkills, 15),
    frequentlyMissedConcepts: sanitizeStringList(raw.frequentlyMissedConcepts, 15),
    recommendedTechnicalTopics: sanitizeStringList(raw.recommendedTechnicalTopics, 15),
    communicationSuggestions: sanitizeStringList(raw.communicationSuggestions, 15),
    recommendedPracticeQuestions: sanitizeStringList(raw.recommendedPracticeQuestions, 15),
    nextPreparationPriorities: sanitizeStringList(raw.nextPreparationPriorities, 15),
  };
}
