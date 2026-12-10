import PDFDocument from "pdfkit";
import * as fs from "fs";
import * as path from "path";
import { currentUserId } from "./context";

export interface ScorecardStats {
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
}

export interface DailyBreakdown {
  day: string;
  date: string;
  applications: number;
  outreach: number;
  projectMinutes: number;
}

export interface ApplicationInsight {
  topRoles: string[];
  topCompanyTypes: string[];
  patternSummary: string;
  linkedInSearchTips: string[];
}

export interface ProjectProgress {
  name: string;
  status: string;
  category: string;
}

export interface CertProgress {
  name: string;
  progress: number;
}

export interface PriorWeekData {
  applicationsTotal: number;
  outreachTotal: number;
  projectMinutesTotal: number;
  daysActive: number;
  score: number;
}

export interface NextWeekPlan {
  focus: string;
  steps: string[];
}

export interface MicroGuide {
  title: string;
  tips: string[];
}

export interface LeversToRaise {
  levers: string[];
  aPlusRequirement: string;
}

export interface ScoreResult {
  score: number;
  grade: string;
  effortSummary: string[];
  highlights: string[];
  growthAreas: string[];
  encouragement: string;
  whatYouDidWell: string[];
  whatToImprove: string[];
  nextWeekPlan: NextWeekPlan;
  microGuide: MicroGuide;
  leversToRaise: LeversToRaise;
  endOfReportCloser: string;
}

