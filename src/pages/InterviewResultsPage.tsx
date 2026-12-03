import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown, Download, PlayCircle } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  formatFirestoreDate,
  getInterviewById,
  getInterviewResponses,
} from '../services/firestoreService';
import { exportInterviewReportPdf } from '../utils/pdfReport';
import type { Interview, InterviewResponse } from '../types/interview';

export function InterviewResultsPage() {
  const { interviewId } = useParams<{ interviewId: string }>();
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [interview, setInterview] = useState<Interview | null>(null);
  const [responses, setResponses] = useState<InterviewResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !interviewId) return;
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      getInterviewById(interviewId),
      getInterviewResponses(interviewId, user.uid),
    ])
      .then(([docData, respList]) => {
        if (!active) return;
        if (!docData) {
          setError('Interview report not found.');
          return;
        }
        setInterview(docData);
        setResponses(respList);
        if (respList.length > 0) {
          setOpenQuestionId(respList[0].responseId);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load interview report.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, interviewId]);

  const handleDownloadPdf = () => {
    if (!interview) return;
    try {
      const candidateName = profile?.name || user?.displayName || user?.email || 'Candidate';
      exportInterviewReportPdf(interview, responses, candidateName);
      showToast('PDF report downloaded.', 'success');
    } catch {
      showToast('Unable to generate PDF file.', 'error');
    }
  };

  const chartData = responses.map((r) => ({
    label: `Q${r.questionNumber}`,
    score: r.score,
    technical: r.technicalScore,
    communication: r.communicationScore,
  }));

  return (
    <AppLayout
      title={interview ? `${interview.jobRole} Report` : 'Interview Report'}
      subtitle={
        interview
          ? `${formatFirestoreDate(interview.startedAt)} · ${interview.interviewType.toUpperCase()} · ${interview.difficulty}`
          : undefined
      }
      actions={
        interview && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>
            <Link
              to="/interview/new"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <PlayCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Practice Again</span>
            </Link>
          </div>
        )
      }
    >
      {loading ? (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      ) : error || !interview ? (
        <div className="bg-white border border-red-200 rounded-xl p-8 text-center space-y-4">
          <p className="text-sm text-red-700">{error || 'Interview report not found.'}</p>
          <Link
            to="/history"
            className="inline-block px-4 py-2 text-sm font-medium text-white bg-indigo-700 rounded-lg"
          >
            Go to Interview History
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Score Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Overall Score</p>
              <p className="mt-2 text-3xl font-bold text-indigo-700 font-mono tabular-nums">
                {interview.overallScore}/100
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Technical Knowledge</p>
              <p className="mt-2 text-3xl font-bold text-slate-950 font-mono tabular-nums">
                {interview.technicalScore}/100
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Communication</p>
              <p className="mt-2 text-3xl font-bold text-slate-950 font-mono tabular-nums">
                {interview.communicationScore}/100
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Answer Relevance</p>
              <p className="mt-2 text-3xl font-bold text-slate-950 font-mono tabular-nums">
                {interview.relevanceScore}/100
              </p>
            </div>
          </div>

          {/* Summary & Per-Question Chart */}
          <div className="grid lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h2 className="text-base font-semibold text-slate-950">Executive Summary</h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {interview.report?.summary || 'No summary generated for this session.'}
              </p>
              <p className="text-xs text-slate-500 pt-2 tabular-nums">
                Completed {interview.completedQuestions} of {interview.questionCount} questions ·
                Experience level: {interview.experienceLevel}
              </p>
            </section>

            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-950 mb-4">
                Individual Question Scores
              </h2>
              {chartData.length === 0 ? (
                <p className="text-sm text-slate-500">No evaluated questions recorded.</p>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <Tooltip />
                      <Bar dataKey="score" name="Overall" fill="#4338ca" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          {/* Detailed Insights */}
          {interview.report && (
            <div className="grid md:grid-cols-2 gap-6">
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950 mb-2">Strongest Answers</h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                    {interview.report.strongestAnswers.length > 0 ? (
                      interview.report.strongestAnswers.map((item, i) => <li key={i}>{item}</li>)
                    ) : (
                      <li>No highlights recorded.</li>
                    )}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-950 mb-2">Weakest Answers</h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                    {interview.report.weakestAnswers.length > 0 ? (
                      interview.report.weakestAnswers.map((item, i) => <li key={i}>{item}</li>)
                    ) : (
                      <li>None identified.</li>
                    )}
                  </ul>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950 mb-2">
                    Areas Requiring Improvement
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                    {interview.report.improvementAreas.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-950 mb-2">
                    Personalized Recommendations
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-4">
                    {interview.report.recommendations.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-950 mb-2">
                    Suggested Topics to Study Next
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {interview.report.studyTopics.join(' · ') || '—'}
                  </p>
                </div>
              </section>
            </div>
          )}

          {/* Question-by-Question Transcript & Feedback */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-950">
                Question-by-Question Review
              </h2>
            </div>

            {responses.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No responses recorded for this session.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {responses.map((r) => {
                  const isOpen = openQuestionId === r.responseId;
                  return (
                    <div key={r.responseId}>
                      <button
                        type="button"
                        onClick={() => setOpenQuestionId(isOpen ? null : r.responseId)}
                        className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-500 tabular-nums">
                            Question {r.questionNumber} · {r.questionCategory} · Input:{' '}
                            {r.inputMode}
                          </p>
                          <p className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                            {r.question}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-sm font-semibold text-indigo-700 tabular-nums">
                            {r.score}/100
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-500 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-6 pb-6 pt-2 space-y-5 bg-slate-50/50 border-t border-slate-100 text-sm">
                          <div>
                            <p className="text-xs font-semibold text-slate-500 mb-1">Question</p>
                            <p className="text-slate-900 font-medium leading-relaxed">
                              {r.question}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-semibold text-slate-500 mb-1">Your Answer</p>
                            <p className="text-slate-700 leading-relaxed whitespace-pre-line bg-white border border-slate-200 rounded-lg p-3.5">
                              {r.answer}
                            </p>
                          </div>

                          <div className="grid sm:grid-cols-3 gap-4">
                            <div>
                              <p className="font-semibold text-slate-900 mb-1.5">Strengths</p>
                              <ul className="space-y-1 text-slate-700 list-disc pl-4">
                                {r.strengths.map((s, i) => (
                                  <li key={i}>{s}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900 mb-1.5">Improvements</p>
                              <ul className="space-y-1 text-slate-700 list-disc pl-4">
                                {r.improvements.map((s, i) => (
                                  <li key={i}>{s}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900 mb-1.5">Missing Points</p>
                              <ul className="space-y-1 text-slate-700 list-disc pl-4">
                                {r.missingPoints.map((s, i) => (
                                  <li key={i}>{s}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div className="p-4 rounded-lg bg-white border border-slate-200 space-y-1.5">
                            <p className="font-semibold text-slate-900">Suggested Answer</p>
                            <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                              {r.suggestedAnswer}
                            </p>
                          </div>

                          <div>
                            <p className="font-semibold text-slate-900">Practical Advice</p>
                            <p className="text-slate-600 mt-0.5 leading-relaxed">
                              {r.practicalAdvice}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </AppLayout>
  );
}
