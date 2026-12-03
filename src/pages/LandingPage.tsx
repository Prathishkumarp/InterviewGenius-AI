import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
  FileDown,
  Mic,
  CheckCircle2,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const PREVIEW_SCENARIOS = [
  {
    id: 'frontend',
    label: 'Frontend · Technical',
    role: 'Frontend Developer · Intermediate',
    question:
      'When building a data-heavy table in React that lags during fast typing in a filter bar, how do you diagnose and resolve the bottleneck?',
    rubric: [
      { label: 'Technical Accuracy', value: '91 / 100' },
      { label: 'Clarity & Structure', value: '88 / 100' },
      { label: 'Relevance', value: '94 / 100' },
    ],
    strengths:
      'Correctly identified React Profiler flamegraphs, transition updates (useTransition), and row virtualization.',
    missing: 'Mention debouncing server-side queries vs. memoizing derived row selectors.',
  },
  {
    id: 'backend',
    label: 'Backend · System Design',
    role: 'Backend Developer · Experienced',
    question:
      'How would you design idempotency for a payment or order-creation API so duplicate client retries never double-charge?',
    rubric: [
      { label: 'Technical Accuracy', value: '86 / 100' },
      { label: 'Clarity & Structure', value: '90 / 100' },
      { label: 'Relevance', value: '92 / 100' },
    ],
    strengths:
      'Proposed client-supplied Idempotency-Key header stored in an atomic database transaction with unique constraints.',
    missing: 'Address TTL cleanup policy and concurrent in-flight request locking (409 Conflict).',
  },
  {
    id: 'hr',
    label: 'Behavioral · HR',
    role: 'Software Engineer · Fresher',
    question:
      'Tell me about a time a teammate disagreed with your technical approach. How did you resolve it and what was the outcome?',
    rubric: [
      { label: 'Communication', value: '93 / 100' },
      { label: 'STAR Structure', value: '89 / 100' },
      { label: 'Relevance', value: '95 / 100' },
    ],
    strengths:
      'Framed Situation and Action clearly, compared trade-offs objectively using benchmarks rather than opinion.',
    missing: 'Quantify the final delivery impact or sprint time saved after aligning.',
  },
];

