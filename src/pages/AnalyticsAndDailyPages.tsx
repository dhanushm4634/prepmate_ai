import React, { useEffect, useState } from 'react';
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
import { Award, Bell, CheckCircle2, Flame, PhoneCall } from 'lucide-react';
import { AppLayout, EmptyState } from '../components/AppLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { NotificationItem } from '../types/index.ts';

export function AnalyticsPage() {
  const [data, setData] = useState<{
    scores: {
      overallReadiness: number | null;
      englishFluencyScore: number | null;
      technicalKnowledgeScore: number | null;
      interviewPerformance: number | null;
      gdPerformance: number | null;
      streakDays: number;
      totalPracticeHours: number;
      totalPoints: number;
    };
    counts: {
      englishSessions: number;
      interviews: number;
      gdRooms: number;
      codingSubmissions: number;
    };
    charts: {
      englishHistory: Array<{ label: string; grammar: number; fluency: number; vocabulary: number }>;
      interviewHistory: Array<{ label: string; overall: number; technical: number; communication: number }>;
      subjectScores: Array<{ subject: string; score: number; attempts: number }>;
    };
    recommendations: Array<{ title: string; reason: string; actionPath: string }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/analytics/overview')
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout
      title="Analytics & Progress"
      breadcrumb="Computed strictly from recorded sessions"
      backTo="/dashboard"
    >
      {loading ? (
        <p className="text-sm text-[#94A3B8]">Loading performance analytics...</p>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
              <p className="text-xs text-[#94A3B8]">English Sessions</p>
              <p className="font-mono text-2xl font-bold mt-1 tabular-nums">
                {data?.counts.englishSessions ?? 0}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
              <p className="text-xs text-[#94A3B8]">Mock Interviews</p>
              <p className="font-mono text-2xl font-bold mt-1 tabular-nums">
                {data?.counts.interviews ?? 0}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
              <p className="text-xs text-[#94A3B8]">Group Discussions</p>
              <p className="font-mono text-2xl font-bold mt-1 tabular-nums">
                {data?.counts.gdRooms ?? 0}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
              <p className="text-xs text-[#94A3B8]">Total Points</p>
              <p className="font-mono text-2xl font-bold text-[#22D3EE] mt-1 tabular-nums">
                {data?.scores.totalPoints ?? 0}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
              <h3 className="font-display font-semibold text-base mb-4">
                Communication &amp; Vocabulary Growth
              </h3>
              {data?.charts.englishHistory.length ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.charts.englishHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                      <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0D1220',
                          border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '8px',
                        }}
                      />
                      <Line type="monotone" dataKey="grammar" stroke="#8B5CF6" strokeWidth={2} />
                      <Line type="monotone" dataKey="fluency" stroke="#22D3EE" strokeWidth={2} />
                      <Line type="monotone" dataKey="vocabulary" stroke="#22C55E" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-[#94A3B8] py-16 text-center">
                  Complete English Tutor sessions to see grammar and vocabulary progression.
                </p>
              )}
            </div>

            <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
              <h3 className="font-display font-semibold text-base mb-4">Subject Strengths</h3>
              {data?.charts.subjectScores.length ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.subjectScores}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="subject" stroke="#94A3B8" fontSize={12} />
                      <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0D1220',
                          border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '8px',
                        }}
                      />
                      <Bar dataKey="score" fill="#22D3EE" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-[#94A3B8] py-16 text-center">
                  Complete MCQ drills in the Technical Practice Center to chart subject strengths.
                </p>
              )}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
            <h3 className="font-display font-semibold text-base mb-4">
              AI-Recommended Next Practice
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(data?.recommendations || []).map((r) => (
                <Link
                  key={r.title}
                  to={r.actionPath}
                  className="p-4 rounded-xl bg-[#080B14] border border-white/[0.06] hover:border-[#8B5CF6]/50 transition-colors"
                >
                  <p className="text-sm font-semibold text-[#F8FAFC]">{r.title}</p>
                  <p className="text-xs text-[#94A3B8] mt-1">{r.reason}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export function DailyChallengesPage() {
  const { pushToast } = useAuth();
  const [challenge, setChallenge] = useState<{
    id: number;
    challengeDate: string;
    englishPrompts: string[];
    technicalMcqs: Array<{ question: string; options: string[]; answer: string; explanation: string }>;
    hrPrompt: string;
    vocabularyWord: { word: string; meaning: string; example: string };
    communicationPrompt: string;
  } | null>(null);
  const [completed, setCompleted] = useState<string[]>([]);
  const [mcqSelected, setMcqSelected] = useState<Record<number, string>>({});
  const [hrAnswer, setHrAnswer] = useState('');
  const [commAnswer, setCommAnswer] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/daily-challenge')
      .then((r) => r.json())
      .then((d) => {
        setChallenge(d.challenge);
        setCompleted(d.attempt?.completedSections || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const markSection = async (sectionKey: string, points: number) => {
    const res = await authFetch('/api/daily-challenge/complete-section', {
      method: 'POST',
      body: JSON.stringify({ sectionKey, points }),
    });
    const d = await res.json();
    if (res.ok && d.attempt) {
      setCompleted(d.attempt.completedSections || []);
      pushToast({ type: 'success', title: `Earned +${points} points!` });
    }
  };

  return (
    <AppLayout
      title="Daily Placement Challenge"
      breadcrumb={challenge ? `Challenge · ${challenge.challengeDate}` : 'Daily Drills'}
      backTo="/dashboard"
      action={
        <div className="inline-flex items-center gap-2 text-xs font-mono text-[#F59E0B] tabular-nums">
          <Flame className="w-4 h-4" />
          {completed.length}/5 Sections Done
        </div>
      }
    >
      {loading || !challenge ? (
        <p className="text-sm text-[#94A3B8]">Loading today&apos;s challenge...</p>
      ) : (
        <div className="max-w-4xl space-y-6">
          {/* 1. Vocabulary */}
          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base">
                1. Vocabulary Word of the Day
              </h3>
              {completed.includes('vocab') ? (
                <span className="text-xs text-[#22C55E] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                </span>
              ) : (
                <button
                  onClick={() => markSection('vocab', 15)}
                  className="px-3 py-1.5 rounded-lg bg-[#8B5CF6] text-xs font-medium"
                >
                  Mark Learned (+15 pts)
                </button>
              )}
            </div>
            <p className="text-lg font-bold text-[#22D3EE]">{challenge.vocabularyWord.word}</p>
            <p className="text-sm text-[#CBD5E1]">{challenge.vocabularyWord.meaning}</p>
            <p className="text-xs text-[#94A3B8] italic">
              &ldquo;{challenge.vocabularyWord.example}&rdquo;
            </p>
          </div>

          {/* 2. 5 English Speaking Prompts */}
          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base">
                2. Five English Speaking Prompts
              </h3>
              {completed.includes('english') ? (
                <span className="text-xs text-[#22C55E] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                </span>
              ) : (
                <button
                  onClick={() => markSection('english', 25)}
                  className="px-3 py-1.5 rounded-lg bg-[#8B5CF6] text-xs font-medium"
                >
                  Complete Speaking Set (+25 pts)
                </button>
              )}
            </div>
            <ol className="space-y-2 text-sm text-[#CBD5E1]">
              {challenge.englishPrompts.map((p, i) => (
                <li key={p} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {i + 1}. {p}
                  </span>
                  <Link
                    to={`/tutor?category=${encodeURIComponent('Free Conversation')}&topic=${encodeURIComponent(p.slice(0, 140))}&autostart=1`}
                    className="inline-flex items-center gap-1 text-xs text-[#22D3EE] hover:underline shrink-0"
                  >
                    <PhoneCall className="w-3 h-3" />
                    Speak Live
                  </Link>
                </li>
              ))}
            </ol>
            <Link
              to={`/tutor?category=${encodeURIComponent('Free Conversation')}&topic=${encodeURIComponent(challenge.englishPrompts[0] || 'Daily speaking practice')}&autostart=1`}
              className="inline-flex items-center gap-1.5 text-xs text-[#22D3EE] hover:underline pt-1"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Practice all prompts aloud in Live Voice
            </Link>
          </div>

          {/* 3. 5 Technical MCQs */}
          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base">
                3. Five Technical Placement MCQs
              </h3>
              {completed.includes('mcqs') ? (
                <span className="text-xs text-[#22C55E] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                </span>
              ) : (
                <button
                  onClick={() => markSection('mcqs', 30)}
                  className="px-3 py-1.5 rounded-lg bg-[#8B5CF6] text-xs font-medium"
                >
                  Submit Quiz (+30 pts)
                </button>
              )}
            </div>
            <div className="space-y-4">
              {challenge.technicalMcqs.map((q, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-[#080B14] border border-white/[0.06] space-y-2">
                  <p className="text-sm font-medium">
                    {idx + 1}. {q.question}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => {
                      const sel = mcqSelected[idx] === opt;
                      const show = completed.includes('mcqs');
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setMcqSelected((p) => ({ ...p, [idx]: opt }))}
                          className={`text-left px-3 py-2 rounded-lg border text-xs ${
                            show
                              ? opt === q.answer
                                ? 'bg-[#22C55E]/15 border-[#22C55E]'
                                : sel
                                  ? 'bg-red-500/15 border-red-500'
                                  : 'border-white/[0.06] text-[#94A3B8]'
                              : sel
                                ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]'
                                : 'border-white/[0.08] text-[#CBD5E1]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {completed.includes('mcqs') && (
                    <p className="text-xs text-[#22D3EE] pt-1">{q.explanation}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 4. HR + Communication Challenges */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] space-y-3">
              <h3 className="font-display font-semibold text-base">4. Daily HR Prompt</h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">{challenge.hrPrompt}</p>
              <textarea
                rows={3}
                value={hrAnswer}
                onChange={(e) => setHrAnswer(e.target.value)}
                placeholder="Draft your STAR-structured response..."
                className="w-full p-3 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  disabled={completed.includes('hr') || !hrAnswer.trim()}
                  onClick={() => markSection('hr', 20)}
                  className="px-4 py-2 rounded-lg bg-[#8B5CF6] disabled:opacity-50 text-xs font-medium"
                >
                  {completed.includes('hr') ? 'Saved' : 'Save HR Response (+20 pts)'}
                </button>
                <Link
                  to={`/tutor?category=${encodeURIComponent('HR Conversation')}&topic=${encodeURIComponent(challenge.hrPrompt.slice(0, 140))}&autostart=1`}
                  className="inline-flex items-center gap-1 text-xs text-[#22D3EE] hover:underline"
                >
                  <PhoneCall className="w-3 h-3" />
                  Practice in Live Voice
                </Link>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] space-y-3">
              <h3 className="font-display font-semibold text-base">5. Communication Challenge</h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                {challenge.communicationPrompt}
              </p>
              <textarea
                rows={3}
                value={commAnswer}
                onChange={(e) => setCommAnswer(e.target.value)}
                placeholder="Write your concise 45-second workplace update..."
                className="w-full p-3 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  disabled={completed.includes('comm') || !commAnswer.trim()}
                  onClick={() => markSection('comm', 20)}
                  className="px-4 py-2 rounded-lg bg-[#8B5CF6] disabled:opacity-50 text-xs font-medium"
                >
                  {completed.includes('comm') ? 'Saved' : 'Complete (+20 pts)'}
                </button>
                <Link
                  to={`/tutor?category=${encodeURIComponent('Workplace English')}&topic=${encodeURIComponent(challenge.communicationPrompt.slice(0, 140))}&autostart=1`}
                  className="inline-flex items-center gap-1 text-xs text-[#22D3EE] hover:underline"
                >
                  <PhoneCall className="w-3 h-3" />
                  Speak Live
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export function AchievementsPage() {
  const [items, setItems] = useState<
    Array<{ id: number; title: string; description: string; points: number; unlockedAt: string }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/auth/achievements')
      .then((r) => r.json())
      .then((d) => setItems(d.achievements || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout title="Achievements" breadcrumb="Placement Milestones" backTo="/dashboard">
      {loading ? (
        <p className="text-sm text-[#94A3B8]">Loading achievements...</p>
      ) : items.length === 0 ? (
        <EmptyState
          title="No badges unlocked yet"
          description="Complete an English Tutor session, Mock Interview, Group Discussion, Coding Challenge, or Daily Challenge to earn your first badge."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((a) => (
            <div
              key={a.id}
              className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08] space-y-2"
            >
              <div className="flex items-center justify-between">
                <Award className="w-5 h-5 text-[#F59E0B]" />
                <span className="font-mono text-xs text-[#22D3EE] tabular-nums">
                  +{a.points} pts
                </span>
              </div>
              <h3 className="font-display font-semibold text-base">{a.title}</h3>
              <p className="text-xs text-[#94A3B8] leading-relaxed">{a.description}</p>
              <p className="text-[11px] text-[#64748B] font-mono">
                Unlocked {new Date(a.unlockedAt).toLocaleDateString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}

export function NotificationsPage() {
  const [list, setList] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    authFetch('/api/auth/notifications')
      .then((r) => r.json())
      .then((d) => setList(d.notifications || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await authFetch('/api/auth/notifications/read-all', { method: 'POST' });
    load();
  };

  return (
    <AppLayout
      title="Notifications"
      breadcrumb="Reminders, Reports & Invitations"
      backTo="/dashboard"
      action={
        list.some((n) => !n.isRead) ? (
          <button
            onClick={markAllRead}
            className="px-3.5 py-2 rounded-lg bg-[#121A2B] border border-white/[0.1] text-xs font-medium"
          >
            Mark all read
          </button>
        ) : undefined
      }
    >
      {loading ? (
        <p className="text-sm text-[#94A3B8]">Loading notifications...</p>
      ) : list.length === 0 ? (
        <EmptyState
          title="All caught up"
          description="You have no notifications right now."
        />
      ) : (
        <div className="max-w-3xl space-y-3">
          {list.map((n) => (
            <Link
              key={n.id}
              to={n.linkUrl || '/dashboard'}
              onClick={() => {
                if (!n.isRead) {
                  authFetch(`/api/auth/notifications/${n.id}/read`, { method: 'PATCH' });
                }
              }}
              className={`block p-4 rounded-xl border transition-colors ${
                n.isRead
                  ? 'bg-[#121A2B]/60 border-white/[0.06] text-[#94A3B8]'
                  : 'bg-[#121A2B] border-[#8B5CF6]/40 text-[#F8FAFC]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Bell className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold">{n.title}</p>
                    <p className="text-xs text-[#94A3B8] mt-1">{n.message}</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                  {new Date(n.createdAt).toLocaleDateString()}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
