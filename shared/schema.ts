import { pgTable, text, varchar, integer, boolean, timestamp, serial, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { sql } from "drizzle-orm";

// Users table
// Each account owns its own data. Email is stored lowercase.
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  passwordHash: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Job Applications table
export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  company: text("company").notNull(),
  title: text("title").notNull(),
  location: text("location").notNull(),
  locationType: text("location_type").notNull(),
  jobUrl: text("job_url"),
  jobDescription: text("job_description"),
  requiredSkills: text("required_skills").array(),
  status: text("status").notNull().default("to_apply"),
  coverLetter: text("cover_letter"),
  hiringManagerMessage: text("hiring_manager_message"),
  hiringManagerName: text("hiring_manager_name"),
  hiringContactLinkedIn: text("hiring_contact_linkedin"),
  subjectLine: text("subject_line"),
  notes: text("notes"),
  interviewNotes: text("interview_notes"),
  interviewPrepData: text("interview_prep_data"),
  appliedDate: timestamp("applied_date"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("jobs_status_idx").on(table.status),
  index("jobs_applied_date_idx").on(table.appliedDate),
  index("jobs_created_at_idx").on(table.createdAt),
]);

export const insertJobSchema = createInsertSchema(jobs).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertJob = z.infer<typeof insertJobSchema>;
export type Job = typeof jobs.$inferSelect;

