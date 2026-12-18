import { Router } from 'express';
import multer from 'multer';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  aiPromptConfigs,
  challengeAttempts,
  codingQuestions,
  codingSubmissions,
  conversationSessions,
  gdReports,
  interviewQuestions,
  interviewReports,
  interviewSessions,
  platformFeedback,
  questionCategories,
  questionTopics,
  resumeAnalysis,
  resumeFiles,
  userProfiles,
  userProgress,
  users,
} from '../../db/schema.ts';
import { ensureTodayDailyChallenge } from '../../db/seed.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import { analyzeResumeText, reviewCodingSubmission } from '../ai/agents.ts';
import { formatGeminiError } from '../ai/geminiClient.ts';
import { runInSandbox } from '../utils/sandboxRunner.ts';
import { recordPracticeActivity, unlockAchievementIfNew } from '../utils/userSync.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = Router();

// --- Dashboard & Analytics (Strictly computed from actual DB records) ---
router.get('/analytics/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;

    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);

    const englishSessions = await db
      .select()
      .from(conversationSessions)
      .where(eq(conversationSessions.userId, userId))
      .orderBy(desc(conversationSessions.createdAt));

    const interviews = await db
      .select()
      .from(interviewSessions)
      .where(eq(interviewSessions.userId, userId))
      .orderBy(desc(interviewSessions.createdAt));

    const gdList = await db
      .select()
      .from(gdReports)
      .where(eq(gdReports.userId, userId))
      .orderBy(desc(gdReports.createdAt));

    const techProgress = await db
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, userId))
      .orderBy(desc(userProgress.completedAt));

    const codingSubs = await db
      .select()
      .from(codingSubmissions)
      .where(eq(codingSubmissions.userId, userId))
      .orderBy(desc(codingSubmissions.createdAt));

    const completedEnglish = englishSessions.filter((s) => s.grammarScore !== null);
    const englishFluencyScore = completedEnglish.length
      ? Math.round(
          completedEnglish.reduce(
            (sum, s) => sum + Math.round(((s.grammarScore || 0) + (s.fluencyScore || 0)) / 2),
            0,
          ) / completedEnglish.length,
        )
      : null;

    const completedInterviews = interviews.filter((i) => i.overallScore !== null);
    const interviewPerformance = completedInterviews.length
      ? Math.round(
          completedInterviews.reduce((sum, i) => sum + (i.overallScore || 0), 0) /
            completedInterviews.length,
        )
      : null;

    const gdPerformance = gdList.length
      ? Math.round(gdList.reduce((sum, g) => sum + g.overallScore, 0) / gdList.length)
      : null;

    const technicalKnowledgeScore = techProgress.length
      ? Math.round(
          techProgress.reduce(
            (sum, p) => sum + Math.round((p.score / Math.max(1, p.totalItems)) * 100),
            0,
          ) / techProgress.length,
        )
      : completedInterviews.length
        ? Math.round(
            completedInterviews.reduce((sum, i) => sum + (i.technicalScore || 0), 0) /
              completedInterviews.length,
          )
        : null;

    const availableMetrics = [
      englishFluencyScore,
      interviewPerformance,
      gdPerformance,
      technicalKnowledgeScore,
    ].filter((v): v is number => v !== null);

    const overallReadiness = availableMetrics.length
      ? Math.round(availableMetrics.reduce((a, b) => a + b, 0) / availableMetrics.length)
      : null;

    // Subject breakdown from real recorded attempts
    const subjectAgg = new Map<string, { totalPct: number; count: number }>();
    for (const p of techProgress) {
      const pct = Math.round((p.score / Math.max(1, p.totalItems)) * 100);
      const curr = subjectAgg.get(p.subjectSlug) || { totalPct: 0, count: 0 };
      subjectAgg.set(p.subjectSlug, { totalPct: curr.totalPct + pct, count: curr.count + 1 });
    }
    const subjectScores = Array.from(subjectAgg.entries()).map(([subject, val]) => ({
      subject,
      score: Math.round(val.totalPct / val.count),
      attempts: val.count,
    }));

    const recommendations: Array<{ title: string; reason: string; actionPath: string }> = [];
    if (completedEnglish.length === 0) {
      recommendations.push({
        title: 'Start your first AI English conversation',
        reason: 'Establish your baseline fluency, grammar, and sentence structure scores.',
        actionPath: '/tutor',
      });
    } else if ((englishFluencyScore ?? 100) < 75) {
      recommendations.push({
        title: 'Practice Interview Communication in English Tutor',
        reason: `Your current English average is ${englishFluencyScore}%. Focused tense & clarity turns will boost interview readiness.`,
        actionPath: '/tutor',
      });
    }

    if (completedInterviews.length === 0) {
      recommendations.push({
        title: `Run a ${profile?.preferredJobRole || 'Software Developer'} Mock Interview`,
        reason: 'Adaptive Q&A identifies technical gaps before real placement rounds.',
        actionPath: '/interview/setup',
      });
    }

    const weakestSubject = [...subjectScores].sort((a, b) => a.score - b.score)[0];
    if (weakestSubject && weakestSubject.score < 75) {
      recommendations.push({
        title: `Revise ${weakestSubject.subject} fundamentals`,
        reason: `Recent practice averaged ${weakestSubject.score}%. Review topic notes and MCQs.`,
        actionPath: `/practice/${weakestSubject.subject}`,
      });
    }

    if (recommendations.length === 0) {
      recommendations.push({
        title: 'Join an AI Panel Group Discussion',
        reason: 'Sharpen structured reasoning and assertive communication under timed rounds.',
        actionPath: '/gd',
      });
    }

    res.json({
      scores: {
        overallReadiness,
        englishFluencyScore,
        technicalKnowledgeScore,
        interviewPerformance,
        gdPerformance,
        streakDays: profile?.streakDays ?? 0,
        totalPracticeHours: Number(((profile?.totalPracticeMinutes ?? 0) / 60).toFixed(1)),
        totalPoints: profile?.totalPoints ?? 0,
      },
      counts: {
        englishSessions: englishSessions.length,
        interviews: interviews.length,
        gdRooms: gdList.length,
        codingSubmissions: codingSubs.length,
      },
      charts: {
        englishHistory: completedEnglish
          .slice(0, 10)
          .reverse()
          .map((s, idx) => ({
            label: `Session ${idx + 1}`,
            grammar: s.grammarScore || 0,
            fluency: s.fluencyScore || 0,
            vocabulary: s.vocabularyScore || 0,
          })),
        interviewHistory: completedInterviews
          .slice(0, 10)
          .reverse()
          .map((i, idx) => ({
            label: `${i.jobRole.split(' ')[0]} #${idx + 1}`,
            overall: i.overallScore || 0,
            technical: i.technicalScore || 0,
            communication: i.communicationScore || 0,
          })),
        subjectScores,
      },
      recentActivity: [
        ...englishSessions.slice(0, 3).map((s) => ({
          id: `eng-${s.id}`,
          type: 'English Tutor',
          title: s.topic,
          status: s.status,
          score: s.grammarScore,
          createdAt: s.createdAt,
          link: '/tutor/history',
        })),
        ...interviews.slice(0, 3).map((i) => ({
          id: `int-${i.id}`,
          type: 'Mock Interview',
          title: `${i.jobRole} (${i.interviewType})`,
          status: i.status,
          score: i.overallScore,
          createdAt: i.createdAt,
          link: i.status === 'completed' ? `/interview/report/${i.id}` : `/interview/room/${i.id}`,
        })),
        ...gdList.slice(0, 2).map((g) => ({
          id: `gd-${g.id}`,
          type: 'Group Discussion',
          title: `GD Evaluation`,
          status: 'completed',
          score: g.overallScore,
          createdAt: g.createdAt,
          link: '/gd',
        })),
      ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      recommendations,
    });
  } catch (error) {
    console.error('Analytics overview failed:', error);
    res.status(500).json({ error: 'Failed to load analytics.' });
  }
});

