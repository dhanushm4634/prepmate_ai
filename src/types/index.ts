export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'student' | 'admin' | string;
  emailVerified: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: number;
  userId: number;
  collegeName: string;
  degree: string;
  graduationYear: number;
  careerGoal: string;
  preferredJobRole: string;
  englishProficiency: string;
  bio: string;
  voicePreference: string;
  notificationPrefs: {
    dailyReminder: boolean;
    gdInvites: boolean;
    interviewReports: boolean;
  };
  privacySettings: {
    showOnLeaderboard: boolean;
    allowFriendInvites: boolean;
  };
  streakDays: number;
  totalPracticeMinutes: number;
  totalPoints: number;
  lastActiveDate: string;
  onboardingCompleted: boolean;
}

export interface UserSkill {
  id: number;
  userId: number;
  skillName: string;
  proficiency: string;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  linkUrl: string;
  isRead: boolean;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}
