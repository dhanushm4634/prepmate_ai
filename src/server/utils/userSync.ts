import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  achievements,
  notifications,
  userProfiles,
  users,
} from '../../db/schema.ts';

const ADMIN_EMAILS = new Set(['dhanushm4634@gmail.com']);

export async function getOrCreateDbUser(params: {
  uid: string;
  email: string;
  fullName?: string;
  emailVerified?: boolean;
}) {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.uid, params.uid))
    .limit(1);

  let userRecord = existing[0];
  if (!userRecord) {
    // Grant admin role if email matches initial admin or no admin exists yet
    const adminCountRes = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, 'admin'));
    const isAdmin =
      ADMIN_EMAILS.has(params.email.toLowerCase()) ||
      (adminCountRes[0]?.count ?? 0) === 0;

    const [inserted] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        fullName: params.fullName || params.email.split('@')[0] || 'Student',
        role: isAdmin ? 'admin' : 'student',
        emailVerified: params.emailVerified ?? true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          updatedAt: new Date(),
        },
      })
      .returning();

    userRecord = inserted;
  }

  // Ensure profile row exists
  const prof = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userRecord.id))
    .limit(1);

  let profileRecord = prof[0];
  if (!profileRecord) {
    const [createdProfile] = await db
      .insert(userProfiles)
      .values({
        userId: userRecord.id,
        streakDays: 1,
        lastActiveDate: new Date().toISOString().slice(0, 10),
      })
      .onConflictDoNothing()
      .returning();
    profileRecord =
      createdProfile ||
      (
        await db
          .select()
          .from(userProfiles)
          .where(eq(userProfiles.userId, userRecord.id))
          .limit(1)
      )[0];

    await db.insert(notifications).values({
      userId: userRecord.id,
      type: 'reminder',
      title: 'Welcome to PrepMate AI',
      message: 'Start your first English conversation or Daily Placement Challenge to begin tracking progress.',
      linkUrl: '/tutor',
    });
  }

  return { user: userRecord, profile: profileRecord };
}

export async function recordPracticeActivity(
  userId: number,
  minutesToAdd: number,
  pointsToAdd: number,
) {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);

  if (!profile) return;

  let nextStreak = profile.streakDays || 0;
  if (profile.lastActiveDate !== today) {
    nextStreak = profile.lastActiveDate === yesterday ? nextStreak + 1 : 1;
  }

  await db
    .update(userProfiles)
    .set({
      streakDays: nextStreak,
      lastActiveDate: today,
      totalPracticeMinutes: (profile.totalPracticeMinutes || 0) + minutesToAdd,
      totalPoints: (profile.totalPoints || 0) + pointsToAdd,
      updatedAt: new Date(),
    })
    .where(eq(userProfiles.userId, userId));
}

export async function unlockAchievementIfNew(params: {
  userId: number;
  badgeKey: string;
  title: string;
  description: string;
  points?: number;
}) {
  const existing = await db
    .select()
    .from(achievements)
    .where(
      and(
        eq(achievements.userId, params.userId),
        eq(achievements.badgeKey, params.badgeKey),
      ),
    )
    .limit(1);

  if (existing.length > 0) return null;

  const [created] = await db
    .insert(achievements)
    .values({
      userId: params.userId,
      badgeKey: params.badgeKey,
      title: params.title,
      description: params.description,
      points: params.points ?? 50,
    })
    .returning();

  await db.insert(notifications).values({
    userId: params.userId,
    type: 'achievement',
    title: `Achievement Unlocked: ${params.title}`,
    message: params.description,
    linkUrl: '/achievements',
  });

  return created;
}