// --- Technical Practice Center ---
router.get('/practice/subjects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const categories = await db.select().from(questionCategories).orderBy(questionCategories.id);
    const topics = await db.select().from(questionTopics);
    const questions = await db.select().from(interviewQuestions);
    const progress = await db
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, userId));

    const enriched = categories.map((c) => {
      const catTopics = topics.filter((t) => t.categoryId === c.id);
      const catQuestions = questions.filter((q) => q.categoryId === c.id);
      const catProgress = progress.filter((p) => p.subjectSlug === c.slug);
      const avgScore = catProgress.length
        ? Math.round(
            catProgress.reduce((acc, p) => acc + (p.score / Math.max(1, p.totalItems)) * 100, 0) /
              catProgress.length,
          )
        : null;
      return {
        ...c,
        topicCount: catTopics.length,
        questionCount: catQuestions.length,
        attempts: catProgress.length,
        avgScore,
      };
    });

    res.json({ subjects: enriched });
  } catch (error) {
    console.error('Fetch subjects failed:', error);
    res.status(500).json({ error: 'Failed to load subjects.' });
  }
});

router.get('/practice/subjects/:slug', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const slug = req.params.slug;
    const [subject] = await db
      .select()
      .from(questionCategories)
      .where(eq(questionCategories.slug, slug))
      .limit(1);

    if (!subject) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }

    const topics = await db
      .select()
      .from(questionTopics)
      .where(eq(questionTopics.categoryId, subject.id));

    const questions = await db
      .select()
      .from(interviewQuestions)
      .where(eq(interviewQuestions.categoryId, subject.id));

    const history = await db
      .select()
      .from(userProgress)
      .where(and(eq(userProgress.userId, userId), eq(userProgress.subjectSlug, slug)))
      .orderBy(desc(userProgress.completedAt))
      .limit(20);

    res.json({ subject, topics, questions, history });
  } catch (error) {
    console.error('Subject details failed:', error);
    res.status(500).json({ error: 'Failed to load subject details.' });
  }
});

