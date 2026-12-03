import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PlayCircle } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { formatFirestoreDate, getUserInterviews } from '../services/firestoreService';
import type { Interview } from '../types/interview';

export function AnalyticsPage() {
  const { user } = useAuth();
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    setError('');

    getUserInterviews(user.uid, 100)
      .then((rows) => {
        if (!active) return;
        setInterviews(rows);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load analytics.');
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

  const metrics = useMemo(() => {
    if (completed.length === 0) return null;

    const total = completed.length;
    const avgScore = Math.round(
      completed.reduce((sum, i) => sum + i.overallScore, 0) / total
    );
    const bestScore = Math.max(...completed.map((i) => i.overallScore));

    // Recent improvement/decline: compare latest half vs earlier half (or latest vs previous)
    let trendDelta: number | null = null;
    if (completed.length >= 2) {
      const chronological = [...completed].reverse();
      const mid = Math.floor(chronological.length / 2);
      const earlier = chronological.slice(0, mid);
      const recent = chronological.slice(mid);
      const avgOf = (arr: Interview[]) =>
        arr.reduce((a, b) => a + b.overallScore, 0) / arr.length;
      trendDelta = Math.round(avgOf(recent) - avgOf(earlier));
    }

    const byType = (['technical', 'hr', 'mixed'] as const).map((type) => {
      const list = completed.filter((i) => i.interviewType === type);
      return {
        type: type === 'hr' ? 'HR' : type === 'technical' ? 'Technical' : 'Mixed',
        average:
          list.length > 0
            ? Math.round(list.reduce((a, b) => a + b.overallScore, 0) / list.length)
            : 0,
        count: list.length,
      };
    });

    const distribution = [
      { range: '0–49', count: completed.filter((i) => i.overallScore < 50).length },
      {
        range: '50–69',
        count: completed.filter((i) => i.overallScore >= 50 && i.overallScore < 70).length,
      },
      {
        range: '70–84',
        count: completed.filter((i) => i.overallScore >= 70 && i.overallScore < 85).length,
      },
      { range: '85–100', count: completed.filter((i) => i.overallScore >= 85).length },
    ];

    const timeline = [...completed].reverse().map((item, idx) => ({
      session: `#${idx + 1}`,
      date: formatFirestoreDate(item.startedAt),
      overall: item.overallScore,
      technical: item.technicalScore,
      communication: item.communicationScore,
      role: item.jobRole,
    }));

    return {
      total,
      avgScore,
      bestScore,
      trendDelta,
      byType,
      distribution,
      timeline,
    };
  }, [completed]);

  return (
    <AppLayout
      title="Performance Analytics"
      subtitle="Objective trends calculated strictly from your completed interview records."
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
          <div className="grid sm:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      ) : !metrics ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto mt-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-950">No analytics data yet</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Analytics charts appear automatically once you complete at least one mock interview
            session. We never display simulated or placeholder scores.
          </p>
          <div className="pt-2">
            <Link
              to="/interview/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Start Your First Interview</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Completed Interviews</p>
              <p className="mt-2 text-3xl font-bold text-slate-950 font-mono tabular-nums">
                {metrics.total}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Average Score</p>
              <p className="mt-2 text-3xl font-bold text-slate-950 font-mono tabular-nums">
                {metrics.avgScore}/100
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Best Score</p>
              <p className="mt-2 text-3xl font-bold text-indigo-700 font-mono tabular-nums">
                {metrics.bestScore}/100
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Recent Trend</p>
              <p
                className={`mt-2 text-3xl font-bold font-mono tabular-nums ${
                  metrics.trendDelta === null
                    ? 'text-slate-900'
                    : metrics.trendDelta >= 0
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                }`}
              >
                {metrics.trendDelta === null
                  ? '—'
                  : `${metrics.trendDelta >= 0 ? '+' : ''}${metrics.trendDelta} pts`}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {metrics.trendDelta === null
                  ? 'Needs 2+ sessions'
                  : 'Recent vs. earlier average'}
              </p>
            </div>
          </div>

          {/* Performance Over Time */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-950">Performance Over Time</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">
              Overall, Technical, and Communication scores across sessions
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics.timeline} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="session" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="overall"
                    name="Overall"
                    stroke="#4338ca"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="technical"
                    name="Technical"
                    stroke="#0f172a"
                    strokeWidth={1.75}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="communication"
                    name="Communication"
                    stroke="#16a34a"
                    strokeWidth={1.75}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Technical vs HR + Score Distribution */}
          <div className="grid lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-950">
                Technical vs. HR vs. Mixed Performance
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-5">
                Average score per interview category
              </p>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.byType}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="type" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip
                      formatter={(val, _name, item) => [
                        `${val}/100 (${(item.payload as { count: number }).count} sessions)`,
                        'Average',
                      ]}
                    />
                    <Bar dataKey="average" fill="#4338ca" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-950">Score Distribution</h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-5">
                Number of completed interviews in each score bracket
              </p>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.distribution}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="range" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip formatter={(val) => [`${val} sessions`, 'Count']} />
                    <Bar dataKey="count" fill="#0f172a" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
