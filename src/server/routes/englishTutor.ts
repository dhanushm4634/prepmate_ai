import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  conversationMessages,
  conversationSessions,
  grammarCorrections,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import {
  analyzeTutorBatchForCoaching,
  evaluateEnglishSessionReport,
  generateSpeechAudio,
  runEnglishTutorTurn,
  transcribeAudioBase64,
} from '../ai/agents.ts';
import { formatGeminiError } from '../ai/geminiClient.ts';
import { recordPracticeActivity, unlockAchievementIfNew } from '../utils/userSync.ts';

const router = Router();

router.get('/sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessions = await db
      .select()
      .from(conversationSessions)
      .where(eq(conversationSessions.userId, userId))
      .orderBy(desc(conversationSessions.createdAt))
      .limit(30);
    res.json({ sessions });
  } catch (error) {
    console.error('List tutor sessions failed:', error);
    res.status(500).json({ error: 'Failed to load English sessions.' });
  }
});

router.post('/sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const category =
      typeof req.body?.category === 'string' && req.body.category.trim()
        ? req.body.category.trim()
        : 'Daily Life';
    const topic =
      typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim()
        : `${category} Practice`;
    const difficulty =
      typeof req.body?.difficulty === 'string' && req.body.difficulty.trim()
        ? req.body.difficulty.trim()
        : 'Intermediate';

    const isLiveVoice = req.body?.mode === 'live_voice';

    const [session] = await db
      .insert(conversationSessions)
      .values({
        userId,
        category,
        topic,
        difficulty,
        status: 'active',
      })
      .returning();

    if (isLiveVoice) {
      res.status(201).json({ session, messages: [], corrections: [] });
      return;
    }

    const opener = `Hi! I'm excited to practice ${category} English with you today on "${topic}" (${difficulty} level). Let's take it naturally, one question at a time. To kick us off, how has your week been going so far, or what made you pick this topic?`;

    const [aiMessage] = await db
      .insert(conversationMessages)
      .values({
        sessionId: session.id,
        sender: 'ai',
        content: opener,
      })
      .returning();

    res.status(201).json({ session, messages: [aiMessage], corrections: [] });
  } catch (error) {
    console.error('Create tutor session failed:', error);
    res.status(500).json({ error: 'Failed to start English tutor session.' });
  }
});

router.get('/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.id);
    if (!Number.isInteger(sessionId)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }

    const [session] = await db
      .select()
      .from(conversationSessions)
      .where(and(eq(conversationSessions.id, sessionId), eq(conversationSessions.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Conversation session not found.' });
      return;
    }

    const messages = await db
      .select()
      .from(conversationMessages)
      .where(eq(conversationMessages.sessionId, session.id))
      .orderBy(conversationMessages.id);

    const corrections = await db
      .select()
      .from(grammarCorrections)
      .where(eq(grammarCorrections.sessionId, session.id))
      .orderBy(grammarCorrections.id);

    res.json({ session, messages, corrections });
  } catch (error) {
    console.error('Get tutor session failed:', error);
    res.status(500).json({ error: 'Failed to load session details.' });
  }
});