router.post('/practice/attempt', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const subjectSlug = typeof req.body?.subjectSlug === 'string' ? req.body.subjectSlug : '';
    const practiceType = typeof req.body?.practiceType === 'string' ? req.body.practiceType : 'mcq';
    const score = Number(req.body?.score) || 0;
    const totalItems = Math.max(1, Number(req.body?.totalItems) || 1);

    if (!subjectSlug) {
      res.status(400).json({ error: 'subjectSlug is required.' });
      return;
    }

    const [created] = await db
      .insert(userProgress)
      .values({ userId, subjectSlug, practiceType, score, totalItems })
      .returning();

    await recordPracticeActivity(userId, 5, Math.max(10, score * 10));
    res.status(201).json({ progress: created });
  } catch (error) {
    console.error('Record practice attempt failed:', error);
    res.status(500).json({ error: 'Failed to save practice progress.' });
  }
});

// --- Coding Practice & Isolated Sandbox ---
router.get('/coding/questions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const questions = await db.select().from(codingQuestions).orderBy(codingQuestions.id);
    const submissions = await db
      .select()
      .from(codingSubmissions)
      .where(eq(codingSubmissions.userId, userId))
      .orderBy(desc(codingSubmissions.createdAt))
      .limit(30);
    res.json({ questions, submissions });
  } catch (error) {
    console.error('Load coding questions failed:', error);
    res.status(500).json({ error: 'Failed to load coding challenges.' });
  }
});