export function calculateScore(stats: ScorecardStats): ScoreResult {
  const effortSummary: string[] = [];
  const highlights: string[] = [];
  const growthAreas: string[] = [];

  // Cap ratios at 1.2 for over-achievement
  const capRatio = (actual: number, target: number): number => {
    if (target === 0) return actual > 0 ? 1.0 : 0;
    return Math.min(actual / target, 1.2);
  };

  // New weights: Apps 45%, Connections 25%, Consistency 20% (base max 90)
  // Mon-Fri work week (5 days)
  const appsRatio = capRatio(stats.applicationsTotal, stats.applicationsTarget);
  const connectionsRatio = capRatio(stats.outreachTotal, stats.outreachTarget);
  const consistencyRatio = Math.min(stats.daysActive / 5, 1.0);

  // Base score components (max 90 from these three)
  const appsScore = appsRatio * 45;
  const connectionsScore = connectionsRatio * 25;
  const consistencyScore = consistencyRatio * 20;
  const baseSubtotal = appsScore + connectionsScore + consistencyScore;

  // Bonuses (max 10 additional points)
  let bonusPoints = 0;
  if (stats.interviewsThisWeek >= 1) bonusPoints += 5;
  if (stats.offersThisWeek >= 1) bonusPoints += 5;
  if (stats.hasActiveProject) bonusPoints += 2;
  if (stats.hasActiveCert) bonusPoints += 2;
  if (stats.daysActive >= 5) bonusPoints += 2;
  bonusPoints = Math.min(bonusPoints, 10); // Cap bonuses at 10

  let rawScore = baseSubtotal + bonusPoints;
  let score = Math.min(Math.round(rawScore), 100);

  // A+ Target Gate: Must meet all targets to be eligible for A+
  const appsMetTarget = stats.applicationsTotal >= stats.applicationsTarget && stats.applicationsTarget > 0;
  const connectionsMetTarget = stats.outreachTotal >= stats.outreachTarget && stats.outreachTarget > 0;
  const consistencyMet = stats.daysActive >= 4;
  const aPlusGateMet = appsMetTarget && connectionsMetTarget && consistencyMet;

  // If gate is met and score < 92, bump to 92 (meeting targets = A+)
  if (aPlusGateMet && score < 92) {
    score = 92;
  }

  // Grade thresholds (A+ requires gate)
  let grade: string;
  if (score >= 92 && aPlusGateMet) grade = "A+";
  else if (score >= 88) grade = "A";
  else if (score >= 84) grade = "A-";
  else if (score >= 80) grade = "B+";
  else if (score >= 75) grade = "B";
  else if (score >= 70) grade = "B-";
  else if (score >= 65) grade = "C+";
  else if (score >= 60) grade = "C";
  else grade = "Keep Going"; // ASD-friendly: no D/F grades

  // Build highlights (ASD-friendly: calm, factual)
  if (stats.interviewsThisWeek > 0) {
    highlights.push(`Landed ${stats.interviewsThisWeek} interview${stats.interviewsThisWeek > 1 ? 's' : ''}.`);
  }
  if (stats.offersThisWeek > 0) {
    highlights.push(`Received ${stats.offersThisWeek} offer${stats.offersThisWeek > 1 ? 's' : ''}.`);
  }
  if (appsMetTarget) {
    highlights.push("Met application goal.");
  } else if (appsRatio >= 0.8) {
    highlights.push("Strong application progress.");
  }
  if (connectionsMetTarget) {
    highlights.push("Met connections goal.");
  }
  if (stats.daysActive >= 5) {
    highlights.push("Active all 5 weekdays.");
  } else if (stats.daysActive >= 4) {
    highlights.push(`Active ${stats.daysActive}/5 weekdays.`);
  }
  if (stats.followupsCompleted > 0) {
    highlights.push(`Sent ${stats.followupsCompleted} follow-up${stats.followupsCompleted > 1 ? 's' : ''}.`);
  }
  if (stats.hasActiveProject) {
    highlights.push("Portfolio project in progress.");
  }

  // Effort summary
  if (appsRatio >= 1.0) effortSummary.push("Applications: Target met");
  else if (appsRatio >= 0.75) effortSummary.push("Applications: Nearly there");
  if (connectionsRatio >= 1.0) effortSummary.push("Connections: Target met");
  if (consistencyRatio >= 0.8) effortSummary.push(`Consistency: ${stats.daysActive}/5 days`);

  // Growth areas (clear, actionable, never shaming)
  if (!appsMetTarget && stats.applicationsTarget > 0) {
    const gap = stats.applicationsTarget - stats.applicationsTotal;
    growthAreas.push(`Applications were ${stats.applicationsTotal}/${stats.applicationsTarget} — ${gap} more next week gets you there.`);
  }
  if (!connectionsMetTarget && stats.outreachTarget > 0) {
    const gap = stats.outreachTarget - stats.outreachTotal;
    growthAreas.push(`Connections were ${stats.outreachTotal}/${stats.outreachTarget} — adding ${Math.min(gap, 15)} next week will help.`);
  }
  if (stats.daysActive < 4) {
    growthAreas.push(`Active on ${stats.daysActive} days — aim for 4+ weekdays next week.`);
  }
  if (!aPlusGateMet && score >= 80) {
    growthAreas.push("For A+: meet both apps and connections targets with 4+ active days.");
  }

  // ASD-friendly encouragement (calm, factual, no hyperbole)
  let encouragement: string;
  if (grade === "A+") {
    encouragement = "You met all your weekday targets. That consistency speaks for itself.";
  } else if (score >= 88) {
    encouragement = "Strong weekday effort. A few small adjustments can get you to A+.";
  } else if (score >= 80) {
    encouragement = "Solid progress this week. Your consistency is building momentum.";
  } else if (score >= 70) {
    encouragement = "Good weekday effort. Small tweaks next week will push you higher.";
  } else if (score >= 60) {
    encouragement = "You showed up and did the work. That matters.";
  } else {
    encouragement = "Some weeks are slower. Fresh start Monday.";
  }
  if (stats.interviewsThisWeek > 0) {
    encouragement += " Landing an interview is a significant milestone.";
  }

  // Generate copy sections
  const whatYouDidWell = generateWhatYouDidWell(stats, appsRatio, connectionsRatio);
  const whatToImprove = generateWhatToImprove(stats, appsRatio, connectionsRatio, aPlusGateMet);
  const nextWeekPlan = generateNextWeekPlan(stats, appsRatio, connectionsRatio);
  const microGuide = generateMicroGuide(stats, appsRatio, connectionsRatio);
  const leversToRaise = generateLeversToRaise(stats, appsRatio, connectionsRatio, aPlusGateMet);
  const endOfReportCloser = generateEndOfReportCloser(stats, score, grade);

  return {
    score,
    grade,
    effortSummary,
    highlights: highlights.slice(0, 5),
    growthAreas: growthAreas.slice(0, 4),
    encouragement,
    whatYouDidWell,
    whatToImprove,
    nextWeekPlan,
    microGuide,
    leversToRaise,
    endOfReportCloser,
  };
}