router.post('/sessions/:id/message', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.id);
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

    if (!Number.isInteger(sessionId) || !content) {
      res.status(400).json({ error: 'Message content is required.' });
      return;
    }

    const [session] = await db
      .select()
      .from(conversationSessions)
      .where(and(eq(conversationSessions.id, sessionId), eq(conversationSessions.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    const history = await db
      .select()
      .from(conversationMessages)
      .where(eq(conversationMessages.sessionId, session.id))
      .orderBy(conversationMessages.id);

    const pastMistakes = await db
      .select({ mistakeType: grammarCorrections.mistakeType })
      .from(grammarCorrections)
      .where(eq(grammarCorrections.userId, userId))
      .orderBy(desc(grammarCorrections.id))
      .limit(10);

    const [userMsg] = await db
      .insert(conversationMessages)
      .values({ sessionId: session.id, sender: 'user', content })
      .returning();

    const aiResult = await runEnglishTutorTurn({
      topic: session.topic,
      category: session.category,
      difficulty: session.difficulty,
      history: history.map((m) => ({ sender: m.sender, content: m.content })),
      userMessage: content,
      repeatedMistakes: Array.from(new Set(pastMistakes.map((m) => m.mistakeType))),
    });

    const [aiMsg] = await db
      .insert(conversationMessages)
      .values({ sessionId: session.id, sender: 'ai', content: aiResult.reply })
      .returning();

    let savedCorrection = null;
    if (aiResult.correction && aiResult.correction.correctedSentence) {
      const [corr] = await db
        .insert(grammarCorrections)
        .values({
          sessionId: session.id,
          userId,
          originalSentence: aiResult.correction.originalSentence,
          correctedSentence: aiResult.correction.correctedSentence,
          mistakeType: aiResult.correction.mistakeType,
          explanation: aiResult.correction.explanation,
          naturalAlternative: aiResult.correction.naturalAlternative || aiResult.correction.correctedSentence,
        })
        .returning();
      savedCorrection = corr;
    }

    await recordPracticeActivity(userId, 2, 10);

    res.json({
      userMessage: userMsg,
      aiMessage: aiMsg,
      correction: savedCorrection,
      vocabularyTip: aiResult.vocabularyTip,
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('Tutor message failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/sessions/:id/coach-batch', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.id);
    const utterances = Array.isArray(req.body?.utterances)
      ? req.body.utterances.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
      : [];

    if (!Number.isInteger(sessionId)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }

    const [session] = await db
      .select()
      .from(conversationSessions)
      .where(and(eq(conversationSessions.id, sessionId), eq(conversationSessions.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    if (utterances.length === 0) {
      res.json({ corrections: [], vocabularyTip: null });
      return;
    }

    const existing = await db
      .select({ originalSentence: grammarCorrections.originalSentence })
      .from(grammarCorrections)
      .where(eq(grammarCorrections.sessionId, session.id));

    const analysis = await analyzeTutorBatchForCoaching({
      topic: session.topic,
      difficulty: session.difficulty,
      utterances,
      existingMistakes: existing.map((e) => e.originalSentence),
    });

    const savedCorrections = [];
    for (const item of analysis.corrections) {
      if (!item.correctedSentence || !item.originalSentence) continue;
      const duplicate = existing.some(
        (e) => e.originalSentence.toLowerCase() === item.originalSentence.toLowerCase(),
      );
      if (duplicate) continue;

      const [corr] = await db
        .insert(grammarCorrections)
        .values({
          sessionId: session.id,
          userId,
          originalSentence: item.originalSentence,
          correctedSentence: item.correctedSentence,
          mistakeType: item.mistakeType || 'Grammar',
          explanation: item.explanation || '',
          naturalAlternative: item.naturalAlternative || item.correctedSentence,
        })
        .returning();
      savedCorrections.push(corr);
    }

    res.json({
      corrections: savedCorrections,
      vocabularyTip: analysis.vocabularyTip,
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('Coach batch failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/sessions/:id/transcript-turn', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.id);
    const sender = req.body?.sender === 'ai' ? 'ai' : 'user';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

    if (!Number.isInteger(sessionId) || !content) {
      res.status(400).json({ error: 'Valid session ID and content required.' });
      return;
    }

    const [session] = await db
      .select()
      .from(conversationSessions)
      .where(and(eq(conversationSessions.id, sessionId), eq(conversationSessions.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    const [saved] = await db
      .insert(conversationMessages)
      .values({ sessionId: session.id, sender, content })
      .returning();

    if (sender === 'user') {
      await recordPracticeActivity(userId, 1, 8);
    }

    res.json({ message: saved });
  } catch (error) {
    console.error('Save transcript turn failed:', error);
    res.status(500).json({ error: 'Failed to save transcript turn.' });
  }
});

router.post('/sessions/:id/end', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.id);
    const usedVoice = Boolean(req.body?.usedVoice);

    const [session] = await db
      .select()
      .from(conversationSessions)
      .where(and(eq(conversationSessions.id, sessionId), eq(conversationSessions.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    const messages = await db
      .select()
      .from(conversationMessages)
      .where(eq(conversationMessages.sessionId, session.id))
      .orderBy(conversationMessages.id);

    const corrections = await db
      .select()
      .from(grammarCorrections)
      .where(eq(grammarCorrections.sessionId, session.id));

    const report = await evaluateEnglishSessionReport({
      topic: session.topic,
      difficulty: session.difficulty,
      messages: messages.map((m) => ({ sender: m.sender, content: m.content })),
      correctionsCount: corrections.length,
      usedVoice,
    });

    const elapsedMins = Math.max(
      1,
      Math.round((Date.now() - new Date(session.createdAt).getTime()) / 60000),
    );

    const [updated] = await db
      .update(conversationSessions)
      .set({
        status: 'completed',
        grammarScore: report.grammarScore,
        fluencyScore: report.fluencyScore,
        vocabularyScore: report.vocabularyScore,
        sentenceScore: report.sentenceScore,
        pronunciationScore: report.pronunciationScore,
        areasToImprove: report.areasToImprove,
        summaryFeedback: report.summaryFeedback,
        durationMinutes: elapsedMins,
        endedAt: new Date(),
      })
      .where(eq(conversationSessions.id, session.id))
      .returning();

    await recordPracticeActivity(userId, elapsedMins, 25);
    await unlockAchievementIfNew({
      userId,
      badgeKey: 'first_english_session',
      title: 'Confident Communicator',
      description: 'Completed your first AI English Tutor conversation session.',
      points: 50,
    });

    res.json({ session: updated, report });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('End tutor session failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/tts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const voice = typeof req.body?.voice === 'string' ? req.body.voice : 'Kore';
    if (!text) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }
    const audioBase64 = await generateSpeechAudio(text, voice);
    if (!audioBase64) {
      res.status(502).json({ error: 'Speech service did not return audio.' });
      return;
    }
    res.json({ audioBase64, mimeType: 'audio/wav' });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('TTS failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/transcribe', requireAuth, async (req: AuthRequest, res) => {
  try {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
    if (!audioBase64) {
      res.status(400).json({ error: 'Audio payload is required.' });
      return;
    }
    const transcript = await transcribeAudioBase64(audioBase64, mimeType);
    res.json({ transcript });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('Audio transcription failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

export default router;