router.post('/coding/run', requireAuth, async (req: AuthRequest, res) => {
  try {
    const questionId = Number(req.body?.questionId);
    const language = req.body?.language === 'python' ? 'python' : 'javascript';
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const submit = Boolean(req.body?.submit);

    const [question] = await db
      .select()
      .from(codingQuestions)
      .where(eq(codingQuestions.id, questionId))
      .limit(1);

    if (!question) {
      res.status(404).json({ error: 'Coding question not found.' });
      return;
    }

    const sandboxRes = await runInSandbox({
      language,
      code,
      testCases: question.testCases,
    });

    if (!submit) {
      res.json({ sandbox: sandboxRes });
      return;
    }

    const userId = req.dbUser!.id;
    let aiReview = null;
    let aiReviewError: string | null = null;
    try {
      aiReview = await reviewCodingSubmission({
        title: question.title,
        description: question.description,
        language,
        code,
        passedCount: sandboxRes.passedCount,
        totalCount: sandboxRes.totalCount,
      });
    } catch (error) {
      console.error('Coding submission AI review failed:', error);
      aiReviewError = formatGeminiError(error).message;
    }

    const allPassed = sandboxRes.ok && sandboxRes.passedCount === sandboxRes.totalCount;
    const [submission] = await db
      .insert(codingSubmissions)
      .values({
        questionId: question.id,
        userId,
        language,
        code,
        passed: allPassed,
        passedCount: sandboxRes.passedCount,
        totalCount: sandboxRes.totalCount,
        executionOutput: JSON.stringify(sandboxRes),
        aiReview,
      })
      .returning();

    if (allPassed) {
      await recordPracticeActivity(userId, 10, 50);
      await unlockAchievementIfNew({
        userId,
        badgeKey: 'first_coding_pass',
        title: 'Clean Code Solver',
        description: 'Solved your first coding challenge inside the isolated sandbox.',
        points: 75,
      });
    }

    res.json({ sandbox: sandboxRes, submission, aiReview, aiReviewError });
  } catch (error) {
    console.error('Coding run failed:', error);
    res.status(500).json({ error: 'Failed to execute code in sandbox.' });
  }
});

// --- Resume Analyzer ---
router.get('/resume/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const analyses = await db
      .select()
      .from(resumeAnalysis)
      .where(eq(resumeAnalysis.userId, userId))
      .orderBy(desc(resumeAnalysis.createdAt))
      .limit(15);

    const files = await db
      .select({
        id: resumeFiles.id,
        fileName: resumeFiles.fileName,
        fileSize: resumeFiles.fileSize,
        createdAt: resumeFiles.createdAt,
      })
      .from(resumeFiles)
      .where(eq(resumeFiles.userId, userId))
      .orderBy(desc(resumeFiles.createdAt))
      .limit(15);

    res.json({ analyses, files });
  } catch (error) {
    console.error('Resume history failed:', error);
    res.status(500).json({ error: 'Failed to load resume analyses.' });
  }
});