// Generate "What You Did Well" bullets (max 4, each <= 1 line, deduplicated)
function generateWhatYouDidWell(stats: ScorecardStats, appsRatio: number, connectionsRatio: number): string[] {
  const bullets: string[] = [];
  
  // Interviews/offers first (most impactful)
  if (stats.interviewsThisWeek > 0) {
    bullets.push(`Landed ${stats.interviewsThisWeek} interview${stats.interviewsThisWeek > 1 ? 's' : ''}.`);
  }
  if (stats.offersThisWeek > 0) {
    bullets.push(`Received ${stats.offersThisWeek} offer${stats.offersThisWeek > 1 ? 's' : ''}.`);
  }
  
  // Target progress (pick only the most relevant)
  if (appsRatio >= 1.0) {
    bullets.push(`Hit ${stats.applicationsTotal}/${stats.applicationsTarget} applications.`);
  } else if (appsRatio >= 0.7 && stats.applicationsTotal > 0) {
    bullets.push(`Submitted ${stats.applicationsTotal} applications.`);
  }
  
  if (connectionsRatio >= 1.0 && stats.outreachTotal > 0) {
    bullets.push(`Sent ${stats.outreachTotal}/${stats.outreachTarget} connections.`);
  } else if (connectionsRatio >= 0.5 && stats.outreachTotal > 0) {
    bullets.push(`Sent ${stats.outreachTotal} connections.`);
  }
  
  // Consistency
  if (stats.daysActive >= 5) {
    bullets.push("Active all 5 weekdays.");
  } else if (stats.daysActive >= 4) {
    bullets.push(`Active ${stats.daysActive}/5 weekdays.`);
  }
  
  // Follow-ups
  if (stats.followupsCompleted > 0 && bullets.length < 4) {
    bullets.push(`Sent ${stats.followupsCompleted} follow-up${stats.followupsCompleted > 1 ? 's' : ''}.`);
  }
  
  // Project presence (not progress)
  if (stats.hasActiveProject && stats.activeProjectName && bullets.length < 4) {
    bullets.push(`Working on ${stats.activeProjectName}.`);
  }
  
  // Ensure at least 2 bullets
  if (bullets.length < 2) {
    if (stats.applicationsTotal > 0 && !bullets.some(b => b.includes('application'))) {
      bullets.push(`Submitted ${stats.applicationsTotal} application${stats.applicationsTotal > 1 ? 's' : ''}.`);
    }
    if (bullets.length < 2) {
      bullets.push("Showed up and did the work.");
    }
  }
  
  return bullets.slice(0, 4);
}

