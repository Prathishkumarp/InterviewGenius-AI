import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, PlayCircle, RefreshCw } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { requestImprovementPlan } from '../services/apiClient';
import {
  formatFirestoreDate,
  getImprovementPlan,
  getInterviewResponses,
  getUserInterviews,
  saveImprovementPlan,
} from '../services/firestoreService';
import type { ImprovementPlan, Interview } from '../types/interview';

export function ImprovementPlanPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [plan, setPlan] = useState<ImprovementPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([getUserInterviews(user.uid, 30), getImprovementPlan(user.uid)])
      .then(([rows, savedPlan]) => {
        if (!active) return;
        setInterviews(rows);
        setPlan(savedPlan);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load improvement plan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const completed = useMemo(
    () => interviews.filter((i) => i.status === 'completed'),
    [interviews]
  );

  const measuredSummary = useMemo(() => {
    if (completed.length === 0) return null;
    const n = completed.length;
    const avg = (vals: number[]) => Math.round(vals.reduce((a, b) => a + b, 0) / n);
    return {
      count: n,
      overallAvg: avg(completed.map((i) => i.overallScore)),
      technicalAvg: avg(completed.map((i) => i.technicalScore)),
      communicationAvg: avg(completed.map((i) => i.communicationScore)),
    };
  }, [completed]);

  const handleGenerateOrRefresh = async () => {
    if (!user || completed.length === 0) return;
    setGenerating(true);
    setError('');

    try {
      const recentCompleted = completed.slice(0, 10);
      const responsesByInterview = await Promise.all(
        recentCompleted.map((item) => getInterviewResponses(item.interviewId, user.uid))
      );

      const payloadInterviews = recentCompleted.map((item, idx) => {
        const resps = responsesByInterview[idx] || [];
        const missedConcepts = resps.flatMap((r) => r.missingPoints).slice(0, 25);
        return {
          jobRole: item.jobRole,
          interviewType: item.interviewType,
          difficulty: item.difficulty,
          overallScore: item.overallScore,
          technicalScore: item.technicalScore,
          communicationScore: item.communicationScore,
          improvementAreas: item.report?.improvementAreas || [],
          studyTopics: item.report?.studyTopics || [],
          missedConcepts,
        };
      });

      const generated = await requestImprovementPlan({
        professionalRole: profile?.professionalRole || recentCompleted[0].jobRole,
        experienceLevel: profile?.experienceLevel || recentCompleted[0].experienceLevel,
        skills: profile?.skills || [],
        interviews: payloadInterviews,
      });

      const saved = await saveImprovementPlan(user.uid, completed.length, generated);
      setPlan(saved);
      showToast('Improvement plan updated from your interview history.', 'success');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to generate improvement plan.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <AppLayout
      title="Personalized Improvement Plan"
      subtitle="Targeted preparation priorities synthesized from your completed interview evaluations."
      actions={
        completed.length > 0 && (
          <button
            type="button"
            onClick={handleGenerateOrRefresh}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating Plan...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>{plan ? 'Refresh Plan' : 'Generate Plan'}</span>
              </>
            )}
          </button>
        )
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : completed.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto mt-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-950">
            Complete an interview to unlock your plan
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your improvement plan analyzes real strengths, missed concepts, and score patterns from
            completed interviews. Complete at least one session first.
          </p>
          <div className="pt-2">
            <Link
              to="/interview/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Start Interview</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Objectively Measured Statistics */}
          {measuredSummary && (
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-sm font-semibold text-slate-950">
                  Measured Performance Baseline (From Stored Records)
                </h2>
                <span className="text-xs text-slate-500 tabular-nums">
                  {measuredSummary.count} completed interviews
                </span>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">Overall Average</p>
                  <p className="mt-1 text-2xl font-bold text-slate-950 font-mono tabular-nums">
                    {measuredSummary.overallAvg}/100
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">Technical Average</p>
                  <p className="mt-1 text-2xl font-bold text-slate-950 font-mono tabular-nums">
                    {measuredSummary.technicalAvg}/100
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">Communication Average</p>
                  <p className="mt-1 text-2xl font-bold text-slate-950 font-mono tabular-nums">
                    {measuredSummary.communicationAvg}/100
                  </p>
                </div>
              </div>
            </section>
          )}

          {!plan ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <h2 className="text-base font-semibold text-slate-950">
                Ready to generate your AI coaching plan
              </h2>
              <p className="text-sm text-slate-600 max-w-lg mx-auto">
                Click the button below to synthesize your {completed.length} completed interview
                {completed.length === 1 ? '' : 's'} into prioritized study topics and practice
                questions.
              </p>
              <button
                type="button"
                onClick={handleGenerateOrRefresh}
                disabled={generating}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg disabled:opacity-60"
              >
                {generating ? 'Generating...' : 'Generate Improvement Plan'}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  AI-Generated Recommendations · Last updated {formatFirestoreDate(plan.updatedAt)} ·
                  Based on {plan.basedOnInterviewCount} interview
                  {plan.basedOnInterviewCount === 1 ? '' : 's'}
                </span>
                {completed.length > plan.basedOnInterviewCount && (
                  <span className="font-medium text-indigo-700">
                    New interviews completed since last refresh—click Refresh Plan to update.
                  </span>
                )}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-950">Strong Skills</h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                    {plan.strongSkills.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </section>

                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-950">Weak Skills</h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                    {plan.weakSkills.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </section>

                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-950">
                    Frequently Missed Concepts
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                    {plan.frequentlyMissedConcepts.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </section>

                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-950">
                    Recommended Technical Topics
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                    {plan.recommendedTechnicalTopics.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </section>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-950">
                    Communication Improvement Suggestions
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                    {plan.communicationSuggestions.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </section>

                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-950">
                    Next Preparation Priorities
                  </h3>
                  <ol className="space-y-1.5 text-sm text-slate-700 list-decimal pl-4">
                    {plan.nextPreparationPriorities.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ol>
                </section>
              </div>

              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-sm font-semibold text-slate-950">
                    Recommended Practice Questions
                  </h3>
                  <Link
                    to="/interview/new"
                    className="text-xs font-semibold text-indigo-700 hover:text-indigo-800 whitespace-nowrap"
                  >
                    Start practice session
                  </Link>
                </div>
                <ul className="space-y-2 text-sm text-slate-700 divide-y divide-slate-100">
                  {plan.recommendedPracticeQuestions.map((q, i) => (
                    <li key={i} className="pt-2 first:pt-0">
                      {q}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