router.post('/resume/analyze', requireAuth, upload.single('resume'), async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const targetRole =
      typeof req.body?.targetRole === 'string' && req.body.targetRole.trim()
        ? req.body.targetRole.trim()
        : 'Software Developer';

    let fileName = 'pasted-resume.txt';
    let mimeType = 'text/plain';
    let fileSize = 0;
    let extractedText = '';

    if (req.file) {
      fileName = req.file.originalname.slice(0, 120);
      mimeType = req.file.mimetype;
      fileSize = req.file.size;

      if (mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf')) {
        const { PDFParse } = await import('pdf-parse');
        const parser = new PDFParse({ data: req.file.buffer });
        try {
          const parsed = await parser.getText();
          extractedText = (parsed.text || '').trim();
        } finally {
          await parser.destroy();
        }
      } else {
        extractedText = req.file.buffer.toString('utf8').trim();
      }
    } else if (typeof req.body?.resumeText === 'string' && req.body.resumeText.trim()) {
      extractedText = req.body.resumeText.trim();
      fileSize = Buffer.byteLength(extractedText, 'utf8');
    }

    if (!extractedText || extractedText.length < 40) {
      res.status(400).json({
        error: 'Could not extract readable text from the resume. Please upload a text-based PDF or paste your resume text.',
      });
      return;
    }

    const [savedFile] = await db
      .insert(resumeFiles)
      .values({
        userId,
        fileName,
        mimeType,
        fileSize,
        extractedText: extractedText.slice(0, 30000),
      })
      .returning();

    const aiResult = await analyzeResumeText({
      resumeText: extractedText,
      targetRole,
    });

    const [savedAnalysis] = await db
      .insert(resumeAnalysis)
      .values({
        resumeId: savedFile.id,
        userId,
        targetRole,
        checklistScore: aiResult.checklistScore,
        identifiedSkills: aiResult.identifiedSkills,
        identifiedProjects: aiResult.identifiedProjects,
        identifiedExperience: aiResult.identifiedExperience,
        missingSkills: aiResult.missingSkills,
        suggestions: aiResult.suggestions,
        generatedQuestions: aiResult.generatedQuestions,
        projectQuestions: aiResult.projectQuestions,
      })
      .returning();

    await recordPracticeActivity(userId, 5, 30);

    res.status(201).json({ file: savedFile, analysis: savedAnalysis });
  } catch (error) {
    const formatted = formatGeminiError(error);
    console.error('Resume analyze failed:', error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Daily Placement Challenge ---
router.get('/daily-challenge', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const challenge = await ensureTodayDailyChallenge();
    const [attempt] = await db
      .select()
      .from(challengeAttempts)
      .where(
        and(
          eq(challengeAttempts.challengeId, challenge.id),
          eq(challengeAttempts.userId, userId),
        ),
      )
      .limit(1);

    res.json({ challenge, attempt: attempt || null });
  } catch (error) {
    console.error('Daily challenge fetch failed:', error);
    res.status(500).json({ error: 'Failed to load daily challenge.' });
  }
});

router.post('/daily-challenge/complete-section', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const sectionKey = typeof req.body?.sectionKey === 'string' ? req.body.sectionKey : '';
    const points = Number(req.body?.points) || 20;

    if (!sectionKey) {
      res.status(400).json({ error: 'sectionKey is required.' });
      return;
    }

    const challenge = await ensureTodayDailyChallenge();
    const existing = await db
      .select()
      .from(challengeAttempts)
      .where(
        and(
          eq(challengeAttempts.challengeId, challenge.id),
          eq(challengeAttempts.userId, userId),
        ),
      )
      .limit(1);

    let attempt = existing[0];
    if (!attempt) {
      const [created] = await db
        .insert(challengeAttempts)
        .values({
          challengeId: challenge.id,
          userId,
          completedSections: [sectionKey],
          pointsEarned: points,
          score: 20,
        })
        .returning();
      attempt = created;
      await recordPracticeActivity(userId, 5, points);
    } else if (!attempt.completedSections.includes(sectionKey)) {
      const nextSections = [...attempt.completedSections, sectionKey];
      const nextPoints = attempt.pointsEarned + points;
      const nextScore = Math.min(100, Math.round((nextSections.length / 5) * 100));
      const [updated] = await db
        .update(challengeAttempts)
        .set({
          completedSections: nextSections,
          pointsEarned: nextPoints,
          score: nextScore,
          completedAt: nextSections.length >= 5 ? new Date() : null,
        })
        .where(eq(challengeAttempts.id, attempt.id))
        .returning();
      attempt = updated;
      await recordPracticeActivity(userId, 5, points);

      if (nextSections.length >= 5) {
        await unlockAchievementIfNew({
          userId,
          badgeKey: 'daily_challenger',
          title: 'Daily Consistency',
          description: 'Completed all sections of a Daily Placement Challenge.',
          points: 100,
        });
      }
    }

    res.json({ attempt });
  } catch (error) {
    console.error('Complete daily section failed:', error);
    res.status(500).json({ error: 'Failed to update daily challenge progress.' });
  }
});