const FAQS = [
  {
    q: 'How are interview questions generated?',
    a: 'Every interview session calls our server-side Gemini AI engine with your chosen job role, experience level, difficulty, and previous answers. Follow-up questions adapt to what you actually said rather than pulling from a static script.',
  },
  {
    q: 'Can I speak my answers instead of typing?',
    a: 'Yes. In supported browsers, you can listen to questions read aloud, record your spoken answer via microphone transcription, review and edit the transcript before submitting, or switch seamlessly to text input at any time.',
  },
  {
    q: 'How is my interview score calculated?',
    a: 'Each answer is evaluated against role-specific criteria including technical correctness, relevance, clarity, and communication. Long answers do not automatically score higher—concise, accurate, well-structured responses are rewarded.',
  },
  {
    q: 'Are my interview transcripts and reports private?',
    a: 'Yes. Every profile, interview session, response, and improvement plan is stored in Firestore under strict user ownership rules and verified Firebase Authentication tokens. Only you can access or delete your records.',
  },
  {
    q: 'Can I export my interview report?',
    a: 'Yes. Every completed interview generates a comprehensive report with question-by-question feedback and suggested model answers that you can download directly as a clean PDF document.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [activeScenario, setActiveScenario] = useState(PREVIEW_SCENARIOS[0]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const primaryCtaTarget = user ? '/dashboard' : '/register';
  const primaryCtaLabel = user ? 'Open Dashboard' : 'Start Practicing Free';

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar Contract: 3 zones, gap-8, single-line links, 1 primary CTA */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            InterviewGenius AI
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#features"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#benefits"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Benefits
            </a>
            <a
              href="#faq"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              FAQ
            </a>
            {!user && (
              <Link
                to="/login"
                className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
            )}
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={primaryCtaTarget}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Dashboard' : 'Get Started'}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-gradient-to-b from-slate-50 to-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <p className="text-xs font-medium tracking-wide text-indigo-700 mb-3">
                Technical Interviews · HR Behavioral · Voice & Text Practice
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.12] [text-wrap:balance]">
                Prepare Smarter. Interview Better. Get Hired.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Practice realistic interviews with AI, improve your communication and technical
                skills, and receive personalized feedback to become interview-ready.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to={primaryCtaTarget}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>{primaryCtaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                {!user && (
                  <Link
                    to="/login"
                    className="px-5 py-3 text-sm font-medium text-slate-700 hover:text-slate-950 border border-slate-200 bg-white hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Sign In
                  </Link>
                )}
              </div>

              <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-3 gap-6 max-w-lg">
                <div>
                  <p className="text-xl font-semibold text-slate-950 tabular-nums">3 Modes</p>
                  <p className="text-xs text-slate-500 mt-0.5">Technical, HR & Mixed</p>
                </div>
                <div>
                  <p className="text-xl font-semibold text-slate-950 tabular-nums">Voice + Text</p>
                  <p className="text-xs text-slate-500 mt-0.5">Editable transcripts</p>
                </div>
                <div>
                  <p className="text-xl font-semibold text-slate-950 tabular-nums">PDF Reports</p>
                  <p className="text-xs text-slate-500 mt-0.5">Question-level rubrics</p>
                </div>
              </div>
            </motion.div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px] lg:min-h-[420px]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_interview_studio_1796293243636.jpg"
                    alt="Candidate practicing an interview in a quiet modern daylight workspace"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 bg-slate-900 text-slate-100">
                    <div className="max-w-sm text-center space-y-2">
                      <p className="text-lg font-semibold">InterviewGenius AI Studio</p>
                      <p className="text-sm text-slate-300">
                        Adaptive technical and behavioral interview simulation environment.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Product Preview */}
        <section className="py-16 lg:py-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                Structured evaluation that tells you exactly why an answer scored well—or fell short
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Select a sample interview scenario below to inspect the evaluation rubric you receive
                after every submitted answer.
              </p>
            </div>

            <div className="mt-8 bg-slate-50 border border-slate-200 rounded-xl p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-lg">
                  {PREVIEW_SCENARIOS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setActiveScenario(sc)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        activeScenario.id === sc.id
                          ? 'bg-indigo-700 text-white'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-medium text-slate-500">{activeScenario.role}</span>
              </div>

              <div className="mt-6 grid lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7 space-y-5">
                  <div>
                    <p className="text-xs font-medium text-indigo-700 mb-1.5">
                      Sample Interviewer Prompt
                    </p>
                    <p className="text-base sm:text-lg font-semibold text-slate-950 leading-relaxed">
                      “{activeScenario.question}”
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-200 space-y-3 text-sm">
                    <div>
                      <span className="font-semibold text-slate-900">What worked well: </span>
                      <span className="text-slate-600">{activeScenario.strengths}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">Missed concepts: </span>
                      <span className="text-slate-600">{activeScenario.missing}</span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                  <p className="text-xs font-medium text-slate-500">
                    Sample Evaluation Breakdown
                  </p>
                  <div className="space-y-3">
                    {activeScenario.rubric.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0"
                      >
                        <span className="text-sm text-slate-700">{item.label}</span>
                        <span className="font-mono text-sm font-semibold text-slate-950 tabular-nums">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2">
                    <Link
                      to={primaryCtaTarget}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:text-indigo-800"
                    >
                      <span>Run your own session</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Features */}
        <section id="features" className="py-16 lg:py-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                Built for deliberate interview practice
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Every stage—from session configuration to post-interview coaching—tracks real
                responses and measurable progress.
              </p>
            </div>

            <div className="mt-10 grid md:grid-cols-2 gap-6">
              <div className="p-6 sm:p-8 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-indigo-700">01. Adaptive Engine</span>
                  <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-950">
                  Role-specific, context-aware questioning
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Configure Technical, HR, or Mixed rounds across Frontend, Backend, Full Stack,
                  Python, Java, Data Analyst, or custom job roles with calibrated difficulty.
                </p>
              </div>

              <div className="p-6 sm:p-8 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-indigo-700">02. Voice & Text</span>
                  <Mic className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-950">
                  Spoken practice with editable transcripts
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Listen to questions read aloud, dictate responses through browser speech
                  recognition, edit transcripts before submitting, or type directly at any point.
                </p>
              </div>

              <div className="p-6 sm:p-8 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-indigo-700">03. Rubric Scoring</span>
                  <CheckCircle2 className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-950">
                  Honest answer evaluation & model responses
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Receive immediate feedback after each submission covering strengths, missing
                  points, practical advice, and a suggested answer tailored to your level.
                </p>
              </div>

              <div className="p-6 sm:p-8 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-indigo-700">04. Reports & Plans</span>
                  <FileDown className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-950">
                  PDF scorecards and improvement roadmaps
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Download detailed interview reports as PDFs, track score trends over time, and
                  generate an AI improvement plan grounded in your actual history.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              How it works
            </h2>
            <div className="mt-10 grid md:grid-cols-3 gap-8">
              <div className="space-y-2.5">
                <p className="font-mono text-sm font-semibold text-indigo-700">Step 01</p>
                <h3 className="text-lg font-semibold text-slate-950">Configure your mock round</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Pick your target role, experience tier, interview format, difficulty, and
                  question count (5, 10, or 15).
                </p>
              </div>
              <div className="space-y-2.5">
                <p className="font-mono text-sm font-semibold text-indigo-700">Step 02</p>
                <h3 className="text-lg font-semibold text-slate-950">Answer one question at a time</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Respond via microphone transcription or text. Each answer is evaluated before
                  the interviewer adapts and asks the next question.
                </p>
              </div>
              <div className="space-y-2.5">
                <p className="font-mono text-sm font-semibold text-indigo-700">Step 03</p>
                <h3 className="text-lg font-semibold text-slate-950">Review gaps and improve</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Inspect your final report, download a PDF summary, and update your personalized
                  study priorities based on real missed concepts.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Benefits & Candidate Stories */}
        <section id="benefits" className="py-16 lg:py-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-indigo-700">
                <TrendingUp className="w-4 h-4" />
                <span>Built for students, graduates, and practicing engineers</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                Turn unstructured prep into targeted practice
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Most candidates fail interviews not because they lack knowledge, but because they
                miss key trade-offs under time pressure or ramble during behavioral prompts.
                InterviewGenius AI surfaces those exact blind spots after every session.
              </p>
              <div className="pt-2">
                <Link
                  to={primaryCtaTarget}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors"
                >
                  <span>{primaryCtaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-6">
              <article className="p-6 rounded-xl border border-slate-200 bg-slate-50 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  “Before using structured mock rounds, I kept rushing through system design
                  answers without naming failure modes. Reviewing the missing-points rubric across
                  six practice sessions helped me organize my responses and clear two backend
                  onsite loops.”
                </p>
                <div className="flex items-center gap-3 pt-2 border-t border-slate-200">
                  <img
                    src="/src/assets/images/testimonial_priya_1796293243795.jpg"
                    alt="Priya Nair"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover bg-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-950 truncate">Priya Nair</p>
                    <p className="text-xs text-slate-500 truncate">
                      Backend Engineer · CloudScale Systems
                    </p>
                  </div>
                </div>
              </article>

              <article className="p-6 rounded-xl border border-slate-200 bg-slate-50 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  “Practicing aloud with voice transcription exposed how often I used vague filler
                  in HR rounds. Editing my transcripts and comparing them to the suggested STAR
                  answers made my final-year campus interviews noticeably sharper.”
                </p>
                <div className="flex items-center gap-3 pt-2 border-t border-slate-200">
                  <img
                    src="/src/assets/images/testimonial_marcus_1796293244066.jpg"
                    alt="Marcus Chen"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover bg-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-950 truncate">Marcus Chen</p>
                    <p className="text-xs text-slate-500 truncate">
                      Software Developer · Northstar FinTech
                    </p>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-16 lg:py-20 bg-slate-50">
          <div className="max-w-3xl mx-auto px-4 sm:px-8">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 text-center">
              Frequently asked questions
            </h2>
            <div className="mt-10 divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white overflow-hidden">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    >
                      <span className="text-sm sm:text-base font-medium text-slate-950">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-900">InterviewGenius AI</span>
            <span aria-hidden="true">·</span>
            <span>AI Interview Preparation Platform</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
            <Link to="/login" className="hover:text-slate-900">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-900">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
