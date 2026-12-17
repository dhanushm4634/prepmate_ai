import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Copy,
  Flag,
  Keyboard,
  Mic,
  MicOff,
  Pause,
  Play,
  RefreshCw,
  Send,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppLayout, EmptyState } from '../components/AppLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch, getAuthToken } from '../lib/firebase.ts';
import {
  LiveVoiceClient,
  getWebSocketUrl,
  type LiveGdMessagePayload,
  type LiveVoiceStatus,
} from '../lib/liveVoiceClient.ts';

const GD_TOPICS = [
  'Artificial Intelligence and Employment',
  'Cybersecurity Challenges in a Connected World',
  'Work From Home vs Office',
  'Social Media Impact on Youth',
  'Digital India and FinTech Growth',
  'Online Education vs Traditional Classrooms',
  'Data Privacy in the Era of AI',
  'Technology and Society',
  'Environmental Sustainability & Green Tech',
  'Startup Culture vs Corporate Careers',
];

interface GdRoom {
  id: number;
  roomCode: string;
  mode: string;
  topic: string;
  status: string;
  durationSeconds: number;
  createdAt: string;
}

interface GdParticipant {
  id?: number;
  uid?: string;
  displayName: string;
  personaRole: string;
  isAi?: boolean;
  isMuted?: boolean;
}

interface GdMessage {
  id: number;
  senderName: string;
  senderRole: string;
  isAi: boolean;
  content: string;
  createdAt: string;
}

interface GdReport {
  overallScore: number;
  communicationScore: number;
  grammarScore: number;
  clarityScore: number;
  logicalThinkingScore: number;
  teamParticipationScore: number;
  leadershipScore: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
}

