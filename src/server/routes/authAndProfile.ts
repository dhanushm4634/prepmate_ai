import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  achievements,
  notifications,
  platformFeedback,
  userProfiles,
  userSkills,
  users,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import { getOrCreateDbUser } from '../utils/userSync.ts';

const router = Router();

router.post('/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || '';
    const fullName =
      (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) ||
      req.user!.name ||
      email.split('@')[0] ||
      'Student';

    const { user, profile } = await getOrCreateDbUser({
      uid,
      email,
      fullName,
      emailVerified: Boolean(req.user!.email_verified),
    });

    const skills = await db
      .select()
      .from(userSkills)
      .where(eq(userSkills.userId, user.id));

    res.json({ user, profile, skills });
  } catch (error) {
    console.error('Auth sync failed:', error);
    res.status(500).json({ error: 'Failed to synchronize user account.' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { user, profile } = await getOrCreateDbUser({
      uid: req.user!.uid,
      email: req.user!.email || '',
      fullName: req.user!.name,
      emailVerified: Boolean(req.user!.email_verified),
    });
    const skills = await db
      .select()
      .from(userSkills)
      .where(eq(userSkills.userId, user.id));

    res.json({ user, profile, skills });
  } catch (error) {
    console.error('Fetch profile failed:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

router.put('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { user } = await getOrCreateDbUser({
      uid: req.user!.uid,
      email: req.user!.email || '',
    });

    const {
      fullName,
      collegeName,
      degree,
      graduationYear,
      careerGoal,
      preferredJobRole,
      englishProficiency,
      bio,
      voicePreference,
      notificationPrefs,
      privacySettings,
      skills,
      onboardingCompleted,
    } = req.body ?? {};

    if (typeof fullName === 'string' && fullName.trim()) {
      await db
        .update(users)
        .set({ fullName: fullName.trim().slice(0, 120), updatedAt: new Date() })
        .where(eq(users.id, user.id));
    }

    const updateFields: Record<string, unknown> = { updatedAt: new Date() };
    if (typeof collegeName === 'string') updateFields.collegeName = collegeName.slice(0, 150);
    if (typeof degree === 'string') updateFields.degree = degree.slice(0, 100);
    if (typeof graduationYear === 'number') updateFields.graduationYear = graduationYear;
    if (typeof careerGoal === 'string') updateFields.careerGoal = careerGoal.slice(0, 100);
    if (typeof preferredJobRole === 'string') updateFields.preferredJobRole = preferredJobRole.slice(0, 100);
    if (typeof englishProficiency === 'string') updateFields.englishProficiency = englishProficiency.slice(0, 50);
    if (typeof bio === 'string') updateFields.bio = bio.slice(0, 600);
    if (typeof voicePreference === 'string') updateFields.voicePreference = voicePreference.slice(0, 40);
    if (notificationPrefs && typeof notificationPrefs === 'object') updateFields.notificationPrefs = notificationPrefs;
    if (privacySettings && typeof privacySettings === 'object') updateFields.privacySettings = privacySettings;
    if (typeof onboardingCompleted === 'boolean') updateFields.onboardingCompleted = onboardingCompleted;

    await db
      .update(userProfiles)
      .set(updateFields)
      .where(eq(userProfiles.userId, user.id));

    if (Array.isArray(skills)) {
      await db.delete(userSkills).where(eq(userSkills.userId, user.id));
      const cleanSkills = skills
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter((s) => s.length > 0)
        .slice(0, 25);
      if (cleanSkills.length > 0) {
        await db.insert(userSkills).values(
          cleanSkills.map((skillName) => ({
            userId: user.id,
            skillName,
            proficiency: 'Intermediate',
          })),
        );
      }
    }

    const [updatedUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    const [updatedProfile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);
    const updatedSkills = await db.select().from(userSkills).where(eq(userSkills.userId, user.id));

    res.json({ user: updatedUser, profile: updatedProfile, skills: updatedSkills });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

router.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    res.json({ notifications: rows });
  } catch (error) {
    console.error('Fetch notifications failed:', error);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Notification mark read failed:', error);
    res.status(500).json({ error: 'Failed to mark notification as read.' });
  }
});

router.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));
    res.json({ ok: true });
  } catch (error) {
    console.error('Notifications mark all read failed:', error);
    res.status(500).json({ error: 'Failed to mark notifications as read.' });
  }
});

router.get('/achievements', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const rows = await db
      .select()
      .from(achievements)
      .where(eq(achievements.userId, userId))
      .orderBy(desc(achievements.unlockedAt));
    res.json({ achievements: rows });
  } catch (error) {
    console.error('Fetch achievements failed:', error);
    res.status(500).json({ error: 'Failed to load achievements.' });
  }
});

router.post('/feedback', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const category = typeof req.body?.category === 'string' ? req.body.category.slice(0, 60) : 'General';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1500) : '';
    if (!message) {
      res.status(400).json({ error: 'Feedback message is required.' });
      return;
    }
    const [created] = await db
      .insert(platformFeedback)
      .values({ userId, category, message })
      .returning();
    res.status(201).json({ feedback: created });
  } catch (error) {
    console.error('Submit feedback failed:', error);
    res.status(500).json({ error: 'Failed to submit feedback.' });
  }
});

export default router;
