import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Flag,
  Keyboard,
  Mic,
  MicOff,
  Pause,
  PhoneCall,
  Play,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppLayout, EmptyState } from '../components/AppLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import {
  LiveVoiceClient,
  type LiveInterviewAnswerPayload,
  type LiveVoiceStatus,
} from '../lib/liveVoiceClient.ts';

const JOB_ROLES = [
  'Python Developer',
  'Java Developer',
  'Software Developer',
  'Full Stack Developer',
  'Cybersecurity Analyst',
  'SOC Analyst',
  'Network Engineer',
  'Linux Administrator',
  'Cloud Engineer',
  'AI/ML Engineer',
  'Data Analyst',
  'Data Scientist',
  'DevOps Engineer',
  'Database Administrator',
  'Web Developer',
  'QA Engineer',
];

const INTERVIEW_TYPES = [
  'Technical Interview',
  'HR Interview',
  'Coding Interview',
  'Scenario-Based Interview',
  'Resume-Based Interview',
  'Project-Based Interview',
  'Complete Placement Interview',
];

const EXPERIENCE_LEVELS = ['Fresher', 'Intermediate', 'Experienced'];
const DIFFICULTIES = ['Easy', 'Medium', 'Hard', 'Mixed'];

interface InterviewSession {
  id: number;
  jobRole: string;
  experienceLevel: string;
  interviewType: string;
  difficulty: string;
  durationMinutes: number;
  mode: string;
  status: string;
  overallScore: number | null;
  technicalScore: number | null;
  communicationScore: number | null;
  grammarScore: number | null;
  createdAt: string;
}

