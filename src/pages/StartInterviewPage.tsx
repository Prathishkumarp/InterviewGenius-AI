import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { requestNextQuestion } from '../services/apiClient';
import { createInterviewSession } from '../services/firestoreService';
import type {
  ExperienceLevel,
  InterviewConfigInput,
  InterviewDifficulty,
  InterviewType,
} from '../types/interview';

const PRESET_ROLES = [
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Python Developer',
  'Java Developer',
  'Data Analyst',
  'Software Engineer',
  'Custom Job Role',
];

export function StartInterviewPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [interviewType, setInterviewType] = useState<InterviewType>('technical');
  const [selectedRole, setSelectedRole] = useState<string>(
    profile?.professionalRole && PRESET_ROLES.includes(profile.professionalRole)
      ? profile.professionalRole
      : 'Software Engineer'
  );
  const [customRole, setCustomRole] = useState<string>(
    profile?.professionalRole && !PRESET_ROLES.includes(profile.professionalRole)
      ? profile.professionalRole
      : ''
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile?.experienceLevel || 'fresher'
  );
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>('medium');
  const [questionCount, setQuestionCount] = useState<5 | 10 | 15>(5);
  const [durationMinutes, setDurationMinutes] = useState<10 | 20 | 30>(20);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  const resolvedJobRole =
    selectedRole === 'Custom Job Role' ? customRole.trim() : selectedRole;

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user) {
      setError('You must be signed in to start an interview.');
      return;
    }

    if (!resolvedJobRole || resolvedJobRole.length < 2) {
      setError('Please enter a valid target job role (at least 2 characters).');
      return;
    }

    const config: InterviewConfigInput = {
      interviewType,
      jobRole: resolvedJobRole,
      experienceLevel,
      difficulty,
      questionCount,
      durationMinutes,
    };

    setStarting(true);
    try {
      const firstQ = await requestNextQuestion({
        jobRole: config.jobRole,
        interviewType: config.interviewType,
        experienceLevel: config.experienceLevel,
        difficulty: config.difficulty,
        questionNumber: 1,
        totalQuestions: config.questionCount,
        userSkills: profile?.skills || [],
        previousQA: [],
      });

      const created = await createInterviewSession(
        user.uid,
        config,
        firstQ.question,
        firstQ.category
      );

      showToast('Interview session started.', 'success');
      navigate(`/interview/${created.interviewId}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to start the interview session.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setStarting(false);
    }
  };

  return (
    <AppLayout
      title="Configure Mock Interview"
      subtitle="Tailor the role, difficulty, format, and duration for your AI interview session."
    >
      <form onSubmit={handleStart} className="max-w-3xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-8">
        {error && (
          <div
            role="alert"
            className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {/* Interview Type */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-3">
            A. Interview Type
          </label>
          <div className="grid sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: 'technical',
                  title: 'Technical Interview',
                  desc: 'Concepts, problem-solving, architecture, and trade-offs.',
                },
                {
                  id: 'hr',
                  title: 'HR Interview',
                  desc: 'Behavioral STAR questions, teamwork, and communication.',
                },
                {
                  id: 'mixed',
                  title: 'Mixed Interview',
                  desc: 'Balanced alternating technical and behavioral rounds.',
                },
              ] as const
            ).map((opt) => {
              const selected = interviewType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setInterviewType(opt.id)}
                  className={`p-4 text-left rounded-xl border transition-colors ${
                    selected
                      ? 'border-indigo-600 bg-gradient-to-br from-indigo-50 to-violet-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-950">{opt.title}</p>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Job Role */}
        <div className="space-y-3">
          <label htmlFor="job-role" className="block text-sm font-semibold text-slate-900">
            B. Target Job Role
          </label>
          <select
            id="job-role"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
          >
            {PRESET_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>

          {selectedRole === 'Custom Job Role' && (
            <div>
              <label htmlFor="custom-role" className="block text-xs font-medium text-slate-600 mb-1.5">
                Enter custom job title
              </label>
              <input
                id="custom-role"
                type="text"
                required
                maxLength={120}
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                placeholder="e.g. Cloud Security Engineer, iOS Developer, ML Engineer"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          )}
        </div>

        {/* Experience Level & Difficulty */}
        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <label htmlFor="exp-level" className="block text-sm font-semibold text-slate-900 mb-2">
              C. Experience Level
            </label>
            <select
              id="exp-level"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
            >
              <option value="fresher">Fresher</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="experienced">Experienced</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              D. Interview Difficulty
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={`py-2.5 px-3 text-sm font-medium rounded-lg border capitalize transition-colors ${
                    difficulty === lvl
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Questions & Duration */}
        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              E. Number of Questions
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([5, 10, 15] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setQuestionCount(count)}
                  className={`py-2.5 px-3 text-sm font-medium rounded-lg border tabular-nums transition-colors ${
                    questionCount === count
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {count} questions
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              F. Interview Duration
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([10, 20, 30] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDurationMinutes(mins)}
                  className={`py-2.5 px-3 text-sm font-medium rounded-lg border tabular-nums transition-colors ${
                    durationMinutes === mins
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Session summary: {resolvedJobRole || 'Role required'} · {interviewType} · {difficulty} ·{' '}
            {questionCount} questions ({durationMinutes} min)
          </p>
          <button
            type="submit"
            disabled={starting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {starting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Preparing First Question...</span>
              </>
            ) : (
              <>
                <span>Start Interview</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </AppLayout>
  );
}