// --- Admin Dashboard Endpoints ---
router.get('/admin/overview', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt)).limit(100);
    const questions = await db.select().from(interviewQuestions).orderBy(desc(interviewQuestions.id));
    const categories = await db.select().from(questionCategories).orderBy(questionCategories.id);
    const prompts = await db.select().from(aiPromptConfigs).orderBy(aiPromptConfigs.id);
    const feedback = await db.select().from(platformFeedback).orderBy(desc(platformFeedback.createdAt)).limit(50);

    const [sessionCounts] = await db
      .select({
        englishCount: sql<number>`(SELECT count(*)::int FROM conversation_sessions)`,
        interviewCount: sql<number>`(SELECT count(*)::int FROM interview_sessions)`,
        gdCount: sql<number>`(SELECT count(*)::int FROM gd_rooms)`,
        resumeCount: sql<number>`(SELECT count(*)::int FROM resume_analysis)`,
      })
      .from(users)
      .limit(1);

    res.json({
      users: allUsers,
      questions,
      categories,
      prompts,
      feedback,
      metrics: sessionCounts || { englishCount: 0, interviewCount: 0, gdCount: 0, resumeCount: 0 },
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

router.patch('/admin/users/:id/role', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const role = req.body?.role === 'admin' ? 'admin' : 'student';
    const [updated] = await db.update(users).set({ role }).where(eq(users.id, id)).returning();
    res.json({ user: updated });
  } catch (error) {
    console.error('Update user role failed:', error);
    res.status(500).json({ error: 'Failed to update user role.' });
  }
});

router.post('/admin/questions', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const b = req.body ?? {};
    if (!b.questionText || !b.domain || !b.jobRole) {
      res.status(400).json({ error: 'domain, jobRole, and questionText are required.' });
      return;
    }
    const [created] = await db
      .insert(interviewQuestions)
      .values({
        categoryId: b.categoryId ? Number(b.categoryId) : null,
        domain: String(b.domain),
        topic: String(b.topic || 'General'),
        jobRole: String(b.jobRole),
        difficulty: String(b.difficulty || 'Medium'),
        experienceLevel: String(b.experienceLevel || 'Fresher'),
        questionType: String(b.questionType || 'interview'),
        questionText: String(b.questionText),
        options: Array.isArray(b.options) ? b.options : null,
        correctOption: b.correctOption ? String(b.correctOption) : null,
        expectedAnswerPoints: Array.isArray(b.expectedAnswerPoints) ? b.expectedAnswerPoints : [],
        detailedExplanation: String(b.detailedExplanation || ''),
        realWorldScenario: String(b.realWorldScenario || ''),
        verificationNotes: String(b.verificationNotes || 'Admin reviewed'),
        reviewed: true,
      })
      .returning();
    res.status(201).json({ question: created });
  } catch (error) {
    console.error('Admin add question failed:', error);
    res.status(500).json({ error: 'Failed to create question.' });
  }
});

router.delete('/admin/questions/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(interviewQuestions).where(eq(interviewQuestions.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Admin delete question failed:', error);
    res.status(500).json({ error: 'Failed to delete question.' });
  }
});

router.put('/admin/prompts/:agentKey', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const agentKey = req.params.agentKey;
    const systemPrompt = typeof req.body?.systemPrompt === 'string' ? req.body.systemPrompt.trim() : '';
    if (!systemPrompt) {
      res.status(400).json({ error: 'systemPrompt cannot be empty.' });
      return;
    }
    const [updated] = await db
      .update(aiPromptConfigs)
      .set({
        systemPrompt,
        updatedBy: req.dbUser!.email,
        updatedAt: new Date(),
      })
      .where(eq(aiPromptConfigs.agentKey, agentKey))
      .returning();
    res.json({ prompt: updated });
  } catch (error) {
    console.error('Admin update prompt failed:', error);
    res.status(500).json({ error: 'Failed to update AI prompt config.' });
  }
});

export default router;
