import crypto from 'node:crypto';
import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  gdMessages,
  gdParticipants,
  gdReports,
  gdRooms,
  notifications,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import { evaluateGdReport, generateAiGdTurns } from '../ai/agents.ts';
import { formatGeminiError } from '../ai/geminiClient.ts';
import { recordPracticeActivity, unlockAchievementIfNew } from '../utils/userSync.ts';

const router = Router();

const AI_PANELISTS = [
  { displayName: 'AI Moderator', personaRole: 'Moderator' },
  { displayName: 'Aarav', personaRole: 'Logical Thinker' },
  { displayName: 'Maya', personaRole: 'Supportive Speaker' },
  { displayName: 'Vikram', personaRole: 'Critical Thinker' },
  { displayName: 'Neha', personaRole: 'Technical Expert' },
  { displayName: 'Rohan', personaRole: 'Opposing Viewpoint' },
];

router.get('/rooms', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const rooms = await db
      .select()
      .from(gdRooms)
      .where(eq(gdRooms.creatorId, userId))
      .orderBy(desc(gdRooms.createdAt))
      .limit(20);

    const reports = await db
      .select()
      .from(gdReports)
      .where(eq(gdReports.userId, userId))
      .orderBy(desc(gdReports.createdAt))
      .limit(20);

    res.json({ rooms, reports });
  } catch (error) {
    console.error('List GD rooms failed:', error);
    res.status(500).json({ error: 'Failed to load Group Discussion rooms.' });
  }
});

router.post('/rooms', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const mode = req.body?.mode === 'friends' ? 'friends' : 'ai';
    const topic =
      typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim()
        : 'Artificial Intelligence and Employment';
    const durationSeconds = Number(req.body?.durationSeconds) || 480;
    const roomCode = crypto.randomBytes(4).toString('hex').toUpperCase();

    const [room] = await db
      .insert(gdRooms)
      .values({
        roomCode,
        creatorId: user.id,
        mode,
        topic,
        status: 'active',
        durationSeconds,
      })
      .returning();

    const [humanParticipant] = await db
      .insert(gdParticipants)
      .values({
        roomId: room.id,
        userId: user.id,
        displayName: user.fullName,
        personaRole: mode === 'friends' ? 'Room Host' : 'Candidate',
        isAi: false,
      })
      .returning();

    if (mode === 'ai') {
      await db.insert(gdParticipants).values(
        AI_PANELISTS.map((p) => ({
          roomId: room.id,
          userId: null,
          displayName: p.displayName,
          personaRole: p.personaRole,
          isAi: true,
        })),
      );

      await db.insert(gdMessages).values([
        {
          roomId: room.id,
          senderName: 'AI Moderator',
          senderRole: 'Moderator',
          isAi: true,
          content: `Welcome everyone to today's Group Discussion on "${topic}". Each speaker will keep points concise and respectful. Let's hear an opening perspective before inviting ${user.fullName} to weigh in.`,
        },
        {
          roomId: room.id,
          senderName: 'Aarav',
          senderRole: 'Logical Thinker',
          isAi: true,
          content: `Thank you, Moderator. Looking at "${topic}", I believe the biggest shift isn't just about technology replacing workflows, but how rapidly students and professionals adapt their core problem-solving skills.`,
        },
      ]);
    } else {
      await db.insert(gdMessages).values({
        roomId: room.id,
        participantId: humanParticipant.id,
        senderName: 'Room System',
        senderRole: 'Moderator',
        isAi: false,
        content: `${user.fullName} created the room. Share room code ${roomCode} or the invite link with friends to join live.`,
      });
    }

    res.status(201).json({ room });
  } catch (error) {
    console.error('Create GD room failed:', error);
    res.status(500).json({ error: 'Failed to create Group Discussion room.' });
  }
});

router.get('/rooms/code/:code', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const code = req.params.code.trim().toUpperCase();
    const [room] = await db.select().from(gdRooms).where(eq(gdRooms.roomCode, code)).limit(1);

    if (!room) {
      res.status(404).json({ error: 'Group Discussion room not found.' });
      return;
    }

    // Ensure user is registered as participant when joining via invite code
    const existingPart = await db
      .select()
      .from(gdParticipants)
      .where(and(eq(gdParticipants.roomId, room.id), eq(gdParticipants.userId, user.id)))
      .limit(1);

    if (existingPart.length === 0) {
      await db.insert(gdParticipants).values({
        roomId: room.id,
        userId: user.id,
        displayName: user.fullName,
        personaRole: 'Participant',
        isAi: false,
      });
    }

    const participants = await db
      .select()
      .from(gdParticipants)
      .where(eq(gdParticipants.roomId, room.id));

    const messages = await db
      .select()
      .from(gdMessages)
      .where(eq(gdMessages.roomId, room.id))
      .orderBy(gdMessages.id);

    const [report] = await db
      .select()
      .from(gdReports)
      .where(and(eq(gdReports.roomId, room.id), eq(gdReports.userId, user.id)))
      .limit(1);

    res.json({ room, participants, messages, report: report || null });
  } catch (error) {
    console.error('Get GD room failed:', error);
    res.status(500).json({ error: 'Failed to load GD room.' });
  }
});

