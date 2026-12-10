import { randomUUID } from "crypto";
import { db } from "./db";
import { 
  portfolioBacklog as portfolioBacklogTable, 
  chatMessages as chatMessagesTable, 
  settings as settingsTable,
  jobs as jobsTable,
  linkedinContacts as linkedinContactsTable,
  wins as winsTable,
  dailyTasks as dailyTasksTable,
  users as usersTable,
  dailyCheckins as dailyCheckinsTable,
  coachingTips as coachingTipsTable,
  interviews as interviewsTable,
  interviewers as interviewersTable,
  connectionSuggestions as connectionSuggestionsTable,
  connectionSearchInsights as connectionSearchInsightsTable,
  certifications as certificationsTable,
  weeklyReviews as weeklyReviewsTable,
  suggestedJobs as suggestedJobsTable,
  hiringNews as hiringNewsTable,
  recruiterSuggestions as recruiterSuggestionsTable,
  userPoints as userPointsTable,
  pointTransactions as pointTransactionsTable,
  badges as badgesTable,
  smsConversations as smsConversationsTable,
  jobDismissals as jobDismissalsTable,
  savedCoverLetters as savedCoverLettersTable,
  importantFiles as importantFilesTable,
  jobFollowups as jobFollowupsTable,
  recruiterConnections as recruiterConnectionsTable,
  conversationResponses as conversationResponsesTable,
  weeklyScorecard as weeklyScorecardTable,
  resumeHistory as resumeHistoryTable
} from "@shared/schema";
import { eq, desc, lte, and, asc, sql, inArray, isNull, type SQL } from "drizzle-orm";
import { currentUserId } from "./context";

// Every user-owned table has a user_id column; this restricts a query to the current user.
/** Removes ownership and primary-key fields so update payloads cannot reassign rows. */
function stripOwner<T extends Record<string, any>>(data: T): Omit<T, "id" | "userId"> {
  const { id: _id, userId: _userId, ...rest } = (data ?? {}) as any;
  return rest;
}

