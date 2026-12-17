import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookMarked,
  CheckCircle2,
  History,
  Keyboard,
  MessageSquareText,
  Mic,
  MicOff,
  Pause,
  PhoneCall,
  PhoneOff,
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
  type LiveTranscriptMessage,
  type LiveVoiceStatus,
} from '../lib/liveVoiceClient.ts';

const CATEGORIES = [
  'Daily Life',
  'Self Introduction',
  'College Life',
  'Friends Conversation',
  'Office Communication',
  'Workplace English',
  'Interview Communication',
  'HR Conversation',
  'Professional Communication',
  'Public Speaking',
  'Debate Practice',
  'Free Conversation',
];

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];
const VOICES = [
  { id: 'Kore', label: 'Kore — Warm & Clear' },
  { id: 'Zephyr', label: 'Zephyr — Natural & Friendly' },
  { id: 'Puck', label: 'Puck — Energetic & Crisp' },
  { id: 'Charon', label: 'Charon — Calm & Steady' },
  { id: 'Fenrir', label: 'Fenrir — Deep & Confident' },
];

interface TutorMessage {
  id: number;
  sender: 'user' | 'ai';
  content: string;
  createdAt: string;
}

interface GrammarCorrection {
  id: number;
  originalSentence: string;
  correctedSentence: string;
  mistakeType: string;
  explanation: string;
  naturalAlternative: string;
}

interface VocabTip {
  word: string;
  meaning: string;
  example: string;
}

interface TutorSession {
  id: number;
  topic: string;
  category: string;
  difficulty: string;
  status: string;
  grammarScore: number | null;
  fluencyScore: number | null;
  vocabularyScore: number | null;
  sentenceScore: number | null;
  pronunciationScore: number | null;
  areasToImprove: string[];
  summaryFeedback: string | null;
  createdAt: string;
}

