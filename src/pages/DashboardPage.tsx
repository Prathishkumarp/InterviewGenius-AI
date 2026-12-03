import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, PlayCircle } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import {
  formatFirestoreDate,
  getImprovementPlan,
  getUserInterviews,
} from '../services/firestoreService';
import type { ImprovementPlan, Interview } from '../types/interview';

export function DashboardPage() {
  const { user, profile } = useAuth();
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [plan, setPlan] = useState<ImprovementPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([getUserInterviews(user.uid, 50), getImprovementPlan(user.uid)])
      .then(([interviewRows, planDoc]) => {
        if (!active) return;
        setInterviews(interviewRows);
        setPlan(planDoc);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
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
  const inProgress = useMemo(
    () => interviews.filter((i) => i.status === 'in_progress'),
    [interviews]
  );

  const stats = useMemo(() => {
    if (completed.length === 0) {
      return {
        totalCompleted: 0,
        averageScore: 0,
        bestScore: 0,
        technicalAvg: null as number | null,
        hrAvg: null as number | null,
        mixedAvg: null as number | null,
        technicalCount: 0,
        hrCount: 0,
        mixedCount: 0,
      };
    }

    const total = completed.length;
    const sum = completed.reduce((acc, i) => acc + i.overallScore, 0);
    const best = Math.max(...completed.map((i) => i.overallScore));

    const tech = completed.filter((i) => i.interviewType === 'technical');
    const hr = completed.filter((i) => i.interviewType === 'hr');
    const mixed = completed.filter((i) => i.interviewType === 'mixed');

    const avgOf = (list: Interview[]) =>
      list.length > 0
        ? Math.round(list.reduce((acc, x) => acc + x.overallScore, 0) / list.length)
        : null;

    return {
      totalCompleted: total,
      averageScore: Math.round(sum / total),
      bestScore: Math.round(best),
      technicalAvg: avgOf(tech),
      hrAvg: avgOf(hr),
      mixedAvg: avgOf(mixed),
      technicalCount: tech.length,
      hrCount: hr.length,
      mixedCount: mixed.length,
    };
  }, [completed]);

  const chartData = useMemo(() => {
    return [...completed]
      .reverse()
      .slice(-12)
      .map((item, idx) => ({
        session: `#${idx + 1}`,
        date: formatFirestoreDate(item.startedAt),
        score: item.overallScore,
        role: item.jobRole,
      }));
  }, [completed]);

  const improvementAreas = useMemo(() => {
    if (plan && plan.weakSkills.length > 0) {
      return plan.weakSkills.slice(0, 5);
    }
    const collected: string[] = [];
    for (const item of completed.slice(0, 3)) {
      if (item.report?.improvementAreas) {
        collected.push(...item.report.improvementAreas);
      }
    }
    return Array.from(new Set(collected)).slice(0, 5);
  }, [completed, plan]);

  const firstName =
    (profile?.name || user?.displayName || 'there').split(' ')[0];

  return (
    <AppLayout
      title={`Welcome back, ${firstName}`}
      subtitle="Track your interview readiness, recent sessions, and growth areas."
      actions={
        <Link
          to="/interview/new"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <PlayCircle className="w-4 h-4" />
          <span>Start Interview</span>
        </Link>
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
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
              />
            ))}
          </div>
          <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      ) : completed.length === 0 && inProgress.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6">
          <h2 className="text-xl font-semibold text-slate-950">
            Ready for your first mock interview?
          </h2>
          <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
            You have not completed any interview sessions yet. Configure a Technical, HR, or Mixed
            interview tailored to your target role to begin generating real performance metrics and
            personalized improvement recommendations.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/interview/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Start Your First Interview</span>
            </Link>
            <Link
              to="/profile"
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
            >
              Complete Your Profile
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {inProgress.length > 0 && (
            <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-950">
                  Unfinished interview session: {inProgress[0].jobRole}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  {inProgress[0].completedQuestions} of {inProgress[0].questionCount} questions
                  answered · {inProgress[0].interviewType.toUpperCase()} ·{' '}
                  {inProgress[0].difficulty}
                </p>
              </div>
              <Link
                to={`/interview/${inProgress[0].interviewId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Resume Session</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {/* Primary KPI Row */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Interviews Completed</p>
              <p className="mt-2 text-3xl font-bold text-slate-950 font-mono tabular-nums">
                {stats.totalCompleted}
              </p>
              <p className="mt-1 text-xs text-slate-500">Recorded in your history</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Average Score</p>
              <p className="mt-2 text-3xl font-bold text-slate-950 font-mono tabular-nums">
                {stats.totalCompleted > 0 ? `${stats.averageScore}/100` : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Across completed sessions</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Best Interview Score</p>
              <p className="mt-2 text-3xl font-bold text-indigo-700 font-mono tabular-nums">
                {stats.totalCompleted > 0 ? `${stats.bestScore}/100` : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Personal highest session score</p>
            </div>
          </div>

          {/* Chart + Category Breakdown */}
          <div className="grid lg:grid-cols-12 gap-6">
            <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="text-base font-semibold text-slate-950">
                    Interview Performance Trend
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Overall scores from your completed sessions
                  </p>
                </div>
                <Link
                  to="/analytics"
                  className="text-xs font-medium text-indigo-700 hover:text-indigo-800 whitespace-nowrap"
                >
                  Full analytics
                </Link>
              </div>

              {chartData.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Complete an interview to see your performance chart.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="session" tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <Tooltip
                        formatter={(value) => [`${value}/100`, 'Score']}
                        labelFormatter={(label, payload) => {
                          const row = payload?.[0]?.payload as
                            | { role?: string; date?: string }
                            | undefined;
                          return row ? `${label} · ${row.role} (${row.date})` : String(label);
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#4338ca"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#4338ca' }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-950">Technical vs. HR Split</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Average scores by interview format
                </p>

                <div className="mt-5 space-y-4">
                  <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-800">Technical</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {stats.technicalCount} completed
                      </p>
                    </div>
                    <span className="font-mono text-base font-semibold text-slate-950 tabular-nums">
                      {stats.technicalAvg !== null ? `${stats.technicalAvg}/100` : '—'}
                    </span>
                  </div>

                  <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-800">HR Behavioral</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {stats.hrCount} completed
                      </p>
                    </div>
                    <span className="font-mono text-base font-semibold text-slate-950 tabular-nums">
                      {stats.hrAvg !== null ? `${stats.hrAvg}/100` : '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-800">Mixed</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {stats.mixedCount} completed
                      </p>
                    </div>
                    <span className="font-mono text-base font-semibold text-slate-950 tabular-nums">
                      {stats.mixedAvg !== null ? `${stats.mixedAvg}/100` : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <Link
                to="/interview/new"
                className="mt-6 w-full py-2.5 px-4 text-center text-sm font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
              >
                Configure New Session
              </Link>
            </section>
          </div>

          {/* Recent Activity + Improvement Areas */}
          <div className="grid lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-950">Recent Interview Activity</h2>
                <Link
                  to="/history"
                  className="text-xs font-medium text-indigo-700 hover:text-indigo-800"
                >
                  View all
                </Link>
              </div>

              <div className="divide-y divide-slate-100">
                {interviews.slice(0, 5).map((item) => (
                  <div
                    key={item.interviewId}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.jobRole}</p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {formatFirestoreDate(item.startedAt)} · {item.interviewType.toUpperCase()} ·{' '}
                        {item.difficulty} · {item.completedQuestions}/{item.questionCount} questions
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {item.status === 'completed' ? `${item.overallScore}/100` : item.status}
                      </span>
                      <Link
                        to={
                          item.status === 'in_progress'
                            ? `/interview/${item.interviewId}`
                            : `/results/${item.interviewId}`
                        }
                        className="text-xs font-medium text-indigo-700 hover:text-indigo-800 whitespace-nowrap"
                      >
                        {item.status === 'in_progress' ? 'Resume' : 'Report'}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold text-slate-950">
                    Current Improvement Areas
                  </h2>
                  <Link
                    to="/improvement-plan"
                    className="text-xs font-medium text-indigo-700 hover:text-indigo-800"
                  >
                    Open plan
                  </Link>
                </div>

                {improvementAreas.length === 0 ? (
                  <p className="text-sm text-slate-500 leading-relaxed">
                    Complete at least one interview and generate your Improvement Plan to highlight
                    recurring skill gaps and study priorities.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-sm text-slate-700">
                    {improvementAreas.map((area, index) => (
                      <li
                        key={`${area}-${index}`}
                        className="pb-2.5 border-b border-slate-100 last:border-0"
                      >
                        {area}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Link
                to="/improvement-plan"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:text-indigo-800"
              >
                <span>View personalized improvement plan</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </section>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