// LinkedIn Contacts for outreach
export const linkedinContacts = pgTable("linkedin_contacts", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  jobId: integer("job_id").references(() => jobs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  title: text("title").notNull(),
  company: text("company").notNull(),
  connectionDegree: text("connection_degree"),
  suggestedMessage: text("suggested_message"),
  profileUrl: text("profile_url"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("linkedin_contacts_job_id_idx").on(table.jobId),
]);

export const insertLinkedinContactSchema = createInsertSchema(linkedinContacts).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertLinkedinContact = z.infer<typeof insertLinkedinContactSchema>;
export type LinkedinContact = typeof linkedinContacts.$inferSelect;

// Portfolio Backlog - Projects the user can build
export const portfolioBacklog = pgTable("portfolio_backlog", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(), // fullstack, backend, frontend, ai
  industry: text("industry"), // fintech, healthcare, ecommerce, social, gaming, productivity, education
  difficulty: integer("difficulty").notNull().default(2), // 1-3
  estimatedHours: integer("estimated_hours").default(10),
  requirements: text("requirements").array(), // Acceptance criteria
  technologies: text("technologies").array(),
  detailedSteps: text("detailed_steps").array(), // Step-by-step implementation guide
  detailedSpecs: text("detailed_specs"), // Full technical specifications
  readme: text("readme"), // Generated README.md content
  whyItHelps: text("why_it_helps"), // Why this project helps job search
  // Business Value Fields
  businessContext: text("business_context"), // Real-world business context and market need
  targetUsers: text("target_users"), // Who uses this, their pain points and goals
  problemsSolved: text("problems_solved").array(), // Specific business problems addressed
  quantifiableImpact: text("quantifiable_impact").array(), // Metrics, KPIs, outcomes to discuss
  interviewTalkingPoints: text("interview_talking_points").array(), // How to discuss in interviews
  resumeBullets: text("resume_bullets").array(), // Ready-to-use resume bullet points
  status: text("status").notNull().default("not_started"), // not_started, in_progress, completed
  progress: integer("progress").default(0), // 0-100
  priority: integer("priority").default(0),
  githubUrl: text("github_url"),
  notes: text("notes"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  completedAt: timestamp("completed_at"),
  lastActivityAt: timestamp("last_activity_at"),
});

export const insertPortfolioBacklogSchema = createInsertSchema(portfolioBacklog).omit({
  id: true,
  userId: true,
  createdAt: true,
  completedAt: true,
  lastActivityAt: true,
});

export type InsertPortfolioBacklog = z.infer<typeof insertPortfolioBacklogSchema>;
export type PortfolioBacklog = typeof portfolioBacklog.$inferSelect;

// Daily Checkins - Track daily activity
export const dailyCheckins = pgTable("daily_checkins", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  date: text("date").notNull(), // "2025-12-23"
  appliedToJobs: boolean("applied_to_jobs").default(false),
  workedOnPortfolio: boolean("worked_on_portfolio").default(false),
  tookBreaks: boolean("took_breaks").default(false),
  notes: text("notes"),
  mood: integer("mood"), // 1-5
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertDailyCheckinSchema = createInsertSchema(dailyCheckins).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertDailyCheckin = z.infer<typeof insertDailyCheckinSchema>;
export type DailyCheckin = typeof dailyCheckins.$inferSelect;

// Coaching Tips - Rotating encouragement
export const coachingTips = pgTable("coaching_tips", {
  id: serial("id").primaryKey(),
  message: text("message").notNull(),
  category: text("category").notNull(), // motivation, productivity, mindset, celebration
});

export const insertCoachingTipSchema = createInsertSchema(coachingTips).omit({
  id: true,
});

export type InsertCoachingTip = z.infer<typeof insertCoachingTipSchema>;
export type CoachingTip = typeof coachingTips.$inferSelect;

// Wins - Achievements to celebrate
export const wins = pgTable("wins", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  type: text("type").notNull(), // application_sent, interview_scheduled, project_completed, streak_achieved
  date: text("date").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertWinSchema = createInsertSchema(wins).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertWin = z.infer<typeof insertWinSchema>;
export type Win = typeof wins.$inferSelect;

// Daily tasks (simplified for coaching)
export const dailyTasks = pgTable("daily_tasks", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  completed: boolean("completed").default(false),
  completedAt: timestamp("completed_at"),
  dueDate: text("due_date"),
  priority: integer("priority").default(0),
  newsId: integer("news_id"),
  notes: text("notes"),
  actionUrl: text("action_url"),
  estimatedMinutes: integer("estimated_minutes"),
  focusStatus: text("focus_status").default("today"), // today, week, backlog, archived
  snoozedUntil: text("snoozed_until"), // date string when task should resurface
}, (table) => [
  index("daily_tasks_focus_status_idx").on(table.focusStatus),
]);

export const insertDailyTaskSchema = createInsertSchema(dailyTasks).omit({
  id: true,
  userId: true,
  completedAt: true,
});

export type InsertDailyTask = z.infer<typeof insertDailyTaskSchema>;
export type DailyTask = typeof dailyTasks.$inferSelect;

// Structured profile types for AI context
export type ProgrammingLanguage = {
  name: string;
  proficiency: "beginner" | "intermediate" | "advanced";
  yearsExperience?: number;
  context?: string; // e.g., "used in coursework", "personal projects"
};

export type Education = {
  institution: string;
  degree: string;
  field: string;
  graduationYear?: number;
  relevantCoursework?: string[];
  gpa?: string;
  honors?: string[];
};

export type WorkExperience = {
  company: string;
  title: string;
  startDate: string;
  endDate?: string;
  current?: boolean;
  description?: string;
  achievements?: string[];
  technologies?: string[];
};

export type ProfileCertification = {
  name: string;
  issuer: string;
  dateEarned?: string;
  expirationDate?: string;
  credentialId?: string;
};

export type ProjectHighlight = {
  name: string;
  description: string;
  technologies: string[];
  githubUrl?: string;
  liveUrl?: string;
  highlights?: string[];
};

// Settings
export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  userName: text("user_name"),
  linkedinProfileUrl: text("linkedin_profile_url"),
  targetRole: text("target_role"),
  preferredLocations: text("preferred_locations").array(),
  remotePreference: boolean("remote_preference").default(true),
  inPersonPreference: boolean("in_person_preference").default(true),
  websiteUrl: text("website_url"),
  githubUrl: text("github_url"),
  currentStreak: integer("current_streak").default(0),
  longestStreak: integer("longest_streak").default(0),
  lastActiveDate: text("last_active_date"),
  notificationEmail: text("notification_email"),
  notificationEmails: text("notification_emails").array(),
  phoneNumbers: text("phone_numbers").array(),
  smsAlertsEnabled: boolean("sms_alerts_enabled").default(false),
  emailNotificationsEnabled: boolean("email_notifications_enabled").default(false),
  dailyReminderTime: text("daily_reminder_time").default("09:00"),
  dailyApplicationsGoal: integer("daily_applications_goal").default(5),
  dailyProjectMinutes: integer("daily_project_minutes").default(30),
  dailyNetworkingActions: integer("daily_networking_actions").default(5),
  skills: text("skills").array(),
  resumeText: text("resume_text"),
  resumePdfUrl: text("resume_pdf_url"),
  resumePdfName: text("resume_pdf_name"),
  maxSalary: integer("max_salary").default(85000),
  experienceLevel: text("experience_level").default("entry"),
  // Structured profile data for AI context
  programmingLanguages: jsonb("programming_languages").$type<ProgrammingLanguage[]>(),
  education: jsonb("education").$type<Education[]>(),
  workExperience: jsonb("work_experience").$type<WorkExperience[]>(),
  certifications: jsonb("certifications_data").$type<ProfileCertification[]>(),
  projectHighlights: jsonb("project_highlights").$type<ProjectHighlight[]>(),
  additionalContext: text("additional_context"), // Free-form notes AI should know
  // Comfort and accessibility preferences
  onboardingCompleted: boolean("onboarding_completed").default(false),
  goalsEnabled: boolean("goals_enabled").default(true), // false = no daily number targets
  reducedMotion: boolean("reduced_motion").default(false),
  plainLanguage: boolean("plain_language").default(false), // AI writes short, literal, jargon-free text
  contrastMode: text("contrast_mode").default("calm"), // calm | high
}, (table) => [
  uniqueIndex("settings_user_id_unique").on(table.userId),
]);

