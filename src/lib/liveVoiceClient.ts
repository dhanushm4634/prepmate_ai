import { getAuthToken } from './firebase.ts';

export function getWebSocketUrl(endpoint: string): string {
  const baseUrl = import.meta.env.VITE_WS_BASE_URL?.trim() || window.location.origin;
  const url = new URL(endpoint, baseUrl);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}

export type LiveVoiceStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'muted'
  | 'paused'
  | 'error';

export interface LiveTranscriptMessage {
  id: number;
  sender: 'user' | 'ai';
  content: string;
  createdAt: string;
}

export type LiveVoiceMode = 'tutor' | 'interview' | 'gd';

export interface LiveInterviewAnswerPayload {
  id: number;
  questionText: string;
  userAnswer: string;
  technicalScore: number;
  communicationScore: number;
  grammarScore: number;
  feedback: string;
}

export interface LiveGdMessagePayload {
  id: number;
  senderName: string;
  senderRole: string;
  isAi: boolean;
  content: string;
  createdAt: string;
}

export interface LiveVoiceCallbacks {
  onStatusChange: (status: LiveVoiceStatus) => void;
  onMicLevel?: (level: number) => void;
  onInterimTranscript?: (speaker: 'user' | 'ai', text: string) => void;
  onTurnSaved?: (message: LiveTranscriptMessage) => void;
  onTurnComplete?: (userMessage: LiveTranscriptMessage | null, aiMessage: LiveTranscriptMessage | null) => void;
  onInterviewAnswerSaved?: (answer: LiveInterviewAnswerPayload) => void;
  onGdMessageSaved?: (message: LiveGdMessagePayload) => void;
  onError?: (message: string) => void;
  onClose?: () => void;
}

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === 16000) return input;
  const ratio = inputSampleRate / 16000;
  const newLength = Math.round(input.length / ratio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
      accum += input[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

function computeRms(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
  }
  return Math.min(1, Math.sqrt(sum / Math.max(1, samples.length)) * 4.5);
}

export class LiveVoiceClient {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private silentGain: GainNode | null = null;

  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private muted = false;
  private paused = false;
  private ready = false;
  private disconnected = false;
  private callbacks: LiveVoiceCallbacks;

  constructor(callbacks: LiveVoiceCallbacks) {
    this.callbacks = callbacks;
  }

  async connect(params: {
    mode?: LiveVoiceMode;
    sessionId?: number;
    roomCode?: string;
    voiceName?: string;
    greet?: boolean;
  }): Promise<void> {
    this.disconnected = false;
    this.callbacks.onStatusChange('connecting');

    const token = await getAuthToken(true);
    if (this.disconnected) return;
    if (!token) {
      throw new Error('Authentication required to start live voice call.');
    }

    // Request mic access first so user gets immediate permission prompt
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });

    if (this.disconnected) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    this.mediaStream = stream;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.inputCtx = new AudioCtx({ sampleRate: 16000 });
    this.outputCtx = new AudioCtx({ sampleRate: 24000 });
    if (this.inputCtx.state === 'suspended') await this.inputCtx.resume();
    if (this.outputCtx.state === 'suspended') await this.outputCtx.resume();
    this.nextStartTime = this.outputCtx.currentTime;

    const ws = new WebSocket(getWebSocketUrl('/ws/live-voice'));
    this.ws = ws;

    await new Promise<void>((resolve, reject) => {
      let settled = false;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'join',
            mode: params.mode || 'tutor',
            token,
            sessionId: params.sessionId,
            roomCode: params.roomCode,
            voiceName: params.voiceName || 'Kore',
            greet: params.greet !== false,
          }),
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'ready') {
            this.ready = true;
            this.startMicCapture();
            this.callbacks.onStatusChange(this.muted ? 'muted' : 'listening');
            if (!settled) {
              settled = true;
              resolve();
            }
            return;
          }

          if (msg.type === 'audio' && typeof msg.data === 'string') {
            this.callbacks.onStatusChange('speaking');
            this.enqueueAudioChunk(msg.data);
            return;
          }

          if (msg.type === 'interrupted') {
            this.interruptPlayback();
            this.callbacks.onStatusChange(this.muted ? 'muted' : this.paused ? 'paused' : 'listening');
            return;
          }

          if (msg.type === 'transcript' && msg.speaker && typeof msg.text === 'string') {
            this.callbacks.onInterimTranscript?.(msg.speaker, msg.text);
            return;
          }

          if (msg.type === 'turn_saved' && msg.message) {
            this.callbacks.onTurnSaved?.(msg.message);
            return;
          }

          if (msg.type === 'interview_answer_saved' && msg.answer) {
            this.callbacks.onInterviewAnswerSaved?.(msg.answer);
            return;
          }

          if (msg.type === 'gd_message_saved' && msg.message) {
            this.callbacks.onGdMessageSaved?.(msg.message);
            return;
          }

          if (msg.type === 'turn_complete') {
            this.callbacks.onTurnComplete?.(msg.userMessage || null, msg.aiMessage || null);
            if (this.activeSources.size === 0 && !this.paused) {
              this.callbacks.onStatusChange(this.muted ? 'muted' : 'listening');
            }
            return;
          }

          if (msg.type === 'error') {
            const errMsg = msg.message || 'Live voice connection error.';
            this.callbacks.onError?.(errMsg);
            if (!settled) {
              settled = true;
              reject(new Error(errMsg));
            }
            return;
          }

          if (msg.type === 'live_closed') {
            this.callbacks.onClose?.();
          }
        } catch {
          // ignore malformed WS frame
        }
      };

      ws.onerror = () => {
        const errMsg = 'Could not connect to live voice server.';
        if (!settled) {
          settled = true;
          reject(new Error(errMsg));
        } else {
          this.callbacks.onError?.(errMsg);
        }
      };

      ws.onclose = () => {
        if (!settled) {
          settled = true;
          reject(new Error('Live voice connection closed before becoming ready.'));
        }
        if (!this.disconnected) {
          this.callbacks.onClose?.();
        }
      };
    });
  }

  private startMicCapture(): void {
    if (!this.inputCtx || !this.mediaStream) return;

    const source = this.inputCtx.createMediaStreamSource(this.mediaStream);
    const processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
    const silentGain = this.inputCtx.createGain();
    silentGain.gain.value = 0;

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(this.inputCtx.destination);

    this.sourceNode = source;
    this.processor = processor;
    this.silentGain = silentGain;

    const actualRate = this.inputCtx.sampleRate;

    processor.onaudioprocess = (ev) => {
      if (this.disconnected || !this.ready || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return;
      }

      const inputData = ev.inputBuffer.getChannelData(0);
      const rms = this.muted || this.paused ? 0 : computeRms(inputData);
      this.callbacks.onMicLevel?.(rms);

      if (this.muted || this.paused) {
        return;
      }

      const resampled = downsampleTo16k(inputData, actualRate);
      const base64 = float32ToPcm16Base64(resampled);
      this.ws.send(JSON.stringify({ type: 'audio', data: base64 }));
    };
  }

  private enqueueAudioChunk(base64Pcm24k: string): void {
    if (!this.outputCtx || this.paused) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume();
    }

    const float32 = pcm16Base64ToFloat32(base64Pcm24k);
    if (float32.length === 0) return;

    const audioBuffer = this.outputCtx.createBuffer(1, float32.length, 24000);
    audioBuffer.copyToChannel(new Float32Array(float32), 0);

    const source = this.outputCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.outputCtx.destination);

    const startTime = Math.max(this.outputCtx.currentTime + 0.02, this.nextStartTime);
    this.nextStartTime = startTime + audioBuffer.duration;
    this.activeSources.add(source);

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && !this.disconnected) {
        this.callbacks.onStatusChange(
          this.paused ? 'paused' : this.muted ? 'muted' : 'listening',
        );
      }
    };

    source.start(startTime);
  }

  interruptPlayback(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.activeSources.clear();
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
    if (!this.paused) {
      this.callbacks.onStatusChange(this.muted ? 'muted' : 'listening');
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.mediaStream) {
      this.mediaStream.getAudioTracks().forEach((t) => {
        t.enabled = !muted && !this.paused;
      });
    }
    if (!this.paused && this.activeSources.size === 0) {
      this.callbacks.onStatusChange(muted ? 'muted' : 'listening');
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.interruptPlayback();
      this.callbacks.onStatusChange('paused');
    } else {
      this.callbacks.onStatusChange(this.muted ? 'muted' : 'listening');
    }
    if (this.mediaStream) {
      this.mediaStream.getAudioTracks().forEach((t) => {
        t.enabled = !this.muted && !paused;
      });
    }
  }

  sendTextFallback(text: string, nudge = false): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !text.trim()) return;
    this.interruptPlayback();
    this.callbacks.onStatusChange('thinking');
    this.ws.send(JSON.stringify({ type: 'text', text: text.trim(), nudge }));
  }

  disconnect(): void {
    this.disconnected = true;
    this.ready = false;
    this.interruptPlayback();

    try {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'stop' }));
      }
      this.ws?.close();
    } catch {
      // ignore
    }
    this.ws = null;

    try {
      this.processor?.disconnect();
      this.sourceNode?.disconnect();
      this.silentGain?.disconnect();
    } catch {
      // ignore
    }
    this.processor = null;
    this.sourceNode = null;
    this.silentGain = null;

    this.mediaStream?.getTracks().forEach((t) => t.stop());
    this.mediaStream = null;

    void this.inputCtx?.close();
    void this.outputCtx?.close();
    this.inputCtx = null;
    this.outputCtx = null;
  }
}

export async function speakAudioBase64(
  audioBase64: string,
  audioRef: { current: HTMLAudioElement | null },
  onEnd?: () => void,
): Promise<void> {
  if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current = null;
  }
  const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
  audioRef.current = audio;
  audio.onended = () => {
    if (audioRef.current === audio) {
      audioRef.current = null;
    }
    onEnd?.();
  };
  await audio.play();
}