function own(table: { userId: any }): SQL {
  return eq(table.userId, currentUserId());
}
import type {
  User,
  InsertUser,
  Job,
  InsertJob,
  LinkedinContact,
  InsertLinkedinContact,
  DailyTask,
  InsertDailyTask,
  Settings,
  InsertSettings,
  ImportantFile,
  InsertImportantFile,
  PortfolioBacklog,
  InsertPortfolioBacklog,
  Win,
  InsertWin,
  DailyCheckin,
  InsertDailyCheckin,
  CoachingTip,
  InsertCoachingTip,
  ChatMessage,
  InsertChatMessage,
  Interview,
  InsertInterview,
  Interviewer,
  InsertInterviewer,
  ConnectionSuggestion,
  InsertConnectionSuggestion,
  ConnectionSearchInsight,
  InsertConnectionSearchInsight,
  Certification,
  InsertCertification,
  JobFollowup,
  InsertJobFollowup,
  WeeklyReview,
  InsertWeeklyReview,
  SuggestedJob,
  InsertSuggestedJob,
  HiringNews,
  InsertHiringNews,
  RecruiterSuggestion,
  InsertRecruiterSuggestion,
  UserPoints,
  PointTransaction,
  InsertPointTransaction,
  Badge,
  InsertBadge,
  SmsConversation,
  JobDismissal,
  InsertJobDismissal,
  SavedCoverLetter,
  InsertSavedCoverLetter,
  RecruiterConnection,
  InsertRecruiterConnection,
  ConversationResponse,
  InsertConversationResponse,
  WeeklyScorecard,
  InsertWeeklyScorecard,
  ResumeHistory,
  InsertResumeHistory,
} from "@shared/schema";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  countUsers(): Promise<number>;
  getUsersWithEmailNotifications(): Promise<{ userId: string; email: string }[]>;
  claimLegacyData(userId: string): Promise<void>;
  seedNewUserDefaults(): Promise<void>;

  // Jobs
  getJobs(): Promise<Job[]>;
  getJob(id: number): Promise<Job | undefined>;
  createJob(job: InsertJob): Promise<Job>;
  updateJob(id: number, job: Partial<InsertJob>): Promise<Job | undefined>;
  deleteJob(id: number): Promise<boolean>;

  // LinkedIn Contacts
  getLinkedinContacts(jobId: number): Promise<LinkedinContact[]>;
  createLinkedinContact(contact: InsertLinkedinContact): Promise<LinkedinContact>;

  // Daily Tasks
  getTasks(includeArchived?: boolean): Promise<DailyTask[]>;
  getTask(id: number): Promise<DailyTask | undefined>;
  createTask(task: InsertDailyTask): Promise<DailyTask>;
  updateTask(id: number, task: Partial<InsertDailyTask>): Promise<DailyTask | undefined>;
  deleteTask(id: number): Promise<void>;
  archiveOldCompletedTasks(): Promise<number>; // Returns count of archived tasks
  snoozeTask(id: number, until: string): Promise<DailyTask | undefined>;
  unsnoozeExpiredTasks(): Promise<number>; // Returns count of unsnoozed tasks

  // Settings
  getSettings(): Promise<Settings | undefined>;
  saveSettings(settings: InsertSettings): Promise<Settings>;
  updateSettings(settings: Partial<InsertSettings>): Promise<Settings | undefined>;

  // Resume History
  getResumeHistory(): Promise<ResumeHistory[]>;
  getResumeHistoryById(id: number): Promise<ResumeHistory | undefined>;
  createResumeHistory(resume: InsertResumeHistory): Promise<ResumeHistory>;
  deleteResumeHistory(id: number): Promise<void>;
  setActiveResume(id: number): Promise<ResumeHistory | undefined>;

  // Important Files
  getImportantFiles(): Promise<ImportantFile[]>;
  getImportantFile(id: number): Promise<ImportantFile | undefined>;
  createImportantFile(file: InsertImportantFile): Promise<ImportantFile>;
  updateImportantFile(id: number, file: Partial<InsertImportantFile>): Promise<ImportantFile | undefined>;
  deleteImportantFile(id: number): Promise<void>;

  // Portfolio Backlog
  getPortfolioBacklog(): Promise<PortfolioBacklog[]>;
  getPortfolioBacklogItem(id: number): Promise<PortfolioBacklog | undefined>;
  createPortfolioBacklogItem(item: InsertPortfolioBacklog): Promise<PortfolioBacklog>;
  updatePortfolioBacklogItem(id: number, item: Partial<InsertPortfolioBacklog>): Promise<PortfolioBacklog | undefined>;
  deletePortfolioBacklogItem(id: number): Promise<boolean>;

  // Wins
  getWins(): Promise<Win[]>;
  createWin(win: InsertWin): Promise<Win>;
  deleteWin(id: number): Promise<boolean>;

  // Daily Checkins
  getDailyCheckin(date: string): Promise<DailyCheckin | undefined>;
  createDailyCheckin(checkin: InsertDailyCheckin): Promise<DailyCheckin>;
  updateDailyCheckin(id: number, checkin: Partial<InsertDailyCheckin>): Promise<DailyCheckin | undefined>;

  // Coaching Tips
  getRandomCoachingTip(): Promise<CoachingTip | undefined>;

  // Chat Messages
  getChatMessages(limit?: number): Promise<ChatMessage[]>;
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  clearChatMessages(): Promise<void>;

  // Interviews
  getAllInterviews(): Promise<Interview[]>;
  getInterviewByJobId(jobId: number): Promise<Interview | undefined>;
  getInterview(id: number): Promise<Interview | undefined>;
  createInterview(interview: InsertInterview): Promise<Interview>;
  updateInterview(id: number, interview: Partial<InsertInterview>): Promise<Interview | undefined>;
  deleteInterview(id: number): Promise<void>;

  // Interviewers
  getInterviewers(interviewId: number): Promise<Interviewer[]>;
  createInterviewer(interviewer: InsertInterviewer): Promise<Interviewer>;
  deleteInterviewer(id: number): Promise<void>;

  // Connection Suggestions
  getConnectionSuggestionsByDate(date: string): Promise<ConnectionSuggestion[]>;
  getAllConnectionSuggestions(): Promise<ConnectionSuggestion[]>;
  createConnectionSuggestion(suggestion: InsertConnectionSuggestion): Promise<ConnectionSuggestion>;
  updateConnectionSuggestion(id: number, suggestion: Partial<InsertConnectionSuggestion>): Promise<ConnectionSuggestion | undefined>;
  deleteConnectionSuggestion(id: number): Promise<void>;
  markConnectionNotFound(id: number, reason: string, details?: string): Promise<ConnectionSuggestion | undefined>;
  markConnectionCompleted(id: number): Promise<ConnectionSuggestion | undefined>;

  // Connection Search Insights
  getSearchInsight(companyName: string): Promise<ConnectionSearchInsight | undefined>;
  updateSearchInsight(companyName: string, wasFound: boolean, reason?: string): Promise<ConnectionSearchInsight>;

  // Certifications
  getCertifications(): Promise<Certification[]>;
  getCertification(id: number): Promise<Certification | undefined>;
  createCertification(cert: InsertCertification): Promise<Certification>;
  updateCertification(id: number, cert: Partial<InsertCertification>): Promise<Certification | undefined>;
  deleteCertification(id: number): Promise<void>;

  // Job Follow-ups
  getFollowupsByJobId(jobId: number): Promise<JobFollowup[]>;
  getDueFollowups(date: string): Promise<JobFollowup[]>;
  getAllFollowups(): Promise<JobFollowup[]>;
  createFollowup(followup: InsertJobFollowup): Promise<JobFollowup>;
  updateFollowup(id: number, followup: Partial<InsertJobFollowup>): Promise<JobFollowup | undefined>;
  deleteFollowup(id: number): Promise<void>;
  scheduleDefaultFollowups(jobId: number, appliedDate: string): Promise<JobFollowup[]>;

  // Weekly Reviews
  getWeeklyReview(weekStart: string): Promise<WeeklyReview | undefined>;
  getWeeklyReviews(): Promise<WeeklyReview[]>;
  createWeeklyReview(review: InsertWeeklyReview): Promise<WeeklyReview>;
  updateWeeklyReview(id: number, review: Partial<InsertWeeklyReview>): Promise<WeeklyReview | undefined>;

  // Suggested Jobs
  getSuggestedJobs(): Promise<SuggestedJob[]>;
  getSuggestedJob(id: number): Promise<SuggestedJob | undefined>;
  createSuggestedJob(job: InsertSuggestedJob): Promise<SuggestedJob>;
  updateSuggestedJob(id: number, job: Partial<InsertSuggestedJob>): Promise<SuggestedJob | undefined>;
  deleteSuggestedJob(id: number): Promise<void>;

  // Hiring News
  getHiringNews(): Promise<HiringNews[]>;
  createHiringNews(news: InsertHiringNews): Promise<HiringNews>;
  clearHiringNews(): Promise<void>;

  // Recruiter Suggestions
  getRecruiterSuggestions(): Promise<RecruiterSuggestion[]>;
  createRecruiterSuggestion(suggestion: InsertRecruiterSuggestion): Promise<RecruiterSuggestion>;
  updateRecruiterSuggestion(id: number, suggestion: Partial<InsertRecruiterSuggestion>): Promise<RecruiterSuggestion | undefined>;
  getAllRecruiterCompanies(): Promise<string[]>;

  // Gamification - Points
  getUserPoints(): Promise<UserPoints>;
  addPoints(points: number, action: string, description: string): Promise<PointTransaction>;
  getPointTransactions(limit?: number): Promise<PointTransaction[]>;

  // Gamification - Badges
  getBadges(): Promise<Badge[]>;
  getEarnedBadges(): Promise<Badge[]>;
  awardBadge(badgeId: string): Promise<Badge | null>;
  hasBadge(badgeId: string): Promise<boolean>;

  // SMS Conversations
  getSmsConversations(phoneNumber?: string, limit?: number): Promise<SmsConversation[]>;

  // Job Dismissals - Learning from feedback
  getJobDismissals(): Promise<JobDismissal[]>;
  createJobDismissal(dismissal: InsertJobDismissal): Promise<JobDismissal>;
  getDismissalPatterns(): Promise<{ keywords: string[]; companies: string[]; reasons: Record<string, number> }>;

  // Saved Cover Letters
  getSavedCoverLetters(): Promise<SavedCoverLetter[]>;
  createSavedCoverLetter(letter: InsertSavedCoverLetter): Promise<SavedCoverLetter>;
  deleteSavedCoverLetter(id: number): Promise<void>;

  // Inbound Recruiter Connections
  getRecruiterConnections(): Promise<RecruiterConnection[]>;
  getRecruiterConnection(id: number): Promise<RecruiterConnection | undefined>;
  createRecruiterConnection(connection: InsertRecruiterConnection): Promise<RecruiterConnection>;
  updateRecruiterConnection(id: number, connection: Partial<InsertRecruiterConnection>): Promise<RecruiterConnection | undefined>;
  deleteRecruiterConnection(id: number): Promise<void>;
  
  // Conversation Responses - AI-generated follow-up messages
  getConversationResponses(limit?: number): Promise<ConversationResponse[]>;
  createConversationResponse(response: InsertConversationResponse): Promise<ConversationResponse>;
  deleteConversationResponse(id: number): Promise<void>;

  // Weekly Scorecards
  getWeeklyScorecards(): Promise<WeeklyScorecard[]>;
  getWeeklyScorecard(id: number): Promise<WeeklyScorecard | undefined>;
  getWeeklyScorecardByWeek(weekStart: string): Promise<WeeklyScorecard | undefined>;
  createWeeklyScorecard(scorecard: InsertWeeklyScorecard): Promise<WeeklyScorecard>;
  updateWeeklyScorecard(id: number, scorecard: Partial<InsertWeeklyScorecard>): Promise<WeeklyScorecard | undefined>;
  deleteWeeklyScorecard(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  private initialized = false;

  // Global initialization - seeds data shared by every account (coaching tips)
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      const existingTips = await db.select().from(coachingTipsTable).limit(1);
      if (existingTips.length === 0) {
        await this.seedCoachingTips();
      }
      this.initialized = true;
      console.log("Database initialization complete");
    } catch (error) {
      console.error("Database initialization failed, will retry on next call:", error);
    }
  }

  // Per-account defaults, created right after signup (runs inside the new user's context)
  async seedNewUserDefaults(): Promise<void> {
    const [existingSettings] = await db.select().from(settingsTable).where(own(settingsTable)).limit(1);
    if (!existingSettings) {
      await db.insert(settingsTable).values({
        userId: currentUserId(),
        onboardingCompleted: false,
        emailNotificationsEnabled: false,
        smsAlertsEnabled: false,
        notificationEmails: [],
        phoneNumbers: [],
        preferredLocations: [],
        skills: [],
      });
    }
    const existingCerts = await db.select().from(certificationsTable).where(own(certificationsTable)).limit(1);
    if (existingCerts.length === 0) {
      await this.seedCertifications();
    }
  }

  private async seedCoachingTips(): Promise<void> {
    const tips: InsertCoachingTip[] = [
      { message: "One application at a time.", category: "motivation" },
      { message: "Every 'no' is information. Each one moves you forward.", category: "mindset" },
      { message: "Breaks are part of the work. Rest helps you focus.", category: "productivity" },
      { message: "Small steps add up.", category: "celebration" },
      { message: "A steady routine matters more than big bursts.", category: "productivity" },
      { message: "Your portfolio grows a little each week.", category: "motivation" },
      { message: "Slow days are fine. Tomorrow is a fresh start.", category: "mindset" },
      { message: "Building projects shows initiative. Employers value that.", category: "motivation" },
    ];
    for (const tip of tips) {
      await db.insert(coachingTipsTable).values({ message: tip.message, category: tip.category });
    }
    console.log("Seeded coaching tips");
  }

  private async seedCertifications(): Promise<void> {
    const recommendedCerts: InsertCertification[] = [
      {
        name: "freeCodeCamp JavaScript Algorithms and Data Structures",
        provider: "freeCodeCamp",
        description: "Learn fundamental programming concepts, ES6, debugging, data structures, and algorithm scripting. Perfect for strengthening your JavaScript foundations and preparing for technical interviews.",
        url: "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/",
        skills: ["JavaScript", "ES6", "Algorithms", "Data Structures", "Problem Solving"],
        estimatedHours: 300,
        status: "not_started",
      },
      {
        name: "CS50's Introduction to Computer Science",
        provider: "Harvard/edX",
        description: "Harvard's legendary intro to CS covers C, Python, SQL, web development, and more. Builds strong fundamentals that impress employers and help you think like an engineer.",
        url: "https://cs50.harvard.edu/x/",
        skills: ["C", "Python", "SQL", "Algorithms", "Computer Science Fundamentals"],
        estimatedHours: 100,
        status: "not_started",
      },
      {
        name: "The Odin Project - Full Stack JavaScript",
        provider: "The Odin Project",
        description: "Comprehensive full-stack curriculum covering Node.js, Express, React, and databases. Includes real projects to add to your portfolio.",
        url: "https://www.theodinproject.com/paths/full-stack-javascript",
        skills: ["Node.js", "Express", "React", "MongoDB", "Full Stack Development"],
        estimatedHours: 400,
        status: "not_started",
      },
      {
        name: "Google IT Automation with Python",
        provider: "Google/Coursera",
        description: "Learn to automate tasks with Python, use Git/GitHub, and troubleshoot systems. Great for showing employers you can write automation scripts.",
        url: "https://www.coursera.org/professional-certificates/google-it-automation",
        skills: ["Python", "Git", "Automation", "Scripting", "Debugging"],
        estimatedHours: 120,
        status: "not_started",
      },
      {
        name: "AWS Cloud Practitioner Essentials",
        provider: "AWS",
        description: "Free foundational cloud knowledge from AWS. Understanding cloud basics is increasingly expected for software engineers.",
        url: "https://aws.amazon.com/training/digital/aws-cloud-practitioner-essentials/",
        skills: ["AWS", "Cloud Computing", "Infrastructure", "Deployment"],
        estimatedHours: 6,
        status: "not_started",
      },
      {
        name: "Meta Front-End Developer Professional Certificate",
        provider: "Meta/Coursera",
        description: "Learn React, JavaScript, HTML/CSS, and UX design from Meta engineers. Includes portfolio projects and interview prep.",
        url: "https://www.coursera.org/professional-certificates/meta-front-end-developer",
        skills: ["React", "JavaScript", "HTML/CSS", "UX Design", "Testing"],
        estimatedHours: 160,
        status: "not_started",
      },
      {
        name: "LeetCode Study Plan - Top Interview 150",
        provider: "LeetCode",
        description: "Practice the 150 most common interview questions. Essential for passing technical interviews at top companies.",
        url: "https://leetcode.com/studyplan/top-interview-150/",
        skills: ["Algorithms", "Data Structures", "Problem Solving", "Technical Interviews"],
        estimatedHours: 80,
        status: "not_started",
      },
      {
        name: "Git & GitHub for Beginners",
        provider: "freeCodeCamp/YouTube",
        description: "Master version control with Git and learn to collaborate on GitHub. Essential skill that every employer expects.",
        url: "https://www.youtube.com/watch?v=RGOj5yH7evk",
        skills: ["Git", "GitHub", "Version Control", "Collaboration"],
        estimatedHours: 2,
        status: "not_started",
      },
    ];

    for (const cert of recommendedCerts) {
      await db.insert(certificationsTable).values({ userId: currentUserId(),
        name: cert.name,
        provider: cert.provider,
        description: cert.description,
        url: cert.url,
        skills: cert.skills ?? null,
        estimatedHours: cert.estimatedHours ?? null,
        status: cert.status ?? "not_started",
        addedToTasks: false,
        taskId: null,
        completedAt: null,
      });
    }
    console.log("Seeded recommended certifications");
  }

  // Users - Database backed (not scoped: used by auth before a user context exists)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email.trim().toLowerCase())).limit(1);
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(usersTable).values({
      email: insertUser.email.trim().toLowerCase(),
      passwordHash: insertUser.passwordHash,
    }).returning();
    return user;
  }

  async countUsers(): Promise<number> {
    const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable);
    return row?.count ?? 0;
  }

  // Users who opted in to automatic emails (for the scheduler)
  async getUsersWithEmailNotifications(): Promise<{ userId: string; email: string }[]> {
    const rows = await db.select({ userId: usersTable.id, email: usersTable.email })
      .from(usersTable)
      .innerJoin(settingsTable, eq(settingsTable.userId, usersTable.id))
      .where(eq(settingsTable.emailNotificationsEnabled, true));
    return rows;
  }

  /**
   * One-time migration: rows created before accounts existed have no owner.
   * They are assigned to the first account that signs up so nothing is lost.
   */
  async claimLegacyData(userId: string): Promise<void> {
    const tables = [
      jobsTable, linkedinContactsTable, portfolioBacklogTable, dailyCheckinsTable, winsTable,
      dailyTasksTable, resumeHistoryTable, importantFilesTable, chatMessagesTable, interviewsTable,
      interviewersTable, connectionSuggestionsTable, connectionSearchInsightsTable, certificationsTable,
      jobFollowupsTable, weeklyReviewsTable, suggestedJobsTable, hiringNewsTable, recruiterSuggestionsTable,
      userPointsTable, pointTransactionsTable, badgesTable, smsConversationsTable, jobDismissalsTable,
      savedCoverLettersTable, recruiterConnectionsTable, conversationResponsesTable, weeklyScorecardTable,
    ];
    for (const table of tables) {
      await db.update(table).set({ userId } as any).where(isNull(table.userId));
    }
    // Keep one legacy settings row and mark onboarding done (that profile already exists)
    const legacy = await db.select().from(settingsTable).where(isNull(settingsTable.userId)).orderBy(asc(settingsTable.id));
    if (legacy.length > 0) {
      await db.update(settingsTable).set({ userId, onboardingCompleted: true }).where(eq(settingsTable.id, legacy[0].id));
    }
  }

  // Jobs - Database backed for persistence
  async getJobs(): Promise<Job[]> {
    const jobs = await db.select().from(jobsTable).where(own(jobsTable)).orderBy(desc(jobsTable.createdAt));
    return jobs;
  }

  async getJob(id: number): Promise<Job | undefined> {
    const [job] = await db.select().from(jobsTable).where(and(own(jobsTable), eq(jobsTable.id, id))).limit(1);
    return job;
  }

  async createJob(job: InsertJob): Promise<Job> {
    const [newJob] = await db.insert(jobsTable).values({ userId: currentUserId(),
      company: job.company,
      title: job.title,
      location: job.location,
      locationType: job.locationType,
      jobUrl: job.jobUrl ?? null,
      jobDescription: job.jobDescription ?? null,
      requiredSkills: job.requiredSkills ?? null,
      status: job.status ?? "to_apply",
      coverLetter: job.coverLetter ?? null,
      hiringManagerMessage: job.hiringManagerMessage ?? null,
      notes: job.notes ?? null,
      appliedDate: job.status === "applied" ? new Date() : null,
    }).returning();
    return newJob;
  }

  async updateJob(id: number, job: Partial<InsertJob>): Promise<Job | undefined> {
    const [existing] = await db.select().from(jobsTable).where(and(own(jobsTable), eq(jobsTable.id, id))).limit(1);
    if (!existing) return undefined;

    const updateData: Partial<InsertJob> & { appliedDate?: Date | null } = { ...job };
    if (job.status === "applied" && existing.status !== "applied") {
      updateData.appliedDate = new Date();
    }

    const [updated] = await db.update(jobsTable)
      .set(stripOwner(updateData))
      .where(and(own(jobsTable), eq(jobsTable.id, id)))
      .returning();
    return updated;
  }

  async deleteJob(id: number): Promise<boolean> {
    // LinkedIn contacts are deleted by cascade (foreign key constraint)
    const result = await db.delete(jobsTable).where(and(own(jobsTable), eq(jobsTable.id, id))).returning();
    return result.length > 0;
  }

  // LinkedIn Contacts - Database backed
  async getLinkedinContacts(jobId: number): Promise<LinkedinContact[]> {
    const contacts = await db.select().from(linkedinContactsTable).where(and(own(linkedinContactsTable), eq(linkedinContactsTable.jobId, jobId)));
    return contacts;
  }

  async createLinkedinContact(contact: InsertLinkedinContact): Promise<LinkedinContact> {
    const [newContact] = await db.insert(linkedinContactsTable).values({ userId: currentUserId(),
      name: contact.name,
      title: contact.title,
      company: contact.company,
      jobId: contact.jobId ?? null,
      connectionDegree: contact.connectionDegree ?? null,
      suggestedMessage: contact.suggestedMessage ?? null,
      profileUrl: contact.profileUrl ?? null,
    }).returning();
    return newContact;
  }

  // Daily Tasks - Database backed for persistence
  async getTasks(includeArchived: boolean = false): Promise<DailyTask[]> {
    if (includeArchived) {
      const tasks = await db.select().from(dailyTasksTable).where(own(dailyTasksTable));
      return tasks;
    }
    // Exclude archived tasks by default
    const tasks = await db.select().from(dailyTasksTable)
      .where(and(own(dailyTasksTable), sql`(${dailyTasksTable.focusStatus} IS NULL OR ${dailyTasksTable.focusStatus} != 'archived')`));
    return tasks;
  }

  async getTask(id: number): Promise<DailyTask | undefined> {
    const [task] = await db.select().from(dailyTasksTable).where(and(own(dailyTasksTable), eq(dailyTasksTable.id, id))).limit(1);
    return task;
  }

  async createTask(task: InsertDailyTask): Promise<DailyTask> {
    const [newTask] = await db.insert(dailyTasksTable).values({ userId: currentUserId(),
      title: task.title,
      category: task.category,
      description: task.description ?? null,
      completed: task.completed ?? false,
      dueDate: task.dueDate ?? null,
      priority: task.priority ?? null,
      newsId: task.newsId ?? null,
      notes: task.notes ?? null,
      actionUrl: task.actionUrl ?? null,
      estimatedMinutes: task.estimatedMinutes ?? null,
      focusStatus: (task as any).focusStatus ?? "today",
      snoozedUntil: (task as any).snoozedUntil ?? null,
    }).returning();
    return newTask;
  }

  async updateTask(id: number, task: Partial<InsertDailyTask>): Promise<DailyTask | undefined> {
    const [existing] = await db.select().from(dailyTasksTable).where(and(own(dailyTasksTable), eq(dailyTasksTable.id, id))).limit(1);
    if (!existing) return undefined;
    
    // Track when task is completed
    const updateData: any = { ...task };
    if (task.completed === true && !existing.completed) {
      updateData.completedAt = new Date();
    } else if (task.completed === false) {
      updateData.completedAt = null;
    }
    
    const [updated] = await db.update(dailyTasksTable)
      .set(stripOwner(updateData))
      .where(and(own(dailyTasksTable), eq(dailyTasksTable.id, id)))
      .returning();
    return updated;
  }

  async deleteTask(id: number): Promise<void> {
    await db.delete(dailyTasksTable).where(and(own(dailyTasksTable), eq(dailyTasksTable.id, id)));
  }

  // Auto-archive completed tasks older than 14 days
  async archiveOldCompletedTasks(): Promise<number> {
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
    
    const result = await db.update(dailyTasksTable)
      .set({ focusStatus: "archived" })
      .where(and(own(dailyTasksTable), 
        sql`${dailyTasksTable.completed} = true 
            AND ${dailyTasksTable.completedAt} IS NOT NULL 
            AND ${dailyTasksTable.completedAt} < ${fourteenDaysAgo}
            AND (${dailyTasksTable.focusStatus} IS NULL OR ${dailyTasksTable.focusStatus} != 'archived')`
      ))
      .returning();
    return result.length;
  }

  // Snooze a task until a specific date
  async snoozeTask(id: number, until: string): Promise<DailyTask | undefined> {
    const [updated] = await db.update(dailyTasksTable)
      .set({ 
        snoozedUntil: until,
        focusStatus: "backlog"
      })
      .where(and(own(dailyTasksTable), eq(dailyTasksTable.id, id)))
      .returning();
    return updated;
  }

  // Unsnooze tasks whose snooze date has passed
  async unsnoozeExpiredTasks(): Promise<number> {
    const today = new Date().toISOString().split("T")[0];
    
    const result = await db.update(dailyTasksTable)
      .set({ 
        snoozedUntil: null,
        focusStatus: "today"
      })
      .where(and(own(dailyTasksTable), 
        sql`${dailyTasksTable.snoozedUntil} IS NOT NULL 
            AND ${dailyTasksTable.snoozedUntil} <= ${today}`
      ))
      .returning();
    return result.length;
  }

  // Settings - persisted to database for production reliability
  async getSettings(): Promise<Settings | undefined> {
    const [existingSettings] = await db.select().from(settingsTable).where(own(settingsTable)).limit(1);
    if (existingSettings) {
      return existingSettings;
    }
    return undefined;
  }

  async saveSettings(newSettings: InsertSettings): Promise<Settings> {
    const values = stripOwner(newSettings);
    const [existingSettings] = await db.select().from(settingsTable).where(own(settingsTable)).limit(1);

    if (existingSettings) {
      const [updated] = await db.update(settingsTable)
        .set(values)
        .where(and(own(settingsTable), eq(settingsTable.id, existingSettings.id)))
        .returning();
      return updated;
    }
    const [inserted] = await db.insert(settingsTable)
      .values({ ...values, userId: currentUserId() })
      .returning();
    return inserted;
  }

  async updateSettings(partialSettings: Partial<InsertSettings>): Promise<Settings | undefined> {
    const [existingSettings] = await db.select().from(settingsTable).where(own(settingsTable)).limit(1);
    
    if (!existingSettings) {
      return undefined;
    }
    
    // Only update fields that are explicitly provided (filter out undefined)
    // Using Object.fromEntries to create a clean object without undefined values
    const updateData = Object.fromEntries(
      Object.entries(partialSettings).filter(([_, value]) => value !== undefined)
    );
    
    if (Object.keys(updateData).length === 0) {
      return existingSettings;
    }
    
    const [updated] = await db.update(settingsTable)
      .set(stripOwner(updateData))
      .where(and(own(settingsTable), eq(settingsTable.id, existingSettings.id)))
      .returning();
    
    return updated;
  }

  // Resume History - Database backed
  async getResumeHistory(): Promise<ResumeHistory[]> {
    const history = await db.select().from(resumeHistoryTable).where(own(resumeHistoryTable)).orderBy(desc(resumeHistoryTable.createdAt));
    return history;
  }

  async getResumeHistoryById(id: number): Promise<ResumeHistory | undefined> {
    const [resume] = await db.select().from(resumeHistoryTable).where(and(own(resumeHistoryTable), eq(resumeHistoryTable.id, id))).limit(1);
    return resume;
  }

  async createResumeHistory(resume: InsertResumeHistory): Promise<ResumeHistory> {
    const [newResume] = await db.insert(resumeHistoryTable).values({ userId: currentUserId(),
      resumeText: resume.resumeText,
      resumePdfUrl: resume.resumePdfUrl ?? null,
      resumePdfName: resume.resumePdfName ?? null,
      education: resume.education ?? null,
      programmingLanguages: resume.programmingLanguages ?? null,
      workExperience: resume.workExperience ?? null,
      label: resume.label ?? null,
      isActive: resume.isActive ?? false,
    }).returning();
    return newResume;
  }

  async deleteResumeHistory(id: number): Promise<void> {
    await db.delete(resumeHistoryTable).where(and(own(resumeHistoryTable), eq(resumeHistoryTable.id, id)));
  }

  async setActiveResume(id: number): Promise<ResumeHistory | undefined> {
    // First, deactivate all resumes
    await db.update(resumeHistoryTable).set({ isActive: false }).where(own(resumeHistoryTable));
    
    // Activate the selected resume
    const [activated] = await db.update(resumeHistoryTable)
      .set({ isActive: true })
      .where(and(own(resumeHistoryTable), eq(resumeHistoryTable.id, id)))
      .returning();
    
    if (activated) {
      // Update settings with this resume's data
      await this.updateSettings({
        resumeText: activated.resumeText,
        resumePdfUrl: activated.resumePdfUrl,
        resumePdfName: activated.resumePdfName,
        education: activated.education,
        programmingLanguages: activated.programmingLanguages,
        workExperience: activated.workExperience,
      });
    }
    
    return activated;
  }

  // Important Files - Database backed
  async getImportantFiles(): Promise<ImportantFile[]> {
    const files = await db.select().from(importantFilesTable).where(own(importantFilesTable));
    return files;
  }

  async getImportantFile(id: number): Promise<ImportantFile | undefined> {
    const [file] = await db.select().from(importantFilesTable).where(and(own(importantFilesTable), eq(importantFilesTable.id, id))).limit(1);
    return file;
  }

  async createImportantFile(file: InsertImportantFile): Promise<ImportantFile> {
    const [newFile] = await db.insert(importantFilesTable).values({ userId: currentUserId(),
      name: file.name,
      type: file.type,
      company: file.company ?? null,
      content: file.content ?? null,
      fileUrl: file.fileUrl ?? null,
    }).returning();
    return newFile;
  }

  async updateImportantFile(id: number, file: Partial<InsertImportantFile>): Promise<ImportantFile | undefined> {
    const [existing] = await db.select().from(importantFilesTable).where(and(own(importantFilesTable), eq(importantFilesTable.id, id))).limit(1);
    if (!existing) return undefined;
    const [updated] = await db.update(importantFilesTable)
      .set(stripOwner(file))
      .where(and(own(importantFilesTable), eq(importantFilesTable.id, id)))
      .returning();
    return updated;
  }

  async deleteImportantFile(id: number): Promise<void> {
    await db.delete(importantFilesTable).where(and(own(importantFilesTable), eq(importantFilesTable.id, id)));
  }

  // Portfolio Backlog - Uses database for persistence
  async getPortfolioBacklog(): Promise<PortfolioBacklog[]> {
    const items = await db.select().from(portfolioBacklogTable).where(own(portfolioBacklogTable)).orderBy(portfolioBacklogTable.priority);
    return items;
  }

  async getPortfolioBacklogItem(id: number): Promise<PortfolioBacklog | undefined> {
    const [item] = await db.select().from(portfolioBacklogTable).where(and(own(portfolioBacklogTable), eq(portfolioBacklogTable.id, id)));
    return item;
  }

  async createPortfolioBacklogItem(item: InsertPortfolioBacklog): Promise<PortfolioBacklog> {
    const [newItem] = await db.insert(portfolioBacklogTable).values({ userId: currentUserId(),
      title: item.title,
      description: item.description,
      category: item.category,
      industry: item.industry ?? null,
      difficulty: item.difficulty ?? 2,
      estimatedHours: item.estimatedHours ?? 10,
      requirements: item.requirements ?? [],
      technologies: item.technologies ?? [],
      detailedSteps: item.detailedSteps ?? [],
      detailedSpecs: item.detailedSpecs ?? null,
      readme: item.readme ?? null,
      whyItHelps: item.whyItHelps ?? null,
      status: item.status ?? "not_started",
      progress: item.progress ?? 0,
      priority: item.priority ?? 0,
      githubUrl: item.githubUrl ?? null,
      notes: item.notes ?? null,
    }).returning();
    return newItem;
  }

  async updatePortfolioBacklogItem(id: number, item: Partial<InsertPortfolioBacklog>): Promise<PortfolioBacklog | undefined> {
    const updateData: any = { ...item };
    const existing = await this.getPortfolioBacklogItem(id);
    
    if (item.status === "completed" && existing && existing.status !== "completed") {
      updateData.completedAt = new Date();
    }
    
    // Track activity when status or progress changes
    if (item.status !== undefined || item.progress !== undefined || item.notes !== undefined) {
      updateData.lastActivityAt = new Date();
    }
    
    const [updated] = await db.update(portfolioBacklogTable)
      .set(stripOwner(updateData))
      .where(and(own(portfolioBacklogTable), eq(portfolioBacklogTable.id, id)))
      .returning();
    return updated;
  }

  async deletePortfolioBacklogItem(id: number): Promise<boolean> {
    const result = await db.delete(portfolioBacklogTable).where(and(own(portfolioBacklogTable), eq(portfolioBacklogTable.id, id))).returning();
    return result.length > 0;
  }

  // Wins - Database backed for persistence
  async getWins(): Promise<Win[]> {
    const wins = await db.select().from(winsTable).where(own(winsTable)).orderBy(desc(winsTable.createdAt));
    return wins;
  }

  async createWin(win: InsertWin): Promise<Win> {
    const [newWin] = await db.insert(winsTable).values({ userId: currentUserId(),
      title: win.title,
      description: win.description ?? null,
      type: win.type,
      date: win.date,
    }).returning();
    return newWin;
  }

  async deleteWin(id: number): Promise<boolean> {
    const result = await db.delete(winsTable).where(and(own(winsTable), eq(winsTable.id, id))).returning();
    return result.length > 0;
  }

  // Daily Checkins - Database backed
  async getDailyCheckin(date: string): Promise<DailyCheckin | undefined> {
    const [checkin] = await db.select().from(dailyCheckinsTable).where(and(own(dailyCheckinsTable), eq(dailyCheckinsTable.date, date))).limit(1);
    return checkin;
  }

  async createDailyCheckin(checkin: InsertDailyCheckin): Promise<DailyCheckin> {
    const [newCheckin] = await db.insert(dailyCheckinsTable).values({ userId: currentUserId(),
      date: checkin.date,
      appliedToJobs: checkin.appliedToJobs ?? false,
      workedOnPortfolio: checkin.workedOnPortfolio ?? false,
      tookBreaks: checkin.tookBreaks ?? false,
      notes: checkin.notes ?? null,
      mood: checkin.mood ?? null,
    }).returning();
    return newCheckin;
  }

  async updateDailyCheckin(id: number, checkin: Partial<InsertDailyCheckin>): Promise<DailyCheckin | undefined> {
    const [existing] = await db.select().from(dailyCheckinsTable).where(and(own(dailyCheckinsTable), eq(dailyCheckinsTable.id, id))).limit(1);
    if (!existing) return undefined;
    const [updated] = await db.update(dailyCheckinsTable)
      .set(stripOwner(checkin))
      .where(and(own(dailyCheckinsTable), eq(dailyCheckinsTable.id, id)))
      .returning();
    return updated;
  }

  // Coaching Tips - Database backed
  async getRandomCoachingTip(): Promise<CoachingTip | undefined> {
    const tips = await db.select().from(coachingTipsTable);
    if (tips.length === 0) return undefined;
    return tips[Math.floor(Math.random() * tips.length)];
  }

  // Chat Messages - persisted to database for full history
  async getChatMessages(limit?: number): Promise<ChatMessage[]> {
    if (limit) {
      const messages = await db.select().from(chatMessagesTable).where(own(chatMessagesTable))
        .orderBy(desc(chatMessagesTable.createdAt))
        .limit(limit);
      return messages.reverse();
    }
    return db.select().from(chatMessagesTable).where(own(chatMessagesTable)).orderBy(chatMessagesTable.createdAt);
  }

  async createChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const [newMessage] = await db.insert(chatMessagesTable).values({ userId: currentUserId(),
      role: message.role,
      content: message.content,
      suggestedTasks: message.suggestedTasks || null,
    }).returning();
    return newMessage;
  }

  async clearChatMessages(): Promise<void> {
    await db.delete(chatMessagesTable).where(own(chatMessagesTable));
  }

  // Interviews - Database backed
  async getAllInterviews(): Promise<Interview[]> {
    return db.select().from(interviewsTable).where(own(interviewsTable));
  }

  async getInterviewByJobId(jobId: number): Promise<Interview | undefined> {
    const [interview] = await db.select().from(interviewsTable).where(and(own(interviewsTable), eq(interviewsTable.jobId, jobId))).limit(1);
    return interview;
  }

  async getInterview(id: number): Promise<Interview | undefined> {
    const [interview] = await db.select().from(interviewsTable).where(and(own(interviewsTable), eq(interviewsTable.id, id))).limit(1);
    return interview;
  }

  async createInterview(interview: InsertInterview): Promise<Interview> {
    const [newInterview] = await db.insert(interviewsTable).values({ userId: currentUserId(),
      jobId: interview.jobId,
      scheduledAt: interview.scheduledAt ?? null,
      prepNotes: interview.prepNotes ?? null,
      aiPrepSummary: interview.aiPrepSummary ?? null,
      thankYouEmail: interview.thankYouEmail ?? null,
      thankYouSentAt: interview.thankYouSentAt ?? null,
    }).returning();
    return newInterview;
  }

  async updateInterview(id: number, interview: Partial<InsertInterview>): Promise<Interview | undefined> {
    const [existing] = await db.select().from(interviewsTable).where(and(own(interviewsTable), eq(interviewsTable.id, id))).limit(1);
    if (!existing) return undefined;
    const [updated] = await db.update(interviewsTable)
      .set(stripOwner(interview))
      .where(and(own(interviewsTable), eq(interviewsTable.id, id)))
      .returning();
    return updated;
  }

  async deleteInterview(id: number): Promise<void> {
    // Interviewers are deleted by cascade (foreign key constraint)
    await db.delete(interviewsTable).where(and(own(interviewsTable), eq(interviewsTable.id, id)));
  }

  // Interviewers - Database backed
  async getInterviewers(interviewId: number): Promise<Interviewer[]> {
    const interviewers = await db.select().from(interviewersTable).where(and(own(interviewersTable), eq(interviewersTable.interviewId, interviewId)));
    return interviewers;
  }

  async createInterviewer(interviewer: InsertInterviewer): Promise<Interviewer> {
    const [newInterviewer] = await db.insert(interviewersTable).values({ userId: currentUserId(),
      interviewId: interviewer.interviewId,
      name: interviewer.name,
      email: interviewer.email ?? null,
      role: interviewer.role ?? null,
    }).returning();
    return newInterviewer;
  }

  async deleteInterviewer(id: number): Promise<void> {
    await db.delete(interviewersTable).where(and(own(interviewersTable), eq(interviewersTable.id, id)));
  }

  // Connection Suggestions - Database backed
  async getConnectionSuggestionsByDate(date: string): Promise<ConnectionSuggestion[]> {
    const suggestions = await db.select().from(connectionSuggestionsTable).where(and(own(connectionSuggestionsTable), eq(connectionSuggestionsTable.date, date)));
    return suggestions;
  }

  async getAllConnectionSuggestions(): Promise<ConnectionSuggestion[]> {
    const suggestions = await db.select().from(connectionSuggestionsTable).where(own(connectionSuggestionsTable));
    return suggestions;
  }

  async createConnectionSuggestion(suggestion: InsertConnectionSuggestion): Promise<ConnectionSuggestion> {
    const [newSuggestion] = await db.insert(connectionSuggestionsTable).values({ userId: currentUserId(),
      date: suggestion.date,
      name: suggestion.name,
      title: suggestion.title,
      company: suggestion.company,
      profileUrl: suggestion.profileUrl,
      message: suggestion.message,
      status: suggestion.status ?? "pending",
      curatedId: suggestion.curatedId ?? null,
      category: suggestion.category ?? null,
      contactedDate: suggestion.contactedDate ?? null,
      replyCheckDate: suggestion.replyCheckDate ?? null,
      replyChecked: suggestion.replyChecked ?? false,
    }).returning();
    return newSuggestion;
  }

  async deleteConnectionSuggestion(id: number): Promise<void> {
    await db.delete(connectionSuggestionsTable).where(and(own(connectionSuggestionsTable), eq(connectionSuggestionsTable.id, id)));
  }

  async updateConnectionSuggestion(id: number, suggestion: Partial<InsertConnectionSuggestion>): Promise<ConnectionSuggestion | undefined> {
    const [existing] = await db.select().from(connectionSuggestionsTable).where(and(own(connectionSuggestionsTable), eq(connectionSuggestionsTable.id, id))).limit(1);
    if (!existing) return undefined;
    const [updated] = await db.update(connectionSuggestionsTable)
      .set(stripOwner(suggestion))
      .where(and(own(connectionSuggestionsTable), eq(connectionSuggestionsTable.id, id)))
      .returning();
    return updated;
  }

  async markConnectionNotFound(id: number, reason: string, details?: string): Promise<ConnectionSuggestion | undefined> {
    const [existing] = await db.select().from(connectionSuggestionsTable).where(and(own(connectionSuggestionsTable), eq(connectionSuggestionsTable.id, id))).limit(1);
    if (!existing) return undefined;
    
    const [updated] = await db.update(connectionSuggestionsTable)
      .set({
        status: "not_found",
        notFoundReason: reason,
        notFoundDetails: details,
        searchAttempts: (existing.searchAttempts || 0) + 1,
      })
      .where(and(own(connectionSuggestionsTable), eq(connectionSuggestionsTable.id, id)))
      .returning();
    
    await this.updateSearchInsight(existing.company, false, reason);
    
    return updated;
  }

  async markConnectionCompleted(id: number): Promise<ConnectionSuggestion | undefined> {
    const [existing] = await db.select().from(connectionSuggestionsTable).where(and(own(connectionSuggestionsTable), eq(connectionSuggestionsTable.id, id))).limit(1);
    if (!existing) return undefined;
    
    const today = new Date().toISOString().split("T")[0];
    const [updated] = await db.update(connectionSuggestionsTable)
      .set({
        status: "completed",
        contactedDate: today,
      })
      .where(and(own(connectionSuggestionsTable), eq(connectionSuggestionsTable.id, id)))
      .returning();
    
    await this.updateSearchInsight(existing.company, true);
    
    return updated;
  }

  async getSearchInsight(companyName: string): Promise<ConnectionSearchInsight | undefined> {
    const normalizedName = companyName.toLowerCase().trim();
    const [insight] = await db.select().from(connectionSearchInsightsTable)
      .where(and(own(connectionSearchInsightsTable), eq(connectionSearchInsightsTable.companyName, normalizedName)))
      .limit(1);
    return insight;
  }

  async updateSearchInsight(companyName: string, wasFound: boolean, reason?: string): Promise<ConnectionSearchInsight> {
    const normalizedName = companyName.toLowerCase().trim();
    const existing = await this.getSearchInsight(normalizedName);
    
    if (existing) {
      const updatedReasons = existing.commonReasons || [];
      if (reason && !updatedReasons.includes(reason)) {
        updatedReasons.push(reason);
      }
      
      const [updated] = await db.update(connectionSearchInsightsTable)
        .set({
          notFoundCount: wasFound ? existing.notFoundCount : (existing.notFoundCount || 0) + 1,
          foundCount: wasFound ? (existing.foundCount || 0) + 1 : existing.foundCount,
          commonReasons: updatedReasons,
          lastUpdated: new Date(),
        })
        .where(and(own(connectionSearchInsightsTable), eq(connectionSearchInsightsTable.id, existing.id)))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(connectionSearchInsightsTable)
        .values({ userId: currentUserId(),
          companyName: normalizedName,
          notFoundCount: wasFound ? 0 : 1,
          foundCount: wasFound ? 1 : 0,
          commonReasons: reason ? [reason] : [],
        })
        .returning();
      return created;
    }
  }

  // Certifications - Database backed
  async getCertifications(): Promise<Certification[]> {
    const certs = await db.select().from(certificationsTable).where(own(certificationsTable));
    return certs;
  }

  async getCertification(id: number): Promise<Certification | undefined> {
    const [cert] = await db.select().from(certificationsTable).where(and(own(certificationsTable), eq(certificationsTable.id, id))).limit(1);
    return cert;
  }

  async createCertification(cert: InsertCertification): Promise<Certification> {
    const [newCert] = await db.insert(certificationsTable).values({ userId: currentUserId(),
      name: cert.name,
      provider: cert.provider,
      description: cert.description,
      url: cert.url,
      skills: cert.skills ?? null,
      estimatedHours: cert.estimatedHours ?? null,
      status: cert.status ?? "not_started",
      addedToTasks: cert.addedToTasks ?? false,
      taskId: cert.taskId ?? null,
    }).returning();
    return newCert;
  }

  async updateCertification(id: number, cert: Partial<InsertCertification>): Promise<Certification | undefined> {
    const [existing] = await db.select().from(certificationsTable).where(and(own(certificationsTable), eq(certificationsTable.id, id))).limit(1);
    if (!existing) return undefined;
    const [updated] = await db.update(certificationsTable)
      .set(stripOwner(cert))
      .where(and(own(certificationsTable), eq(certificationsTable.id, id)))
      .returning();
    return updated;
  }

  async deleteCertification(id: number): Promise<void> {
    await db.delete(certificationsTable).where(and(own(certificationsTable), eq(certificationsTable.id, id)));
  }

  // Job Follow-ups - Database backed
  async getFollowupsByJobId(jobId: number): Promise<JobFollowup[]> {
    const followups = await db.select().from(jobFollowupsTable)
      .where(and(own(jobFollowupsTable), eq(jobFollowupsTable.jobId, jobId)))
      .orderBy(asc(jobFollowupsTable.sequence));
    return followups;
  }

  async getDueFollowups(date: string): Promise<JobFollowup[]> {
    const followups = await db.select().from(jobFollowupsTable)
      .where(and(own(jobFollowupsTable), and(
        eq(jobFollowupsTable.status, "scheduled"),
        lte(jobFollowupsTable.scheduledDate, date)
      )));
    return followups;
  }

  async getAllFollowups(): Promise<JobFollowup[]> {
    const followups = await db.select().from(jobFollowupsTable).where(own(jobFollowupsTable));
    return followups;
  }

  async createFollowup(followup: InsertJobFollowup): Promise<JobFollowup> {
    const [newFollowup] = await db.insert(jobFollowupsTable).values({ userId: currentUserId(),
      jobId: followup.jobId,
      scheduledDate: followup.scheduledDate,
      sequence: followup.sequence ?? 1,
      status: followup.status ?? "scheduled",
      generatedEmail: followup.generatedEmail ?? null,
      completedAt: followup.completedAt ?? null,
      notes: followup.notes ?? null,
    }).returning();
    return newFollowup;
  }

  async updateFollowup(id: number, followup: Partial<InsertJobFollowup>): Promise<JobFollowup | undefined> {
    const [existing] = await db.select().from(jobFollowupsTable).where(and(own(jobFollowupsTable), eq(jobFollowupsTable.id, id))).limit(1);
    if (!existing) return undefined;
    const [updated] = await db.update(jobFollowupsTable)
      .set(stripOwner(followup))
      .where(and(own(jobFollowupsTable), eq(jobFollowupsTable.id, id)))
      .returning();
    return updated;
  }

  async deleteFollowup(id: number): Promise<void> {
    await db.delete(jobFollowupsTable).where(and(own(jobFollowupsTable), eq(jobFollowupsTable.id, id)));
  }

  async scheduleDefaultFollowups(jobId: number, appliedDate: string): Promise<JobFollowup[]> {
    const d = new Date(appliedDate);
    const results: JobFollowup[] = [];
    const offsets = [7, 14];
    for (let i = 0; i < offsets.length; i++) {
      const followupDate = new Date(d);
      followupDate.setDate(followupDate.getDate() + offsets[i]);
      const followup = await this.createFollowup({
        jobId,
        scheduledDate: followupDate.toISOString().split("T")[0],
        sequence: i + 1,
        status: "scheduled",
      });
      results.push(followup);
    }
    return results;
  }

  // Weekly Reviews - Database backed
  async getWeeklyReview(weekStart: string): Promise<WeeklyReview | undefined> {
    const [review] = await db.select().from(weeklyReviewsTable).where(and(own(weeklyReviewsTable), eq(weeklyReviewsTable.weekStart, weekStart))).limit(1);
    return review;
  }

  async getWeeklyReviews(): Promise<WeeklyReview[]> {
    const reviews = await db.select().from(weeklyReviewsTable).where(own(weeklyReviewsTable)).orderBy(desc(weeklyReviewsTable.weekStart));
    return reviews;
  }

  async createWeeklyReview(review: InsertWeeklyReview): Promise<WeeklyReview> {
    const [newReview] = await db.insert(weeklyReviewsTable).values({ userId: currentUserId(),
      weekStart: review.weekStart,
      highlights: review.highlights ?? null,
      challenges: review.challenges ?? null,
      focusAreas: review.focusAreas ?? null,
      commitments: review.commitments ?? null,
      applicationsGoal: review.applicationsGoal ?? 25,
      applicationsActual: review.applicationsActual ?? 0,
      interviewsScheduled: review.interviewsScheduled ?? 0,
      projectsWorkedOn: review.projectsWorkedOn ?? 0,
      aiSuggestions: review.aiSuggestions ?? null,
      plan: review.plan ?? null,
      completed: review.completed ?? false,
    }).returning();
    return newReview;
  }

  async updateWeeklyReview(id: number, review: Partial<InsertWeeklyReview>): Promise<WeeklyReview | undefined> {
    const [existing] = await db.select().from(weeklyReviewsTable).where(and(own(weeklyReviewsTable), eq(weeklyReviewsTable.id, id))).limit(1);
    if (!existing) return undefined;
    const [updated] = await db.update(weeklyReviewsTable)
      .set(stripOwner(review))
      .where(and(own(weeklyReviewsTable), eq(weeklyReviewsTable.id, id)))
      .returning();
    return updated;
  }

  // Suggested Jobs - Database backed
  async getSuggestedJobs(): Promise<SuggestedJob[]> {
    const jobs = await db.select().from(suggestedJobsTable).where(own(suggestedJobsTable)).orderBy(desc(suggestedJobsTable.fitScore));
    return jobs;
  }

  async getSuggestedJob(id: number): Promise<SuggestedJob | undefined> {
    const [job] = await db.select().from(suggestedJobsTable).where(and(own(suggestedJobsTable), eq(suggestedJobsTable.id, id))).limit(1);
    return job;
  }

  async createSuggestedJob(job: InsertSuggestedJob): Promise<SuggestedJob> {
    const [newJob] = await db.insert(suggestedJobsTable).values({ userId: currentUserId(),
      company: job.company,
      title: job.title,
      location: job.location,
      locationType: job.locationType,
      jobUrl: job.jobUrl,
      source: job.source ?? null,
      salaryRange: job.salaryRange ?? null,
      fitScore: job.fitScore ?? null,
      fitReason: job.fitReason ?? null,
      requiredSkills: job.requiredSkills ?? null,
      status: job.status ?? "new",
    }).returning();
    return newJob;
  }

  async updateSuggestedJob(id: number, job: Partial<InsertSuggestedJob>): Promise<SuggestedJob | undefined> {
    const [existing] = await db.select().from(suggestedJobsTable).where(and(own(suggestedJobsTable), eq(suggestedJobsTable.id, id))).limit(1);
    if (!existing) return undefined;
    const [updated] = await db.update(suggestedJobsTable)
      .set(stripOwner(job))
      .where(and(own(suggestedJobsTable), eq(suggestedJobsTable.id, id)))
      .returning();
    return updated;
  }

  async deleteSuggestedJob(id: number): Promise<void> {
    await db.delete(suggestedJobsTable).where(and(own(suggestedJobsTable), eq(suggestedJobsTable.id, id)));
  }

  // Hiring News - Database backed
  async getHiringNews(): Promise<HiringNews[]> {
    const news = await db.select().from(hiringNewsTable).where(own(hiringNewsTable)).orderBy(desc(hiringNewsTable.date));
    return news;
  }

  async createHiringNews(news: InsertHiringNews): Promise<HiringNews> {
    const [newNews] = await db.insert(hiringNewsTable).values({ userId: currentUserId(),
      title: news.title,
      summary: news.summary,
      company: news.company ?? null,
      category: news.category,
      industry: news.industry ?? null,
      relevance: news.relevance,
      actionItem: news.actionItem ?? null,
      sourceUrl: news.sourceUrl ?? null,
      sourceName: news.sourceName ?? null,
      location: news.location ?? null,
      locationType: news.locationType ?? null,
      date: news.date,
    }).returning();
    return newNews;
  }

  async clearHiringNews(): Promise<void> {
    await db.delete(hiringNewsTable).where(own(hiringNewsTable));
  }

  // Recruiter Suggestions - Database backed
  async getRecruiterSuggestions(): Promise<RecruiterSuggestion[]> {
    const suggestions = await db.select().from(recruiterSuggestionsTable).where(own(recruiterSuggestionsTable)).orderBy(desc(recruiterSuggestionsTable.createdAt));
    return suggestions;
  }

  async createRecruiterSuggestion(suggestion: InsertRecruiterSuggestion): Promise<RecruiterSuggestion> {
    const [newSuggestion] = await db.insert(recruiterSuggestionsTable).values({ userId: currentUserId(),
      category: suggestion.category ?? "recruiter",
      name: suggestion.name,
      title: suggestion.title,
      company: suggestion.company,
      specialty: suggestion.specialty,
      profileUrl: suggestion.profileUrl,
      message: suggestion.message,
      whyReachOut: suggestion.whyReachOut,
      platform: suggestion.platform ?? null,
      eventDate: suggestion.eventDate ?? null,
      eventLocation: suggestion.eventLocation ?? null,
      joinUrl: suggestion.joinUrl ?? null,
      contactRole: suggestion.contactRole ?? null,
      status: suggestion.status ?? "pending",
    }).returning();
    return newSuggestion;
  }

  async updateRecruiterSuggestion(id: number, suggestion: Partial<InsertRecruiterSuggestion>): Promise<RecruiterSuggestion | undefined> {
    const [existing] = await db.select().from(recruiterSuggestionsTable).where(and(own(recruiterSuggestionsTable), eq(recruiterSuggestionsTable.id, id))).limit(1);
    if (!existing) return undefined;
    
    // Auto-set contactedAt when status changes to "contacted"
    const updateData: Record<string, unknown> = { ...suggestion };
    if (suggestion.status === "contacted" && existing.status !== "contacted") {
      updateData.contactedAt = new Date();
    } else if (suggestion.status !== "contacted" && existing.status === "contacted") {
      // Clear contactedAt if reverting from contacted
      updateData.contactedAt = null;
    }
    
    const [updated] = await db.update(recruiterSuggestionsTable)
      .set(stripOwner(updateData))
      .where(and(own(recruiterSuggestionsTable), eq(recruiterSuggestionsTable.id, id)))
      .returning();
    return updated;
  }

  async getAllRecruiterCompanies(): Promise<string[]> {
    const suggestions = await db.select().from(recruiterSuggestionsTable)
      .where(and(own(recruiterSuggestionsTable), inArray(recruiterSuggestionsTable.category, ["recruiter", "company"])));
    const companies = new Set<string>();
    suggestions.forEach(s => companies.add(s.company.toLowerCase()));
    return Array.from(companies);
  }

  // Gamification - Points - Database backed
  async getUserPoints(): Promise<UserPoints> {
    const [existing] = await db.select().from(userPointsTable).where(own(userPointsTable)).limit(1);
    if (existing) return existing;
    // Create initial user points record
    const [newPoints] = await db.insert(userPointsTable).values({ userId: currentUserId(),
      totalPoints: 0,
      level: 1,
    }).returning();
    return newPoints;
  }

  async addPoints(points: number, action: string, description: string): Promise<PointTransaction> {
    const [transaction] = await db.insert(pointTransactionsTable).values({ userId: currentUserId(),
      points,
      action,
      description,
    }).returning();
    
    // Update total points and level
    const userPoints = await this.getUserPoints();
    const newTotal = userPoints.totalPoints + points;
    const newLevel = Math.floor(newTotal / 100) + 1;
    await db.update(userPointsTable)
      .set({ totalPoints: newTotal, level: newLevel })
      .where(and(own(userPointsTable), eq(userPointsTable.id, userPoints.id)));
    
    return transaction;
  }

  async getPointTransactions(limit?: number): Promise<PointTransaction[]> {
    let query = db.select().from(pointTransactionsTable).where(own(pointTransactionsTable)).orderBy(desc(pointTransactionsTable.createdAt));
    const transactions = await query;
    return limit ? transactions.slice(0, limit) : transactions;
  }

  // Gamification - Badges - Database backed
  async getBadges(): Promise<Badge[]> {
    const badges = await db.select().from(badgesTable).where(own(badgesTable));
    return badges;
  }

  async getEarnedBadges(): Promise<Badge[]> {
    const badges = await db.select().from(badgesTable).where(own(badgesTable));
    return badges.filter(b => b.earnedAt !== null);
  }

  async awardBadge(badgeId: string): Promise<Badge | null> {
    // Check if already earned
    const badges = await db.select().from(badgesTable).where(and(own(badgesTable), eq(badgesTable.badgeId, badgeId)));
    if (badges.length > 0) return null;

    const badgeDefinitions: Record<string, { name: string; description: string; icon: string; category: string; pointsAwarded: number }> = {
      first_application: { name: "First Steps", description: "Applied to your first job", icon: "Briefcase", category: "applications", pointsAwarded: 50 },
      five_applications: { name: "Momentum Builder", description: "Applied to 5 jobs", icon: "TrendingUp", category: "applications", pointsAwarded: 100 },
      ten_applications: { name: "Double Digits", description: "Applied to 10 jobs", icon: "Target", category: "applications", pointsAwarded: 150 },
      twenty_five_applications: { name: "Quarter Century", description: "Applied to 25 jobs", icon: "Award", category: "applications", pointsAwarded: 250 },
      fifty_applications: { name: "Halfway Hero", description: "Applied to 50 jobs", icon: "Trophy", category: "applications", pointsAwarded: 500 },
      hundred_applications: { name: "Century Champion", description: "Applied to 100 jobs", icon: "Rocket", category: "applications", pointsAwarded: 1000 },
      first_interview: { name: "Interview Unlocked", description: "Landed your first interview", icon: "Star", category: "interviews", pointsAwarded: 200 },
      three_interviews: { name: "Interview Streak", description: "3 interviews scheduled", icon: "Zap", category: "interviews", pointsAwarded: 300 },
      five_interviews: { name: "In Demand", description: "5 interviews scheduled", icon: "Crown", category: "interviews", pointsAwarded: 500 },
      first_offer: { name: "Offer Received", description: "Got your first job offer!", icon: "PartyPopper", category: "interviews", pointsAwarded: 1000 },
      first_project: { name: "Builder Mode", description: "Started your first portfolio project", icon: "Code", category: "projects", pointsAwarded: 75 },
      project_completed: { name: "Ship It", description: "Completed a portfolio project", icon: "CheckCircle2", category: "projects", pointsAwarded: 200 },
      three_projects: { name: "Portfolio Pro", description: "Completed 3 projects", icon: "Layers", category: "projects", pointsAwarded: 400 },
      first_certification: { name: "Certified", description: "Earned your first certification", icon: "GraduationCap", category: "certifications", pointsAwarded: 150 },
      three_day_streak: { name: "Consistency", description: "3-day activity streak", icon: "Flame", category: "streaks", pointsAwarded: 50 },
      seven_day_streak: { name: "Week Warrior", description: "7-day activity streak", icon: "Flame", category: "streaks", pointsAwarded: 100 },
      fourteen_day_streak: { name: "Fortnight Focus", description: "14-day activity streak", icon: "Flame", category: "streaks", pointsAwarded: 200 },
      thirty_day_streak: { name: "Monthly Master", description: "30-day activity streak", icon: "Crown", category: "streaks", pointsAwarded: 500 },
      first_recruiter_contact: { name: "Networker", description: "Reached out to your first recruiter", icon: "Users", category: "networking", pointsAwarded: 50 },
      five_recruiter_contacts: { name: "Connection Builder", description: "Contacted 5 recruiters", icon: "Network", category: "networking", pointsAwarded: 100 },
      daily_goal_met: { name: "Daily Champion", description: "Met your daily application goal", icon: "CheckCircle2", category: "applications", pointsAwarded: 25 },
      weekly_goal_met: { name: "Weekly Winner", description: "Met your weekly application goal", icon: "Calendar", category: "applications", pointsAwarded: 100 },
    };

    const def = badgeDefinitions[badgeId];
    if (!def) return null;

    const [badge] = await db.insert(badgesTable).values({ userId: currentUserId(),
      badgeId,
      name: def.name,
      description: def.description,
      icon: def.icon,
      category: def.category,
      pointsAwarded: def.pointsAwarded,
      earnedAt: new Date(),
    }).returning();

    // Award points for earning badge
    await this.addPoints(def.pointsAwarded, "badge_earned", `Earned badge: ${def.name}`);

    return badge;
  }

  async hasBadge(badgeId: string): Promise<boolean> {
    const badges = await db.select().from(badgesTable).where(and(own(badgesTable), eq(badgesTable.badgeId, badgeId)));
    return badges.some(b => b.earnedAt !== null);
  }

  // SMS Conversations - Database backed
  async getSmsConversations(phoneNumber?: string, limit?: number): Promise<SmsConversation[]> {
    let conversations: SmsConversation[];
    if (phoneNumber) {
      conversations = await db.select().from(smsConversationsTable)
        .where(and(own(smsConversationsTable), eq(smsConversationsTable.phoneNumber, phoneNumber)))
        .orderBy(desc(smsConversationsTable.createdAt));
    } else {
      conversations = await db.select().from(smsConversationsTable).where(own(smsConversationsTable))
        .orderBy(desc(smsConversationsTable.createdAt));
    }
    return limit ? conversations.slice(0, limit) : conversations;
  }

  // Job Dismissals - Database backed
  async getJobDismissals(): Promise<JobDismissal[]> {
    const dismissals = await db.select().from(jobDismissalsTable).where(own(jobDismissalsTable));
    return dismissals;
  }

  async createJobDismissal(dismissal: InsertJobDismissal): Promise<JobDismissal> {
    const [newDismissal] = await db.insert(jobDismissalsTable).values({ userId: currentUserId(),
      jobTitle: dismissal.jobTitle,
      company: dismissal.company,
      reason: dismissal.reason,
      customReason: dismissal.customReason ?? null,
      keywords: dismissal.keywords ?? null,
    }).returning();
    return newDismissal;
  }

  async getDismissalPatterns(): Promise<{ keywords: string[]; companies: string[]; reasons: Record<string, number> }> {
    const dismissals = await db.select().from(jobDismissalsTable).where(own(jobDismissalsTable));
    
    // Collect all keywords from dismissals
    const keywordSet = new Set<string>();
    dismissals.forEach(d => {
      if (d.keywords) {
        d.keywords.forEach(k => keywordSet.add(k.toLowerCase()));
      }
    });
    
    // Collect dismissed companies
    const companySet = new Set<string>();
    dismissals.forEach(d => {
      if (d.company) {
        companySet.add(d.company.toLowerCase());
      }
    });
    
    // Count reasons
    const reasons: Record<string, number> = {};
    dismissals.forEach(d => {
      reasons[d.reason] = (reasons[d.reason] || 0) + 1;
    });
    
    return {
      keywords: Array.from(keywordSet),
      companies: Array.from(companySet),
      reasons,
    };
  }

  // Saved Cover Letters - Database backed
  async getSavedCoverLetters(): Promise<SavedCoverLetter[]> {
    const letters = await db.select().from(savedCoverLettersTable).where(own(savedCoverLettersTable)).orderBy(desc(savedCoverLettersTable.createdAt));
    return letters;
  }

  async createSavedCoverLetter(letter: InsertSavedCoverLetter): Promise<SavedCoverLetter> {
    const [newLetter] = await db.insert(savedCoverLettersTable).values({ userId: currentUserId(),
      company: letter.company,
      title: letter.title,
      jobUrl: letter.jobUrl ?? null,
      coverLetter: letter.coverLetter,
    }).returning();
    return newLetter;
  }

  async deleteSavedCoverLetter(id: number): Promise<void> {
    await db.delete(savedCoverLettersTable).where(and(own(savedCoverLettersTable), eq(savedCoverLettersTable.id, id)));
  }

  // Inbound Recruiter Connections - Database backed
  async getRecruiterConnections(): Promise<RecruiterConnection[]> {
    const connections = await db.select().from(recruiterConnectionsTable).where(own(recruiterConnectionsTable)).orderBy(desc(recruiterConnectionsTable.createdAt));
    return connections;
  }

  async getRecruiterConnection(id: number): Promise<RecruiterConnection | undefined> {
    const [connection] = await db.select().from(recruiterConnectionsTable).where(and(own(recruiterConnectionsTable), eq(recruiterConnectionsTable.id, id)));
    return connection;
  }

  async createRecruiterConnection(connection: InsertRecruiterConnection): Promise<RecruiterConnection> {
    const [newConnection] = await db.insert(recruiterConnectionsTable).values({ userId: currentUserId(),
      recruiterName: connection.recruiterName ?? null,
      title: connection.title ?? null,
      company: connection.company ?? null,
      linkedinUrl: connection.linkedinUrl,
      linkedinHandle: connection.linkedinHandle ?? null,
      context: connection.context ?? null,
      generatedMessage: connection.generatedMessage ?? null,
      status: connection.status ?? "new",
      notes: connection.notes ?? null,
      contactedDate: connection.contactedDate ?? null,
      responseDate: connection.responseDate ?? null,
      followUpDate: connection.followUpDate ?? null,
    }).returning();
    return newConnection;
  }

  async updateRecruiterConnection(id: number, connection: Partial<InsertRecruiterConnection>): Promise<RecruiterConnection | undefined> {
    const [updated] = await db.update(recruiterConnectionsTable)
      .set(stripOwner(connection))
      .where(and(own(recruiterConnectionsTable), eq(recruiterConnectionsTable.id, id)))
      .returning();
    return updated;
  }

  async deleteRecruiterConnection(id: number): Promise<void> {
    await db.delete(recruiterConnectionsTable).where(and(own(recruiterConnectionsTable), eq(recruiterConnectionsTable.id, id)));
  }

  async getConversationResponses(limit?: number): Promise<ConversationResponse[]> {
    const query = db.select().from(conversationResponsesTable).where(own(conversationResponsesTable)).orderBy(desc(conversationResponsesTable.createdAt));
    if (limit) {
      const responses = await query.limit(limit);
      return responses;
    }
    return query;
  }

  async createConversationResponse(response: InsertConversationResponse): Promise<ConversationResponse> {
    const [newResponse] = await db.insert(conversationResponsesTable).values({ userId: currentUserId(),
      recruiterConnectionId: response.recruiterConnectionId ?? null,
      conversationContext: response.conversationContext,
      theirLastMessage: response.theirLastMessage ?? null,
      generatedReply: response.generatedReply,
      personName: response.personName ?? null,
      company: response.company ?? null,
    }).returning();
    return newResponse;
  }

  async deleteConversationResponse(id: number): Promise<void> {
    await db.delete(conversationResponsesTable).where(and(own(conversationResponsesTable), eq(conversationResponsesTable.id, id)));
  }

  // Weekly Scorecards - Database backed
  async getWeeklyScorecards(): Promise<WeeklyScorecard[]> {
    const scorecards = await db.select().from(weeklyScorecardTable).where(own(weeklyScorecardTable)).orderBy(desc(weeklyScorecardTable.weekStart));
    return scorecards;
  }

  async getWeeklyScorecard(id: number): Promise<WeeklyScorecard | undefined> {
    const [scorecard] = await db.select().from(weeklyScorecardTable).where(and(own(weeklyScorecardTable), eq(weeklyScorecardTable.id, id)));
    return scorecard;
  }

  async getWeeklyScorecardByWeek(weekStart: string): Promise<WeeklyScorecard | undefined> {
    const [scorecard] = await db.select().from(weeklyScorecardTable).where(and(own(weeklyScorecardTable), eq(weeklyScorecardTable.weekStart, weekStart)));
    return scorecard;
  }

  async createWeeklyScorecard(scorecard: InsertWeeklyScorecard): Promise<WeeklyScorecard> {
    const [newScorecard] = await db.insert(weeklyScorecardTable).values({ userId: currentUserId(),
      weekStart: scorecard.weekStart,
      weekEnd: scorecard.weekEnd,
      grade: scorecard.grade,
      score: scorecard.score,
      stats: scorecard.stats,
      dailyBreakdown: scorecard.dailyBreakdown ?? null,
      highlights: scorecard.highlights ?? null,
      growthAreas: scorecard.growthAreas ?? null,
      encouragement: scorecard.encouragement ?? null,
      pdfPath: scorecard.pdfPath ?? null,
    }).returning();
    return newScorecard;
  }

  async updateWeeklyScorecard(id: number, scorecard: Partial<InsertWeeklyScorecard>): Promise<WeeklyScorecard | undefined> {
    const [updated] = await db.update(weeklyScorecardTable)
      .set({ ...stripOwner(scorecard), updatedAt: new Date() })
      .where(and(own(weeklyScorecardTable), eq(weeklyScorecardTable.id, id)))
      .returning();
    return updated;
  }

  async deleteWeeklyScorecard(id: number): Promise<void> {
    await db.delete(weeklyScorecardTable).where(and(own(weeklyScorecardTable), eq(weeklyScorecardTable.id, id)));
  }
}

export const storage = new DatabaseStorage();