// Generate "Levers to Raise Your Score" (explicit point values)
function generateLeversToRaise(stats: ScorecardStats, appsRatio: number, connectionsRatio: number, aPlusGateMet: boolean): LeversToRaise {
  const levers: string[] = [];
  
  // Applications lever
  if (appsRatio < 1.0 && stats.applicationsTarget > 0) {
    const gap = stats.applicationsTarget - stats.applicationsTotal;
    const pointsGain = Math.round((gap / stats.applicationsTarget) * 45);
    levers.push(`+${Math.min(pointsGain, 45)} pts: ${gap} more applications`);
  }
  
  // Connections lever
  if (connectionsRatio < 1.0 && stats.outreachTarget > 0) {
    const gap = stats.outreachTarget - stats.outreachTotal;
    const pointsGain = Math.round((gap / stats.outreachTarget) * 25);
    levers.push(`+${Math.min(pointsGain, 25)} pts: Send ${gap} connections`);
  }
  
  // Consistency lever
  if (stats.daysActive < 4) {
    const daysNeeded = 4 - stats.daysActive;
    const pointsGain = Math.round((daysNeeded / 5) * 20);
    levers.push(`+${pointsGain} pts: ${daysNeeded} more active day${daysNeeded > 1 ? 's' : ''}`);
  }
  
  // A+ requirement
  let aPlusRequirement = "";
  if (!aPlusGateMet) {
    const missing: string[] = [];
    if (stats.applicationsTotal < stats.applicationsTarget) missing.push("apps target");
    if (stats.outreachTotal < stats.outreachTarget) missing.push("connections target");
    if (stats.daysActive < 4) missing.push("4 active days");
    aPlusRequirement = `A+ requires: ${missing.join(" + ")}`;
  } else {
    aPlusRequirement = "A+ gate met.";
  }
  
  return { levers: levers.slice(0, 4), aPlusRequirement };
}

// Generate "What Would Raise Your Score" bullets (forward-looking, cause-effect)
function generateWhatToImprove(stats: ScorecardStats, appsRatio: number, connectionsRatio: number, aPlusGateMet: boolean): string[] {
  const bullets: string[] = [];
  
  // If/then phrasing per Rory spec
  if (appsRatio < 1.0 && stats.applicationsTarget > 0) {
    const gap = stats.applicationsTarget - stats.applicationsTotal;
    bullets.push(`If you add ${gap} apps next week, you meet your target.`);
  }
  
  if (connectionsRatio < 1.0 && stats.outreachTarget > 0) {
    const gap = stats.outreachTarget - stats.outreachTotal;
    bullets.push(`If you send ${Math.min(gap, 15)} connections, you improve interview odds.`);
  }
  
  if (stats.daysActive < 4) {
    const daysNeeded = 4 - stats.daysActive;
    bullets.push(`${daysNeeded} more active day${daysNeeded > 1 ? 's' : ''} would boost consistency.`);
  }
  
  return bullets.slice(0, 3);
}

// Generate next week plan (no Saturday, realistic weekday goals, max 4 steps)
function generateNextWeekPlan(stats: ScorecardStats, appsRatio: number, connectionsRatio: number): NextWeekPlan {
  let focus = "";
  const steps: string[] = [];
  
  // Determine focus based on performance
  if (appsRatio < 0.5) {
    focus = "Build a steady application baseline.";
  } else if (appsRatio < 1.0) {
    focus = "Complete your application target with focused weekday sessions.";
  } else if (connectionsRatio < 0.5) {
    focus = "Add networking momentum while maintaining application pace.";
  } else if (stats.interviewsThisWeek > 0) {
    focus = "Interview prep takes priority.";
  } else {
    focus = "Maintain your strong pace and stay consistent.";
  }
  
  // Generate realistic steps (max 4, no Saturday)
  const dailyApps = Math.ceil(stats.applicationsTarget / 5);
  const connectionsPerSession = Math.ceil(stats.outreachTarget / 3);
  
  steps.push(`Mon-Thu: Apply to ${dailyApps} roles each day.`);
  
  if (connectionsRatio < 1.0 && stats.outreachTarget > 0) {
    steps.push(`Tue/Thu: Send ${connectionsPerSession} connections each.`);
  }
  
  if (stats.hasActiveProject && stats.activeProjectName) {
    steps.push(`Wed: 45 min on ${stats.activeProjectName}.`);
  } else if (stats.hasActiveProject) {
    steps.push("Wed: 45 min on your portfolio project.");
  }
  
  if (stats.interviewsThisWeek > 0) {
    steps.push("Before interviews: Research company + prep 3 questions.");
  }
  
  return { focus, steps: steps.slice(0, 4) };
}

