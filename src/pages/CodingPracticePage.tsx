import React, { useEffect, useState } from 'react';
import { CheckCircle2, Code2, Lightbulb, Play, Send, XCircle } from 'lucide-react';
import { AppLayout } from '../components/AppLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface CodingQuestion {
  id: number;
  title: string;
  slug: string;
  domain: string;
  difficulty: string;
  description: string;
  starterCode: string;
  testCases: Array<{ input: string; expected: string }>;
  hints: string[];
  expectedComplexity: string;
  solutionExplanation: string;
}

const PYTHON_STARTER = `def solve(data):
    # Write your Python solution here
    return data
`;

export function CodingPracticePage() {
  const { pushToast } = useAuth();
  const [questions, setQuestions] = useState<CodingQuestion[]>([]);
  const [selected, setSelected] = useState<CodingQuestion | null>(null);
  const [language, setLanguage] = useState<'javascript' | 'python'>('javascript');
  const [code, setCode] = useState('');
  const [showHints, setShowHints] = useState(false);
  const [running, setRunning] = useState(false);
  const [sandboxResult, setSandboxResult] = useState<{
    ok: boolean;
    passedCount: number;
    totalCount: number;
    results: Array<{ index: number; input: string; expected: string; actual: string; passed: boolean }>;
    error?: string;
  } | null>(null);
  const [aiReview, setAiReview] = useState<{
    explanation: string;
    timeComplexity: string;
    spaceComplexity: string;
    improvements: string[];
  } | null>(null);

  useEffect(() => {
    authFetch('/api/coding/questions')
      .then((r) => r.json())
      .then((d) => {
        const qs = d.questions || [];
        setQuestions(qs);
        if (qs[0]) {
          setSelected(qs[0]);
          setCode(qs[0].starterCode);
        }
      });
  }, []);

  const selectQuestion = (q: CodingQuestion) => {
    setSelected(q);
    setCode(language === 'javascript' ? q.starterCode : PYTHON_STARTER);
    setSandboxResult(null);
    setAiReview(null);
    setShowHints(false);
  };

  const handleLanguageChange = (nextLang: 'javascript' | 'python') => {
    setLanguage(nextLang);
    if (selected) {
      setCode(nextLang === 'javascript' ? selected.starterCode : PYTHON_STARTER);
    }
    setSandboxResult(null);
  };

  const executeCode = async (submit: boolean) => {
    if (!selected || running) return;
    setRunning(true);
    try {
      const res = await authFetch('/api/coding/run', {
        method: 'POST',
        body: JSON.stringify({
          questionId: selected.id,
          language,
          code,
          submit,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Execution failed');
      setSandboxResult(data.sandbox);
      setAiReview(data.aiReview || null);
      if (data.aiReviewError) {
        pushToast({
          type: 'error',
          title: 'AI review unavailable',
          message: data.aiReviewError,
        });
      }
      if (submit && data.sandbox?.ok) {
        pushToast({
          type:
            data.sandbox.passedCount === data.sandbox.totalCount ? 'success' : 'info',
          title: `Passed ${data.sandbox.passedCount}/${data.sandbox.totalCount} test cases`,
        });
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Sandbox error',
        message: err instanceof Error ? err.message : 'Unable to run code.',
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <AppLayout
      title="AI Coding Interview Studio"
      breadcrumb="Isolated Sandbox Execution"
      backTo="/dashboard"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Problem List & Description */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-4 space-y-2">
            <p className="text-xs font-medium text-[#94A3B8]">Select Problem</p>
            <div className="space-y-1.5">
              {questions.map((q) => (
                <button
                  key={q.id}
                  onClick={() => selectQuestion(q)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                    selected?.id === q.id
                      ? 'bg-[#8B5CF6]/20 border border-[#8B5CF6] text-white'
                      : 'bg-[#080B14] border border-white/[0.06] text-[#CBD5E1] hover:border-white/20'
                  }`}
                >
                  <span>{q.title}</span>
                  <span className="font-mono text-[11px] text-[#22D3EE]">{q.difficulty}</span>
                </button>
              ))}
            </div>
          </div>

          {selected && (
            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5 space-y-4">
              <div>
                <p className="text-xs text-[#22D3EE]">
                  {selected.domain} · {selected.difficulty}
                </p>
                <h2 className="font-display text-lg font-bold mt-1">{selected.title}</h2>
                <p className="text-sm text-[#CBD5E1] mt-2 leading-relaxed">
                  {selected.description}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#94A3B8]">Sample Test Cases</p>
                {selected.testCases.slice(0, 2).map((tc, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-lg bg-[#080B14] border border-white/[0.06] font-mono text-xs space-y-1"
                  >
                    <p className="text-[#94A3B8]">Input: {tc.input}</p>
                    <p className="text-[#22C55E]">Expected: {tc.expected}</p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowHints((h) => !h)}
                className="inline-flex items-center gap-1.5 text-xs text-[#F59E0B] hover:underline"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHints ? 'Hide Hints' : 'Show Hints & Complexity Target'}
              </button>

              {showHints && (
                <div className="p-3.5 rounded-lg bg-[#080B14] border border-white/[0.06] text-xs space-y-1.5 text-[#CBD5E1]">
                  {selected.hints.map((h) => (
                    <p key={h}>· {h}</p>
                  ))}
                  <p className="text-[#22D3EE] font-mono pt-1">{selected.expectedComplexity}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Code Editor & Sandbox Output */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#22D3EE]" />
                <select
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value as 'javascript' | 'python')}
                  className="px-2.5 py-1 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs font-mono"
                >
                  <option value="javascript">JavaScript (Node VM Sandbox)</option>
                  <option value="python">Python 3 (Isolated Sandbox)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={running}
                  onClick={() => executeCode(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#080B14] border border-white/[0.12] hover:border-white/30 text-xs font-medium"
                >
                  <Play className="w-3.5 h-3.5 text-[#22D3EE]" />
                  Run Code
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => executeCode(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  {running ? 'Running...' : 'Submit & AI Review'}
                </button>
              </div>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              rows={15}
              className="w-full p-4 bg-[#080B14] text-[#F8FAFC] font-mono text-xs sm:text-sm leading-relaxed focus:outline-none resize-y"
            />
          </div>

          {sandboxResult && (
            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm">Sandbox Test Results</h3>
                <span className="font-mono text-xs text-[#22D3EE] tabular-nums">
                  {sandboxResult.passedCount}/{sandboxResult.totalCount} passed
                </span>
              </div>
              {sandboxResult.error && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 font-mono text-xs text-red-200">
                  {sandboxResult.error}
                </div>
              )}
              <div className="space-y-2">
                {sandboxResult.results.map((r) => (
                  <div
                    key={r.index}
                    className="p-3 rounded-lg bg-[#080B14] border border-white/[0.06] flex items-center justify-between gap-4 font-mono text-xs"
                  >
                    <div className="min-w-0 truncate">
                      <span className="text-[#94A3B8]">Case #{r.index}: </span>
                      <span className="text-[#CBD5E1]">Output {r.actual}</span>
                      <span className="text-[#94A3B8]"> (Expected {r.expected})</span>
                    </div>
                    {r.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {aiReview && (
            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5 space-y-3">
              <h3 className="font-display font-semibold text-sm text-[#22D3EE]">
                AI Complexity &amp; Code Review
              </h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">{aiReview.explanation}</p>
              <div className="flex flex-wrap gap-6 text-xs font-mono">
                <span>Time: {aiReview.timeComplexity}</span>
                <span>Space: {aiReview.spaceComplexity}</span>
              </div>
              {aiReview.improvements.length > 0 && (
                <ul className="space-y-1 text-xs text-[#94A3B8]">
                  {aiReview.improvements.map((imp) => (
                    <li key={imp}>· {imp}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