router.post('/rooms/:id/ai-turn', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const roomId = Number(req.params.id);
    const userMessage = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

    const [room] = await db.select().from(gdRooms).where(eq(gdRooms.id, roomId)).limit(1);
    if (!room) {
      res.status(404).json({ error: 'GD room not found.' });
      return;
    }

    if (userMessage) {
      await db.insert(gdMessages).values({
        roomId: room.id,
        senderName: user.fullName,
        senderRole: 'Candidate',
        isAi: false,
        content: userMessage,
      });
    }

    const recentMessages = await db
      .select()
      .from(gdMessages)
      .where(eq(gdMessages.roomId, room.id))
      .orderBy(gdMessages.id);

    const turns = await generateAiGdTurns({
      topic: room.topic,
      recentMessages: recentMessages.map((m) => ({
        senderName: m.senderName,
        senderRole: m.senderRole,
        content: m.content,
      })),
      userLatestMessage: userMessage || undefined,
      participants: AI_PANELISTS,
    });

    const insertedTurns = [];
    for (const t of turns.slice(0, 2)) {
      const [saved] = await db
        .insert(gdMessages)
        .values({
          roomId: room.id,
          senderName: t.senderName,
          senderRole: t.senderRole,
          isAi: true,
          content: t.content,
        })
        .returning();
      insertedTurns.push(saved);
    }

    if (userMessage) {
      await recordPracticeActivity(user.id, 2, 12);
    }

    res.json({ addedTurns: insertedTurns });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('AI GD turn failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/rooms/:id/end', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const roomId = Number(req.params.id);

    const [room] = await db.select().from(gdRooms).where(eq(gdRooms.id, roomId)).limit(1);
    if (!room) {
      res.status(404).json({ error: 'GD room not found.' });
      return;
    }

    const existingReport = await db
      .select()
      .from(gdReports)
      .where(and(eq(gdReports.roomId, room.id), eq(gdReports.userId, user.id)))
      .limit(1);

    if (existingReport.length > 0) {
      res.json({ room, report: existingReport[0] });
      return;
    }

    const allMessages = await db
      .select()
      .from(gdMessages)
      .where(eq(gdMessages.roomId, room.id))
      .orderBy(gdMessages.id);

    const userMsgs = allMessages
      .filter((m) => !m.isAi && m.senderName === user.fullName)
      .map((m) => m.content);

    const evaluation = await evaluateGdReport({
      topic: room.topic,
      userMessages: userMsgs,
      allMessagesCount: allMessages.length,
    });

    await db
      .update(gdRooms)
      .set({ status: 'completed', endedAt: new Date() })
      .where(eq(gdRooms.id, room.id));

    const [report] = await db
      .insert(gdReports)
      .values({
        roomId: room.id,
        userId: user.id,
        overallScore: evaluation.overallScore,
        communicationScore: evaluation.communicationScore,
        grammarScore: evaluation.grammarScore,
        clarityScore: evaluation.clarityScore,
        logicalThinkingScore: evaluation.logicalThinkingScore,
        teamParticipationScore: evaluation.teamParticipationScore,
        leadershipScore: evaluation.leadershipScore,
        feedback: evaluation.feedback,
        strengths: evaluation.strengths,
        improvements: evaluation.improvements,
      })
      .returning();

    await db.insert(notifications).values({
      userId: user.id,
      type: 'report',
      title: `GD Report Ready (${evaluation.overallScore}%)`,
      message: `Your Group Discussion report on "${room.topic}" is ready.`,
      linkUrl: `/gd/report/${room.roomCode}`,
    });

    await recordPracticeActivity(user.id, 5, 35);
    await unlockAchievementIfNew({
      userId: user.id,
      badgeKey: 'first_gd_session',
      title: 'Collaborative Leader',
      description: 'Participated in a Group Discussion session and earned a structured evaluation.',
      points: 60,
    });

    res.json({ room: { ...room, status: 'completed' }, report });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('End GD failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

export default router;