export const insertSettingsSchema = createInsertSchema(settings).omit({
  id: true,
  userId: true,
});

export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settings.$inferSelect;

// Resume History - Track different resume versions
export const resumeHistory = pgTable("resume_history", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  resumeText: text("resume_text").notNull(),
  resumePdfUrl: text("resume_pdf_url"),
  resumePdfName: text("resume_pdf_name"),
  education: jsonb("education").$type<Education[]>(),
  programmingLanguages: jsonb("programming_languages").$type<ProgrammingLanguage[]>(),
  workExperience: jsonb("work_experience").$type<WorkExperience[]>(),
  label: text("label"), // Optional user-provided label (e.g., "Technical Resume", "General Resume")
  isActive: boolean("is_active").default(false), // Whether this is the currently active resume
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("resume_history_is_active_created_at_idx").on(table.isActive, table.createdAt),
]);

export const insertResumeHistorySchema = createInsertSchema(resumeHistory).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertResumeHistory = z.infer<typeof insertResumeHistorySchema>;
export type ResumeHistory = typeof resumeHistory.$inferSelect;

// Important Files
export const importantFiles = pgTable("important_files", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").notNull(),
  company: text("company"),
  content: text("content"),
  fileUrl: text("file_url"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertImportantFileSchema = createInsertSchema(importantFiles).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertImportantFile = z.infer<typeof insertImportantFileSchema>;
export type ImportantFile = typeof importantFiles.$inferSelect;

// Chat Messages for Coach
export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // "user" or "assistant"
  content: text("content").notNull(),
  suggestedTasks: text("suggested_tasks"), // JSON array of task suggestions
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("chat_messages_created_at_idx").on(table.createdAt),
]);

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;

export type TaskSuggestion = {
  title: string;
  description?: string;
};

