import { Router } from 'express';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  interviewAnswers,
  interviewQuestions,
  interviewReports,
  interviewSessions,
  notifications,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import {
  evaluateInterviewAnswer,
  generateInterviewSummaryReport,
} from '../ai/agents.ts';
import { formatGeminiError } from '../ai/geminiClient.ts';
import { recordPracticeActivity, unlockAchievementIfNew } from '../utils/userSync.ts';

const router = Router();

router.get('/sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessions = await db
      .select()
      .from(interviewSessions)
      .where(eq(interviewSessions.userId, userId))
      .orderBy(desc(interviewSessions.createdAt))
      .limit(30);
    res.json({ sessions });
  } catch (error) {
    console.error('List interviews failed:', error);
    res.status(500).json({ error: 'Failed to load interview history.' });
  }
});

router.post('/sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const jobRole = typeof req.body?.jobRole === 'string' ? req.body.jobRole.trim() : 'Software Developer';
    const experienceLevel =
      typeof req.body?.experienceLevel === 'string' ? req.body.experienceLevel.trim() : 'Fresher';
    const interviewType =
      typeof req.body?.interviewType === 'string' ? req.body.interviewType.trim() : 'Technical Interview';
    const difficulty =
      typeof req.body?.difficulty === 'string' ? req.body.difficulty.trim() : 'Medium';
    const durationMinutes = Number(req.body?.durationMinutes) || 20;
    const mode = req.body?.mode === 'voice' ? 'voice' : 'text';

    // Select relevant curated questions from database
    let curated = await db
      .select()
      .from(interviewQuestions)
      .where(
        and(
          eq(interviewQuestions.questionType, 'interview'),
          or(
            ilike(interviewQuestions.jobRole, `%${jobRole.split(' ')[0]}%`),
            ilike(interviewQuestions.domain, `%${jobRole.split(' ')[0]}%`),
          ),
        ),
      )
      .limit(6);

    if (curated.length < 3) {
      curated = await db
        .select()
        .from(interviewQuestions)
        .where(eq(interviewQuestions.questionType, 'interview'))
        .limit(6);
    }

    const firstQuestion =
      curated[0]?.questionText ||
      `Welcome! Tell me briefly about your technical background and why you're excited about the ${jobRole} role.`;

    const [session] = await db
      .insert(interviewSessions)
      .values({
        userId,
        jobRole,
        experienceLevel,
        interviewType,
        difficulty,
        durationMinutes,
        mode,
        status: 'active',
        currentQuestionIndex: 0,
      })
      .returning();

    const greeting = `Hello! I'm your AI interviewer today for the ${experienceLevel} ${jobRole} ${interviewType}. Take your time and answer clearly. Here is your first question:\n\n${firstQuestion}`;

    res.status(201).json({
      session,
      initialPrompt: greeting,
      currentQuestion: curated[0] || {
        id: null,
        questionText: firstQuestion,
        expectedAnswerPoints: ['Clear introduction', 'Relevant technical skills', 'Motivation for role'],
      },
      questionQueue: curated,
    });
  } catch (error) {
    console.error('Create interview session failed:', error);
    res.status(500).json({ error: 'Failed to initialize mock interview.' });
  }
});

