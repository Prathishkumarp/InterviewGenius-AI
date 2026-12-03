import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useVoiceInterview } from '../hooks/useVoiceInterview';
import {
  requestAnswerEvaluation,
  requestFinalReport,
  requestNextQuestion,
} from '../services/apiClient';
import {
  completeInterviewSession,
  getInterviewById,
  getInterviewResponses,
  saveInterviewResponse,
  updateInterviewProgress,
} from '../services/firestoreService';
import type { Interview, InterviewResponse } from '../types/interview';

function computeAverages(responses: InterviewResponse[]) {
  const n = Math.max(1, responses.length);
  const avg = (vals: number[]) => Math.round(vals.reduce((a, b) => a + b, 0) / n);
  return {
    overallScore: avg(responses.map((r) => r.score)),
    technicalScore: avg(responses.map((r) => r.technicalScore)),
    communicationScore: avg(responses.map((r) => r.communicationScore)),
    relevanceScore: avg(responses.map((r) => r.relevanceScore)),
  };
}

export function ActiveInterviewPage() {
  const { interviewId } = useParams<{ interviewId: string }>();
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [interview, setInterview] = useState<Interview | null>(null);
  const [responses, setResponses] = useState<InterviewResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [answerText, setAnswerText] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [currentEvaluation, setCurrentEvaluation] = useState<InterviewResponse | null>(null);
  const [advancingNext, setAdvancingNext] = useState(false);
  const [nextError, setNextError] = useState('');

  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const [endingEarly, setEndingEarly] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const appendTranscript = useCallback((chunk: string) => {
    setAnswerText((prev) => {
      const trimmed = prev.trimEnd();
      return trimmed ? `${trimmed} ${chunk}` : chunk;
    });
  }, []);

  const voice = useVoiceInterview(appendTranscript);

  useEffect(() => {
    if (!user || !interviewId) return;
    let active = true;
    setLoading(true);
    setLoadError('');

    Promise.all([
      getInterviewById(interviewId),
      getInterviewResponses(interviewId, user.uid),
    ])
      .then(([docData, existingResponses]) => {
        if (!active) return;
        if (!docData) {
          setLoadError('Interview session not found.');
          return;
        }
        if (docData.status !== 'in_progress') {
          navigate(`/results/${interviewId}`, { replace: true });
          return;
        }
        setInterview(docData);
        setResponses(existingResponses);
        setRemainingSeconds(docData.durationMinutes * 60);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load interview session.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, interviewId, navigate]);

  useEffect(() => {
    if (remainingSeconds === null || remainingSeconds <= 0) return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [remainingSeconds]);

  const formatTimer = (secs: number | null) => {
    if (secs === null) return '--:--';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSubmitAnswer = async () => {
    if (!user || !interview || !interviewId) return;
    if (submittingAnswer || currentEvaluation) return;

    const fullDraft = voice.interimTranscript
      ? `${answerText.trim()} ${voice.interimTranscript.trim()}`.trim()
      : answerText.trim();

    if (voice.isRecording) {
      voice.stopRecording();
    }

    if (!fullDraft) {
      setSubmitError('Please enter or speak your answer before submitting.');
      return;
    }
    if (fullDraft.length > 8000) {
      setSubmitError('Please keep your answer under 8,000 characters.');
      return;
    }

    setSubmitError('');
    setSubmittingAnswer(true);

    try {
      const currentQuestion = interview.currentQuestion || '';
      const currentCategory = interview.currentQuestionCategory || 'General';
      const questionNumber = responses.length + 1;

      const evaluation = await requestAnswerEvaluation({
        jobRole: interview.jobRole,
        interviewType: interview.interviewType,
        experienceLevel: interview.experienceLevel,
        difficulty: interview.difficulty,
        question: currentQuestion,
        questionCategory: currentCategory,
        answer: fullDraft,
      });

      const savedResponse = await saveInterviewResponse({
        interviewId,
        userId: user.uid,
        questionNumber,
        question: currentQuestion,
        answer: fullDraft,
        questionCategory: currentCategory,
        inputMode: voice.usedVoiceInAnswer ? 'voice' : 'text',
        evaluation,
      });

      const updatedResponses = [...responses, savedResponse];
      const avgs = computeAverages(updatedResponses);

      await updateInterviewProgress(interviewId, {
        completedQuestions: updatedResponses.length,
        overallScore: avgs.overallScore,
        technicalScore: avgs.technicalScore,
        communicationScore: avgs.communicationScore,
        relevanceScore: avgs.relevanceScore,
        currentQuestion,
        currentQuestionCategory: currentCategory,
      });

      setResponses(updatedResponses);
      setInterview((prev) =>
        prev
          ? {
              ...prev,
              completedQuestions: updatedResponses.length,
              ...avgs,
            }
          : prev
      );
      setCurrentEvaluation(savedResponse);
      setAnswerText(fullDraft);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to evaluate your answer. Your response has not been lost.';
      setSubmitError(message);
      showToast(message, 'error');
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const finalizeAndGoToReport = async (
    currentInterview: Interview,
    allResponses: InterviewResponse[]
  ) => {
    const generated = await requestFinalReport({
      jobRole: currentInterview.jobRole,
      interviewType: currentInterview.interviewType,
      experienceLevel: currentInterview.experienceLevel,
      difficulty: currentInterview.difficulty,
      responses: allResponses.map((r) => ({
        questionNumber: r.questionNumber,
        question: r.question,
        questionCategory: r.questionCategory,
        answer: r.answer,
        score: r.score,
        technicalScore: r.technicalScore,
        communicationScore: r.communicationScore,
        relevanceScore: r.relevanceScore,
        strengths: r.strengths,
        improvements: r.improvements,
        missingPoints: r.missingPoints,
      })),
    });

    await completeInterviewSession(currentInterview.interviewId, {
      status: 'completed',
      completedQuestions: allResponses.length,
      overallScore: generated.overallScore,
      technicalScore: generated.technicalScore,
      communicationScore: generated.communicationScore,
      relevanceScore: generated.relevanceScore,
      report: generated.report,
    });

    showToast('Interview completed! Your report is ready.', 'success');
    navigate(`/results/${currentInterview.interviewId}`, { replace: true });
  };

  const handleNextOrFinish = async () => {
    if (!interview || !interviewId) return;
    setNextError('');
    setAdvancingNext(true);
    voice.resetVoiceState();

    try {
      if (responses.length >= interview.questionCount) {
        await finalizeAndGoToReport(interview, responses);
        return;
      }

      const nextQ = await requestNextQuestion({
        jobRole: interview.jobRole,
        interviewType: interview.interviewType,
        experienceLevel: interview.experienceLevel,
        difficulty: interview.difficulty,
        questionNumber: responses.length + 1,
        totalQuestions: interview.questionCount,
        userSkills: profile?.skills || [],
        previousQA: responses.map((r) => ({
          question: r.question,
          answer: r.answer,
          category: r.questionCategory,
          score: r.score,
        })),
      });

      const avgs = computeAverages(responses);
      await updateInterviewProgress(interviewId, {
        completedQuestions: responses.length,
        overallScore: avgs.overallScore,
        technicalScore: avgs.technicalScore,
        communicationScore: avgs.communicationScore,
        relevanceScore: avgs.relevanceScore,
        currentQuestion: nextQ.question,
        currentQuestionCategory: nextQ.category,
      });

      setInterview((prev) =>
        prev
          ? {
              ...prev,
              currentQuestion: nextQ.question,
              currentQuestionCategory: nextQ.category,
            }
          : prev
      );
      setCurrentEvaluation(null);
      setAnswerText('');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to advance to the next step.';
      setNextError(message);
      showToast(message, 'error');
    } finally {
      setAdvancingNext(false);
    }
  };

  const handleConfirmEndEarly = async () => {
    if (!interview) return;
    setEndingEarly(true);
    voice.resetVoiceState();

    try {
      if (responses.length === 0) {
        await completeInterviewSession(interview.interviewId, {
          status: 'abandoned',
          completedQuestions: 0,
          overallScore: 0,
          technicalScore: 0,
          communicationScore: 0,
          relevanceScore: 0,
          report: {
            summary: 'Session ended before submitting any answers.',
            strongestAnswers: [],
            weakestAnswers: [],
            improvementAreas: [],
            recommendations: [],
            studyTopics: [],
          },
        });
        showToast('Interview ended.', 'info');
        navigate('/dashboard', { replace: true });
      } else {
        await finalizeAndGoToReport(interview, responses);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to finalize the session.',
        'error'
      );
      setEndingEarly(false);
      setEndDialogOpen(false);
    }
  };

  const displayQuestionNumber = currentEvaluation
    ? responses.length
    : Math.min(responses.length + 1, interview?.questionCount ?? 1);

  return (
    <AppLayout
      title={interview ? `${interview.jobRole} Interview` : 'Mock Interview'}
      subtitle={
        interview
          ? `${interview.interviewType.toUpperCase()} · ${interview.difficulty} · ${interview.experienceLevel}`
          : undefined
      }
      actions={
        interview && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-mono font-medium text-slate-800 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>{formatTimer(remainingSeconds)}</span>
            </div>
            <button
              type="button"
              onClick={() => setEndDialogOpen(true)}
              className="px-3.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap"
            >
              End Interview
            </button>
          </div>
        )
      }
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Loading interview session...
        </div>
      ) : loadError || !interview ? (
        <div className="bg-white border border-red-200 rounded-xl p-8 text-center space-y-4">
          <p className="text-sm text-red-700">{loadError || 'Interview not found.'}</p>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-700 rounded-lg"
          >
            Back to Dashboard
          </button>
        </div>
      ) : (
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Progress Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-2">
              <span className="tabular-nums">
                Question {displayQuestionNumber} of {interview.questionCount}
              </span>
              <span>{interview.currentQuestionCategory || 'Interview Question'}</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-700 transition-all duration-300"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((responses.length / interview.questionCount) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* Question Card */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-indigo-700">
                Interviewer · Question {displayQuestionNumber}
              </span>

              {voice.isSynthesisSupported && interview.currentQuestion && (
                <button
                  type="button"
                  onClick={() =>
                    voice.isSpeaking
                      ? voice.stopSpeaking()
                      : voice.speakQuestion(interview.currentQuestion || '')
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  {voice.isSpeaking ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-indigo-700" />
                      <span>Stop Audio</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-indigo-700" />
                      <span>Listen to Question</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-semibold text-slate-950 leading-relaxed">
              {interview.currentQuestion}
            </h2>
          </section>

          {/* Answer Input or Evaluation */}
          {!currentEvaluation ? (
            <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Your Response</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {voice.isRecognitionSupported
                      ? 'Speak your answer using the microphone or type directly. You can edit the transcript before submitting.'
                      : 'Speech recognition is unavailable in this browser. Type your complete response below.'}
                  </p>
                </div>

                {voice.isRecognitionSupported && (
                  <div className="flex items-center gap-2">
                    {voice.isRecording ? (
                      <button
                        type="button"
                        onClick={voice.stopRecording}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop Recording</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={voice.startRecording}
                        disabled={submittingAnswer}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>Record Answer</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {voice.isRecording && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-red-800">
                    <Mic className="w-4 h-4 shrink-0" />
                    <span>Listening... speak clearly into your microphone.</span>
                  </div>
                  {voice.interimTranscript && (
                    <span className="text-xs text-red-700 italic truncate max-w-xs">
                      {voice.interimTranscript}
                    </span>
                  )}
                </div>
              )}

              {voice.voiceError && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                  <MicOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>{voice.voiceError}</span>
                </div>
              )}

              <div>
                <textarea
                  rows={7}
                  value={
                    voice.interimTranscript
                      ? `${answerText}${answerText ? ' ' : ''}${voice.interimTranscript}`
                      : answerText
                  }
                  onChange={(e) => setAnswerText(e.target.value)}
                  disabled={submittingAnswer}
                  maxLength={8000}
                  placeholder="Write or dictate your interview answer here..."
                  className="w-full p-4 text-sm text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 leading-relaxed resize-y"
                />
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400 tabular-nums">
                  <span>{answerText.length} / 8000 characters</span>
                  {answerText && !submittingAnswer && (
                    <button
                      type="button"
                      onClick={() => setAnswerText('')}
                      className="text-slate-500 hover:text-slate-800"
                    >
                      Clear text
                    </button>
                  )}
                </div>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between gap-3"
                >
                  <span>{submitError}</span>
                  <button
                    type="button"
                    onClick={handleSubmitAnswer}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-200 rounded-md hover:bg-red-50 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSubmitAnswer}
                  disabled={submittingAnswer}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  {submittingAnswer ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Evaluating Answer...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit Answer</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </section>
          ) : (
            <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium text-slate-500">AI Answer Evaluation</p>
                  <h3 className="text-lg font-semibold text-slate-950 mt-0.5">
                    Question {currentEvaluation.questionNumber} Feedback
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Score</p>
                  <p className="text-2xl font-bold text-indigo-700 font-mono tabular-nums">
                    {currentEvaluation.score} / 100
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Relevance', val: currentEvaluation.relevanceScore },
                  { label: 'Technical', val: currentEvaluation.technicalScore },
                  { label: 'Clarity', val: currentEvaluation.clarityScore },
                  { label: 'Communication', val: currentEvaluation.communicationScore },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <p className="text-xs text-slate-500">{metric.label}</p>
                    <p className="mt-1 text-base font-semibold text-slate-950 font-mono tabular-nums">
                      {metric.val}/100
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-6 text-sm">
                <div className="space-y-2">
                  <h4 className="font-semibold text-slate-900">What you did well</h4>
                  <ul className="space-y-1.5 text-slate-700 list-disc pl-4">
                    {currentEvaluation.strengths.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h4 className="font-semibold text-slate-900">What needs improvement</h4>
                  <ul className="space-y-1.5 text-slate-700 list-disc pl-4">
                    {currentEvaluation.improvements.map((imp, idx) => (
                      <li key={idx}>{imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {currentEvaluation.missingPoints.length > 0 && (
                <div className="space-y-2 text-sm">
                  <h4 className="font-semibold text-slate-900">Missing key points</h4>
                  <ul className="space-y-1.5 text-slate-700 list-disc pl-4">
                    {currentEvaluation.missingPoints.map((mp, idx) => (
                      <li key={idx}>{mp}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-sm">
                <h4 className="font-semibold text-slate-900">Suggested stronger answer</h4>
                <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                  {currentEvaluation.suggestedAnswer}
                </p>
              </div>

              <div className="text-sm">
                <h4 className="font-semibold text-slate-900">Practical improvement advice</h4>
                <p className="mt-1 text-slate-600 leading-relaxed">
                  {currentEvaluation.practicalAdvice}
                </p>
              </div>

              {nextError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
                >
                  {nextError}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleNextOrFinish}
                  disabled={advancingNext}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  {advancingNext ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        {responses.length >= interview.questionCount
                          ? 'Generating Final Report...'
                          : 'Preparing Next Question...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {responses.length >= interview.questionCount
                          ? 'Finish & Generate Report'
                          : 'Next Question'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={endDialogOpen}
        title="End interview early?"
        description={
          responses.length > 0
            ? `You have answered ${responses.length} of ${interview?.questionCount} questions. Ending now will generate your final report using your submitted answers.`
            : 'You have not submitted any answers yet. Ending now will close this session without a report.'
        }
        confirmLabel={responses.length > 0 ? 'End & Generate Report' : 'End Session'}
        destructive={responses.length === 0}
        busy={endingEarly}
        onConfirm={handleConfirmEndEarly}
        onCancel={() => setEndDialogOpen(false)}
      />
    </AppLayout>
  );
}