export function EnglishTutorPage() {
  const { profile, pushToast } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paramCategory = searchParams.get('category');
  const paramTopic = searchParams.get('topic');
  const paramAutostart = searchParams.get('autostart') === '1';

  const [category, setCategory] = useState(
    paramCategory && CATEGORIES.includes(paramCategory) ? paramCategory : 'Interview Communication',
  );
  const [topic, setTopic] = useState(
    paramTopic?.trim() || 'Talking about my projects clearly',
  );
  const [difficulty, setDifficulty] = useState(profile?.englishProficiency || 'Intermediate');
  const [selectedVoice, setSelectedVoice] = useState(profile?.voicePreference || 'Kore');
  const autostartTriggeredRef = useRef(false);

  const [session, setSession] = useState<TutorSession | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [corrections, setCorrections] = useState<GrammarCorrection[]>([]);
  const [vocabTips, setVocabTips] = useState<VocabTip[]>([]);

  const [callStatus, setCallStatus] = useState<LiveVoiceStatus>('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [interimUserText, setInterimUserText] = useState('');
  const [interimAiText, setInterimAiText] = useState('');
  const [showTranscript, setShowTranscript] = useState(false);
  const [showTextFallback, setShowTextFallback] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [analyzingFeedback, setAnalyzingFeedback] = useState(false);
  const [usedVoice, setUsedVoice] = useState(true);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [voiceUnavailableNotice, setVoiceUnavailableNotice] = useState<string | null>(null);

  const liveClientRef = useRef<LiveVoiceClient | null>(null);
  const replayAudioRef = useRef<HTMLAudioElement | null>(null);
  const pendingUtterancesRef = useRef<string[]>([]);
  const sessionIdRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const stopAllLiveResources = useCallback(() => {
    liveClientRef.current?.disconnect();
    liveClientRef.current = null;
    if (replayAudioRef.current) {
      replayAudioRef.current.pause();
      replayAudioRef.current = null;
    }
    setPlayingId(null);
    setCallStatus('idle');
    setMicLevel(0);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, interimAiText, interimUserText]);

  // Call duration timer while active
  useEffect(() => {
    if (!session || session.status === 'completed' || callStatus === 'idle') return;
    if (paused) return;
    const t = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [session, callStatus, paused]);

  // Cleanup live call and replay audio when unmounting
  useEffect(() => {
    return () => {
      stopAllLiveResources();
    };
  }, [stopAllLiveResources]);

  const handleSafeBack = useCallback(() => {
    stopAllLiveResources();
    if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate('/dashboard');
    }
  }, [navigate, stopAllLiveResources]);

  const flushCoachingBatch = useCallback(
    async (sid: number, force = false) => {
      const batch = pendingUtterancesRef.current;
      if (batch.length === 0) return;
      if (!force && batch.length < 1) return;

      const toAnalyze = [...batch];
      pendingUtterancesRef.current = [];
      setAnalyzingFeedback(true);

      try {
        const res = await authFetch(`/api/tutor/sessions/${sid}/coach-batch`, {
          method: 'POST',
          body: JSON.stringify({ utterances: toAnalyze }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.corrections) && data.corrections.length > 0) {
          setCorrections((prev) => [...data.corrections, ...prev]);
        }
        if (data.vocabularyTip) {
          setVocabTips((prev) => {
            const exists = prev.some(
              (v) => v.word.toLowerCase() === data.vocabularyTip.word.toLowerCase(),
            );
            return exists ? prev : [data.vocabularyTip, ...prev.slice(0, 5)];
          });
        }
      } catch {
        // Non-intrusive background coaching should never disrupt the voice call
      } finally {
        setAnalyzingFeedback(false);
      }
    },
    [],
  );

  const appendSavedMessage = useCallback((msg: LiveTranscriptMessage) => {
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
  }, []);

  const connectLiveCall = useCallback(
    async (sid: number, voiceName: string) => {
      liveClientRef.current?.disconnect();
      setVoiceUnavailableNotice(null);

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
        onTurnSaved: (msg) => {
          appendSavedMessage(msg);
          if (msg.sender === 'user') {
            setInterimUserText('');
            pendingUtterancesRef.current.push(msg.content);
          }
        },
        onTurnComplete: (userMsg, aiMsg) => {
          if (userMsg) {
            appendSavedMessage(userMsg);
            pendingUtterancesRef.current.push(userMsg.content);
          }
          if (aiMsg) {
            appendSavedMessage(aiMsg);
          }
          setInterimUserText('');
          setInterimAiText('');
          if (sessionIdRef.current) {
            void flushCoachingBatch(sessionIdRef.current, false);
          }
        },
        onError: (msg) => {
          setVoiceUnavailableNotice(msg);
          setShowTextFallback(true);
          pushToast({
            type: 'error',
            title: 'Voice stream interrupted',
            message: `${msg} You can still continue via text below.`,
          });
        },
        onClose: () => {
          setCallStatus('paused');
        },
      });

      liveClientRef.current = client;
      try {
        await client.connect({ sessionId: sid, voiceName, greet: true });
        setUsedVoice(true);
        setMuted(false);
        setPaused(false);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Microphone or live voice connection unavailable.';
        setCallStatus('error');
        setVoiceUnavailableNotice(message);
        setShowTextFallback(true);
        setUsedVoice(false);
        pushToast({
          type: 'info',
          title: 'Switched to fallback input',
          message: 'Allow microphone access to talk live, or type below.',
        });
      }
    },
    [appendSavedMessage, flushCoachingBatch, pushToast],
  );

  const startNewVoiceSession = useCallback(
    async (opts?: { cat?: string; top?: string; diff?: string; voice?: string }) => {
      if (starting) return;
      setStarting(true);
      try {
        const healthResponse = await fetch('/api/health');
        if (!healthResponse.ok) {
          throw new Error('Could not verify live voice service availability.');
        }
        const health = (await healthResponse.json()) as { geminiConfigured?: boolean };
        if (!health.geminiConfigured) {
          throw new Error(
            'Live voice is not configured. Set GEMINI_API_KEY in the server environment and restart the server.',
          );
        }

        const res = await authFetch('/api/tutor/sessions', {
          method: 'POST',
          body: JSON.stringify({
            category: opts?.cat || category,
            topic: opts?.top || topic,
            difficulty: opts?.diff || difficulty,
            mode: 'live_voice',
          }),
        }, true);
        const data = await res.json();
        if (!res.ok) {
          const code = typeof data.code === 'string' ? ` (${data.code})` : '';
          throw new Error(`${data.error || 'Could not start session'}${code}`);
        }

        sessionIdRef.current = data.session.id;
        pendingUtterancesRef.current = [];
        setSession(data.session);
        setMessages(data.messages || []);
        setCorrections([]);
        setVocabTips([]);
        setElapsedSeconds(0);
        setInterimUserText('');
        setInterimAiText('');
        setShowTextFallback(false);

        await connectLiveCall(data.session.id, opts?.voice || selectedVoice);
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Unable to start call',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      } finally {
        setStarting(false);
      }
    },
    [category, connectLiveCall, difficulty, pushToast, selectedVoice, starting, topic],
  );

  useEffect(() => {
    if (paramAutostart && paramTopic?.trim() && !autostartTriggeredRef.current && !session) {
      autostartTriggeredRef.current = true;
      void startNewVoiceSession({
        cat: paramCategory && CATEGORIES.includes(paramCategory) ? paramCategory : 'Interview Communication',
        top: paramTopic.trim(),
        diff: difficulty,
        voice: selectedVoice,
      });
    }
  }, [difficulty, paramAutostart, paramCategory, paramTopic, selectedVoice, session, startNewVoiceSession]);

  const handleStartCall = async (e: React.FormEvent) => {
    e.preventDefault();
    await startNewVoiceSession();
  };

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

  const handleSendTextFallback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !textInput.trim()) return;
    const text = textInput.trim();
    setTextInput('');

    // If live session is active, feed text directly into the live voice conversation
    if (liveClientRef.current && callStatus !== 'error' && callStatus !== 'idle') {
      liveClientRef.current.sendTextFallback(text);
      return;
    }

    // Otherwise fall back to REST turn endpoint
    try {
      const optimisticId = Date.now();
      setMessages((prev) => [
        ...prev,
        { id: optimisticId, sender: 'user', content: text, createdAt: new Date().toISOString() },
      ]);
      const res = await authFetch(`/api/tutor/sessions/${session.id}/message`, {
        method: 'POST',
        body: JSON.stringify({ content: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tutor reply failed');
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticId),
        data.userMessage,
        data.aiMessage,
      ]);
      if (data.correction) setCorrections((prev) => [data.correction, ...prev]);
      if (data.vocabularyTip) setVocabTips((prev) => [data.vocabularyTip, ...prev.slice(0, 5)]);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Could not send message',
        message: err instanceof Error ? err.message : 'Try again.',
      });
    }
  };

  const playTtsAudio = async (text: string, msgId?: number) => {
    try {
      if (replayAudioRef.current) {
        replayAudioRef.current.pause();
        replayAudioRef.current = null;
      }
      if (msgId) setPlayingId(msgId);
      const res = await authFetch('/api/tutor/tts', {
        method: 'POST',
        body: JSON.stringify({ text, voice: selectedVoice }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.audioBase64) {
        const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
        replayAudioRef.current = audio;
        audio.onended = () => {
          if (replayAudioRef.current === audio) replayAudioRef.current = null;
          setPlayingId(null);
        };
        await audio.play();
      }
    } catch {
      setPlayingId(null);
    }
  };

  const handleEndSession = async () => {
    if (!session || ending) return;
    setEnding(true);
    stopAllLiveResources();

    try {
      // Flush any remaining spoken sentences for non-intrusive feedback before final report
      await flushCoachingBatch(session.id, true);

      const res = await authFetch(`/api/tutor/sessions/${session.id}/end`, {
        method: 'POST',
        body: JSON.stringify({ usedVoice }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate report');
      setSession(data.session);
      pushToast({ type: 'success', title: 'Voice session completed & scored' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Report generation failed',
        message: err instanceof Error ? err.message : 'Try again.',
      });
    } finally {
      setEnding(false);
    }
  };

  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const ss = String(elapsedSeconds % 60).padStart(2, '0');

  const statusMeta: Record<LiveVoiceStatus, { label: string; tone: string }> = {
    idle: { label: 'Ready to connect', tone: 'text-[#94A3B8]' },
    connecting: { label: 'Connecting live voice call...', tone: 'text-[#22D3EE]' },
    listening: { label: 'Listening — speak naturally', tone: 'text-[#22C55E]' },
    thinking: { label: 'Thinking...', tone: 'text-[#8B5CF6]' },
    speaking: { label: 'AI Partner speaking', tone: 'text-[#22D3EE]' },
    muted: { label: 'Microphone muted', tone: 'text-[#F59E0B]' },
    paused: { label: 'Call paused', tone: 'text-[#94A3B8]' },
    error: { label: 'Microphone fallback mode', tone: 'text-[#F59E0B]' },
  };

  const latestAiLine =
    interimAiText ||
    [...messages].reverse().find((m) => m.sender === 'ai')?.content ||
    'Connecting to your speaking partner...';

  return (
    <AppLayout
      title="AI English Speaking Partner"
      breadcrumb="Real-Time Two-Way Voice Call"
      onBack={handleSafeBack}
      action={
        <Link
          to="/tutor/history"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#121A2B] border border-white/[0.08] hover:border-white/20 text-xs font-medium whitespace-nowrap"
        >
          <History className="w-3.5 h-3.5" />
          Session History
        </Link>
      }
    >
      {!session ? (
        <div className="max-w-3xl mx-auto rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold">Start a Live Voice Conversation</h2>
              <p className="text-sm text-[#94A3B8] mt-1">
                Speak freely as if on a real phone call. Your AI English partner listens continuously,
                responds naturally with voice, and logs helpful feedback silently on the side.
              </p>
            </div>
          </div>

          <form onSubmit={handleStartCall} className="mt-6 space-y-5">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-2">
                Conversation category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors border ${
                      category === cat
                        ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                        : 'bg-[#080B14] border-white/[0.08] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Conversation topic
                </label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Difficulty level
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`py-2.5 rounded-lg text-xs font-medium border transition-colors ${
                        difficulty === d
                          ? 'bg-[#22D3EE]/15 border-[#22D3EE] text-[#22D3EE]'
                          : 'bg-[#080B14] border-white/[0.08] text-[#94A3B8]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                AI partner voice
              </label>
              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                className="w-full sm:w-80 px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={starting}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2.5"
            >
              <PhoneCall className="w-4 h-4" />
              {starting ? 'Connecting Call...' : 'Start Live Voice Call'}
            </button>
          </form>
        </div>
      ) : session.status === 'completed' ? (
        <div className="max-w-3xl mx-auto rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 sm:p-8">
          <div className="flex items-center gap-3 text-[#22C55E] mb-2">
            <CheckCircle2 className="w-5 h-5" />
            <span className="text-sm font-semibold">Voice Session Report Complete</span>
          </div>
          <h2 className="font-display text-2xl font-bold">{session.topic}</h2>
          <p className="text-xs text-[#94A3B8] mt-1">
            {session.category} · {session.difficulty}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6">
            <div className="p-4 rounded-xl bg-[#080B14] border border-white/[0.06]">
              <p className="text-xs text-[#94A3B8]">Grammar</p>
              <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                {session.grammarScore ?? 0}%
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#080B14] border border-white/[0.06]">
              <p className="text-xs text-[#94A3B8]">Fluency</p>
              <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                {session.fluencyScore ?? 0}%
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#080B14] border border-white/[0.06]">
              <p className="text-xs text-[#94A3B8]">Vocabulary</p>
              <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                {session.vocabularyScore ?? 0}%
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#080B14] border border-white/[0.06]">
              <p className="text-xs text-[#94A3B8]">Sentences</p>
              <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                {session.sentenceScore ?? 0}%
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#080B14] border border-white/[0.06]">
              <p className="text-xs text-[#94A3B8]">Pronunciation</p>
              <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                {session.pronunciationScore !== null ? `${session.pronunciationScore}%` : 'Text mode'}
              </p>
            </div>
          </div>

          <div className="mt-6 p-4 rounded-xl bg-[#080B14] border border-white/[0.06]">
            <p className="text-xs text-[#22D3EE] font-medium">Summary Feedback</p>
            <p className="text-sm text-[#F8FAFC] mt-1 leading-relaxed">{session.summaryFeedback}</p>
          </div>

          {session.areasToImprove && session.areasToImprove.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-[#94A3B8] mb-2">Areas to Improve</p>
              <ul className="space-y-1.5 text-sm text-[#CBD5E1]">
                {session.areasToImprove.map((area) => (
                  <li key={area}>· {area}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              onClick={() => setSession(null)}
              className="px-5 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium"
            >
              Start New Voice Call
            </button>
            <Link
              to="/tutor/history"
              className="px-5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm font-medium"
            >
              View All Sessions
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Primary Live Voice Call Stage */}
          <div className="lg:col-span-7 flex flex-col justify-between min-h-[540px] rounded-2xl bg-[#121A2B] border border-white/[0.08] overflow-hidden">
            {/* Call Header */}
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4 bg-[#0D1220]">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{session.topic}</p>
                <p className="text-xs text-[#94A3B8]">
                  {session.category} · {session.difficulty} · Voice: {selectedVoice}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-xs text-[#22D3EE] tabular-nums">{mm}:{ss}</span>
                <button
                  type="button"
                  onClick={() => setShowTranscript((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    showTranscript
                      ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white'
                      : 'bg-[#080B14] border-white/[0.1] text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  Transcript
                </button>
              </div>
            </div>

            {/* Center Voice Stage or Expandable Transcript */}
            {showTranscript ? (
              <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[380px]">
                {messages.length === 0 && !interimAiText && !interimUserText && (
                  <p className="text-xs text-[#94A3B8] text-center py-8">
                    Live captions will appear here as you and your AI partner speak.
                  </p>
                )}
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        m.sender === 'user'
                          ? 'bg-[#8B5CF6] text-white'
                          : 'bg-[#080B14] border border-white/[0.08] text-[#F8FAFC]'
                      }`}
                    >
                      <p>{m.content}</p>
                    </div>
                    {m.sender === 'ai' && (
                      <button
                        type="button"
                        onClick={() => playTtsAudio(m.content, m.id)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#22D3EE]"
                      >
                        <Play className="w-3 h-3" />
                        {playingId === m.id ? 'Playing...' : 'Replay'}
                      </button>
                    )}
                  </div>
                ))}
                {interimUserText && (
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm bg-[#8B5CF6]/50 text-white/90 italic">
                      {interimUserText}
                    </div>
                  </div>
                )}
                {interimAiText && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm bg-[#080B14]/80 border border-[#22D3EE]/30 text-[#F8FAFC]">
                      {interimAiText}
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-8 text-center">
                {/* Live Acoustic Orb & Meter */}
                <div className="relative flex items-center justify-center my-4">
                  <div
                    className="w-36 h-36 rounded-full border-2 flex items-center justify-center transition-transform duration-150"
                    style={{
                      borderColor:
                        callStatus === 'speaking'
                          ? '#22D3EE'
                          : callStatus === 'listening'
                            ? '#22C55E'
                            : callStatus === 'muted'
                              ? '#F59E0B'
                              : '#8B5CF6',
                      backgroundColor:
                        callStatus === 'speaking'
                          ? 'rgba(34, 211, 238, 0.08)'
                          : 'rgba(139, 92, 246, 0.08)',
                      transform: `scale(${
                        callStatus === 'speaking'
                          ? 1.07
                          : callStatus === 'listening'
                            ? 1 + micLevel * 0.18
                            : 1
                      })`,
                    }}
                  >
                    <div className="flex items-end gap-1.5 h-10">
                      {[0.35, 0.65, 1, 0.7, 0.4].map((weight, idx) => {
                        const activeHeight =
                          callStatus === 'speaking'
                            ? 14 + Math.round(weight * 22)
                            : callStatus === 'listening'
                              ? 8 + Math.round(micLevel * weight * 30)
                              : 6;
                        return (
                          <span
                            key={idx}
                            className="w-1.5 rounded-full transition-all duration-100"
                            style={{
                              height: `${Math.min(38, activeHeight)}px`,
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
                  </div>
                </div>

                {/* Live Call Status */}
                <p className={`text-sm font-semibold ${statusMeta[callStatus].tone}`}>
                  {statusMeta[callStatus].label}
                </p>

                {/* Concise Live Caption Strip */}
                <div className="mt-5 max-w-lg w-full rounded-xl bg-[#080B14]/80 border border-white/[0.06] px-4 py-3 text-left">
                  <p className="text-[11px] font-medium text-[#22D3EE] mb-1">
                    {interimUserText ? 'You (speaking)' : 'AI Speaking Partner'}
                  </p>
                  <p className="text-sm text-[#F8FAFC] leading-relaxed">
                    {interimUserText || latestAiLine}
                  </p>
                </div>

                {voiceUnavailableNotice && (
                  <p className="mt-3 text-xs text-[#F59E0B] max-w-md">{voiceUnavailableNotice}</p>
                )}
              </div>
            )}

            {/* Minimal Hidden-by-Default Text Fallback Drawer */}
            {showTextFallback && (
              <form
                onSubmit={handleSendTextFallback}
                className="px-4 py-3 border-t border-white/[0.08] bg-[#080B14] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Type a fallback message if your mic is unavailable..."
                  className="flex-1 px-3.5 py-2 rounded-lg bg-[#121A2B] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="submit"
                  disabled={!textInput.trim()}
                  className="px-3.5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </form>
            )}

            {/* Voice Call Control Dock */}
            <div className="p-4 border-t border-white/[0.08] bg-[#0D1220] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  disabled={callStatus === 'error'}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    muted
                      ? 'bg-[#F59E0B]/20 border border-[#F59E0B]/50 text-[#F59E0B]'
                      : 'bg-[#121A2B] border border-white/[0.12] text-[#F8FAFC] hover:border-[#22C55E]'
                  }`}
                >
                  {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-[#22C55E]" />}
                  {muted ? 'Unmute' : 'Mute'}
                </button>

                <button
                  type="button"
                  onClick={handleInterruptAi}
                  disabled={callStatus !== 'speaking'}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#121A2B] border border-white/[0.12] text-xs font-medium text-[#22D3EE] disabled:opacity-40 hover:border-[#22D3EE]"
                  title="Stop AI voice immediately so you can speak"
                >
                  <VolumeX className="w-4 h-4" />
                  Stop AI
                </button>

                <button
                  type="button"
                  onClick={handleTogglePause}
                  disabled={callStatus === 'error'}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#121A2B] border border-white/[0.12] text-xs font-medium text-[#CBD5E1] disabled:opacity-40"
                >
                  {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  {paused ? 'Resume' : 'Pause'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowTextFallback((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#080B14] border border-white/[0.08] text-xs text-[#94A3B8] hover:text-white"
                  title="Show or hide optional text fallback"
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{showTextFallback ? 'Hide Type' : 'Type'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleEndSession}
                disabled={ending}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/90 hover:bg-red-500 text-white text-xs font-semibold transition-colors"
              >
                <PhoneOff className="w-4 h-4" />
                {ending ? 'Scoring...' : 'End & Score'}
              </button>
            </div>
          </div>

          {/* Non-Intrusive Grammar & Vocabulary Panel */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-semibold text-base">Grammar Correction Panel</h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Spoken gently at turn boundaries &amp; logged here with clear explanations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => session && void flushCoachingBatch(session.id, true)}
                  disabled={analyzingFeedback}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#080B14] border border-white/[0.08] text-[11px] text-[#22D3EE] hover:border-[#22D3EE]/50 shrink-0"
                >
                  <RefreshCw className={`w-3 h-3 ${analyzingFeedback ? 'animate-spin' : ''}`} />
                  {analyzingFeedback ? 'Checking...' : 'Update'}
                </button>
              </div>

              <div className="mt-4 space-y-3 max-h-[320px] overflow-y-auto pr-1">
                {corrections.length === 0 ? (
                  <p className="text-xs text-[#94A3B8] py-6 text-center border border-dashed border-white/[0.08] rounded-xl">
                    Speak naturally for a couple of turns—gentle grammar notes and natural phrasing
                    suggestions will appear here automatically.
                  </p>
                ) : (
                  corrections.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 rounded-xl bg-[#080B14] border border-white/[0.06] space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between text-[#F59E0B] font-medium">
                        <span>{c.mistakeType}</span>
                      </div>
                      <div>
                        <span className="text-[#94A3B8]">Said: </span>
                        <span className="line-through text-red-300/80">{c.originalSentence}</span>
                      </div>
                      <div>
                        <span className="text-[#94A3B8]">Better: </span>
                        <span className="text-[#22C55E] font-medium">{c.correctedSentence}</span>
                      </div>
                      <p className="text-[#CBD5E1] leading-relaxed">{c.explanation}</p>
                      <div className="pt-1 border-t border-white/[0.06]">
                        <span className="text-[#22D3EE]">Natural phrasing: </span>
                        <span className="text-[#F8FAFC]">{c.naturalAlternative}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <BookMarked className="w-4 h-4 text-[#22D3EE]" />
                  <h3 className="font-display font-semibold text-base">Useful Vocabulary</h3>
                </div>
                <Volume2 className="w-3.5 h-3.5 text-[#94A3B8]" />
              </div>
              {vocabTips.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  Helpful vocabulary upgrades based on your spoken conversation will collect here at
                  natural pauses.
                </p>
              ) : (
                <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                  {vocabTips.map((v, i) => (
                    <div
                      key={`${v.word}-${i}`}
                      className="p-3 rounded-lg bg-[#080B14] border border-white/[0.06] text-xs"
                    >
                      <p className="font-semibold text-[#22D3EE]">{v.word}</p>
                      <p className="text-[#CBD5E1] mt-0.5">{v.meaning}</p>
                      {v.example && (
                        <p className="text-[#94A3B8] italic mt-1">&ldquo;{v.example}&rdquo;</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export function EnglishHistoryPage() {
  const [sessions, setSessions] = useState<TutorSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/tutor/sessions')
      .then((r) => r.json())
      .then((d) => setSessions(d.sessions || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout
      title="English Session History"
      breadcrumb="AI English Tutor"
      backTo="/tutor"
      action={
        <Link
          to="/tutor"
          className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium whitespace-nowrap"
        >
          New Voice Call
        </Link>
      }
    >
      {loading ? (
        <p className="text-sm text-[#94A3B8]">Loading sessions...</p>
      ) : sessions.length === 0 ? (
        <EmptyState
          title="No English sessions yet"
          description="Start your first live voice conversation with the AI English Speaking Partner to build your history."
          actionLabel="Start Voice Call"
          onAction={() => (window.location.href = '/tutor')}
        />
      ) : (
        <div className="rounded-xl bg-[#121A2B] border border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] text-xs text-[#94A3B8]">
                <tr>
                  <th className="py-3.5 px-4">Topic</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Level</th>
                  <th className="py-3.5 px-4 text-right">Grammar</th>
                  <th className="py-3.5 px-4 text-right">Fluency</th>
                  <th className="py-3.5 px-4 text-right">Vocabulary</th>
                  <th className="py-3.5 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4 font-medium text-[#F8FAFC]">{s.topic}</td>
                    <td className="py-3.5 px-4 text-[#94A3B8]">{s.category}</td>
                    <td className="py-3.5 px-4 text-[#94A3B8]">{s.difficulty}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {s.grammarScore !== null ? `${s.grammarScore}%` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {s.fluencyScore !== null ? `${s.fluencyScore}%` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {s.vocabularyScore !== null ? `${s.vocabularyScore}%` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#94A3B8] font-mono tabular-nums">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