router.get('/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.id);
    if (!Number.isInteger(sessionId)) {
      res.status(400).json({ error: 'Invalid interview ID.' });
      return;
    }

    const [session] = await db
      .select()
      .from(interviewSessions)
      .where(and(eq(interviewSessions.id, sessionId), eq(interviewSessions.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    const answers = await db
      .select()
      .from(interviewAnswers)
      .where(eq(interviewAnswers.sessionId, session.id))
      .orderBy(interviewAnswers.id);

    const [report] = await db
      .select()
      .from(interviewReports)
      .where(eq(interviewReports.sessionId, session.id))
      .limit(1);

    const curated = await db
      .select()
      .from(interviewQuestions)
      .where(eq(interviewQuestions.questionType, 'interview'))
      .limit(8);

    res.json({ session, answers, report: report || null, questionQueue: curated });
  } catch (error) {
    console.error('Get interview session failed:', error);
    res.status(500).json({ error: 'Failed to load interview session.' });
  }
});

router.post('/sessions/:id/answer', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.id);
    const questionId = req.body?.questionId ? Number(req.body.questionId) : null;
    const questionText = typeof req.body?.questionText === 'string' ? req.body.questionText.trim() : '';
    const userAnswer = typeof req.body?.userAnswer === 'string' ? req.body.userAnswer.trim() : '';
    const nextCuratedQuestion =
      typeof req.body?.nextCuratedQuestion === 'string' ? req.body.nextCuratedQuestion.trim() : undefined;

    if (!Number.isInteger(sessionId) || !questionText || !userAnswer) {
      res.status(400).json({ error: 'Question and answer are required.' });
      return;
    }

    const [session] = await db
      .select()
      .from(interviewSessions)
      .where(and(eq(interviewSessions.id, sessionId), eq(interviewSessions.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    let expectedPoints: string[] = [];
    if (questionId) {
      const [qRow] = await db
        .select()
        .from(interviewQuestions)
        .where(eq(interviewQuestions.id, questionId))
        .limit(1);
      if (qRow) expectedPoints = qRow.expectedAnswerPoints || [];
    }

    const evaluation = await evaluateInterviewAnswer({
      jobRole: session.jobRole,
      interviewType: session.interviewType,
      experienceLevel: session.experienceLevel,
      difficulty: session.difficulty,
      questionText,
      expectedPoints,
      userAnswer,
      nextCuratedQuestion,
    });

    const nextPrompt =
      evaluation.shouldAskFollowUp && evaluation.followUpQuestion
        ? evaluation.followUpQuestion
        : nextCuratedQuestion ||
          'Thank you. Would you like to add anything else before we conclude and generate your detailed evaluation report?';

    const [savedAnswer] = await db
      .insert(interviewAnswers)
      .values({
        sessionId: session.id,
        questionId,
        questionText,
        userAnswer,
        technicalScore: evaluation.technicalScore,
        communicationScore: evaluation.communicationScore,
        grammarScore: evaluation.grammarScore,
        clarityScore: evaluation.clarityScore,
        feedback: evaluation.feedback,
        missingConcepts: evaluation.missingConcepts,
        mistakes: evaluation.mistakes,
        betterAnswer: evaluation.betterAnswer,
        followUpPrompt: nextPrompt,
      })
      .returning();

    await db
      .update(interviewSessions)
      .set({
        currentQuestionIndex: session.currentQuestionIndex + (evaluation.shouldAskFollowUp ? 0 : 1),
      })
      .where(eq(interviewSessions.id, session.id));

    await recordPracticeActivity(userId, 3, 15);

    res.json({
      answer: savedAnswer,
      interviewerReply: `${evaluation.interviewerTransition}\n\n${nextPrompt}`,
      nextQuestionText: nextPrompt,
      wasFollowUp: evaluation.shouldAskFollowUp,
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('Submit interview answer failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/sessions/:id/finish', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sessionId = Number(req.params.id);

    const [session] = await db
      .select()
      .from(interviewSessions)
      .where(and(eq(interviewSessions.id, sessionId), eq(interviewSessions.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    const existingReport = await db
      .select()
      .from(interviewReports)
      .where(eq(interviewReports.sessionId, session.id))
      .limit(1);

    if (existingReport.length > 0) {
      const answers = await db
        .select()
        .from(interviewAnswers)
        .where(eq(interviewAnswers.sessionId, session.id))
        .orderBy(interviewAnswers.id);
      res.json({ session, report: existingReport[0], answers });
      return;
    }

    const answers = await db
      .select()
      .from(interviewAnswers)
      .where(eq(interviewAnswers.sessionId, session.id))
      .orderBy(interviewAnswers.id);

    const summary = await generateInterviewSummaryReport({
      jobRole: session.jobRole,
      interviewType: session.interviewType,
      answers: answers.map((a) => ({
        questionText: a.questionText,
        userAnswer: a.userAnswer,
        technicalScore: a.technicalScore,
        communicationScore: a.communicationScore,
        grammarScore: a.grammarScore,
        missingConcepts: a.missingConcepts,
      })),
    });

    const [updatedSession] = await db
      .update(interviewSessions)
      .set({
        status: 'completed',
        overallScore: summary.overallScore,
        technicalScore: summary.technicalScore,
        communicationScore: summary.communicationScore,
        grammarScore: summary.grammarScore,
        completedAt: new Date(),
      })
      .where(eq(interviewSessions.id, session.id))
      .returning();

    const [report] = await db
      .insert(interviewReports)
      .values({
        sessionId: session.id,
        userId,
        overallScore: summary.overallScore,
        technicalScore: summary.technicalScore,
        communicationScore: summary.communicationScore,
        grammarScore: summary.grammarScore,
        summary: summary.summary,
        recommendedTopics: summary.recommendedTopics,
        preparationPlan: summary.preparationPlan,
      })
      .returning();

    await db.insert(notifications).values({
      userId,
      type: 'report',
      title: `Interview Report Ready (${summary.overallScore}%)`,
      message: `Your ${session.jobRole} ${session.interviewType} evaluation report is ready to review.`,
      linkUrl: `/interview/report/${session.id}`,
    });

    await recordPracticeActivity(userId, 5, 40);
    await unlockAchievementIfNew({
      userId,
      badgeKey: 'first_mock_interview',
      title: 'Placement Contender',
      description: 'Completed a full AI Mock Interview and received an evaluation report.',
      points: 75,
    });

    res.json({ session: updatedSession, report, answers });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('Finish interview failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

export default router;
