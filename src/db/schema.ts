import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default('Student'),
  role: text('role').notNull().default('student'), // 'student' | 'admin'
  emailVerified: boolean('email_verified').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  collegeName: text('college_name').default(''),
  degree: text('degree').default('B.Tech / B.E.'),
  graduationYear: integer('graduation_year').default(2027),
  careerGoal: text('career_goal').default('Software Development'),
  preferredJobRole: text('preferred_job_role').default('Full Stack Developer'),
  englishProficiency: text('english_proficiency').default('Intermediate'),
  bio: text('bio').default(''),
  voicePreference: text('voice_preference').default('Kore'),
  notificationPrefs: jsonb('notification_prefs')
    .$type<{ dailyReminder: boolean; gdInvites: boolean; interviewReports: boolean }>()
    .default({ dailyReminder: true, gdInvites: true, interviewReports: true }),
  privacySettings: jsonb('privacy_settings')
    .$type<{ showOnLeaderboard: boolean; allowFriendInvites: boolean }>()
    .default({ showOnLeaderboard: true, allowFriendInvites: true }),
  streakDays: integer('streak_days').notNull().default(0),
  totalPracticeMinutes: integer('total_practice_minutes').notNull().default(0),
  totalPoints: integer('total_points').notNull().default(0),
  lastActiveDate: text('last_active_date').default(''),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userSkills = pgTable('user_skills', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  skillName: text('skill_name').notNull(),
  proficiency: text('proficiency').notNull().default('Intermediate'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const conversationSessions = pgTable('conversation_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  topic: text('topic').notNull(),
  category: text('category').notNull(),
  difficulty: text('difficulty').notNull().default('Intermediate'),
  status: text('status').notNull().default('active'), // 'active' | 'completed'
  previousInteractionId: text('previous_interaction_id'),
  grammarScore: integer('grammar_score'),
  fluencyScore: integer('fluency_score'),
  vocabularyScore: integer('vocabulary_score'),
  sentenceScore: integer('sentence_score'),
  pronunciationScore: integer('pronunciation_score'),
  areasToImprove: jsonb('areas_to_improve').$type<string[]>().default([]),
  summaryFeedback: text('summary_feedback'),
  durationMinutes: integer('duration_minutes').default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  endedAt: timestamp('ended_at'),
});

export const conversationMessages = pgTable('conversation_messages', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => conversationSessions.id, { onDelete: 'cascade' })
    .notNull(),
  sender: text('sender').notNull(), // 'user' | 'ai'
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const grammarCorrections = pgTable('grammar_corrections', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => conversationSessions.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  originalSentence: text('original_sentence').notNull(),
  correctedSentence: text('corrected_sentence').notNull(),
  mistakeType: text('mistake_type').notNull(),
  explanation: text('explanation').notNull(),
  naturalAlternative: text('natural_alternative').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const questionCategories = pgTable('question_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const questionTopics = pgTable('question_topics', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => questionCategories.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  difficulty: text('difficulty').notNull().default('Medium'),
  summary: text('summary').notNull(),
  learningContent: text('learning_content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const interviewQuestions = pgTable('interview_questions', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => questionCategories.id, { onDelete: 'set null' }),
  topicId: integer('topic_id')
    .references(() => questionTopics.id, { onDelete: 'set null' }),
  domain: text('domain').notNull(),
  topic: text('topic').notNull(),
  jobRole: text('job_role').notNull(),
  difficulty: text('difficulty').notNull().default('Medium'),
  experienceLevel: text('experience_level').notNull().default('Fresher'),
  questionType: text('question_type').notNull().default('interview'), // 'interview' | 'mcq' | 'scenario'
  questionText: text('question_text').notNull(),
  options: jsonb('options').$type<string[]>(),
  correctOption: text('correct_option'),
  expectedAnswerPoints: jsonb('expected_answer_points').$type<string[]>().notNull().default([]),
  detailedExplanation: text('detailed_explanation').notNull(),
  realWorldScenario: text('real_world_scenario').default(''),
  followUpQuestions: jsonb('follow_up_questions').$type<string[]>().notNull().default([]),
  commonMistakes: jsonb('common_mistakes').$type<string[]>().notNull().default([]),
  verificationNotes: text('verification_notes').default('Verified technical curriculum'),
  reviewed: boolean('reviewed').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const interviewSessions = pgTable('interview_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  jobRole: text('job_role').notNull(),
  experienceLevel: text('experience_level').notNull(),
  interviewType: text('interview_type').notNull(),
  difficulty: text('difficulty').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(20),
  mode: text('mode').notNull().default('text'), // 'voice' | 'text'
  status: text('status').notNull().default('active'), // 'active' | 'completed'
  currentQuestionIndex: integer('current_question_index').notNull().default(0),
  overallScore: integer('overall_score'),
  technicalScore: integer('technical_score'),
  communicationScore: integer('communication_score'),
  grammarScore: integer('grammar_score'),
  previousInteractionId: text('previous_interaction_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

export const interviewAnswers = pgTable('interview_answers', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => interviewSessions.id, { onDelete: 'cascade' })
    .notNull(),
  questionId: integer('question_id').references(() => interviewQuestions.id, {
    onDelete: 'set null',
  }),
  questionText: text('question_text').notNull(),
  userAnswer: text('user_answer').notNull(),
  technicalScore: integer('technical_score').notNull().default(0),
  communicationScore: integer('communication_score').notNull().default(0),
  grammarScore: integer('grammar_score').notNull().default(0),
  clarityScore: integer('clarity_score').notNull().default(0),
  feedback: text('feedback').notNull(),
  missingConcepts: jsonb('missing_concepts').$type<string[]>().notNull().default([]),
  mistakes: jsonb('mistakes').$type<string[]>().notNull().default([]),
  betterAnswer: text('better_answer').notNull(),
  followUpPrompt: text('follow_up_prompt'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const interviewReports = pgTable('interview_reports', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => interviewSessions.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  overallScore: integer('overall_score').notNull(),
  technicalScore: integer('technical_score').notNull(),
  communicationScore: integer('communication_score').notNull(),
  grammarScore: integer('grammar_score').notNull(),
  summary: text('summary').notNull(),
  recommendedTopics: jsonb('recommended_topics').$type<string[]>().notNull().default([]),
  preparationPlan: jsonb('preparation_plan').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gdRooms = pgTable('gd_rooms', {
  id: serial('id').primaryKey(),
  roomCode: text('room_code').notNull().unique(),
  creatorId: integer('creator_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  mode: text('mode').notNull().default('ai'), // 'ai' | 'friends'
  topic: text('topic').notNull(),
  status: text('status').notNull().default('active'), // 'waiting' | 'active' | 'completed'
  durationSeconds: integer('duration_seconds').notNull().default(600),
  startedAt: timestamp('started_at').defaultNow(),
  endedAt: timestamp('ended_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gdParticipants = pgTable('gd_participants', {
  id: serial('id').primaryKey(),
  roomId: integer('room_id')
    .references(() => gdRooms.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  displayName: text('display_name').notNull(),
  personaRole: text('persona_role').notNull(),
  isAi: boolean('is_ai').notNull().default(false),
  isMuted: boolean('is_muted').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  joinedAt: timestamp('joined_at').defaultNow().notNull(),
});

export const gdMessages = pgTable('gd_messages', {
  id: serial('id').primaryKey(),
  roomId: integer('room_id')
    .references(() => gdRooms.id, { onDelete: 'cascade' })
    .notNull(),
  participantId: integer('participant_id').references(() => gdParticipants.id, {
    onDelete: 'set null',
  }),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull(),
  isAi: boolean('is_ai').notNull().default(false),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gdReports = pgTable('gd_reports', {
  id: serial('id').primaryKey(),
  roomId: integer('room_id')
    .references(() => gdRooms.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  overallScore: integer('overall_score').notNull(),
  communicationScore: integer('communication_score').notNull(),
  grammarScore: integer('grammar_score').notNull(),
  clarityScore: integer('clarity_score').notNull(),
  logicalThinkingScore: integer('logical_thinking_score').notNull(),
  teamParticipationScore: integer('team_participation_score').notNull(),
  leadershipScore: integer('leadership_score').notNull(),
  feedback: text('feedback').notNull(),
  strengths: jsonb('strengths').$type<string[]>().notNull().default([]),
  improvements: jsonb('improvements').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const resumeFiles = pgTable('resume_files', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull(),
  extractedText: text('extracted_text').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const resumeAnalysis = pgTable('resume_analysis', {
  id: serial('id').primaryKey(),
  resumeId: integer('resume_id')
    .references(() => resumeFiles.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetRole: text('target_role').notNull(),
  checklistScore: integer('checklist_score').notNull(),
  identifiedSkills: jsonb('identified_skills').$type<string[]>().notNull().default([]),
  identifiedProjects: jsonb('identified_projects').$type<string[]>().notNull().default([]),
  identifiedExperience: jsonb('identified_experience').$type<string[]>().notNull().default([]),
  missingSkills: jsonb('missing_skills').$type<string[]>().notNull().default([]),
  suggestions: jsonb('suggestions').$type<string[]>().notNull().default([]),
  generatedQuestions: jsonb('generated_questions').$type<string[]>().notNull().default([]),
  projectQuestions: jsonb('project_questions').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const codingQuestions = pgTable('coding_questions', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  domain: text('domain').notNull(),
  difficulty: text('difficulty').notNull(),
  description: text('description').notNull(),
  starterCode: text('starter_code').notNull(),
  testCases: jsonb('test_cases')
    .$type<Array<{ input: string; expected: string; explanation?: string }>>()
    .notNull(),
  hints: jsonb('hints').$type<string[]>().notNull().default([]),
  expectedComplexity: text('expected_complexity').notNull(),
  solutionExplanation: text('solution_explanation').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const codingSubmissions = pgTable('coding_submissions', {
  id: serial('id').primaryKey(),
  questionId: integer('question_id')
    .references(() => codingQuestions.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  language: text('language').notNull().default('javascript'),
  code: text('code').notNull(),
  passed: boolean('passed').notNull().default(false),
  passedCount: integer('passed_count').notNull().default(0),
  totalCount: integer('total_count').notNull().default(0),
  executionOutput: text('execution_output').notNull(),
  aiReview: jsonb('ai_review').$type<{
    explanation: string;
    timeComplexity: string;
    spaceComplexity: string;
    improvements: string[];
  }>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const dailyChallenges = pgTable('daily_challenges', {
  id: serial('id').primaryKey(),
  challengeDate: text('challenge_date').notNull().unique(),
  englishPrompts: jsonb('english_prompts').$type<string[]>().notNull(),
  technicalMcqs: jsonb('technical_mcqs')
    .$type<Array<{ question: string; options: string[]; answer: string; explanation: string }>>()
    .notNull(),
  codingQuestionId: integer('coding_question_id').references(() => codingQuestions.id, {
    onDelete: 'set null',
  }),
  hrPrompt: text('hr_prompt').notNull(),
  vocabularyWord: jsonb('vocabulary_word')
    .$type<{ word: string; meaning: string; example: string }>()
    .notNull(),
  communicationPrompt: text('communication_prompt').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const challengeAttempts = pgTable('challenge_attempts', {
  id: serial('id').primaryKey(),
  challengeId: integer('challenge_id')
    .references(() => dailyChallenges.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  completedSections: jsonb('completed_sections').$type<string[]>().notNull().default([]),
  pointsEarned: integer('points_earned').notNull().default(0),
  score: integer('score').notNull().default(0),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const achievements = pgTable('achievements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  badgeKey: text('badge_key').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  points: integer('points').notNull().default(50),
  unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'challenge' | 'invite' | 'report' | 'achievement' | 'reminder'
  title: text('title').notNull(),
  message: text('message').notNull(),
  linkUrl: text('link_url').default('/dashboard'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userProgress = pgTable('user_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subjectSlug: text('subject_slug').notNull(),
  topicId: integer('topic_id').references(() => questionTopics.id, { onDelete: 'set null' }),
  practiceType: text('practice_type').notNull(), // 'mcq' | 'learning' | 'interview' | 'scenario'
  score: integer('score').notNull().default(0),
  totalItems: integer('total_items').notNull().default(1),
  completedAt: timestamp('completed_at').defaultNow().notNull(),
});

export const aiPromptConfigs = pgTable('ai_prompt_configs', {
  id: serial('id').primaryKey(),
  agentKey: text('agent_key').notNull().unique(),
  agentName: text('agent_name').notNull(),
  systemPrompt: text('system_prompt').notNull(),
  updatedBy: text('updated_by').default('system'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const platformFeedback = pgTable('platform_feedback', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