// Interviews - Interview prep and follow-up
export const interviews = pgTable("interviews", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  jobId: integer("job_id").references(() => jobs.id, { onDelete: "cascade" }).notNull(),
  scheduledAt: timestamp("scheduled_at"),
  prepNotes: text("prep_notes"),
  aiPrepSummary: text("ai_prep_summary"), // JSON string with company overview, role focus, study checklist
  thankYouEmail: text("thank_you_email"),
  thankYouSentAt: timestamp("thank_you_sent_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertInterviewSchema = createInsertSchema(interviews).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertInterview = z.infer<typeof insertInterviewSchema>;
export type Interview = typeof interviews.$inferSelect;

// Interviewers - People conducting an interview
export const interviewers = pgTable("interviewers", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  interviewId: integer("interview_id").references(() => interviews.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  email: text("email"),
  role: text("role"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertInterviewerSchema = createInsertSchema(interviewers).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertInterviewer = z.infer<typeof insertInterviewerSchema>;
export type Interviewer = typeof interviewers.$inferSelect;

// Daily Connection Suggestions - LinkedIn networking (curated real contacts)
export const connectionSuggestions = pgTable("connection_suggestions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  name: text("name").notNull(),
  title: text("title").notNull(),
  company: text("company").notNull(),
  profileUrl: text("profile_url").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("pending"),
  contactedDate: text("contacted_date"),
  replyCheckDate: text("reply_check_date"),
  replyChecked: boolean("reply_checked").default(false),
  curatedId: integer("curated_id"),
  category: text("category"),
  notFoundReason: text("not_found_reason"),
  notFoundDetails: text("not_found_details"),
  searchAttempts: integer("search_attempts").default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("connection_suggestions_date_idx").on(table.date),
  index("connection_suggestions_status_idx").on(table.status),
]);

export const insertConnectionSuggestionSchema = createInsertSchema(connectionSuggestions).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertConnectionSuggestion = z.infer<typeof insertConnectionSuggestionSchema>;
export type ConnectionSuggestion = typeof connectionSuggestions.$inferSelect;

// Connection Search Insights - Learning from not-found patterns to improve suggestions
export const connectionSearchInsights = pgTable("connection_search_insights", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  companyName: text("company_name").notNull(),
  companyVariants: text("company_variants").array(), // Alternative names/spellings that work
  titleKeywords: text("title_keywords").array(), // Job titles that are commonly found
  notFoundCount: integer("not_found_count").default(0), // Number of times suggestions weren't found
  foundCount: integer("found_count").default(0), // Number of times suggestions were found
  commonReasons: text("common_reasons").array(), // Most common not-found reasons for this company
  searchTips: text("search_tips"), // AI-generated tips for finding people at this company
  lastUpdated: timestamp("last_updated").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertConnectionSearchInsightSchema = createInsertSchema(connectionSearchInsights).omit({
  id: true,
  userId: true,
  lastUpdated: true,
});

export type InsertConnectionSearchInsight = z.infer<typeof insertConnectionSearchInsightSchema>;
export type ConnectionSearchInsight = typeof connectionSearchInsights.$inferSelect;

// Certifications - Free certifications for skill building
export const certifications = pgTable("certifications", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  provider: text("provider").notNull(),
  description: text("description").notNull(),
  url: text("url").notNull(),
  skills: text("skills").array(),
  estimatedHours: integer("estimated_hours"),
  status: text("status").notNull().default("not_started"),
  addedToTasks: boolean("added_to_tasks").default(false),
  taskId: integer("task_id"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  completedAt: timestamp("completed_at"),
});

export const insertCertificationSchema = createInsertSchema(certifications).omit({
  id: true,
  userId: true,
  createdAt: true,
  completedAt: true,
});

export type InsertCertification = z.infer<typeof insertCertificationSchema>;
export type Certification = typeof certifications.$inferSelect;

// Job Follow-ups - Automated follow-up reminders
export const jobFollowups = pgTable("job_followups", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  jobId: integer("job_id").references(() => jobs.id, { onDelete: "cascade" }).notNull(),
  scheduledDate: text("scheduled_date").notNull(),
  sequence: integer("sequence").notNull().default(1),
  status: text("status").notNull().default("scheduled"),
  generatedEmail: text("generated_email"),
  completedAt: timestamp("completed_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("job_followups_job_id_idx").on(table.jobId),
  index("job_followups_status_idx").on(table.status),
  index("job_followups_scheduled_date_idx").on(table.scheduledDate),
]);

export const insertJobFollowupSchema = createInsertSchema(jobFollowups).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertJobFollowup = z.infer<typeof insertJobFollowupSchema>;
export type JobFollowup = typeof jobFollowups.$inferSelect;

// Weekly Reviews - Weekly planning and reflection
export const weeklyReviews = pgTable("weekly_reviews", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  weekStart: text("week_start").notNull(),
  highlights: text("highlights").array(),
  challenges: text("challenges").array(),
  focusAreas: text("focus_areas").array(),
  commitments: text("commitments").array(),
  applicationsGoal: integer("applications_goal").default(25),
  applicationsActual: integer("applications_actual").default(0),
  interviewsScheduled: integer("interviews_scheduled").default(0),
  projectsWorkedOn: integer("projects_worked_on").default(0),
  aiSuggestions: text("ai_suggestions"),
  plan: jsonb("plan"),
  completed: boolean("completed").default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("weekly_reviews_week_start_idx").on(table.weekStart),
]);

export const insertWeeklyReviewSchema = createInsertSchema(weeklyReviews).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertWeeklyReview = z.infer<typeof insertWeeklyReviewSchema>;
export type WeeklyReview = typeof weeklyReviews.$inferSelect;

// Suggested Jobs - AI-discovered job opportunities
export const suggestedJobs = pgTable("suggested_jobs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  company: text("company").notNull(),
  title: text("title").notNull(),
  location: text("location").notNull(),
  locationType: text("location_type").notNull(),
  jobUrl: text("job_url").notNull(),
  source: text("source"),
  salaryRange: text("salary_range"),
  fitScore: integer("fit_score"),
  fitReason: text("fit_reason"),
  requiredSkills: text("required_skills").array(),
  status: text("status").notNull().default("new"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertSuggestedJobSchema = createInsertSchema(suggestedJobs).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertSuggestedJob = z.infer<typeof insertSuggestedJobSchema>;
export type SuggestedJob = typeof suggestedJobs.$inferSelect;

// Hiring News - Local market intelligence
export const hiringNews = pgTable("hiring_news", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  company: text("company"),
  category: text("category").notNull(), // expansion, layoff, startup, hiring, market
  industry: text("industry"), // fintech, healthcare, tech, enterprise, startup, etc.
  relevance: text("relevance").notNull(), // Why it matters to the user
  actionItem: text("action_item"), // Suggested next step
  sourceUrl: text("source_url"), // Link to the actual job posting
  sourceName: text("source_name"), // Name of the source (e.g., "Jooble", "LinkedIn")
  location: text("location"), // City/location of the job
  locationType: text("location_type"), // remote, hybrid, onsite
  date: text("date").notNull(), // When the news happened
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertHiringNewsSchema = createInsertSchema(hiringNews).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertHiringNews = z.infer<typeof insertHiringNewsSchema>;
export type HiringNews = typeof hiringNews.$inferSelect;

// Networking Suggestions - People, communities, companies, and events to reach out to
export const recruiterSuggestions = pgTable("recruiter_suggestions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  category: text("category").notNull().default("recruiter"), // recruiter, community, company, meetup
  name: text("name").notNull(),
  title: text("title").notNull(),
  company: text("company").notNull(),
  specialty: text("specialty").notNull(), // tech, startups, enterprise, fintech, etc.
  profileUrl: text("profile_url").notNull(),
  message: text("message").notNull(),
  whyReachOut: text("why_reach_out").notNull(),
  // Category-specific metadata
  platform: text("platform"), // For communities: Slack, Discord, LinkedIn Group, etc.
  eventDate: text("event_date"), // For meetups: date/time of event
  eventLocation: text("event_location"), // For meetups: venue or "Virtual"
  joinUrl: text("join_url"), // For communities/meetups: registration or join link
  contactRole: text("contact_role"), // For companies: Hiring Manager, Tech Lead, etc.
  status: text("status").notNull().default("pending"), // pending, contacted
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  contactedAt: timestamp("contacted_at"), // When the outreach was completed
});

export const insertRecruiterSuggestionSchema = createInsertSchema(recruiterSuggestions).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertRecruiterSuggestion = z.infer<typeof insertRecruiterSuggestionSchema>;
export type RecruiterSuggestion = typeof recruiterSuggestions.$inferSelect;

// Gamification - User Points
export const userPoints = pgTable("user_points", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  totalPoints: integer("total_points").default(0).notNull(),
  level: integer("level").default(1).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export type UserPoints = typeof userPoints.$inferSelect;

// Gamification - Point Transactions
export const pointTransactions = pgTable("point_transactions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  points: integer("points").notNull(),
  action: text("action").notNull(), // job_applied, task_completed, project_started, etc.
  description: text("description").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertPointTransactionSchema = createInsertSchema(pointTransactions).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertPointTransaction = z.infer<typeof insertPointTransactionSchema>;
export type PointTransaction = typeof pointTransactions.$inferSelect;

// Gamification - Badges
export const badges = pgTable("badges", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  badgeId: text("badge_id").notNull(), // identifier like "first_application", unique per user
  name: text("name").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull(), // lucide icon name
  category: text("category").notNull(), // applications, interviews, projects, networking, streaks
  pointsAwarded: integer("points_awarded").default(50).notNull(),
  earnedAt: timestamp("earned_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  uniqueIndex("badges_user_badge_unique").on(table.userId, table.badgeId),
]);

export const insertBadgeSchema = createInsertSchema(badges).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertBadge = z.infer<typeof insertBadgeSchema>;
export type Badge = typeof badges.$inferSelect;

// SMS Conversations - Two-way text messaging with AI coach
export const smsConversations = pgTable("sms_conversations", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  phoneNumber: text("phone_number").notNull(),
  direction: text("direction").notNull(), // inbound, outbound
  message: text("message").notNull(),
  twilioSid: text("twilio_sid"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertSmsConversationSchema = createInsertSchema(smsConversations).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertSmsConversation = z.infer<typeof insertSmsConversationSchema>;
export type SmsConversation = typeof smsConversations.$inferSelect;

// Job Dismissals - Track why jobs were dismissed to learn preferences
export const jobDismissals = pgTable("job_dismissals", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  jobTitle: text("job_title").notNull(),
  company: text("company").notNull(),
  reason: text("reason").notNull(), // not_interested, wrong_tech, too_senior, wrong_industry, wrong_location, other
  customReason: text("custom_reason"), // User's own words for "other"
  keywords: text("keywords").array(), // Extracted keywords to avoid (e.g., "Java", "Senior", "Finance")
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertJobDismissalSchema = createInsertSchema(jobDismissals).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertJobDismissal = z.infer<typeof insertJobDismissalSchema>;
export type JobDismissal = typeof jobDismissals.$inferSelect;

// Saved Cover Letters - Store generated cover letters for reuse
export const savedCoverLetters = pgTable("saved_cover_letters", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  company: text("company").notNull(),
  title: text("title").notNull(),
  jobUrl: text("job_url"),
  coverLetter: text("cover_letter").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertSavedCoverLetterSchema = createInsertSchema(savedCoverLetters).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertSavedCoverLetter = z.infer<typeof insertSavedCoverLetterSchema>;
export type SavedCoverLetter = typeof savedCoverLetters.$inferSelect;

// Inbound Recruiter Connections - Track recruiters who reach out to the user
export const recruiterConnections = pgTable("recruiter_connections", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  recruiterName: text("recruiter_name"),
  title: text("title"),
  company: text("company"),
  linkedinUrl: text("linkedin_url").notNull(),
  linkedinHandle: text("linkedin_handle"),
  context: text("context"),
  generatedMessage: text("generated_message"),
  status: text("status").notNull().default("new"),
  notes: text("notes"),
  contactedDate: timestamp("contacted_date"),
  responseDate: timestamp("response_date"),
  followUpDate: timestamp("follow_up_date"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertRecruiterConnectionSchema = createInsertSchema(recruiterConnections).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertRecruiterConnection = z.infer<typeof insertRecruiterConnectionSchema>;
export type RecruiterConnection = typeof recruiterConnections.$inferSelect;

// Conversation Responses - AI-generated reply suggestions for LinkedIn conversations
export const conversationResponses = pgTable("conversation_responses", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  recruiterConnectionId: integer("recruiter_connection_id").references(() => recruiterConnections.id),
  conversationContext: text("conversation_context").notNull(),
  theirLastMessage: text("their_last_message"),
  generatedReply: text("generated_reply").notNull(),
  personName: text("person_name"),
  company: text("company"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertConversationResponseSchema = createInsertSchema(conversationResponses).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertConversationResponse = z.infer<typeof insertConversationResponseSchema>;
export type ConversationResponse = typeof conversationResponses.$inferSelect;

// Weekly Scorecards - Effort-based grading and PDF reports
export const weeklyScorecard = pgTable("weekly_scorecard", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  weekStart: text("week_start").notNull(),
  weekEnd: text("week_end").notNull(),
  grade: text("grade").notNull(), // A+, A, A-, B+, B, C, etc.
  score: integer("score").notNull(), // 0-100 numeric score
  // Stats as JSON (simplified: presence-only for project/cert)
  stats: jsonb("stats").notNull().$type<{
    applicationsTotal: number;
    applicationsTarget: number;
    outreachTotal: number;  // connections
    outreachTarget: number; // connections target
    interviewsThisWeek: number;
    offersThisWeek: number;
    followupsCompleted: number;
    daysActive: number;  // max 5 (Mon-Fri)
    streakLength: number;
    // Presence-only tracking (no progress %)
    hasActiveProject: boolean;
    activeProjectName?: string;
    hasActiveCert: boolean;
    activeCertName?: string;
  }>(),
  // Daily breakdown for chart
  dailyBreakdown: jsonb("daily_breakdown").$type<Array<{
    day: string;
    date: string;
    applications: number;
    outreach: number;
    projectMinutes: number;
  }>>(),
  highlights: text("highlights").array(), // Key wins this week
  growthAreas: text("growth_areas").array(), // Gentle improvement suggestions
  encouragement: text("encouragement"), // Positive message
  pdfPath: text("pdf_path"), // Path to generated PDF
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("weekly_scorecard_week_start_idx").on(table.weekStart),
]);

export const insertWeeklyScorecardSchema = createInsertSchema(weeklyScorecard).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertWeeklyScorecard = z.infer<typeof insertWeeklyScorecardSchema>;
export type WeeklyScorecard = typeof weeklyScorecard.$inferSelect;

// Login sessions (managed by connect-pg-simple)
export const sessions = pgTable("session", {
  sid: varchar("sid").primaryKey(),
  sess: jsonb("sess").notNull(),
  expire: timestamp("expire", { precision: 6 }).notNull(),
}, (table) => [
  index("IDX_session_expire").on(table.expire),
]);