// Generate micro-guide (4 bullets max, one crisp sentence each)
function generateMicroGuide(stats: ScorecardStats, appsRatio: number, connectionsRatio: number): MicroGuide {
  const consistencyRatio = stats.daysActive / 5;
  
  let biggestGap: 'applications' | 'connections' | 'consistency' = 'applications';
  let lowestRatio = appsRatio;
  
  if (connectionsRatio < lowestRatio) {
    biggestGap = 'connections';
    lowestRatio = connectionsRatio;
  }
  if (consistencyRatio < lowestRatio) {
    biggestGap = 'consistency';
  }
  
  if (biggestGap === 'applications') {
    return {
      title: "How to Apply Faster",
      tips: [
        "Batch similar jobs: 5 roles at one company type per session.",
        "Use templates: 3 cover letter versions for different roles.",
        "10 minutes per application max, then move on.",
        "Apply before checking email in the morning.",
      ],
    };
  } else if (biggestGap === 'connections') {
    return {
      title: "How to Send Connections That Work",
      tips: [
        "Start with a specific compliment about their work.",
        "Keep it to 2-3 sentences max.",
        "Ask one clear question: 'Open to a 15-min chat?'",
        "Engage with their posts before connecting.",
      ],
    };
  } else {
    return {
      title: "How to Stay Consistent",
      tips: [
        "Start with the smallest task to get moving.",
        "Set a 25-minute timer for focused sessions.",
        "Minimum viable day: 5 apps + 2 connections.",
        "Log progress immediately to stay motivated.",
      ],
    };
  }
}

// Generate end-of-report closer
function generateEndOfReportCloser(stats: ScorecardStats, score: number, grade: string): string {
  if (grade === "A+" || grade === "A") {
    return "At a glance: You made real progress. Build on it next week.";
  } else if (score >= 70) {
    return "At a glance: Solid effort. Small adjustments compound over time.";
  } else if (score >= 50) {
    return "At a glance: You showed up. That's the foundation.";
  } else {
    return "At a glance: Every week is a fresh start. Monday awaits.";
  }
}

