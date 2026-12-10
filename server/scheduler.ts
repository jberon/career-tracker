import cron from "node-cron";
import { storage } from "./storage";
import { runWithUser } from "./context";
import { Resend } from "resend";

// Email is optional: without RESEND_API_KEY the app runs normally and skips sending.
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const EST_TIMEZONE = 'America/New_York';

function toESTDateStr(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-CA', { timeZone: EST_TIMEZONE });
}

function getESTDayOfWeekNum(): number {
  const now = new Date();
  const dayStr = now.toLocaleString('en-US', { timeZone: EST_TIMEZONE, weekday: 'short' });
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return dayMap[dayStr] || 0;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface WeeklyActivitySummary {
  applicationsThisWeek: number;
  tasksCompletedThisWeek: number;
  projectsWorkedOn: number;
  followupsSent: number;
  pointsEarned: number;
  badgesEarned: string[];
  recentApplications: { company: string; title: string; date: string }[];
}

// All functions below run inside a user context (see runWithUser)

async function getTodayActivity(): Promise<{ hasActivity: boolean; details: string[] }> {
  const todayStr = toESTDateStr(new Date());
  const details: string[] = [];

  const jobs = await storage.getJobs();
  const todayApplications = jobs.filter(job => job.appliedDate && toESTDateStr(new Date(job.appliedDate)) === todayStr);
  if (todayApplications.length > 0) {
    details.push(`${todayApplications.length} job application(s)`);
  }

  const tasks = await storage.getTasks();
  const completedTodayTasks = tasks.filter(task => task.completed && task.completedAt && toESTDateStr(new Date(task.completedAt)) === todayStr);
  if (completedTodayTasks.length > 0) {
    details.push(`${completedTodayTasks.length} task(s) completed`);
  }

  const newJobsToday = jobs.filter(job => toESTDateStr(new Date(job.createdAt)) === todayStr);
  if (newJobsToday.length > 0) {
    details.push(`${newJobsToday.length} job(s) added to pipeline`);
  }

  return { hasActivity: details.length > 0, details };
}

async function getWeeklyActivitySummary(): Promise<WeeklyActivitySummary> {
  const today = new Date();
  const todayStr = toESTDateStr(today);
  const weekAgoDate = new Date(today);
  weekAgoDate.setDate(weekAgoDate.getDate() - 7);
  const weekAgoStr = toESTDateStr(weekAgoDate);
  const inWeek = (d: Date | string | null | undefined) => {
    if (!d) return false;
    const s = toESTDateStr(new Date(d));
    return s >= weekAgoStr && s <= todayStr;
  };

  const jobs = await storage.getJobs();
  const weekApplications = jobs.filter(job => inWeek(job.appliedDate));
  const tasks = await storage.getTasks();
  const completedTasksThisWeek = tasks.filter(task => task.completed && inWeek(task.completedAt));
  const followups = await storage.getAllFollowups();
  const completedFollowups = followups.filter(f => inWeek(f.completedAt));
  const projects = await storage.getPortfolioBacklog();
  const projectsWorkedOnThisWeek = projects.filter(p => inWeek(p.lastActivityAt)).length;
  const transactions = await storage.getPointTransactions(100);
  const pointsEarned = transactions.filter(t => inWeek(t.createdAt)).reduce((sum, t) => sum + t.points, 0);
  const earnedBadges = await storage.getEarnedBadges();
  const weekBadges = earnedBadges.filter(b => inWeek(b.earnedAt));

  return {
    applicationsThisWeek: weekApplications.length,
    tasksCompletedThisWeek: completedTasksThisWeek.length,
    projectsWorkedOn: projectsWorkedOnThisWeek,
    followupsSent: completedFollowups.length,
    pointsEarned,
    badgesEarned: weekBadges.map(b => b.name),
    recentApplications: weekApplications.slice(0, 5).map(job => ({
      company: job.company,
      title: job.title,
      date: job.appliedDate ? toESTDateStr(new Date(job.appliedDate)) : 'N/A',
    })),
  };
}

function statTile(value: number, label: string, sub?: string): string {
  return `<div style="background: #f1f5f9; padding: 16px; border-radius: 8px; text-align: center;">
    <div style="font-size: 28px; font-weight: bold; color: #334155;">${value}</div>
    <div style="font-size: 13px; color: #475569;">${label}</div>
    ${sub ? `<div style="font-size: 12px; color: #64748b; margin-top: 4px;">${sub}</div>` : ""}
  </div>`;
}

function applicationsTable(summary: WeeklyActivitySummary): string {
  if (summary.recentApplications.length === 0) return "";
  const rows = summary.recentApplications.map(app =>
    `<tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${escapeHtml(app.company)}</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${escapeHtml(app.title)}</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${app.date}</td></tr>`
  ).join('');
  return `<h3 style="font-size: 16px; color: #334155; margin-bottom: 12px;">Recent applications</h3>
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
      <thead><tr style="background: #f1f5f9;">
        <th style="padding: 8px; text-align: left; font-size: 13px; color: #475569;">Company</th>
        <th style="padding: 8px; text-align: left; font-size: 13px; color: #475569;">Role</th>
        <th style="padding: 8px; text-align: left; font-size: 13px; color: #475569;">Date</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function emailShell(title: string, body: string): string {
  return `<!DOCTYPE html>
    <html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8fafc;">
      <div style="background: #e2e8f0; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <h1 style="color: #1e293b; margin: 0; font-size: 22px;">${title}</h1>
      </div>
      <div style="background: white; padding: 24px; border-radius: 0 0 12px 12px;">
        ${body}
        <p style="margin-top: 24px; color: #64748b; font-size: 13px;">
          You get this email because automatic emails are turned on in your settings. You can turn them off at any time.
        </p>
      </div>
    </body></html>`;
}

function generateCheckInEmailHtml(name: string | null, summary: WeeklyActivitySummary): string {
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi,";
  return emailShell("Daily check-in", `
    <p style="margin-top: 0;">${greeting}</p>
    <p>No activity was logged today. That is okay. Here is your past week, and a few small options if you want to do something today.</p>
    <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin: 20px 0;">
      ${statTile(summary.applicationsThisWeek, "Applications")}
      ${statTile(summary.tasksCompletedThisWeek, "Tasks done")}
      ${statTile(summary.projectsWorkedOn, "Projects worked on")}
      ${statTile(summary.followupsSent, "Follow-ups sent")}
    </div>
    ${applicationsTable(summary)}
    <h3 style="font-size: 16px; color: #334155; margin-bottom: 8px;">Small options (pick one, or none)</h3>
    <ul style="margin: 0; padding-left: 20px;">
      <li>Apply to one job.</li>
      <li>Finish one task from today's plan.</li>
      <li>Spend 15 minutes on a project.</li>
      <li>Send one connection request.</li>
    </ul>`);
}

function generateWeeklyRecapEmailHtml(name: string | null, summary: WeeklyActivitySummary, weeklyGoal: number | null): string {
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi,";
  const badges = summary.badgesEarned.length > 0
    ? `<p><strong>Badges earned:</strong> ${summary.badgesEarned.map(escapeHtml).join(', ')}</p>`
    : '';
  return emailShell("Your week in review", `
    <p style="margin-top: 0;">${greeting}</p>
    <p>Here is what you did in the past 7 days.</p>
    <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin: 20px 0;">
      ${statTile(summary.applicationsThisWeek, "Applications", weeklyGoal ? `Your goal: ${weeklyGoal} per week` : undefined)}
      ${statTile(summary.tasksCompletedThisWeek, "Tasks done")}
      ${statTile(summary.projectsWorkedOn, "Projects worked on")}
      ${statTile(summary.followupsSent, "Follow-ups sent")}
    </div>
    ${applicationsTable(summary)}
    ${badges}
    <p>Every step counts, including the small ones.</p>`);
}

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  if (!resend) {
    console.log("[Scheduler] RESEND_API_KEY not set; skipping email");
    return;
  }
  await resend.emails.send({
    from: "Job Search Coach <onboarding@resend.dev>",
    to,
    subject,
    html,
  });
}

/** Sends the daily check-in to the current user (inside a user context). */
async function sendCheckInEmail(to: string): Promise<void> {
  const settings = await storage.getSettings();
  const summary = await getWeeklyActivitySummary();
  const html = generateCheckInEmailHtml(settings?.userName ?? null, summary);
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  await sendEmail(to, `Daily check-in - ${today}`, html);
  console.log(`[Scheduler] Check-in email sent to user`);
}

/** Runs the daily check for every user who turned on automatic emails. */
async function runDailyAccountabilityCheck(): Promise<void> {
  console.log("[Scheduler] Running daily check-in...");
  const day = getESTDayOfWeekNum();
  if (day === 0 || day === 6) {
    console.log("[Scheduler] Weekend - skipping check-in");
    return;
  }

  const recipients = await storage.getUsersWithEmailNotifications();
  console.log(`[Scheduler] ${recipients.length} user(s) opted in to automatic emails`);
  for (const { userId, email } of recipients) {
    try {
      await runWithUser(userId, async () => {
        const activity = await getTodayActivity();
        if (activity.hasActivity) return;
        await sendCheckInEmail(email);
      });
    } catch (error) {
      console.error(`[Scheduler] Check-in failed for user ${userId}:`, error);
    }
  }
}

/** Sends the weekly recap to every user who turned on automatic emails. */
export async function sendWeeklyRecapEmail(): Promise<void> {
  console.log("[Scheduler] Sending weekly recap emails...");
  const recipients = await storage.getUsersWithEmailNotifications();
  const weekEnd = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  for (const { userId, email } of recipients) {
    try {
      await runWithUser(userId, async () => {
        const settings = await storage.getSettings();
        const summary = await getWeeklyActivitySummary();
        const weeklyGoal = settings?.goalsEnabled !== false && settings?.dailyApplicationsGoal
          ? settings.dailyApplicationsGoal * 5
          : null;
        const html = generateWeeklyRecapEmailHtml(settings?.userName ?? null, summary, weeklyGoal);
        await sendEmail(email, `Your week in review - ${weekEnd}`, html);
      });
    } catch (error) {
      console.error(`[Scheduler] Weekly recap failed for user ${userId}:`, error);
    }
  }
}

/** Sends a test check-in to the signed-in user's own address (manual trigger). */
export async function testAccountabilityEmail(to: string): Promise<void> {
  await sendCheckInEmail(to);
}

export function startScheduler(): void {
  cron.schedule("0 17 * * 1-5", async () => {
    await runDailyAccountabilityCheck();
  }, { timezone: "America/New_York" });
  console.log("[Scheduler] Scheduled: daily check-in at 5pm ET on weekdays (opted-in users only)");
}

export { runDailyAccountabilityCheck, getTodayActivity, getWeeklyActivitySummary };
