import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { Modality, type LiveServerMessage } from '@google/genai';
import { WebSocketServer, type WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { db, getDatabaseMode, initializeDatabase } from './src/db/index.ts';
import {
  conversationMessages,
  conversationSessions,
  gdMessages,
  gdParticipants,
  gdRooms,
  grammarCorrections,
  interviewAnswers,
  interviewQuestions,
  interviewSessions,
  users,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  createLiveGdSystemInstruction,
  createLiveInterviewSystemInstruction,
  createLiveTutorSystemInstruction,
  evaluateInterviewAnswer,
} from './src/server/ai/agents.ts';
import { assertGeminiConfigured, formatGeminiError, liveAi } from './src/server/ai/geminiClient.ts';
import { recordPracticeActivity } from './src/server/utils/userSync.ts';
import authAndProfileRoutes from './src/server/routes/authAndProfile.ts';
import englishTutorRoutes from './src/server/routes/englishTutor.ts';
import mockInterviewRoutes from './src/server/routes/mockInterview.ts';
import groupDiscussionRoutes from './src/server/routes/groupDiscussion.ts';
import practiceAndToolsRoutes from './src/server/routes/practiceAndTools.ts';

const PORT = Number(process.env.PORT) || 3000;

interface WsClient {
  ws: WebSocket;
  roomCode: string;
  userId: number;
  uid: string;
  displayName: string;
  isMuted: boolean;
}

const roomClients = new Map<string, Map<string, WsClient>>();

function broadcastRoom(roomCode: string, payload: unknown, excludeUid?: string) {
  const members = roomClients.get(roomCode);
  if (!members) return;
  const serialized = JSON.stringify(payload);
  for (const [uid, client] of members.entries()) {
    if (excludeUid && uid === excludeUid) continue;
    if (client.ws.readyState === 1) {
      client.ws.send(serialized);
    }
  }
}

function broadcastPresence(roomCode: string) {
  const members = roomClients.get(roomCode);
  if (!members) return;
  const list = Array.from(members.values()).map((c) => ({
    uid: c.uid,
    displayName: c.displayName,
    isMuted: c.isMuted,
  }));
  broadcastRoom(roomCode, { type: 'presence', participants: list });
}

async function startServer() {
  await initializeDatabase();
  const app = express();
  app.set('trust proxy', true);

  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: true, limit: '6mb' }));

  // Simple in-memory rate limiting for API routes
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  app.use('/api', (req, res, next) => {
    const key = req.ip || 'global';
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count++;
      if (bucket.count > 240) {
        res.status(429).json({ error: 'Too many requests. Please slow down.' });
        return;
      }
    }
    next();
  });

  // Lazy seed middleware on first API call
  app.use('/api', async (_req, _res, next) => {
    await ensureSeedData();
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      database: getDatabaseMode(),
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
      ),
    });
  });

  app.use('/api/auth', authAndProfileRoutes);
  app.use('/api/tutor', englishTutorRoutes);
  app.use('/api/interview', mockInterviewRoutes);
  app.use('/api/gd', groupDiscussionRoutes);
  app.use('/api', practiceAndToolsRoutes);

  // Vite middleware in development or static build in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // Use noServer + upgrade router so multiple WS endpoints coexist cleanly with Vite HMR
  const gdWss = new WebSocketServer({ noServer: true });
  const liveWss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname === '/ws/gd') {
      gdWss.handleUpgrade(request, socket, head, (ws) => {
        gdWss.emit('connection', ws, request);
      });
    } else if (reqUrl.pathname === '/ws/live-voice') {
      liveWss.handleUpgrade(request, socket, head, (ws) => {
        liveWss.emit('connection', ws, request);
      });
    }
  });

  // 1. WebSocket server for Friends Group Discussion (Live Chat + WebRTC Signaling)
  gdWss.on('connection', (ws) => {
    let joinedClient: WsClient | null = null;

    ws.on('message', async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString());

        if (msg.type === 'join') {
          const token = typeof msg.token === 'string' ? msg.token : '';
          const roomCode = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
          if (!token || !roomCode) {
            ws.send(JSON.stringify({ type: 'error', message: 'Missing auth token or room code.' }));
            return;
          }

          const decoded = await adminAuth.verifyIdToken(token);
          const [dbUser] = await db
            .select()
            .from(users)
            .where(eq(users.uid, decoded.uid))
            .limit(1);

          if (!dbUser) {
            ws.send(JSON.stringify({ type: 'error', message: 'User not synced.' }));
            return;
          }

          const [room] = await db
            .select()
            .from(gdRooms)
            .where(eq(gdRooms.roomCode, roomCode))
            .limit(1);

          if (!room) {
            ws.send(JSON.stringify({ type: 'error', message: 'Room not found.' }));
            return;
          }

          joinedClient = {
            ws,
            roomCode,
            userId: dbUser.id,
            uid: dbUser.uid,
            displayName: dbUser.fullName,
            isMuted: false,
          };

          if (!roomClients.has(roomCode)) {
            roomClients.set(roomCode, new Map());
          }
          const members = roomClients.get(roomCode)!;
          members.set(dbUser.uid, joinedClient);

          broadcastRoom(
            roomCode,
            { type: 'peer:joined', uid: dbUser.uid, displayName: dbUser.fullName },
            dbUser.uid,
          );
          broadcastPresence(roomCode);
          return;
        }

        if (!joinedClient) return;

        if (msg.type === 'chat:message') {
          const content = typeof msg.content === 'string' ? msg.content.trim().slice(0, 1000) : '';
          if (!content) return;
          const [room] = await db
            .select()
            .from(gdRooms)
            .where(eq(gdRooms.roomCode, joinedClient.roomCode))
            .limit(1);
          if (!room) return;

          const [saved] = await db
            .insert(gdMessages)
            .values({
              roomId: room.id,
              senderName: joinedClient.displayName,
              senderRole: 'Participant',
              isAi: false,
              content,
            })
            .returning();

          broadcastRoom(joinedClient.roomCode, { type: 'chat:message', message: saved });
          return;
        }

        if (msg.type === 'mute:toggle') {
          joinedClient.isMuted = Boolean(msg.isMuted);
          broadcastPresence(joinedClient.roomCode);
          return;
        }

        if (
          msg.type === 'webrtc:offer' ||
          msg.type === 'webrtc:answer' ||
          msg.type === 'webrtc:ice'
        ) {
          const targetUid = typeof msg.targetUid === 'string' ? msg.targetUid : '';
          const members = roomClients.get(joinedClient.roomCode);
          const target = members?.get(targetUid);
          if (target && target.ws.readyState === 1) {
            target.ws.send(
              JSON.stringify({
                ...msg,
                fromUid: joinedClient.uid,
                fromName: joinedClient.displayName,
              }),
            );
          }
        }
      } catch (err) {
        console.error('WS message error:', err);
      }
    });

    ws.on('close', () => {
      if (joinedClient) {
        const members = roomClients.get(joinedClient.roomCode);
        if (members) {
          members.delete(joinedClient.uid);
          broadcastRoom(joinedClient.roomCode, {
            type: 'peer:left',
            uid: joinedClient.uid,
          });
          broadcastPresence(joinedClient.roomCode);
          if (members.size === 0) {
            roomClients.delete(joinedClient.roomCode);
          }
        }
      }
    });
  });

  // 2. WebSocket server for Real-Time Continuous Two-Way Voice (Gemini Live API)
  liveWss.on('connection', (clientWs) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let mode: 'tutor' | 'interview' | 'gd' = 'tutor';
    let userId: number | null = null;
    let userDisplayName = 'Candidate';
    let tutorSessionId: number | null = null;
    let interviewSessionRow: typeof interviewSessions.$inferSelect | null = null;
    let interviewQueue: Array<typeof interviewQuestions.$inferSelect> = [];
    let interviewQuestionIdx = 0;
    let activeQuestionText = '';
    let gdRoomRow: typeof gdRooms.$inferSelect | null = null;
    let gdPanelists: Array<{ displayName: string; personaRole: string }> = [];
    let isClosed = false;

    let pendingUserText = '';
    let pendingAiText = '';
    let turnCapturedUserText = '';
    let userTextFlushedForTurn = false;

    const sendJson = (payload: unknown) => {
      if (!isClosed && clientWs.readyState === 1) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const parseGdSpeaker = (text: string): { senderName: string; senderRole: string; cleanText: string } => {
      const match = text.match(/^(AI Moderator|Aarav|Maya|Vikram|Neha|Rohan)\s*:\s*/i);
      if (match) {
        const matchedName = match[1];
        const found = gdPanelists.find(
          (p) => p.displayName.toLowerCase() === matchedName.toLowerCase(),
        );
        if (found) {
          return {
            senderName: found.displayName,
            senderRole: found.personaRole,
            cleanText: text.slice(match[0].length).trim() || text,
          };
        }
      }
      return {
        senderName: 'AI Panel',
        senderRole: 'Moderator',
        cleanText: text,
      };
    };

    const flushUserTranscript = async () => {
      const cleaned = pendingUserText.trim();
      pendingUserText = '';
      if (!cleaned || !userId || userTextFlushedForTurn) return null;
      userTextFlushedForTurn = true;
      turnCapturedUserText = cleaned;

      try {
        if (mode === 'tutor' && tutorSessionId) {
          const [saved] = await db
            .insert(conversationMessages)
            .values({ sessionId: tutorSessionId, sender: 'user', content: cleaned })
            .returning();
          await recordPracticeActivity(userId, 1, 8);
          return saved;
        }
        if (mode === 'gd' && gdRoomRow) {
          const [saved] = await db
            .insert(gdMessages)
            .values({
              roomId: gdRoomRow.id,
              senderName: userDisplayName,
              senderRole: 'Candidate',
              isAi: false,
              content: cleaned,
            })
            .returning();
          await recordPracticeActivity(userId, 2, 12);
          sendJson({ type: 'gd_message_saved', message: saved });
          return saved;
        }
        if (mode === 'interview') {
          return {
            id: Date.now(),
            sender: 'user',
            content: cleaned,
            createdAt: new Date().toISOString(),
          };
        }
        return null;
      } catch {
        return null;
      }
    };

    const flushAiTranscript = async () => {
      const cleaned = pendingAiText.trim();
      pendingAiText = '';
      if (!cleaned) return null;
      try {
        if (mode === 'tutor' && tutorSessionId) {
          const [saved] = await db
            .insert(conversationMessages)
            .values({ sessionId: tutorSessionId, sender: 'ai', content: cleaned })
            .returning();
          return saved;
        }
        if (mode === 'gd' && gdRoomRow) {
          const parsed = parseGdSpeaker(cleaned);
          const [saved] = await db
            .insert(gdMessages)
            .values({
              roomId: gdRoomRow.id,
              senderName: parsed.senderName,
              senderRole: parsed.senderRole,
              isAi: true,
              content: parsed.cleanText,
            })
            .returning();
          sendJson({ type: 'gd_message_saved', message: saved });
          return saved;
        }
        if (mode === 'interview') {
          return {
            id: Date.now() + 1,
            sender: 'ai',
            content: cleaned,
            createdAt: new Date().toISOString(),
          };
        }
        return null;
      } catch {
        return null;
      }
    };

    const runBackgroundInterviewEval = (
      userAnswerText: string,
      questionAsked: string,
      aiFollowUpText: string,
    ) => {
      if (!interviewSessionRow || !userId || !userAnswerText.trim()) return;
      const activeSession = interviewSessionRow;
      const currentQObj = interviewQueue[interviewQuestionIdx] || null;
      const nextCurated = interviewQueue[interviewQuestionIdx + 1]?.questionText;
      const evalUserId = userId;

      void (async () => {
        try {
          const evaluation = await evaluateInterviewAnswer({
            jobRole: activeSession.jobRole,
            interviewType: activeSession.interviewType,
            experienceLevel: activeSession.experienceLevel,
            difficulty: activeSession.difficulty,
            questionText: questionAsked,
            expectedPoints: currentQObj?.expectedAnswerPoints || [],
            userAnswer: userAnswerText,
            nextCuratedQuestion: nextCurated,
          });

          const [savedAnswer] = await db
            .insert(interviewAnswers)
            .values({
              sessionId: activeSession.id,
              questionId: currentQObj?.id || null,
              questionText: questionAsked,
              userAnswer: userAnswerText,
              technicalScore: evaluation.technicalScore,
              communicationScore: evaluation.communicationScore,
              grammarScore: evaluation.grammarScore,
              clarityScore: evaluation.clarityScore,
              feedback: evaluation.feedback,
              missingConcepts: evaluation.missingConcepts,
              mistakes: evaluation.mistakes,
              betterAnswer: evaluation.betterAnswer,
              followUpPrompt: aiFollowUpText || nextCurated || evaluation.followUpQuestion || '',
            })
            .returning();

          if (!evaluation.shouldAskFollowUp) {
            interviewQuestionIdx++;
          }
          await db
            .update(interviewSessions)
            .set({ currentQuestionIndex: interviewQuestionIdx })
            .where(eq(interviewSessions.id, activeSession.id));

          await recordPracticeActivity(evalUserId, 3, 15);
          sendJson({ type: 'interview_answer_saved', answer: savedAnswer });
        } catch (err) {
          console.error('Background live interview evaluation error:', err);
        }
      })();
    };

    clientWs.on('message', async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString());

        if (msg.type === 'join') {
          if (liveSession) return;
          assertGeminiConfigured();

          const token = typeof msg.token === 'string' ? msg.token : '';
          const requestedMode: 'tutor' | 'interview' | 'gd' =
            msg.mode === 'interview' || msg.mode === 'gd' ? msg.mode : 'tutor';
          mode = requestedMode;

          const requestedVoice = typeof msg.voiceName === 'string' ? msg.voiceName : 'Kore';
          const validVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
          const voiceName = validVoices.includes(requestedVoice) ? requestedVoice : 'Kore';

          if (!token) {
            sendJson({ type: 'error', message: 'Authentication token required.' });
            return;
          }

          const decoded = await adminAuth.verifyIdToken(token);
          const [dbUser] = await db
            .select()
            .from(users)
            .where(eq(users.uid, decoded.uid))
            .limit(1);

          if (!dbUser) {
            sendJson({ type: 'error', message: 'User profile not found.' });
            return;
          }

          userId = dbUser.id;
          userDisplayName = dbUser.fullName;

          let systemInstruction = '';
          let initialGreetingPrompt = '';

          if (mode === 'tutor') {
            const sessionId = Number(msg.sessionId);
            if (!Number.isInteger(sessionId)) {
              sendJson({ type: 'error', message: 'Valid tutor session ID required.' });
              return;
            }
            const [tutorSession] = await db
              .select()
              .from(conversationSessions)
              .where(
                and(eq(conversationSessions.id, sessionId), eq(conversationSessions.userId, dbUser.id)),
              )
              .limit(1);

            if (!tutorSession) {
              sendJson({ type: 'error', message: 'Tutor session not found or unauthorized.' });
              return;
            }
            tutorSessionId = tutorSession.id;

            const pastMistakes = await db
              .select({ mistakeType: grammarCorrections.mistakeType })
              .from(grammarCorrections)
              .where(eq(grammarCorrections.userId, dbUser.id))
              .orderBy(desc(grammarCorrections.id))
              .limit(8);

            systemInstruction = await createLiveTutorSystemInstruction({
              topic: tutorSession.topic,
              category: tutorSession.category,
              difficulty: tutorSession.difficulty,
              studentName: dbUser.fullName.split(' ')[0],
              repeatedMistakes: Array.from(new Set(pastMistakes.map((m) => m.mistakeType))),
            });
            initialGreetingPrompt = `The student just joined the live voice call to practice "${tutorSession.topic}". Greet them warmly in 2 brief sentences and ask your first natural opening question.`;
          } else if (mode === 'interview') {
            const sessionId = Number(msg.sessionId);
            if (!Number.isInteger(sessionId)) {
              sendJson({ type: 'error', message: 'Valid interview session ID required.' });
              return;
            }
            const [intSession] = await db
              .select()
              .from(interviewSessions)
              .where(
                and(eq(interviewSessions.id, sessionId), eq(interviewSessions.userId, dbUser.id)),
              )
              .limit(1);

            if (!intSession) {
              sendJson({ type: 'error', message: 'Interview session not found or unauthorized.' });
              return;
            }
            interviewSessionRow = intSession;
            interviewQuestionIdx = intSession.currentQuestionIndex || 0;

            let curated = await db
              .select()
              .from(interviewQuestions)
              .where(
                and(
                  eq(interviewQuestions.questionType, 'interview'),
                  or(
                    ilike(interviewQuestions.jobRole, `%${intSession.jobRole.split(' ')[0]}%`),
                    ilike(interviewQuestions.domain, `%${intSession.jobRole.split(' ')[0]}%`),
                  ),
                ),
              )
              .limit(8);
            if (curated.length < 3) {
              curated = await db
                .select()
                .from(interviewQuestions)
                .where(eq(interviewQuestions.questionType, 'interview'))
                .limit(8);
            }
            interviewQueue = curated;

            const existingAnswers = await db
              .select()
              .from(interviewAnswers)
              .where(eq(interviewAnswers.sessionId, intSession.id))
              .orderBy(interviewAnswers.id);

            activeQuestionText =
              existingAnswers.at(-1)?.followUpPrompt ||
              curated[interviewQuestionIdx]?.questionText ||
              `Tell me about a project or core concept you are proud of for the ${intSession.jobRole} role.`;

            systemInstruction = await createLiveInterviewSystemInstruction({
              jobRole: intSession.jobRole,
              experienceLevel: intSession.experienceLevel,
              interviewType: intSession.interviewType,
              difficulty: intSession.difficulty,
              studentName: dbUser.fullName.split(' ')[0],
              curatedQuestions: curated.map((q) => q.questionText),
            });

            initialGreetingPrompt =
              existingAnswers.length === 0
                ? `The candidate ${dbUser.fullName.split(' ')[0]} just entered the ${intSession.jobRole} ${intSession.interviewType} room. Welcome them warmly in 1 brief sentence and ask this opening question clearly: "${activeQuestionText}"`
                : `The candidate rejoined the live interview voice call. Welcome them back briefly and ask: "${activeQuestionText}"`;
          } else if (mode === 'gd') {
            const roomCode = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
            if (!roomCode) {
              sendJson({ type: 'error', message: 'Valid GD room code required.' });
              return;
            }

            const [room] = await db
              .select()
              .from(gdRooms)
              .where(eq(gdRooms.roomCode, roomCode))
              .limit(1);

            if (!room || room.mode !== 'ai') {
              sendJson({ type: 'error', message: 'AI Group Discussion room not found.' });
              return;
            }
            gdRoomRow = room;

            const existingPart = await db
              .select()
              .from(gdParticipants)
              .where(and(eq(gdParticipants.roomId, room.id), eq(gdParticipants.userId, dbUser.id)))
              .limit(1);
            if (existingPart.length === 0) {
              await db.insert(gdParticipants).values({
                roomId: room.id,
                userId: dbUser.id,
                displayName: dbUser.fullName,
                personaRole: 'Candidate',
                isAi: false,
              });
            }

            const parts = await db
              .select()
              .from(gdParticipants)
              .where(eq(gdParticipants.roomId, room.id));
            gdPanelists = parts
              .filter((p) => p.isAi)
              .map((p) => ({ displayName: p.displayName, personaRole: p.personaRole }));

            const recentMsgs = await db
              .select()
              .from(gdMessages)
              .where(eq(gdMessages.roomId, room.id))
              .orderBy(gdMessages.id);

            systemInstruction = await createLiveGdSystemInstruction({
              topic: room.topic,
              userName: dbUser.fullName.split(' ')[0],
              participants: gdPanelists,
              recentMessages: recentMsgs.map((m) => ({
                senderName: m.senderName,
                senderRole: m.senderRole,
                content: m.content,
              })),
            });

            initialGreetingPrompt = `Start the live spoken Group Discussion briefly as AI Moderator welcoming ${dbUser.fullName.split(' ')[0]} on "${room.topic}", and invite them to share their opening viewpoint in 2 crisp sentences.`;
          }

          liveSession = await liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName } },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction,
            },
            callbacks: {
              onmessage: async (liveMsg: LiveServerMessage) => {
                const content = liveMsg.serverContent;
                if (!content) return;

                if (content.inputTranscription?.text) {
                  userTextFlushedForTurn = false;
                  pendingUserText += content.inputTranscription.text;
                  sendJson({
                    type: 'transcript',
                    speaker: 'user',
                    text: pendingUserText,
                    final: false,
                  });
                }

                if (content.outputTranscription?.text) {
                  if (pendingUserText.trim() && !userTextFlushedForTurn) {
                    const savedUser = await flushUserTranscript();
                    if (savedUser && mode === 'tutor') {
                      sendJson({ type: 'turn_saved', message: savedUser });
                    }
                  }
                  pendingAiText += content.outputTranscription.text;
                  sendJson({
                    type: 'transcript',
                    speaker: 'ai',
                    text: pendingAiText,
                    final: false,
                  });
                }

                for (const part of content.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    sendJson({ type: 'audio', data: part.inlineData.data });
                  }
                }

                if (content.interrupted) {
                  pendingAiText = '';
                  sendJson({ type: 'interrupted' });
                }

                if (content.turnComplete) {
                  const savedUser = await flushUserTranscript();
                  const capturedUserForEval = turnCapturedUserText;
                  turnCapturedUserText = '';
                  const savedAi = await flushAiTranscript();
                  userTextFlushedForTurn = false;

                  if (mode === 'interview' && capturedUserForEval) {
                    const askedQ = activeQuestionText;
                    const aiReplyText =
                      (savedAi && 'content' in savedAi ? savedAi.content : '') || '';
                    if (aiReplyText) {
                      activeQuestionText = aiReplyText;
                    }
                    runBackgroundInterviewEval(capturedUserForEval, askedQ, aiReplyText);
                  } else if (mode === 'interview' && savedAi && 'content' in savedAi && savedAi.content) {
                    activeQuestionText = savedAi.content;
                  }

                  sendJson({
                    type: 'turn_complete',
                    userMessage: savedUser,
                    aiMessage: savedAi,
                  });
                }
              },
              onerror: (err) => {
                console.error('Gemini Live session error:', err);
                const formatted = formatGeminiError(err);
                sendJson({ type: 'error', message: formatted.message });
              },
              onclose: () => {
                if (!isClosed) {
                  sendJson({ type: 'live_closed' });
                }
              },
            },
          });

          sendJson({ type: 'ready' });

          if (msg.greet && initialGreetingPrompt) {
            liveSession.sendRealtimeInput({
              text: initialGreetingPrompt,
            });
          }
          return;
        }

        if (!liveSession) return;

        if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
          });
          return;
        }

        if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
          const text = msg.text.trim();
          const isNudge = Boolean(msg.nudge);
          if (!isNudge) {
            pendingUserText = text;
            userTextFlushedForTurn = false;
            const savedUser = await flushUserTranscript();
            if (savedUser && mode === 'tutor') {
              sendJson({ type: 'turn_saved', message: savedUser });
            }
          }
          liveSession.sendRealtimeInput({ text });
          return;
        }

        if (msg.type === 'stop') {
          try {
            liveSession.close();
          } catch {
            // ignore close error
          }
          liveSession = null;
        }
      } catch (err) {
        const formatted = formatGeminiError(err);
        console.error('Live WS handler error:', err);
        sendJson({ type: 'error', message: formatted.message });
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PrepMate AI server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