export function GroupDiscussionDashboardPage() {
  const { pushToast } = useAuth();
  const navigate = useNavigate();
  const [topic, setTopic] = useState(GD_TOPICS[0]);
  const [customTopic, setCustomTopic] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [rooms, setRooms] = useState<GdRoom[]>([]);

  useEffect(() => {
    authFetch('/api/gd/rooms')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.rooms) setRooms(d.rooms);
      })
      .catch(() => {});
  }, []);

  const createRoom = async (mode: 'ai' | 'friends') => {
    setCreating(true);
    try {
      const selectedTopic = customTopic.trim() || topic;
      const res = await authFetch('/api/gd/rooms', {
        method: 'POST',
        body: JSON.stringify({ mode, topic: selectedTopic, durationSeconds: 480 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create room');
      navigate(
        mode === 'ai' ? `/gd/ai/${data.room.roomCode}` : `/gd/friends/${data.room.roomCode}`,
      );
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Room creation failed',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleJoinCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/gd/friends/${cleaned}`);
  };

  return (
    <AppLayout
      title="Group Discussion Studio"
      breadcrumb="AI Panel & Live Friends Rooms"
      backTo="/dashboard"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold">Start a Group Discussion</h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              Choose a placement topic and jump into a live two-way voice discussion with AI
              panelists or invite friends via a live WebRTC audio room.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-2">
              Select a curated topic
            </label>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            >
              {GD_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
              Or enter a custom topic (optional)
            </label>
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="e.g. Should open-source AI models be regulated?"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              disabled={creating}
              onClick={() => createRoom('ai')}
              className="py-3 px-4 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors"
            >
              Launch Live AI Panel GD
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => createRoom('friends')}
              className="py-3 px-4 rounded-lg bg-[#22D3EE]/15 hover:bg-[#22D3EE]/25 border border-[#22D3EE]/40 text-[#22D3EE] text-sm font-semibold transition-colors"
            >
              Create Friends Voice Room
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleJoinCode}
            className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 space-y-4"
          >
            <h3 className="font-display font-semibold text-base">Join Friend&apos;s GD Room</h3>
            <p className="text-xs text-[#94A3B8]">
              Paste the 8-character room code shared by a classmate.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="ROOM CODE"
                className="flex-1 px-3.5 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm font-mono uppercase tracking-wider"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-sm font-medium"
              >
                Join
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6">
            <h3 className="font-display font-semibold text-base mb-3">Recent GD Rooms</h3>
            {rooms.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No group discussions recorded yet.</p>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {rooms.map((r) => (
                  <Link
                    key={r.id}
                    to={
                      r.status === 'completed'
                        ? `/gd/report/${r.roomCode}`
                        : r.mode === 'ai'
                          ? `/gd/ai/${r.roomCode}`
                          : `/gd/friends/${r.roomCode}`
                    }
                    className="block p-3 rounded-lg bg-[#080B14] border border-white/[0.06] hover:border-[#8B5CF6]/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#F8FAFC] truncate">{r.topic}</p>
                      <span className="font-mono text-[11px] text-[#22D3EE] shrink-0">
                        {r.roomCode}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] mt-1">
                      {r.mode === 'ai' ? 'AI Panel' : 'Friends Room'} · {r.status}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

const PANEL_VOICE_MAP: Record<string, string> = {
  Moderator: 'Charon',
  Supporter: 'Zephyr',
  Challenger: 'Fenrir',
  Analyst: 'Kore',
  Pragmatist: 'Puck',
};

function detectSpeakerPrefix(text: string): string | null {
  const m = text.match(/^(AI Moderator|Aarav|Maya|Vikram|Neha|Rohan)\s*:/i);
  if (!m) return null;
  const raw = m[1].toLowerCase();
  if (raw === 'ai moderator') return 'AI Moderator';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function AiGdRoomPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { profile, pushToast } = useAuth();

  const [room, setRoom] = useState<GdRoom | null>(null);
  const [participants, setParticipants] = useState<GdParticipant[]>([]);
  const [messages, setMessages] = useState<GdMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(480);

  // Real-time Gemini Live voice state
  const [callStatus, setCallStatus] = useState<LiveVoiceStatus>('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [interimUserText, setInterimUserText] = useState('');
  const [interimAiText, setInterimAiText] = useState('');
  const [aiSpeakingName, setAiSpeakingName] = useState<string | null>(null);
  const [showTextBox, setShowTextBox] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const liveClientRef = useRef<LiveVoiceClient | null>(null);
  const replayAudioRef = useRef<HTMLAudioElement | null>(null);

  const stopAllLiveResources = useCallback(() => {
    liveClientRef.current?.disconnect();
    liveClientRef.current = null;
    if (replayAudioRef.current) {
      replayAudioRef.current.pause();
      replayAudioRef.current = null;
    }
    setAiSpeakingName(null);
    setCallStatus('idle');
    setMicLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopAllLiveResources();
    };
  }, [stopAllLiveResources]);

  const connectLiveGd = useCallback(
    async (roomCode: string, greet: boolean) => {
      liveClientRef.current?.disconnect();
      setVoiceNotice(null);

      const client = new LiveVoiceClient({
        onStatusChange: (status) => {
          setCallStatus(status);
          if (status !== 'speaking') {
            setAiSpeakingName(null);
          }
        },
        onMicLevel: (level) => setMicLevel(level),
        onInterimTranscript: (speaker, text) => {
          if (speaker === 'user') {
            setInterimUserText(text);
          } else {
            setInterimAiText(text);
            const detected = detectSpeakerPrefix(text);
            if (detected) setAiSpeakingName(detected);
          }
        },
        onGdMessageSaved: (saved: LiveGdMessagePayload) => {
          setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
          if (!saved.isAi) {
            setInterimUserText('');
          } else {
            setInterimAiText('');
          }
        },
        onTurnComplete: () => {
          setInterimUserText('');
          setInterimAiText('');
          setAiSpeakingName(null);
        },
        onError: (msg) => {
          setVoiceNotice(msg);
          setShowTextBox(true);
          pushToast({
            type: 'error',
            title: 'GD voice interrupted',
            message: `${msg} You can reconnect voice or type below.`,
          });
        },
        onClose: () => {
          setAiSpeakingName(null);
          setCallStatus((curr) => (curr === 'idle' ? 'idle' : 'paused'));
        },
      });

      liveClientRef.current = client;
      try {
        await client.connect({
          mode: 'gd',
          roomCode,
          voiceName: profile?.voicePreference || 'Puck',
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
    if (!code) return;
    let cancelled = false;

    authFetch(`/api/gd/rooms/code/${code}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled || !d.room) return;
        setRoom(d.room);
        setParticipants(d.participants || []);
        setMessages(d.messages || []);
        setSecondsLeft(d.room.durationSeconds || 480);

        if (d.room.mode === 'ai' && d.room.status !== 'completed') {
          void connectLiveGd(d.room.roomCode, true);
        }
      });

    return () => {
      cancelled = true;
      stopAllLiveResources();
    };
  }, [code, connectLiveGd, stopAllLiveResources]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, interimUserText, interimAiText]);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [paused]);

  const playPanelVoice = async (text: string, role = 'Moderator') => {
    try {
      if (replayAudioRef.current) {
        replayAudioRef.current.pause();
        replayAudioRef.current = null;
      }
      const voice = PANEL_VOICE_MAP[role] || 'Puck';
      const res = await authFetch('/api/tutor/tts', {
        method: 'POST',
        body: JSON.stringify({ text, voice }),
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
      // Optional replay
    }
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

  const handleInterjectNow = () => {
    liveClientRef.current?.interruptPlayback();
    setAiSpeakingName(null);
    if (muted) {
      setMuted(false);
      liveClientRef.current?.setMuted(false);
    }
  };

  const handleSendTurn = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!room || !text || busy) return;
    setInput('');

    if (liveClientRef.current && callStatus !== 'idle' && callStatus !== 'error') {
      liveClientRef.current.sendTextFallback(text);
      return;
    }

    setBusy(true);
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        senderName: 'You',
        senderRole: 'Candidate',
        isAi: false,
        content: text,
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const res = await authFetch(`/api/gd/rooms/${room.id}/ai-turn`, {
        method: 'POST',
        body: JSON.stringify({ content: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI turn failed');
      if (Array.isArray(data.addedTurns)) {
        setMessages((prev) => [...prev, ...data.addedTurns]);
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Discussion error',
        message: err instanceof Error ? err.message : 'Could not advance discussion.',
      });
    } finally {
      setBusy(false);
    }
  };

  const triggerNextAiRound = async () => {
    if (!room || busy) return;

    if (liveClientRef.current && callStatus !== 'idle' && callStatus !== 'error') {
      liveClientRef.current.sendTextFallback(
        'Please invite another panelist to share a fresh perspective on the topic and then open the floor to the candidate.',
        true,
      );
      return;
    }

    setBusy(true);
    try {
      const res = await authFetch(`/api/gd/rooms/${room.id}/ai-turn`, {
        method: 'POST',
        body: JSON.stringify({ content: '' }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.addedTurns)) {
        setMessages((prev) => [...prev, ...data.addedTurns]);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConclude = async () => {
    if (!room) return;
    stopAllLiveResources();
    setBusy(true);
    try {
      const res = await authFetch(`/api/gd/rooms/${room.id}/end`, { method: 'POST' });
      if (!res.ok) throw new Error('Could not generate GD report');
      navigate(`/gd/report/${room.roomCode}`);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Conclude failed',
        message: err instanceof Error ? err.message : 'Try again.',
      });
      setBusy(false);
    }
  };

  const handleSafeBack = useCallback(() => {
    stopAllLiveResources();
    navigate('/gd');
  }, [navigate, stopAllLiveResources]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const isLiveConnected = callStatus !== 'idle' && callStatus !== 'error';

  const statusText = aiSpeakingName
    ? `${aiSpeakingName} speaking live...`
    : callStatus === 'connecting'
      ? 'Connecting live GD voice panel...'
      : callStatus === 'listening'
        ? 'Listening live — jump in naturally anytime'
        : callStatus === 'speaking'
          ? 'AI panelist speaking...'
          : callStatus === 'thinking'
            ? 'Panelist responding...'
            : callStatus === 'muted'
              ? 'Microphone muted'
              : callStatus === 'paused'
                ? 'GD voice paused'
                : 'Live voice fallback mode';

  return (
    <AppLayout
      title={room?.topic || 'AI Group Discussion'}
      breadcrumb={`Room ${code} · Live Voice AI Panel`}
      onBack={handleSafeBack}
      action={
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#22D3EE] tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            {mm}:{ss}
          </span>
          <button
            onClick={handleConclude}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#22C55E] text-[#080B14] text-xs font-semibold whitespace-nowrap"
          >
            <Flag className="w-3.5 h-3.5" />
            Conclude &amp; Score
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Panelists List */}
        <div className="lg:col-span-4 rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-base">Discussion Panel</h3>
            <button
              onClick={triggerNextAiRound}
              disabled={busy}
              className="text-xs text-[#22D3EE] hover:underline"
            >
              Let AI panel speak
            </button>
          </div>
          <div className="space-y-2.5">
            {participants.map((p, idx) => {
              const isSpeakingNow = aiSpeakingName === p.displayName;
              return (
                <div
                  key={`${p.displayName}-${idx}`}
                  className={`p-3 rounded-xl bg-[#080B14] border flex items-center justify-between transition-colors ${
                    isSpeakingNow ? 'border-[#22D3EE]' : 'border-white/[0.06]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium">{p.displayName}</p>
                    <p className="text-xs text-[#94A3B8]">{p.personaRole}</p>
                  </div>
                  <span className="text-[11px] font-mono text-[#22D3EE]">
                    {isSpeakingNow ? 'Speaking' : p.isAi ? 'AI' : 'You'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Transcript & Continuous Two-Way Voice Call */}
        <div className="lg:col-span-8 flex flex-col h-[calc(100vh-13rem)] min-h-[520px] rounded-2xl bg-[#121A2B] border border-white/[0.08] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#0D1220] flex flex-wrap items-center justify-between gap-2">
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
                <p className="text-xs font-semibold text-[#F8FAFC] truncate">{statusText}</p>
                {voiceNotice && (
                  <p className="text-[11px] text-[#F59E0B] truncate">{voiceNotice}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isLiveConnected && room && (
                <button
                  type="button"
                  onClick={() => void connectLiveGd(room.roomCode, true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {callStatus === 'error' ? 'Retry Live Voice' : 'Connect Live Voice'}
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
                    onClick={handleInterjectNow}
                    disabled={callStatus !== 'speaking'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22D3EE]/15 border border-[#22D3EE]/40 text-[#22D3EE] text-xs font-medium disabled:opacity-40"
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                    Interject &amp; Speak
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

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`p-4 rounded-xl border ${
                  m.isAi
                    ? 'bg-[#080B14] border-white/[0.06]'
                    : 'bg-[#8B5CF6]/15 border-[#8B5CF6]/35'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-semibold text-[#22D3EE]">
                    {m.senderName} · <span className="text-[#94A3B8] font-normal">{m.senderRole}</span>
                  </span>
                  {m.isAi && (
                    <button
                      onClick={() => void playPanelVoice(m.content, m.senderRole)}
                      className="text-[#94A3B8] hover:text-white"
                      title="Listen to turn"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-sm text-[#F8FAFC] leading-relaxed">{m.content}</p>
              </div>
            ))}

            {interimUserText && (
              <div className="p-4 rounded-xl border bg-[#8B5CF6]/20 border-[#8B5CF6]/40 text-sm text-white italic">
                {interimUserText}
              </div>
            )}

            {interimAiText && (
              <div className="p-4 rounded-xl border bg-[#080B14]/90 border-[#22D3EE]/35 text-sm text-[#F8FAFC]">
                <span className="block text-xs font-semibold text-[#22D3EE] mb-1">
                  {aiSpeakingName || 'AI Panel'} (speaking)
                </span>
                {interimAiText}
              </div>
            )}

            {busy && <p className="text-xs text-[#94A3B8]">AI panelist is responding...</p>}
            <div ref={endRef} />
          </div>

          {showTextBox && (
            <form
              onSubmit={handleSendTurn}
              className="p-4 border-t border-white/[0.08] bg-[#0D1220] flex items-center gap-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a fallback point if your microphone is unavailable..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#080B14] border border-white/[0.1] text-sm focus:outline-none focus:border-[#8B5CF6]"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="px-4 h-11 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 shrink-0"
              >
                <Send className="w-4 h-4" />
                Speak
              </button>
            </form>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

export function FriendsGdRoomPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useAuth();

  const [room, setRoom] = useState<GdRoom | null>(null);
  const [liveUsers, setLiveUsers] = useState<GdParticipant[]>([]);
  const [messages, setMessages] = useState<GdMessage[]>([]);
  const [input, setInput] = useState('');
  const [muted, setMuted] = useState(false);
  const [voiceConnected, setVoiceConnected] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(480);

  const wsRef = useRef<WebSocket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudiosRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!code) return;
    let closed = false;

    async function init() {
      const res = await authFetch(`/api/gd/rooms/code/${code}`);
      const d = await res.json();
      if (!res.ok || closed) return;
      setRoom(d.room);
      setMessages(d.messages || []);
      setSecondsLeft(d.room.durationSeconds || 480);

      const token = await getAuthToken();
      if (!token || closed) return;

      const ws = new WebSocket(getWebSocketUrl('/ws/gd'));
      wsRef.current = ws;

      const createPeer = (targetUid: string, isInitiator: boolean) => {
        if (peersRef.current.has(targetUid)) return peersRef.current.get(targetUid)!;
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });
        peersRef.current.set(targetUid, pc);

        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((track) => {
            pc.addTrack(track, localStreamRef.current!);
          });
        }

        pc.onicecandidate = (ev) => {
          if (ev.candidate && ws.readyState === 1) {
            ws.send(
              JSON.stringify({
                type: 'webrtc:ice',
                targetUid,
                candidate: ev.candidate,
              }),
            );
          }
        };

        pc.ontrack = (ev) => {
          const audioEl = document.createElement('audio');
          audioEl.autoplay = true;
          audioEl.srcObject = ev.streams[0];
          remoteAudiosRef.current?.appendChild(audioEl);
        };

        if (isInitiator) {
          pc.createOffer()
            .then((offer) => pc.setLocalDescription(offer))
            .then(() => {
              ws.send(
                JSON.stringify({
                  type: 'webrtc:offer',
                  targetUid,
                  offer: pc.localDescription,
                }),
              );
            })
            .catch(() => {});
        }
        return pc;
      };

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'join', token, roomCode: code }));
      };

      ws.onmessage = async (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'presence') {
          setLiveUsers(msg.participants || []);
        } else if (msg.type === 'chat:message' && msg.message) {
          setMessages((prev) =>
            prev.some((m) => m.id === msg.message.id) ? prev : [...prev, msg.message],
          );
        } else if (msg.type === 'peer:joined' && msg.uid) {
          if (localStreamRef.current) createPeer(msg.uid, true);
        } else if (msg.type === 'peer:left' && msg.uid) {
          const pc = peersRef.current.get(msg.uid);
          pc?.close();
          peersRef.current.delete(msg.uid);
        } else if (msg.type === 'webrtc:offer' && msg.fromUid) {
          const pc = createPeer(msg.fromUid, false);
          await pc.setRemoteDescription(new RTCSessionDescription(msg.offer));
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          ws.send(
            JSON.stringify({
              type: 'webrtc:answer',
              targetUid: msg.fromUid,
              answer: pc.localDescription,
            }),
          );
        } else if (msg.type === 'webrtc:answer' && msg.fromUid) {
          const pc = peersRef.current.get(msg.fromUid);
          if (pc) await pc.setRemoteDescription(new RTCSessionDescription(msg.answer));
        } else if (msg.type === 'webrtc:ice' && msg.fromUid && msg.candidate) {
          const pc = peersRef.current.get(msg.fromUid);
          if (pc) await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        }
      };
    }

    init();

    return () => {
      closed = true;
      wsRef.current?.close();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      peersRef.current.forEach((pc) => pc.close());
      peersRef.current.clear();
    };
  }, [code]);

  const enableVoiceAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      setVoiceConnected(true);
      pushToast({ type: 'success', title: 'Microphone active in WebRTC room' });
    } catch {
      pushToast({
        type: 'error',
        title: 'Microphone permission needed',
        message: 'Allow microphone access to talk with friends.',
      });
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: 'mute:toggle', isMuted: next }));
    }
  };

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || wsRef.current?.readyState !== 1) return;
    wsRef.current.send(JSON.stringify({ type: 'chat:message', content: input.trim() }));
    setInput('');
  };

  const copyInvite = () => {
    const url = `${window.location.origin}/gd/friends/${code}`;
    navigator.clipboard?.writeText(url);
    pushToast({ type: 'success', title: 'Invite link copied', message: url });
  };

  const handleEnd = async () => {
    if (!room) return;
    await authFetch(`/api/gd/rooms/${room.id}/end`, { method: 'POST' });
    navigate(`/gd/report/${room.roomCode}`);
  };

  const handleSafeBack = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
    setVoiceConnected(false);
    navigate('/gd');
  }, [navigate]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <AppLayout
      title={room?.topic || 'Friends GD Room'}
      breadcrumb={`Live Multiplayer Room · Code ${code}`}
      onBack={handleSafeBack}
      action={
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-[#22D3EE] tabular-nums mr-2">
            {mm}:{ss}
          </span>
          <button
            onClick={copyInvite}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#121A2B] border border-white/[0.1] text-xs font-medium whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Invite
          </button>
          <button
            onClick={handleEnd}
            className="px-3.5 py-2 rounded-lg bg-[#22C55E] text-[#080B14] text-xs font-semibold whitespace-nowrap"
          >
            Leave &amp; Score
          </button>
        </div>
      }
    >
      <div ref={remoteAudiosRef} className="hidden" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-[#22D3EE]" />
              Live Participants ({liveUsers.length})
            </h3>
          </div>

          <div className="flex gap-2">
            {!voiceConnected ? (
              <button
                onClick={enableVoiceAudio}
                className="flex-1 py-2 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold"
              >
                Connect WebRTC Voice
              </button>
            ) : (
              <button
                onClick={toggleMute}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 ${
                  muted ? 'bg-red-500/20 text-red-200 border border-red-500/40' : 'bg-[#22C55E]/20 text-emerald-200 border border-[#22C55E]/40'
                }`}
              >
                {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {muted ? 'Unmute Mic' : 'Mic Live (Mute)'}
              </button>
            )}
          </div>

          <div className="space-y-2">
            {liveUsers.map((u, idx) => (
              <div
                key={`${u.uid || u.displayName}-${idx}`}
                className="p-3 rounded-xl bg-[#080B14] border border-white/[0.06] flex items-center justify-between"
              >
                <span className="text-sm font-medium">{u.displayName}</span>
                <span className="text-xs text-[#94A3B8]">
                  {u.isMuted ? 'Muted' : 'Listening'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col h-[calc(100vh-13rem)] min-h-[480px] rounded-2xl bg-[#121A2B] border border-white/[0.08] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-xl bg-[#080B14] border border-white/[0.06]"
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-[#22D3EE]">{m.senderName}</span>
                  <span className="text-[#94A3B8] font-mono">
                    {new Date(m.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-sm text-[#F8FAFC]">{m.content}</p>
              </div>
            ))}
          </div>

          <form
            onSubmit={sendMessage}
            className="p-4 border-t border-white/[0.08] bg-[#0D1220] flex items-center gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Send a live discussion note or transcript point..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#080B14] border border-white/[0.1] text-sm"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="px-4 h-11 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}

export function GdReportPage() {
  const { code } = useParams();
  const [report, setReport] = useState<GdReport | null>(null);
  const [room, setRoom] = useState<GdRoom | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!code) return;
    authFetch(`/api/gd/rooms/code/${code}`)
      .then((r) => r.json())
      .then((d) => {
        setRoom(d.room);
        setReport(d.report);
      })
      .finally(() => setLoading(false));
  }, [code]);

  return (
    <AppLayout
      title="Group Discussion Report"
      breadcrumb={`Room ${code}`}
      backTo="/gd"
      action={
        <Link
          to="/gd"
          className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-white text-xs font-medium whitespace-nowrap"
        >
          Back to GD Studio
        </Link>
      }
    >
      {loading ? (
        <p className="text-sm text-[#94A3B8]">Loading report...</p>
      ) : !report ? (
        <EmptyState
          title="No GD report found"
          description="Conclude the discussion inside the room to generate your communication and leadership evaluation."
        />
      ) : (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 text-[#22C55E] text-xs font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  Discussion Evaluated
                </div>
                <h2 className="font-display text-2xl font-bold mt-1">{room?.topic}</h2>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#94A3B8]">Overall GD Score</p>
                <p className="font-mono text-3xl font-bold text-[#22D3EE] tabular-nums">
                  {report.overallScore}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6 pt-5 border-t border-white/[0.06]">
              <div>
                <p className="text-xs text-[#94A3B8]">Communication</p>
                <p className="font-mono text-lg font-bold tabular-nums">{report.communicationScore}%</p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Grammar</p>
                <p className="font-mono text-lg font-bold tabular-nums">{report.grammarScore}%</p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Clarity</p>
                <p className="font-mono text-lg font-bold tabular-nums">{report.clarityScore}%</p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Logical Thinking</p>
                <p className="font-mono text-lg font-bold tabular-nums">{report.logicalThinkingScore}%</p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Team Participation</p>
                <p className="font-mono text-lg font-bold tabular-nums">{report.teamParticipationScore}%</p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Leadership</p>
                <p className="font-mono text-lg font-bold tabular-nums">{report.leadershipScore}%</p>
              </div>
            </div>

            <p className="mt-5 text-sm text-[#CBD5E1] leading-relaxed">{report.feedback}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6">
              <h3 className="font-display font-semibold text-base text-[#22C55E] mb-3">
                Strengths Observed
              </h3>
              <ul className="space-y-2 text-sm text-[#CBD5E1]">
                {report.strengths.map((s) => (
                  <li key={s}>· {s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6">
              <h3 className="font-display font-semibold text-base text-[#F59E0B] mb-3">
                Areas to Improve
              </h3>
              <ul className="space-y-2 text-sm text-[#CBD5E1]">
                {report.improvements.map((imp) => (
                  <li key={imp}>· {imp}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