export async function generateScorecardPDF(
  weekStart: string,
  weekEnd: string,
  stats: ScorecardStats,
  scoreResult: ScoreResult,
  dailyBreakdown: DailyBreakdown[]
): Promise<string> {
  const uploadsDir = path.join(process.cwd(), "uploads", "scorecards");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const filename = `scorecard-${currentUserId()}-${weekStart}.pdf`;
  const filepath = path.join(uploadsDir, filename);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "letter",
      margin: 0,
      info: {
        Title: `Weekly Scorecard - ${weekStart}`,
        Author: "Career Tracker",
      },
    });

    const writeStream = fs.createWriteStream(filepath);
    doc.pipe(writeStream);

    // ============ LAYOUT CONSTANTS (Rory Spec) ============
    const W = 612;
    const H = 792;
    const margin = 48;
    const contentWidth = W - (margin * 2);
    const sectionSpacing = 28;
    
    // Color palette - muted, not alarming
    const black = "#000000";
    const bodyText = "#444444";
    const lightText = "#888888";
    const mutedGray = "#AAAAAA"; // For missed targets (not red)
    const panelBg = "#F5F5F5";
    const white = "#ffffff";
    const teal = "#2ecc71";

    // Page background
    doc.rect(0, 0, W, H).fill(white);

    let y = 48;

    // ============ 1. HEADER ============
    doc.font("Helvetica-Bold").fontSize(20).fillColor(black);
    doc.text("WEEKLY SCORECARD", margin, y, { lineBreak: false });
    y += 26;

    doc.font("Helvetica").fontSize(13).fillColor(bodyText);
    doc.text("This report shows your weekday effort, what you did well, and what to focus on next week. It's a guide, not a verdict.", margin, y, { width: contentWidth });
    y += 36;

    // ============ 2. GRADE + SCORE + WHY THIS GRADE (unified block) ============
    const gradeColor = getGradeColor(scoreResult.grade);
    
    doc.font("Helvetica-Bold").fontSize(24).fillColor(gradeColor);
    doc.text(scoreResult.grade === "Keep Going" ? "Keep Going" : scoreResult.grade, margin, y, { lineBreak: false });
    y += 30;
    
    doc.font("Helvetica").fontSize(16).fillColor(bodyText);
    doc.text(`${scoreResult.score} / 100`, margin, y, { lineBreak: false });
    y += 24;
    
    // Point breakdown (explicit cause-and-effect per Rory spec)
    const appsPoints = Math.min(Math.round((stats.applicationsTotal / Math.max(stats.applicationsTarget, 1)) * 45), 45);
    const connPoints = Math.min(Math.round((stats.outreachTotal / Math.max(stats.outreachTarget, 1)) * 25), 25);
    const consPoints = Math.round((stats.daysActive / 5) * 20);
    let bonusPoints = 0;
    if (stats.interviewsThisWeek >= 1) bonusPoints += 5;
    if (stats.offersThisWeek >= 1) bonusPoints += 5;
    if (stats.hasActiveProject) bonusPoints += 2;
    if (stats.hasActiveCert) bonusPoints += 2;
    if (stats.daysActive >= 5) bonusPoints += 2;
    bonusPoints = Math.min(bonusPoints, 10);
    
    doc.font("Helvetica").fontSize(12).fillColor(lightText);
    const breakdown = `Apps ${stats.applicationsTotal}/${stats.applicationsTarget} (${appsPoints}pts) + Connections ${stats.outreachTotal}/${stats.outreachTarget} (${connPoints}pts) + ${stats.daysActive}/5 days (${consPoints}pts) + bonuses (${bonusPoints}pts)`;
    doc.text(breakdown, margin, y, { width: contentWidth });
    y += 20 + sectionSpacing;

    // ============ 3. KEY METRICS STRIP (horizontal row) ============
    const metrics = [
      { label: "Days Active", value: `${stats.daysActive}/5`, met: stats.daysActive >= 4 },
      { label: "Applications", value: String(stats.applicationsTotal), met: stats.applicationsTotal >= stats.applicationsTarget },
      { label: "Connections", value: String(stats.outreachTotal), met: stats.outreachTotal >= stats.outreachTarget },
      { label: "Interviews", value: String(stats.interviewsThisWeek), met: stats.interviewsThisWeek > 0 },
    ];
    
    const metricWidth = contentWidth / 4;
    metrics.forEach((m, i) => {
      const mx = margin + (i * metricWidth);
      
      doc.font("Helvetica").fontSize(11).fillColor(lightText);
      doc.text(m.label, mx, y, { lineBreak: false });
      
      doc.font("Helvetica-Bold").fontSize(14).fillColor(m.met ? black : mutedGray);
      doc.text(m.value, mx, y + 14, { lineBreak: false });
    });
    y += 36 + sectionSpacing;

    // ============ 4. DAILY APPLICATIONS CHART (Mon-Fri) ============
    doc.font("Helvetica-Bold").fontSize(14).fillColor(black);
    doc.text("Daily Applications", margin, y, { lineBreak: false });
    y += 22;
    
    const workDays = dailyBreakdown.slice(0, 5);
    const maxApps = Math.max(...workDays.map(d => d.applications), 20);
    const barWidth = 28;
    const barGap = 16;
    const maxBarHeight = 60;
    
    workDays.forEach((d, i) => {
      const bx = margin + (i * (barWidth + barGap));
      const barHeight = maxApps > 0 ? Math.max((d.applications / maxApps) * maxBarHeight, 4) : 4;
      const barY = y + maxBarHeight - barHeight;
      const hasApps = d.applications > 0;
      
      doc.roundedRect(bx, barY, barWidth, barHeight, 3).fill(hasApps ? teal : panelBg);
      
      doc.font("Helvetica-Bold").fontSize(10).fillColor(hasApps ? black : lightText);
      const countStr = String(d.applications);
      const countW = doc.widthOfString(countStr);
      doc.text(countStr, bx + (barWidth - countW) / 2, barY - 12, { lineBreak: false });
      
      doc.font("Helvetica").fontSize(10).fillColor(lightText);
      const dayW = doc.widthOfString(d.day);
      doc.text(d.day, bx + (barWidth - dayW) / 2, y + maxBarHeight + 4, { lineBreak: false });
    });
    
    y += maxBarHeight + 20 + sectionSpacing;

    // ============ 5. WHAT YOU DID WELL ============
    doc.font("Helvetica-Bold").fontSize(14).fillColor(black);
    doc.text("What You Did Well", margin, y, { lineBreak: false });
    y += 20;
    
    const wellBullets = generateWhatYouDidWellBullets(stats);
    wellBullets.forEach((item) => {
      doc.font("Helvetica").fontSize(12).fillColor(bodyText);
      doc.text(`- ${item}`, margin, y, { width: contentWidth });
      y += 18;
    });
    y += sectionSpacing;

    // ============ 6. WHAT WOULD RAISE YOUR SCORE (forward-looking) ============
    doc.font("Helvetica-Bold").fontSize(14).fillColor(black);
    doc.text("What Would Raise Your Score", margin, y, { lineBreak: false });
    y += 20;
    
    const levers = generateScoreLevers(stats);
    levers.forEach((lever) => {
      doc.font("Helvetica").fontSize(12).fillColor(bodyText);
      doc.text(`- ${lever}`, margin, y, { width: contentWidth });
      y += 18;
    });
    y += sectionSpacing;

    // ============ 7. NEXT WEEK PLAN ============
    doc.font("Helvetica-Bold").fontSize(14).fillColor(black);
    doc.text("Next Week Plan", margin, y, { lineBreak: false });
    y += 20;
    
    const nextWeekSteps = [
      "Mon-Fri: Apply to 20 roles per day (100 total).",
      "Tue/Thu: Send 5 connections each day.",
      "Wed: Spend 30 minutes on your active project.",
      "Before interviews: Review the company and prepare 3 questions.",
    ];
    
    nextWeekSteps.forEach((step) => {
      doc.font("Helvetica").fontSize(12).fillColor(bodyText);
      doc.text(`- ${step}`, margin, y, { width: contentWidth });
      y += 18;
    });
    
    // Low-energy protocol (always visible per Rory spec)
    y += 8;
    doc.font("Helvetica").fontSize(11).fillColor(lightText);
    doc.text("Low-energy day option: 5 applications + 2 connections. Then stop.", margin, y, { width: contentWidth });
    y += 16;
    
    // Streak counter (within Next Week Plan section)
    if (stats.streakLength > 1) {
      doc.font("Helvetica").fontSize(11).fillColor(teal);
      doc.text(`Week ${stats.streakLength} of consistent effort. Keep the streak alive.`, margin, y, { width: contentWidth });
      y += 16;
    }
    
    // Encouragement (within Next Week Plan section)
    doc.font("Helvetica").fontSize(11).fillColor(lightText);
    const encouragement = generateEncouragement(stats, scoreResult.score);
    doc.text(encouragement, margin, y, { width: contentWidth });

    // ============ FOOTER (week dates only, no marketing) ============
    doc.font("Helvetica").fontSize(10).fillColor(lightText);
    const footer = `Week of ${formatDateRangeCompact(weekStart, weekEnd)}`;
    const footerW = doc.widthOfString(footer);
    doc.text(footer, (W - footerW) / 2, H - 40, { lineBreak: false });

    doc.end();

    writeStream.on("finish", () => resolve(`/uploads/scorecards/${filename}`));
    writeStream.on("error", reject);
  });
}