export function MockInterviewSetupPage() {
  const { profile, pushToast } = useAuth();
  const navigate = useNavigate();

  const [jobRole, setJobRole] = useState(profile?.preferredJobRole || 'Full Stack Developer');
  const [experienceLevel, setExperienceLevel] = useState('Fresher');
  const [interviewType, setInterviewType] = useState('Technical Interview');
  const [difficulty, setDifficulty] = useState('Medium');
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [mode, setMode] = useState<'text' | 'voice'>('voice');
  const [creating, setCreating] = useState(false);
  const [pastSessions, setPastSessions] = useState<InterviewSession[]>([]);

  useEffect(() => {
    authFetch('/api/interview/sessions')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.sessions) setPastSessions(d.sessions);
      })
      .catch(() => {});
  }, []);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await authFetch('/api/interview/sessions', {
        method: 'POST',
        body: JSON.stringify({
          jobRole,
          experienceLevel,
          interviewType,
          difficulty,
          durationMinutes,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start mock interview');
      navigate(`/interview/room/${data.session.id}`, {
        state: {
          initialPrompt: data.initialPrompt,
          currentQuestion: data.currentQuestion,
          questionQueue: data.questionQueue,
        },
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to launch interview',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <AppLayout
      title="AI Mock Interview Setup"
      breadcrumb="Placement Interview Simulator"
      backTo="/dashboard"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleStart}
          className="lg:col-span-7 rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 sm:p-8 space-y-5"
        >
          <div>
            <h2 className="font-display text-xl font-bold">Configure Your Interview Round</h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              Real-time two-way voice interview with curated technical questions, live coaching
              cues, and per-answer evaluation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                1. Job role
              </label>
              <select
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
              >
                {JOB_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                2. Experience level
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
              >
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                3. Interview type
              </label>
              <select
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
              >
                {INTERVIEW_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                4. Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                5. Duration (minutes)
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm font-mono tabular-nums"
              >
                <option value={15}>15 minutes</option>
                <option value={20}>20 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                6. Interaction mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('voice')}
                  className={`py-2.5 rounded-lg text-xs font-medium border ${
                    mode === 'voice'
                      ? 'bg-[#22D3EE]/15 border-[#22D3EE] text-[#22D3EE]'
                      : 'bg-[#080B14] border-white/[0.08] text-[#94A3B8]'
                  }`}
                >
                  Live Voice Call
                </button>
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`py-2.5 rounded-lg text-xs font-medium border ${
                    mode === 'text'
                      ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                      : 'bg-[#080B14] border-white/[0.08] text-[#94A3B8]'
                  }`}
                >
                  Text Fallback
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full py-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
          >
            <PhoneCall className="w-4 h-4" />
            {creating ? 'Preparing Interview Room...' : 'Start Live Voice Interview'}
          </button>
        </form>

        {/* Previous Interview Reports */}
        <div className="lg:col-span-5 rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6">
          <h3 className="font-display font-semibold text-base mb-4">Previous Mock Interviews</h3>
          {pastSessions.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">
              Your completed mock interview sessions and evaluation reports will appear here.
            </p>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {pastSessions.map((s) => (
                <Link
                  key={s.id}
                  to={
                    s.status === 'completed'
                      ? `/interview/report/${s.id}`
                      : `/interview/room/${s.id}`
                  }
                  className="block p-4 rounded-xl bg-[#080B14] border border-white/[0.06] hover:border-[#8B5CF6]/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#F8FAFC]">{s.jobRole}</p>
                    <span className="font-mono text-sm font-semibold text-[#22D3EE] tabular-nums">
                      {s.overallScore !== null ? `${s.overallScore}%` : 'Resume'}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    {s.interviewType} · {s.difficulty} ·{' '}
                    {new Date(s.createdAt).toLocaleDateString()}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

interface TurnEntry {
  role: 'interviewer' | 'candidate';
  text: string;
  eval?: {
    technicalScore: number;
    communicationScore: number;
    feedback: string;
  };
}

export function LiveInterviewRoomPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile, pushToast } = useAuth();

  const [session, setSession] = useState<InterviewSession | null>(null);
  const [questionQueue, setQuestionQueue] = useState<
    Array<{ id: number | null; questionText: string }>
  >([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [currentQuestionText, setCurrentQuestionText] = useState('');
  const [turns, setTurns] = useState<TurnEntry[]>([]);
  const [answerText, setAnswerText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(1200);

  // Real-time Gemini Live voice call state
  const [callStatus, setCallStatus] = useState<LiveVoiceStatus>('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [interimUserText, setInterimUserText] = useState('');
  const [interimAiText, setInterimAiText] = useState('');
  const [showTextBox, setShowTextBox] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const liveClientRef = useRef<LiveVoiceClient | null>(null);
  const replayAudioRef = useRef<HTMLAudioElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, interimUserText, interimAiText, submitting]);

  const stopAllLiveResources = useCallback(() => {
    liveClientRef.current?.disconnect();
    liveClientRef.current = null;
    if (replayAudioRef.current) {
      replayAudioRef.current.pause();
      replayAudioRef.current = null;
    }
    setCallStatus('idle');
    setMicLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopAllLiveResources();
    };
  }, [stopAllLiveResources]);

  const connectLiveInterview = useCallback(
    async (sid: number, greet: boolean) => {
      liveClientRef.current?.disconnect();
      setVoiceNotice(null);

      const client = new LiveVoiceClient({
        onStatusChange: (status) => setCallStatus(status),
        onMicLevel: (level) => setMicLevel(level),
        onInterimTranscript: (speaker, text) => {
          if (speaker === 'user') {
            setInterimUserText(text);
          } else {
            setInterimAiText(text);
          }
        },
        onTurnComplete: (userMsg, aiMsg) => {
          setInterimUserText('');
          setInterimAiText('');
          setTurns((prev) => {
            const next = [...prev];
            if (userMsg?.content) {
              next.push({ role: 'candidate', text: userMsg.content });
            }
            if (aiMsg?.content) {
              next.push({ role: 'interviewer', text: aiMsg.content });
              setCurrentQuestionText(aiMsg.content);
            }
            return next;
          });
        },
        onInterviewAnswerSaved: (saved: LiveInterviewAnswerPayload) => {
          setTurns((prev) => {
            const idx = [...prev]
              .reverse()
              .findIndex((t) => t.role === 'candidate' && !t.eval);
            if (idx === -1) return prev;
            const realIdx = prev.length - 1 - idx;
            const updated = [...prev];
            updated[realIdx] = {
              ...updated[realIdx],
              eval: {
                technicalScore: saved.technicalScore,
                communicationScore: saved.communicationScore,
                feedback: saved.feedback,
              },
            };
            return updated;
          });
        },
        onError: (msg) => {
          setVoiceNotice(msg);
          setShowTextBox(true);
          pushToast({
            type: 'error',
            title: 'Voice stream interrupted',
            message: `${msg} You can reconnect voice or type below.`,
          });
        },
        onClose: () => {
          setCallStatus((curr) => (curr === 'idle' ? 'idle' : 'paused'));
        },
      });

      liveClientRef.current = client;
      try {
        await client.connect({
          mode: 'interview',
          sessionId: sid,
          voiceName: profile?.voicePreference || 'Charon',
          greet,
        });
        setMuted(false);
        setPaused(false);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Microphone permission or live voice unavailable.';
        setCallStatus('error');
        setVoiceNotice(message);
        setShowTextBox(true);
      }
    },
    [profile?.voicePreference, pushToast],
  );

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    authFetch(`/api/interview/sessions/${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled || !d.session) return;
        setSession(d.session);
        setSecondsLeft((d.session.durationMinutes || 20) * 60);
        setQuestionQueue(d.questionQueue || []);
        const isTextOnly = d.session.mode === 'text';
        setShowTextBox(isTextOnly);

        const existingAnswers = d.answers || [];
        const restored: TurnEntry[] = [];
        for (const a of existingAnswers) {
          restored.push({ role: 'interviewer', text: a.questionText });
          restored.push({
            role: 'candidate',
            text: a.userAnswer,
            eval: {
              technicalScore: a.technicalScore,
              communicationScore: a.communicationScore,
              feedback: a.feedback,
            },
          });
        }
        const nextQ =
          existingAnswers.length > 0
            ? existingAnswers[existingAnswers.length - 1].followUpPrompt
            : d.questionQueue?.[0]?.questionText ||
              `Tell me about a project or core concept you are proud of for ${d.session.jobRole}.`;
        if (isTextOnly || existingAnswers.length > 0) {
          restored.push({ role: 'interviewer', text: nextQ });
        }
        setCurrentQuestionText(nextQ);
        setTurns(restored);

        if (!isTextOnly && d.session.status !== 'completed') {
          void connectLiveInterview(d.session.id, true);
        }
      });

    return () => {
      cancelled = true;
      stopAllLiveResources();
    };
  }, [id, connectLiveInterview, stopAllLiveResources]);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [paused]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    liveClientRef.current?.setMuted(next);
  };

  const handleTogglePause = () => {
    const next = !paused;
    setPaused(next);
    liveClientRef.current?.setPaused(next);
  };

  const handleInterruptAi = () => {
    liveClientRef.current?.interruptPlayback();
  };

  const playQuestionAudio = async (text: string) => {
    try {
      if (replayAudioRef.current) {
        replayAudioRef.current.pause();
        replayAudioRef.current = null;
      }
      const res = await authFetch('/api/tutor/tts', {
        method: 'POST',
        body: JSON.stringify({ text, voice: profile?.voicePreference || 'Charon' }),
      });
      if (!res.ok) return;
      const d = await res.json();
      if (d.audioBase64) {
        const audio = new Audio(`data:audio/wav;base64,${d.audioBase64}`);
        replayAudioRef.current = audio;
        audio.onended = () => {
          if (replayAudioRef.current === audio) replayAudioRef.current = null;
        };
        await audio.play();
      }
    } catch {
      // ignore replay failure
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = answerText.trim();
    if (!session || !cleaned || submitting) return;

    setAnswerText('');

    // If live voice is connected, send via live session so AI responds with voice and evaluates automatically
    if (liveClientRef.current && callStatus !== 'idle' && callStatus !== 'error') {
      liveClientRef.current.sendTextFallback(cleaned);
      return;
    }

    setSubmitting(true);
    const nextCurated = questionQueue[currentIdx + 1]?.questionText;
    const currentQObj = questionQueue[currentIdx];

    try {
      const res = await authFetch(`/api/interview/sessions/${session.id}/answer`, {
        method: 'POST',
        body: JSON.stringify({
          questionId: currentQObj?.id || null,
          questionText: currentQuestionText,
          userAnswer: cleaned,
          nextCuratedQuestion: nextCurated,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Evaluation failed');

      setTurns((prev) => [
        ...prev,
        {
          role: 'candidate',
          text: cleaned,
          eval: {
            technicalScore: data.answer.technicalScore,
            communicationScore: data.answer.communicationScore,
            feedback: data.answer.feedback,
          },
        },
        { role: 'interviewer', text: data.interviewerReply },
      ]);

      setCurrentQuestionText(data.nextQuestionText);
      if (!data.wasFollowUp) {
        setCurrentIdx((i) => i + 1);
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Answer evaluation failed',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinish = async () => {
    if (!session || finishing) return;
    stopAllLiveResources();
    setFinishing(true);
    try {
      // Allow any just-completed background turn evaluation a brief moment to commit
      await new Promise((r) => setTimeout(r, 450));
      const res = await authFetch(`/api/interview/sessions/${session.id}/finish`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate report');
      navigate(`/interview/report/${session.id}`);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Report failed',
        message: err instanceof Error ? err.message : 'Try again.',
      });
      setFinishing(false);
    }
  };

  const handleSafeBack = useCallback(() => {
    stopAllLiveResources();
    navigate('/interview/setup');
  }, [navigate, stopAllLiveResources]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const statusLabels: Record<LiveVoiceStatus, { label: string; tone: string }> = {
    idle: { label: 'Voice ready — click Start Voice to speak live', tone: 'text-[#94A3B8]' },
    connecting: { label: 'Connecting live interviewer...', tone: 'text-[#22D3EE]' },
    listening: { label: 'Listening — speak your answer naturally', tone: 'text-[#22C55E]' },
    thinking: { label: 'Interviewer thinking...', tone: 'text-[#8B5CF6]' },
    speaking: { label: 'AI Interviewer speaking', tone: 'text-[#22D3EE]' },
    muted: { label: 'Microphone muted', tone: 'text-[#F59E0B]' },
    paused: { label: 'Interview paused', tone: 'text-[#94A3B8]' },
    error: { label: 'Microphone fallback mode', tone: 'text-[#F59E0B]' },
  };

  const isLiveConnected = callStatus !== 'idle' && callStatus !== 'error';

  return (
    <AppLayout
      title={session ? `${session.jobRole} Interview` : 'Mock Interview Room'}
      breadcrumb={session ? `${session.interviewType} · ${session.difficulty}` : 'Live Voice Room'}
      onBack={handleSafeBack}
      action={
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#22D3EE] tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            {mm}:{ss}
          </span>
          <button
            onClick={handleFinish}
            disabled={finishing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#080B14] text-xs font-semibold whitespace-nowrap"
          >
            <Flag className="w-3.5 h-3.5" />
            {finishing ? 'Generating Report...' : 'Finish & Evaluate'}
          </button>
        </div>
      }
    >
      <div className="max-w-4xl mx-auto rounded-2xl bg-[#121A2B] border border-white/[0.08] flex flex-col h-[calc(100vh-12rem)] min-h-[540px] overflow-hidden">
        {/* Live Voice Call Strip */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#0D1220] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-end gap-1 h-5 shrink-0">
              {[0.4, 0.85, 1, 0.65].map((w, i) => {
                const barH =
                  callStatus === 'speaking'
                    ? 8 + Math.round(w * 11)
                    : callStatus === 'listening'
                      ? 5 + Math.round(micLevel * w * 14)
                      : 4;
                return (
                  <span
                    key={i}
                    className="w-1 rounded-full transition-all duration-100"
                    style={{
                      height: `${Math.min(20, barH)}px`,
                      backgroundColor:
                        callStatus === 'speaking'
                          ? '#22D3EE'
                          : callStatus === 'listening'
                            ? '#22C55E'
                            : '#64748B',
                    }}
                  />
                );
              })}
            </div>
            <div className="min-w-0">
              <p className={`text-xs font-semibold truncate ${statusLabels[callStatus].tone}`}>
                {statusLabels[callStatus].label}
              </p>
              {voiceNotice && (
                <p className="text-[11px] text-[#F59E0B] truncate">{voiceNotice}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isLiveConnected && session && (
              <button
                type="button"
                onClick={() => void connectLiveInterview(session.id, turns.length === 0)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {callStatus === 'error' ? 'Retry Live Voice' : 'Start Live Voice'}
              </button>
            )}

            {isLiveConnected && (
              <>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    muted
                      ? 'bg-[#F59E0B]/20 border-[#F59E0B]/40 text-[#F59E0B]'
                      : 'bg-[#121A2B] border-white/[0.12] text-[#F8FAFC]'
                  }`}
                >
                  {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#22C55E]" />}
                  {muted ? 'Unmute' : 'Mute'}
                </button>

                <button
                  type="button"
                  onClick={handleInterruptAi}
                  disabled={callStatus !== 'speaking'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22D3EE]/15 border border-[#22D3EE]/40 text-[#22D3EE] text-xs font-medium disabled:opacity-40"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                  Stop AI
                </button>

                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121A2B] border border-white/[0.12] text-xs text-[#CBD5E1]"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {paused ? 'Resume' : 'Pause'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowTextBox((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs text-[#94A3B8] hover:text-white"
            >
              <Keyboard className="w-3.5 h-3.5" />
              {showTextBox ? 'Hide Type' : 'Type'}
            </button>
          </div>
        </div>

        {/* Live Transcript & Evaluations */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {turns.length === 0 && !interimAiText && !interimUserText && (
            <div className="h-full flex flex-col items-center justify-center text-center py-10">
              <Volume2 className="w-8 h-8 text-[#22D3EE] mb-3" />
              <p className="text-sm font-medium text-[#F8FAFC]">
                Your live AI interviewer is joining the call...
              </p>
              <p className="text-xs text-[#94A3B8] mt-1 max-w-md">
                Speak naturally when asked a question. Live spoken feedback and question-by-question
                scores will appear here as you finish each turn.
              </p>
            </div>
          )}

          {turns.map((t, idx) => (
            <div key={idx} className="space-y-2">
              <div className={`flex ${t.role === 'candidate' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    t.role === 'candidate'
                      ? 'bg-[#8B5CF6] text-white'
                      : 'bg-[#080B14] border border-white/[0.08] text-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1">
                    <span className="text-[11px] font-medium opacity-75">
                      {t.role === 'candidate' ? 'Your Answer' : 'AI Interviewer'}
                    </span>
                    {t.role === 'interviewer' && (
                      <button
                        type="button"
                        onClick={() => void playQuestionAudio(t.text)}
                        className="text-[#22D3EE] hover:text-white"
                        title="Replay question audio"
                      >
                        <Play className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap">{t.text}</p>
                </div>
              </div>
              {t.eval && (
                <div className="flex justify-end">
                  <div className="max-w-[80%] text-xs text-[#94A3B8] bg-[#080B14]/70 border border-white/[0.06] rounded-lg px-3 py-2">
                    <span className="font-mono text-[#22D3EE] tabular-nums">
                      Tech {t.eval.technicalScore}% · Comm {t.eval.communicationScore}%
                    </span>{' '}
                    — {t.eval.feedback}
                  </div>
                </div>
              )}
            </div>
          ))}

          {interimUserText && (
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl px-4 py-3 text-sm bg-[#8B5CF6]/55 text-white italic">
                {interimUserText}
              </div>
            </div>
          )}

          {interimAiText && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl px-4 py-3 text-sm bg-[#080B14]/90 border border-[#22D3EE]/35 text-[#F8FAFC]">
                <span className="block text-[11px] font-medium text-[#22D3EE] mb-1">
                  AI Interviewer (speaking)
                </span>
                {interimAiText}
              </div>
            </div>
          )}

          {submitting && (
            <p className="text-xs text-[#94A3B8]">
              Evaluating your answer and preparing the next prompt...
            </p>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Optional Collapsible Text Fallback */}
        {showTextBox && (
          <form
            onSubmit={handleSubmitAnswer}
            className="p-4 border-t border-white/[0.08] bg-[#0D1220] flex items-end gap-3"
          >
            <textarea
              rows={2}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Type a fallback answer if your microphone is unavailable..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#080B14] border border-white/[0.1] text-sm resize-none focus:outline-none focus:border-[#8B5CF6]"
            />

            <button
              type="submit"
              disabled={submitting || !answerText.trim()}
              className="px-5 h-11 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 shrink-0"
            >
              <Send className="w-4 h-4" />
              Submit
            </button>
          </form>
        )}
      </div>
    </AppLayout>
  );
}

export function InterviewReportPage() {
  const { id } = useParams();
  const [data, setData] = useState<{
    session: InterviewSession;
    report: {
      overallScore: number;
      technicalScore: number;
      communicationScore: number;
      grammarScore: number;
      summary: string;
      recommendedTopics: string[];
      preparationPlan: string[];
    } | null;
    answers: Array<{
      id: number;
      questionText: string;
      userAnswer: string;
      technicalScore: number;
      communicationScore: number;
      grammarScore: number;
      clarityScore: number;
      feedback: string;
      missingConcepts: string[];
      mistakes: string[];
      betterAnswer: string;
    }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    authFetch(`/api/interview/sessions/${id}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <AppLayout
      title="Interview Evaluation Report"
      breadcrumb="Detailed Performance Breakdown"
      backTo="/interview/setup"
      action={
        <Link
          to="/interview/setup"
          className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium whitespace-nowrap"
        >
          New Interview
        </Link>
      }
    >
      {loading ? (
        <p className="text-sm text-[#94A3B8]">Loading report...</p>
      ) : !data?.report ? (
        <EmptyState
          title="Report not generated yet"
          description="Finish the live interview session to compute your detailed evaluation report."
          actionLabel="Return to Interview"
          onAction={() => (window.location.href = `/interview/room/${id}`)}
        />
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[#22C55E] text-xs font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  Completed Evaluation
                </div>
                <h2 className="font-display text-2xl font-bold mt-1">
                  {data.session.jobRole} · {data.session.interviewType}
                </h2>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#94A3B8]">Overall Score</p>
                <p className="font-mono text-3xl font-bold text-[#22D3EE] tabular-nums">
                  {data.report.overallScore}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-6 pt-5 border-t border-white/[0.06]">
              <div>
                <p className="text-xs text-[#94A3B8]">Technical Accuracy</p>
                <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                  {data.report.technicalScore}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Communication</p>
                <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                  {data.report.communicationScore}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">English Grammar</p>
                <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                  {data.report.grammarScore}%
                </p>
              </div>
            </div>

            <p className="mt-5 text-sm text-[#CBD5E1] leading-relaxed">{data.report.summary}</p>
          </div>

          {/* Recommended Topics & Next Plan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6">
              <h3 className="font-display font-semibold text-base mb-3">Recommended Topics</h3>
              <ul className="space-y-2 text-sm text-[#CBD5E1]">
                {data.report.recommendedTopics.map((t) => (
                  <li key={t}>· {t}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6">
              <h3 className="font-display font-semibold text-base mb-3">
                Next Interview Preparation Plan
              </h3>
              <ol className="space-y-2 text-sm text-[#CBD5E1]">
                {data.report.preparationPlan.map((step, i) => (
                  <li key={step}>
                    {i + 1}. {step}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Question-Wise Breakdown */}
          <div className="space-y-4">
            <h3 className="font-display font-semibold text-lg">Question-Wise Evaluation</h3>
            {data.answers.map((a, idx) => (
              <div
                key={a.id}
                className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-sm text-[#F8FAFC]">
                    Q{idx + 1}. {a.questionText}
                  </p>
                  <span className="font-mono text-xs text-[#22D3EE] tabular-nums">
                    Tech {a.technicalScore}% · Comm {a.communicationScore}% · Grammar {a.grammarScore}%
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-[#080B14] border border-white/[0.06] text-xs">
                  <p className="text-[#94A3B8] mb-1">Your Answer</p>
                  <p className="text-[#F8FAFC] leading-relaxed">{a.userAnswer}</p>
                </div>
                <p className="text-xs text-[#CBD5E1]">{a.feedback}</p>
                {a.missingConcepts.length > 0 && (
                  <p className="text-xs text-[#F59E0B]">
                    Missing concepts: {a.missingConcepts.join(', ')}
                  </p>
                )}
                {a.betterAnswer && (
                  <div className="p-3.5 rounded-lg bg-[#22C55E]/5 border border-[#22C55E]/20 text-xs">
                    <p className="text-[#22C55E] font-medium mb-1">Model Answer Suggestion</p>
                    <p className="text-[#CBD5E1] leading-relaxed">{a.betterAnswer}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
