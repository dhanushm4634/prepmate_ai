import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, PhoneCall, Search } from 'lucide-react';
import { AppLayout } from '../components/AppLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface SubjectItem {
  id: number;
  name: string;
  slug: string;
  description: string;
  topicCount: number;
  questionCount: number;
  attempts: number;
  avgScore: number | null;
}

export function TechnicalPracticeCenterPage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/practice/subjects')
      .then((r) => r.json())
      .then((d) => setSubjects(d.subjects || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = subjects.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.description.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <AppLayout
      title="Technical Practice Center"
      breadcrumb="16 Placement Domains · Topic Notes, MCQs & Scenarios"
      backTo="/dashboard"
    >
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative max-w-md w-full">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Python, Linux, Cybersecurity, SQL, DSA..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#121A2B] border border-white/[0.08] text-sm focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>
        <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
          {filtered.length} subjects available
        </span>
      </div>

      {loading ? (
        <p className="text-sm text-[#94A3B8]">Loading technical subjects...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((s) => (
            <Link
              key={s.id}
              to={`/practice/${s.slug}`}
              className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08] hover:border-[#8B5CF6]/50 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <BookOpen className="w-4 h-4 text-[#22D3EE]" />
                  {s.avgScore !== null && (
                    <span className="font-mono text-xs text-[#22C55E] tabular-nums">
                      Avg {s.avgScore}%
                    </span>
                  )}
                </div>
                <h3 className="font-display font-semibold text-base mt-3">{s.name}</h3>
                <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">{s.description}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#94A3B8] font-mono tabular-nums">
                <span>{s.topicCount} topics</span>
                <span>{s.questionCount} questions</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </AppLayout>
  );
}

interface QuestionRow {
  id: number;
  domain: string;
  topic: string;
  difficulty: string;
  questionType: string;
  questionText: string;
  options: string[] | null;
  correctOption: string | null;
  expectedAnswerPoints: string[];
  detailedExplanation: string;
  realWorldScenario: string;
}

export function SubjectDetailsPage() {
  const { slug } = useParams();
  const { pushToast } = useAuth();

  const [subject, setSubject] = useState<{ name: string; description: string } | null>(null);
  const [topics, setTopics] = useState<
    Array<{ id: number; name: string; difficulty: string; summary: string; learningContent: string }>
  >([]);
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [tab, setTab] = useState<'learn' | 'mcq' | 'interview'>('learn');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [submittedMcq, setSubmittedMcq] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    authFetch(`/api/practice/subjects/${slug}`)
      .then((r) => r.json())
      .then((d) => {
        setSubject(d.subject);
        setTopics(d.topics || []);
        setQuestions(d.questions || []);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const mcqs = questions.filter((q) => q.questionType === 'mcq');
  const interviewQs = questions.filter((q) => q.questionType !== 'mcq');

  const handleSubmitMcq = async () => {
    if (mcqs.length === 0) return;
    let correct = 0;
    for (const q of mcqs) {
      if (selectedAnswers[q.id] === q.correctOption) correct++;
    }
    setSubmittedMcq(true);
    await authFetch('/api/practice/attempt', {
      method: 'POST',
      body: JSON.stringify({
        subjectSlug: slug,
        practiceType: 'mcq',
        score: correct,
        totalItems: mcqs.length,
      }),
    });
    pushToast({
      type: 'success',
      title: `Quiz scored: ${correct}/${mcqs.length}`,
      message: 'Your subject progress has been saved.',
    });
  };

  return (
    <AppLayout
      title={subject?.name || 'Subject Practice'}
      breadcrumb="Technical Practice Center"
      backTo="/practice"
    >
      {loading ? (
        <p className="text-sm text-[#94A3B8]">Loading subject curriculum...</p>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-[#94A3B8] max-w-2xl">{subject?.description}</p>
            <div className="flex items-center gap-1 p-1 bg-[#121A2B] border border-white/[0.08] rounded-lg">
              <button
                onClick={() => setTab('learn')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  tab === 'learn' ? 'bg-[#8B5CF6] text-white' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Topic Notes ({topics.length})
              </button>
              <button
                onClick={() => setTab('mcq')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  tab === 'mcq' ? 'bg-[#8B5CF6] text-white' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                MCQ Drill ({mcqs.length})
              </button>
              <button
                onClick={() => setTab('interview')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  tab === 'interview'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Interview &amp; Scenarios ({interviewQs.length})
              </button>
            </div>
          </div>

          {tab === 'learn' && (
            <div className="space-y-4">
              {topics.map((t) => (
                <div
                  key={t.id}
                  className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold">{t.name}</h3>
                    <span className="text-xs font-mono text-[#22D3EE]">{t.difficulty}</span>
                  </div>
                  <p className="text-xs text-[#94A3B8]">{t.summary}</p>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed pt-2">{t.learningContent}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'mcq' && (
            <div className="space-y-4 max-w-3xl">
              {mcqs.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">
                  Practice questions for this subject are available in the Interview &amp; Scenarios
                  tab.
                </p>
              ) : (
                <>
                  {mcqs.map((q, idx) => (
                    <div
                      key={q.id}
                      className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] space-y-4"
                    >
                      <p className="text-sm font-semibold">
                        {idx + 1}. {q.questionText}
                      </p>
                      <div className="space-y-2">
                        {(q.options || []).map((opt) => {
                          const selected = selectedAnswers[q.id] === opt;
                          const isCorrect = opt === q.correctOption;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={submittedMcq}
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [q.id]: opt }))
                              }
                              className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors ${
                                submittedMcq
                                  ? isCorrect
                                    ? 'bg-[#22C55E]/15 border-[#22C55E] text-emerald-100'
                                    : selected
                                      ? 'bg-red-500/15 border-red-500 text-red-200'
                                      : 'bg-[#080B14] border-white/[0.06] text-[#94A3B8]'
                                  : selected
                                    ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                                    : 'bg-[#080B14] border-white/[0.08] text-[#CBD5E1] hover:border-white/20'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {submittedMcq && (
                        <div className="p-3.5 rounded-lg bg-[#080B14] border border-white/[0.06] text-xs text-[#CBD5E1]">
                          <span className="text-[#22D3EE] font-medium">Explanation: </span>
                          {q.detailedExplanation}
                        </div>
                      )}
                    </div>
                  ))}
                  {!submittedMcq && (
                    <button
                      onClick={handleSubmitMcq}
                      className="px-6 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold"
                    >
                      Submit Answers
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {tab === 'interview' && (
            <div className="space-y-4 max-w-3xl">
              {interviewQs.map((q) => {
                const open = Boolean(revealedIds[q.id]);
                return (
                  <div
                    key={q.id}
                    className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                      <span>
                        {q.topic} · {q.questionType} · {q.difficulty}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">{q.questionText}</p>
                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        onClick={() => setRevealedIds((p) => ({ ...p, [q.id]: !open }))}
                        className="text-xs font-medium text-[#22D3EE] hover:underline"
                      >
                        {open ? 'Hide Expected Answer & Explanation' : 'Reveal Expected Answer & Explanation'}
                      </button>
                      <Link
                        to={`/tutor?category=${encodeURIComponent('Interview Communication')}&topic=${encodeURIComponent(q.questionText.slice(0, 140))}&autostart=1`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B5CF6] hover:text-white"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        Practice Aloud (Live Voice)
                      </Link>
                    </div>
                    {open && (
                      <div className="pt-3 border-t border-white/[0.06] space-y-3 text-xs">
                        <div>
                          <p className="text-[#22C55E] font-medium mb-1">Expected Answer Points</p>
                          <ul className="space-y-1 text-[#CBD5E1]">
                            {q.expectedAnswerPoints.map((pt) => (
                              <li key={pt} className="flex items-start gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0 mt-0.5" />
                                {pt}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <p className="text-[#CBD5E1] leading-relaxed">{q.detailedExplanation}</p>
                        {q.realWorldScenario && (
                          <p className="text-[#94A3B8]">
                            Real-world scenario: {q.realWorldScenario}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