// Generate contextual "What You Did Well" bullets - plain text, no icons
function generateWhatYouDidWellBullets(stats: ScorecardStats): string[] {
  const bullets: string[] = [];
  
  if (stats.daysActive >= 5) {
    bullets.push("You stayed active all 5 weekdays.");
  } else if (stats.daysActive >= 4) {
    bullets.push(`You stayed active ${stats.daysActive} weekdays.`);
  } else if (stats.daysActive >= 3) {
    bullets.push(`You stayed active ${stats.daysActive} weekdays.`);
  }
  
  if (stats.applicationsTotal > 0) {
    bullets.push(`You submitted ${stats.applicationsTotal} applications.`);
  }
  
  if (stats.interviewsThisWeek > 0) {
    bullets.push(`You landed ${stats.interviewsThisWeek} interview${stats.interviewsThisWeek > 1 ? 's' : ''}.`);
  }
  
  if (stats.hasActiveProject) {
    bullets.push("You have a project in progress.");
  }
  
  if (stats.outreachTotal > 0) {
    bullets.push(`You sent ${stats.outreachTotal} connection${stats.outreachTotal > 1 ? 's' : ''}.`);
  }
  
  return bullets.slice(0, 4);
}

// Generate one-sentence encouragement based on performance
function generateEncouragement(stats: ScorecardStats, score: number): string {
  if (stats.daysActive >= 5 && score >= 80) {
    return "Consistent weekday effort is what creates interviews. Keep going.";
  } else if (stats.daysActive >= 4) {
    return "Small actions on weekdays compound over time. Keep going.";
  } else if (score >= 50) {
    return "Every application counts. Keep going.";
  } else {
    return "Fresh start on Monday. Small steps add up over time.";
  }
}

