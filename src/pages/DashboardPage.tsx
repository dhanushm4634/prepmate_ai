import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Flame,
  MessageSquare,
  Mic,
  Sparkles,
  Users,
} from 'lucide-react';
import { AppLayout, SkeletonCard } from '../components/AppLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface OverviewData {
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
  recentActivity: Array<{
    id: string;
    type: string;
    title: string;
    status: string;
    score: number | null;
    createdAt: string;
    link: string;
  }>;
  recommendations: Array<{
    title: string;
    reason: string;
    actionPath: string;
  }>;
}

export function DashboardPage() {
  const { dbUser, profile } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    authFetch('/api/analytics/overview')
      .then(async (r) => {
        if (!r.ok) {
          const body = (await r.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error || `Failed to load dashboard metrics (${r.status})`);
        }
        return r.json();
      })
      .then((d) => {
        if (active) setData(d);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fmtScore = (val: number | null | undefined) => (val !== null && val !== undefined ? `${val}%` : '—');

  return (
    <AppLayout
      title="Dashboard"
      breadcrumb={`Target Role · ${profile?.preferredJobRole || 'Full Stack Developer'}`}
      action={
        <Link
          to="/interview/setup"
          className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
        >
          Start Mock Interview
        </Link>
      }
    >
      {/* Welcome Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome back, {dbUser?.fullName || 'Student'}!
          </h2>
          <p className="text-sm sm:text-base text-[#94A3B8] mt-1">
            Your next opportunity starts with one conversation.
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#F59E0B]" />
            <span className="font-mono font-semibold tabular-nums">
              {data?.scores.streakDays ?? profile?.streakDays ?? 0}d
            </span>
            <span className="text-[#94A3B8]">Streak</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#22D3EE]" />
            <span className="font-mono font-semibold tabular-nums">
              {data?.scores.totalPracticeHours ?? 0}h
            </span>
            <span className="text-[#94A3B8]">Practiced</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* KPI Metrics Row */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
            <p className="text-xs text-[#94A3B8]">Placement Readiness</p>
            <p className="font-mono text-2xl font-bold text-[#F8FAFC] mt-2 tabular-nums">
              {fmtScore(data?.scores.overallReadiness)}
            </p>
            <p className="text-xs text-[#22D3EE] mt-1">Computed from activity</p>
          </div>
          <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
            <p className="text-xs text-[#94A3B8]">English Fluency</p>
            <p className="font-mono text-2xl font-bold text-[#F8FAFC] mt-2 tabular-nums">
              {fmtScore(data?.scores.englishFluencyScore)}
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              {data?.counts.englishSessions ?? 0} sessions
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
            <p className="text-xs text-[#94A3B8]">Technical Knowledge</p>
            <p className="font-mono text-2xl font-bold text-[#F8FAFC] mt-2 tabular-nums">
              {fmtScore(data?.scores.technicalKnowledgeScore)}
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              {data?.counts.codingSubmissions ?? 0} code runs
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
            <p className="text-xs text-[#94A3B8]">Interview Performance</p>
            <p className="font-mono text-2xl font-bold text-[#F8FAFC] mt-2 tabular-nums">
              {fmtScore(data?.scores.interviewPerformance)}
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              {data?.counts.interviews ?? 0} interviews
            </p>
          </div>
          <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08] col-span-2 lg:col-span-1">
            <p className="text-xs text-[#94A3B8]">GD Performance</p>
            <p className="font-mono text-2xl font-bold text-[#F8FAFC] mt-2 tabular-nums">
              {fmtScore(data?.scores.gdPerformance)}
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">{data?.counts.gdRooms ?? 0} discussions</p>
          </div>
        </div>
      )}

      {/* Quick Action Modules (Sections 1-5) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <button
          onClick={() => navigate('/tutor')}
          className="text-left p-5 rounded-xl bg-[#121A2B] border border-white/[0.08] hover:border-[#8B5CF6]/50 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <Mic className="w-5 h-5 text-[#22D3EE]" />
            <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-white transition-colors" />
          </div>
          <h3 className="font-display font-semibold mt-4">Start English Conversation</h3>
          <p className="text-xs text-[#94A3B8] mt-1">
            Practice voice or text speaking with gentle grammar corrections.
          </p>
        </button>

        <button
          onClick={() => navigate('/interview/setup')}
          className="text-left p-5 rounded-xl bg-[#121A2B] border border-white/[0.08] hover:border-[#8B5CF6]/50 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <MessageSquare className="w-5 h-5 text-[#8B5CF6]" />
            <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-white transition-colors" />
          </div>
          <h3 className="font-display font-semibold mt-4">Start Mock Interview</h3>
          <p className="text-xs text-[#94A3B8] mt-1">
            Role-based technical, coding, and HR evaluation sessions.
          </p>
        </button>

        <button
          onClick={() => navigate('/gd')}
          className="text-left p-5 rounded-xl bg-[#121A2B] border border-white/[0.08] hover:border-[#8B5CF6]/50 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <Users className="w-5 h-5 text-[#22C55E]" />
            <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-white transition-colors" />
          </div>
          <h3 className="font-display font-semibold mt-4">Join Group Discussion</h3>
          <p className="text-xs text-[#94A3B8] mt-1">
            Debate with 6 AI personas or invite friends via WebRTC room.
          </p>
        </button>

        <button
          onClick={() => navigate('/daily-challenge')}
          className="text-left p-5 rounded-xl bg-[#121A2B] border border-white/[0.08] hover:border-[#8B5CF6]/50 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <Flame className="w-5 h-5 text-[#F59E0B]" />
            <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-white transition-colors" />
          </div>
          <h3 className="font-display font-semibold mt-4">Daily Placement Challenge</h3>
          <p className="text-xs text-[#94A3B8] mt-1">
            Today&apos;s English, MCQ, coding, and HR drills to grow your streak.
          </p>
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="p-6 rounded-xl bg-[#121A2B] border border-white/[0.08]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-base">English Improvement Trend</h3>
              <p className="text-xs text-[#94A3B8]">
                Grammar &amp; Fluency scores across completed sessions
              </p>
            </div>
            <Link to="/tutor/history" className="text-xs text-[#22D3EE] hover:underline">
              View history
            </Link>
          </div>
          {data?.charts.englishHistory && data.charts.englishHistory.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.charts.englishHistory}>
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
                  <Area
                    type="monotone"
                    dataKey="fluency"
                    stroke="#22D3EE"
                    fill="#22D3EE"
                    fillOpacity={0.18}
                    name="Fluency"
                  />
                  <Area
                    type="monotone"
                    dataKey="grammar"
                    stroke="#8B5CF6"
                    fill="#8B5CF6"
                    fillOpacity={0.18}
                    name="Grammar"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-white/[0.08] rounded-lg p-4">
              <p className="text-sm text-[#94A3B8]">
                Complete your first English Tutor session to plot your real fluency curve.
              </p>
              <Link
                to="/tutor"
                className="mt-3 text-xs font-medium text-[#22D3EE] hover:underline"
              >
                Open English Tutor
              </Link>
            </div>
          )}
        </div>

        <div className="p-6 rounded-xl bg-[#121A2B] border border-white/[0.08]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-base">
                Interview &amp; Subject Performance
              </h3>
              <p className="text-xs text-[#94A3B8]">Recorded scores from completed interviews</p>
            </div>
            <Link to="/analytics" className="text-xs text-[#22D3EE] hover:underline">
              Full analytics
            </Link>
          </div>
          {data?.charts.interviewHistory && data.charts.interviewHistory.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.interviewHistory}>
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
                  <Bar dataKey="technical" fill="#8B5CF6" radius={[4, 4, 0, 0]} name="Technical" />
                  <Bar
                    dataKey="communication"
                    fill="#22D3EE"
                    radius={[4, 4, 0, 0]}
                    name="Communication"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-white/[0.08] rounded-lg p-4">
              <p className="text-sm text-[#94A3B8]">
                No completed mock interviews yet. Finish a round to view technical vs communication
                bars.
              </p>
              <Link
                to="/interview/setup"
                className="mt-3 text-xs font-medium text-[#8B5CF6] hover:underline"
              >
                Configure Mock Interview
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Split: Personalized AI Recommendations + Recent Activity + Continue Learning */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-xl bg-[#121A2B] border border-white/[0.08]">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-[#22D3EE]" />
            <h3 className="font-display font-semibold text-base">Recommended Practice</h3>
          </div>
          <div className="space-y-3">
            {(data?.recommendations || []).map((rec) => (
              <div
                key={rec.title}
                className="p-4 rounded-lg bg-[#080B14] border border-white/[0.06] flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-medium text-[#F8FAFC]">{rec.title}</p>
                  <p className="text-xs text-[#94A3B8] mt-1">{rec.reason}</p>
                </div>
                <Link
                  to={rec.actionPath}
                  className="px-3 py-1.5 rounded-lg bg-[#8B5CF6]/20 hover:bg-[#8B5CF6]/30 text-xs font-medium text-[#F8FAFC] shrink-0 whitespace-nowrap"
                >
                  Practice
                </Link>
              </div>
            ))}

            <div className="p-4 rounded-lg bg-[#080B14] border border-white/[0.06] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <BookOpen className="w-4 h-4 text-[#22C55E] shrink-0" />
                <div>
                  <p className="text-sm font-medium">Continue Learning · 16 Core Subjects</p>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Python, Linux, Networking, Cybersecurity, SQL, DSA &amp; Cloud
                  </p>
                </div>
              </div>
              <Link
                to="/practice"
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium shrink-0 whitespace-nowrap"
              >
                Browse
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-xl bg-[#121A2B] border border-white/[0.08]">
          <h3 className="font-display font-semibold text-base mb-4">Recent Activity</h3>
          {data?.recentActivity && data.recentActivity.length > 0 ? (
            <div className="divide-y divide-white/[0.06]">
              {data.recentActivity.map((act) => (
                <Link
                  key={act.id}
                  to={act.link}
                  className="py-3 flex items-center justify-between gap-4 hover:bg-white/[0.02] px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F8FAFC] truncate">{act.title}</p>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      {act.type} · {act.status} · {new Date(act.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#22D3EE] tabular-nums shrink-0">
                    {act.score !== null ? `${act.score}%` : 'Open'}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-[#94A3B8]">
              Your completed sessions, interviews, and group discussions will appear here.
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