// Generate forward-looking "What Would Raise Your Score" bullets with point values
function generateScoreLevers(stats: ScorecardStats): string[] {
  const levers: string[] = [];
  
  // Calculate current points
  const appsPercent = stats.applicationsTotal / Math.max(stats.applicationsTarget, 1);
  const connPercent = stats.outreachTotal / Math.max(stats.outreachTarget, 1);
  
  // Connections lever (biggest opportunity usually)
  if (connPercent < 1) {
    const connGap = stats.outreachTarget - stats.outreachTotal;
    const potentialPoints = Math.round((1 - connPercent) * 25);
    if (potentialPoints >= 5) {
      levers.push(`Adding ${connGap} connections next week would add ~${potentialPoints} points.`);
    }
  }
  
  // Applications lever
  if (appsPercent < 1) {
    const appsGap = stats.applicationsTarget - stats.applicationsTotal;
    const potentialPoints = Math.round((1 - appsPercent) * 45);
    if (potentialPoints >= 5) {
      levers.push(`${appsGap} more applications next week would add ~${potentialPoints} points.`);
    }
  }
  
  // Consistency lever
  if (stats.daysActive < 5) {
    const daysGap = 5 - stats.daysActive;
    const potentialPoints = Math.round((daysGap / 5) * 20);
    if (potentialPoints >= 4) {
      levers.push(`Being active ${daysGap} more day${daysGap > 1 ? 's' : ''} would add ~${potentialPoints} points.`);
    }
  }
  
  // Project lever
  if (!stats.hasActiveProject) {
    levers.push("Starting a portfolio project would add 2 bonus points.");
  }
  
  // If already doing well, acknowledge it
  if (levers.length === 0) {
    levers.push("You hit your targets. Maintain this consistency next week.");
  }
  
  return levers.slice(0, 2); // Max 2 levers per spec
}

// Compact date range format: "January 12-16, 2026"
function formatDateRangeCompact(start: string, end: string): string {
  const s = new Date(start + "T12:00:00");
  const e = new Date(end + "T12:00:00");
  const month = s.toLocaleDateString("en-US", { month: "long" });
  return `${month} ${s.getDate()}-${e.getDate()}, ${e.getFullYear()}`;
}

function getGradeColor(grade: string): string {
  if (grade === "A+" || grade === "A") return "#16a085";
  if (grade === "A-" || grade === "B+") return "#27ae60";
  if (grade === "B" || grade === "B-") return "#3498db";
  if (grade === "C+") return "#f39c12";
  if (grade === "C") return "#e67e22";
  // "Keep Going" gets a supportive purple, not harsh red
  return "#9b59b6";
}
