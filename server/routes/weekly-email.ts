import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { Resend } from "resend";
import { currentUserEmail } from "../auth";
import { openai, buildProfileContext, toESTDateStr, getWeekStartStr, getWeekEndStr, getESTDayOfWeek, getESTDayName, addDaysToDateStr, getESTNow } from "./helpers";
import { calculateScore, generateScorecardPDF, type ScorecardStats, type DailyBreakdown, type ApplicationInsight } from "../scorecard";

export function registerWeeklyEmailRoutes(app: Express, storage: DatabaseStorage) {
  app.post("/api/send-weekly-summary", async (req, res) => {
    try {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Email service not configured" });
      }

      const settings = await storage.getSettings();
      
      // The report goes to the signed-in user's own account email
      const accountEmail = await currentUserEmail(req);
      if (!accountEmail) {
        return res.status(401).json({ error: "Please sign in" });
      }
      const toEmails = [accountEmail];

      const resend = new Resend(apiKey);
      
      // Gather comprehensive weekly data
      const jobs = await storage.getJobs();
      const backlog = await storage.getPortfolioBacklog();
      const wins = await storage.getWins();
      const connections = await storage.getAllConnectionSuggestions();
      const tasks = await storage.getTasks();
      
      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
      
      // This week's metrics
      const weeklyApplied = jobs.filter(
        (j) => j.appliedDate && new Date(j.appliedDate) >= weekAgo
      ).length;
      
      // Last week's metrics for comparison
      const lastWeekApplied = jobs.filter(
        (j) => j.appliedDate && new Date(j.appliedDate) >= twoWeeksAgo && new Date(j.appliedDate) < weekAgo
      ).length;
      
      const interviewCount = jobs.filter((j) => j.status === "interview").length;
      const offerCount = jobs.filter((j) => j.status === "offer").length;
      const rejectedCount = jobs.filter((j) => j.status === "rejected").length;
      const projectsInProgress = backlog.filter((p) => p.status === "in_progress").length;
      const projectsCompleted = backlog.filter(
        (p) => p.status === "completed" && p.completedAt && new Date(p.completedAt) >= weekAgo
      ).length;
      
      const totalApplied = jobs.filter((j) => j.status !== "to_apply").length;
      const currentStreak = settings?.currentStreak || 0;
      const dailyGoal = settings?.dailyApplicationsGoal || 5;
      
      // Connection metrics - weekly (filter by contactedDate or createdAt)
      const weeklyConnectionsContacted = connections.filter((c) => 
        c.status === "contacted" && c.contactedDate && new Date(c.contactedDate) >= weekAgo
      ).length;
      const weeklyConnectionsReplied = connections.filter((c) => 
        c.status === "replied" && c.contactedDate && new Date(c.contactedDate) >= weekAgo
      ).length;
      const totalConnectionsContacted = connections.filter((c) => c.status === "contacted").length;
      const totalConnectionsReplied = connections.filter((c) => c.status === "replied").length;
      
      // Tasks metrics - all tasks are daily/rotating, count as weekly activity
      const tasksCompletedThisWeek = tasks.filter((t) => t.completed).length;
      const activeTasks = tasks.filter((t) => !t.completed).length;
      
      // Calculate application rate vs goal (5 work days Mon-Fri)
      const weeklyGoal = dailyGoal * 5;
      const goalProgress = Math.round((weeklyApplied / weeklyGoal) * 100);
      
      // Calculate week-over-week change
      const weeklyChange = weeklyApplied - lastWeekApplied;
      const changeDirection = weeklyChange >= 0 ? "up" : "down";

      // Pipeline breakdown
      const toApplyCount = jobs.filter((j) => j.status === "to_apply").length;
      const appliedCount = jobs.filter((j) => j.status === "applied").length;
      
      // Get all followups and interviews for daily breakdown
      const allFollowups = await storage.getAllFollowups();
      const allInterviews = await storage.getAllInterviews();
      
      // Daily breakdown - last 7 days with comprehensive activity tracking
      const dailyBreakdown: Array<{
        date: Date;
        dayName: string;
        applications: number;
        connections: number;
        followups: number;
        portfolioWork: number;
        interviews: number;
        companies: string[];
        activities: string[];
      }> = [];
      
      const todayESTStr = toESTDateStr(now);
      for (let i = 6; i >= 0; i--) {
        const dayDateStr = addDaysToDateStr(todayESTStr, -i);
        
        // Applications submitted that day (comparing EST dates)
        const dayApplications = jobs.filter((j) => {
          if (!j.appliedDate) return false;
          return toESTDateStr(new Date(j.appliedDate)) === dayDateStr;
        });
        
        // Connections/outreach made that day
        const dayConnections = connections.filter((c) => {
          if (!c.contactedDate) return false;
          return toESTDateStr(new Date(c.contactedDate)) === dayDateStr;
        });
        
        // Follow-ups completed that day
        const dayFollowups = allFollowups.filter((f) => {
          if (!f.completedAt) return false;
          return toESTDateStr(new Date(f.completedAt)) === dayDateStr;
        });
        
        // Portfolio projects started or worked on that day
        const dayPortfolio = backlog.filter((p) => {
          if (p.status === 'in_progress' && p.lastActivityAt) {
            return toESTDateStr(new Date(p.lastActivityAt)) === dayDateStr;
          }
          if (p.status === 'completed' && p.completedAt) {
            return toESTDateStr(new Date(p.completedAt)) === dayDateStr;
          }
          return false;
        });
        
        // Interviews scheduled for that day
        const dayInterviews = allInterviews.filter((i) => {
          if (!i.scheduledAt) return false;
          return toESTDateStr(new Date(i.scheduledAt)) === dayDateStr;
        });
        
        // Build activity summary for the day
        const activities: string[] = [];
        if (dayApplications.length > 0) {
          activities.push(`${dayApplications.length} app${dayApplications.length > 1 ? 's' : ''}`);
        }
        if (dayConnections.length > 0) {
          activities.push(`${dayConnections.length} outreach`);
        }
        if (dayFollowups.length > 0) {
          activities.push(`${dayFollowups.length} follow-up${dayFollowups.length > 1 ? 's' : ''}`);
        }
        if (dayPortfolio.length > 0) {
          activities.push(`${dayPortfolio.length} project${dayPortfolio.length > 1 ? 's' : ''}`);
        }
        if (dayInterviews.length > 0) {
          activities.push(`${dayInterviews.length} interview${dayInterviews.length > 1 ? 's' : ''}`);
        }
        
        dailyBreakdown.push({
          date: new Date(dayDateStr + 'T12:00:00Z'),
          dayName: getESTDayName(dayDateStr),
          applications: dayApplications.length,
          connections: dayConnections.length,
          followups: dayFollowups.length,
          portfolioWork: dayPortfolio.length,
          interviews: dayInterviews.length,
          companies: dayApplications.slice(0, 3).map((j) => j.company).filter(Boolean) as string[],
          activities
        });
      }
      
      // Calculate days active from dailyBreakdown
      const daysActiveCount = dailyBreakdown.filter(d => 
        d.applications > 0 || d.connections > 0 || d.followups > 0 || d.portfolioWork > 0 || d.interviews > 0
      ).length;
      
      // Calculate follow-ups completed this week
      const followupsCompletedCount = dailyBreakdown.reduce((sum, d) => sum + d.followups, 0);
      
      // Generate or fetch weekly scorecard with actual metrics
      const weekStart = getWeekStartStr(now);
      const weekEnd = getWeekEndStr(now);
      let weeklyScorecard = await storage.getWeeklyScorecardByWeek(weekStart);
      
      if (!weeklyScorecard) {
        // Generate scorecard with REAL metrics from this email calculation
        const scorecardStats: ScorecardStats = {
          applicationsTotal: weeklyApplied,
          applicationsTarget: weeklyGoal,
          outreachTotal: weeklyConnectionsContacted,
          outreachTarget: (settings?.dailyNetworkingActions || 5) * 5,
          interviewsThisWeek: interviewCount,
          offersThisWeek: offerCount,
          followupsCompleted: followupsCompletedCount,
          daysActive: daysActiveCount,
          streakLength: currentStreak,
          hasActiveProject: projectsInProgress > 0,
          activeProjectName: undefined, // Could be populated if needed
          hasActiveCert: false,
          activeCertName: undefined,
        };

        const scoreResult = calculateScore(scorecardStats);
        
        weeklyScorecard = await storage.createWeeklyScorecard({
          weekStart,
          weekEnd,
          grade: scoreResult.grade,
          score: scoreResult.score,
          stats: scorecardStats,
          highlights: scoreResult.highlights,
          growthAreas: scoreResult.growthAreas,
          encouragement: scoreResult.encouragement,
          pdfPath: null, // PDF generation can be done separately
        });
      }
      
      // Generate AI summary and recommendations for mentors
      const userName = settings?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";
      const targetRole = settings?.targetRole || "an entry-level role";

      const aiPrompt = `You are writing a weekly progress report for ${userName} and the people supporting their job search. ${userName} is a ${targetRole.toLowerCase()} candidate looking in ${userLocation}. Use calm, specific, strengths-based language.

  Here are ${userName}'s metrics for this week:
  - Applications submitted this week: ${weeklyApplied} (goal: ${weeklyGoal}, last week: ${lastWeekApplied})
  - Active interviews: ${interviewCount}
  - Offers received: ${offerCount}
  - Rejections: ${rejectedCount}
  - Portfolio projects in progress: ${projectsInProgress}
  - Projects completed this week: ${projectsCompleted}
  - Current streak: ${currentStreak} days
  - LinkedIn connections contacted this week: ${weeklyConnectionsContacted} (${totalConnectionsContacted} total)
  - Connection replies this week: ${weeklyConnectionsReplied} (${totalConnectionsReplied} total)
  - Current tasks completed: ${tasksCompletedThisWeek} active tasks marked done
  - Active tasks remaining: ${activeTasks}
  - Total applications to date: ${totalApplied}

  Write a JSON response with these exact fields (written FOR MENTORS monitoring ${userName}, not for ${userName} directly):
  {
  "weekSummary": "A 2-3 sentence objective summary of ${userName}'s progress this week for their mentors. Be specific about what they accomplished.",
  "highlights": ["3-4 specific positive observations about their progress that mentors should celebrate with them"],
  "areasForImprovement": ["2-3 areas where ${userName} could use extra support or encouragement"],
  "mentorActions": ["2-3 specific things mentors could do to help ${userName} this week - like sharing job leads, reviewing their resume, doing a mock interview, or giving encouragement"],
  "weeklyFocus": "One specific area where mentor support would be most valuable",
  "motivationalNote": "A brief note of encouragement for the mentors - remind them their support matters"
  }

  Write from the perspective of informing mentors about ${userName}'s progress, not addressing ${userName} directly.`;

      let aiInsights = {
        weekSummary: `${userName} submitted ${weeklyApplied} applications this week, ${weeklyChange >= 0 ? 'an improvement' : 'a slight decrease'} from last week. ${interviewCount > 0 ? `They have ${interviewCount} active interview${interviewCount !== 1 ? 's' : ''} in the pipeline.` : 'No interviews yet, but consistent effort pays off.'}`,
        highlights: [
          `${weeklyApplied} applications submitted this week`,
          `${currentStreak} day activity streak maintained`,
          `${projectsInProgress + projectsCompleted} portfolio projects active`
        ],
        areasForImprovement: [
          "Consistency with daily application goal of 20",
          "Following up on applications after 7 days",
          "Dedicating time to portfolio projects"
        ],
        mentorActions: [
          `Send ${userName} an encouraging message about their progress`,
          "Share any job leads from your network",
          "Offer to review their resume or do a practice interview"
        ],
        weeklyFocus: `Help ${userName} maintain momentum with consistent daily applications`,
        motivationalNote: `Your support makes a real difference in ${userName}'s job search. Every bit of encouragement helps.`
      };

      try {
        const aiResponse = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: "You are a supportive job search coach. Always respond with valid JSON only." },
            { role: "user", content: aiPrompt }
          ],
          temperature: 0.7,
        });
        
        const content = aiResponse.choices[0].message.content;
        if (content) {
          const parsed = JSON.parse(content.replace(/```json\n?|\n?```/g, ''));
          aiInsights = { ...aiInsights, ...parsed };
        }
      } catch (aiError) {
        console.error("AI insights generation failed, using defaults:", aiError);
      }

      // Generate SVG charts
      const createBarChart = (values: number[], labels: string[], title: string) => {
        const maxVal = Math.max(...values, 1);
        const barWidth = 60;
        const barGap = 20;
        const chartHeight = 150;
        const chartWidth = (barWidth + barGap) * values.length;
        const topPadding = 30;
        
        const bars = values.map((val, i) => {
          const barHeight = (val / maxVal) * 80;
          const x = i * (barWidth + barGap) + 10;
          const y = chartHeight - barHeight - 35;
          return `
            <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="#3b82f6" rx="4"/>
            <text x="${x + barWidth/2}" y="${y - 8}" text-anchor="middle" font-size="14" fill="#1f2937" font-weight="bold">${val}</text>
            <text x="${x + barWidth/2}" y="${chartHeight - 10}" text-anchor="middle" font-size="11" fill="#6b7280">${labels[i]}</text>
          `;
        }).join('');
        
        return `<svg width="${chartWidth + 20}" height="${chartHeight}" xmlns="http://www.w3.org/2000/svg" style="background: white; border-radius: 8px;">
          ${bars}
        </svg>`;
      };

      const createProgressBar = (current: number, goal: number, label: string) => {
        const percentage = Math.min((current / goal) * 100, 100);
        const color = percentage >= 100 ? '#22c55e' : percentage >= 50 ? '#3b82f6' : '#f59e0b';
        return `
          <div style="margin: 10px 0;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
              <span style="font-size: 14px; color: #374151;">${label}</span>
              <span style="font-size: 14px; font-weight: bold; color: ${color};">${current}/${goal} (${Math.round(percentage)}%)</span>
            </div>
            <div style="background: #e5e7eb; border-radius: 9999px; height: 12px; overflow: hidden;">
              <div style="background: ${color}; width: ${percentage}%; height: 100%; border-radius: 9999px;"></div>
            </div>
          </div>
        `;
      };

      // Create pipeline chart
      const pipelineChart = createBarChart(
        [toApplyCount, appliedCount, interviewCount, offerCount],
        ['To Apply', 'Applied', 'Interview', 'Offer'],
        'Pipeline'
      );

      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
          <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            
            <!-- Header -->
            <div style="background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
              <p style="color: rgba(255,255,255,0.8); margin: 0 0 5px 0; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Mentor Progress Report</p>
              <h1 style="color: white; margin: 0; font-size: 28px;">${userName}'s Weekly Update</h1>
              <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">Week ending ${now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
            </div>
            
            <!-- AI Summary -->
            <div style="background: white; padding: 25px; border-left: 4px solid #3b82f6;">
              <h2 style="color: #1f2937; margin: 0 0 15px 0; font-size: 18px;">This Week's Summary</h2>
              <p style="color: #4b5563; line-height: 1.6; margin: 0; font-size: 15px;">${aiInsights.weekSummary}</p>
            </div>
            
            <!-- Key Metrics Grid -->
            <div style="background: white; padding: 25px;">
              <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 18px;">Key Metrics</h2>
              
              <!-- 2x2 Grid for mobile compatibility -->
              <table style="width: 100%; border-collapse: separate; border-spacing: 8px;">
                <tr>
                  <td style="padding: 12px 8px; text-align: center; background: #eff6ff; border-radius: 8px; width: 50%;">
                    <div style="font-size: 28px; font-weight: bold; color: #3b82f6;">${weeklyApplied}</div>
                    <div style="font-size: 11px; color: #6b7280; margin-top: 4px;">Applications<br/>This Week</div>
                  </td>
                  <td style="padding: 12px 8px; text-align: center; background: ${interviewCount > 0 ? '#dcfce7' : '#f3f4f6'}; border-radius: 8px; width: 50%;">
                    <div style="font-size: 28px; font-weight: bold; color: ${interviewCount > 0 ? '#22c55e' : '#6b7280'};">${interviewCount}</div>
                    <div style="font-size: 11px; color: #6b7280; margin-top: 4px;">Active<br/>Interviews</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 8px; text-align: center; background: #fef3c7; border-radius: 8px; width: 50%;">
                    <div style="font-size: 28px; font-weight: bold; color: #f59e0b;">${currentStreak}</div>
                    <div style="font-size: 11px; color: #6b7280; margin-top: 4px;">Day<br/>Streak</div>
                  </td>
                  <td style="padding: 12px 8px; text-align: center; background: #f3e8ff; border-radius: 8px; width: 50%;">
                    <div style="font-size: 28px; font-weight: bold; color: #9333ea;">${totalApplied}</div>
                    <div style="font-size: 11px; color: #6b7280; margin-top: 4px;">Total<br/>Applied</div>
                  </td>
                </tr>
              </table>
              
              <!-- Week over Week -->
              <div style="margin-top: 20px; padding: 15px; background: ${weeklyChange >= 0 ? '#dcfce7' : '#fef2f2'}; border-radius: 8px; text-align: center;">
                <span style="font-size: 14px; color: ${weeklyChange >= 0 ? '#166534' : '#991b1b'};">
                  ${weeklyChange >= 0 ? '+' : ''}${weeklyChange} applications compared to last week
                  ${weeklyChange >= 0 ? ' - solid effort.' : ' - room to grow.'}
                </span>
              </div>
            </div>
            
            <!-- Weekly Scorecard Grade -->
            <div style="background: linear-gradient(135deg, ${weeklyScorecard?.grade.startsWith('A') ? '#22c55e' : weeklyScorecard?.grade.startsWith('B') ? '#3b82f6' : weeklyScorecard?.grade.startsWith('C') ? '#f59e0b' : '#9333ea'} 0%, ${weeklyScorecard?.grade.startsWith('A') ? '#16a34a' : weeklyScorecard?.grade.startsWith('B') ? '#1d4ed8' : weeklyScorecard?.grade.startsWith('C') ? '#d97706' : '#7c3aed'} 100%); padding: 25px; text-align: center;">
              <p style="color: rgba(255,255,255,0.9); margin: 0 0 10px 0; font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">Weekly Effort Grade</p>
              <div style="display: inline-block; width: 80px; height: 80px; background: rgba(255,255,255,0.2); border-radius: 50%; line-height: 80px; margin-bottom: 15px;">
                <span style="font-size: 36px; font-weight: bold; color: white;">${weeklyScorecard?.grade || 'N/A'}</span>
              </div>
              <p style="color: rgba(255,255,255,0.9); margin: 0; font-size: 16px;">
                Score: ${weeklyScorecard?.score || 0}/100
              </p>
              ${weeklyScorecard?.encouragement ? `
                <p style="color: rgba(255,255,255,0.85); margin: 15px 0 0 0; font-size: 13px; font-style: italic;">
                  "${weeklyScorecard.encouragement}"
                </p>
              ` : ''}
            </div>
            
            <!-- Progress Bars -->
            <div style="background: white; padding: 25px; border-top: 1px solid #e5e7eb;">
              <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 18px;">Weekly Goals Progress</h2>
              ${createProgressBar(weeklyApplied, weeklyGoal, 'Applications Goal')}
              ${createProgressBar(weeklyConnectionsContacted, (settings?.dailyNetworkingActions || 5) * 5, 'Networking This Week')}
              ${createProgressBar(projectsInProgress, 1, 'Portfolio Projects')}
            </div>
            
            <!-- Pipeline Chart -->
            <div style="background: white; padding: 25px; border-top: 1px solid #e5e7eb;">
              <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 18px;">Job Pipeline Overview</h2>
              <div style="text-align: center;">
                ${pipelineChart}
              </div>
            </div>
            
            <!-- Daily Breakdown -->
            <div style="background: white; padding: 25px; border-top: 1px solid #e5e7eb;">
              <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 18px;">Daily Activity Breakdown</h2>
              <table style="width: 100%; border-collapse: collapse;">
                <thead>
                  <tr style="border-bottom: 2px solid #e5e7eb;">
                    <th style="padding: 8px 4px; text-align: left; font-size: 10px; color: #6b7280; font-weight: 600;">DAY</th>
                    <th style="padding: 8px 3px; text-align: center; font-size: 10px; color: #6b7280; font-weight: 600;">APPS</th>
                    <th style="padding: 8px 3px; text-align: center; font-size: 10px; color: #6b7280; font-weight: 600;">OUTREACH</th>
                    <th style="padding: 8px 3px; text-align: center; font-size: 10px; color: #6b7280; font-weight: 600;">FOLLOW-UPS</th>
                    <th style="padding: 8px 3px; text-align: center; font-size: 10px; color: #6b7280; font-weight: 600;">PROJECTS</th>
                    <th style="padding: 8px 3px; text-align: center; font-size: 10px; color: #6b7280; font-weight: 600;">INTERVIEWS</th>
                    <th style="padding: 8px 4px; text-align: left; font-size: 10px; color: #6b7280; font-weight: 600;">SUMMARY</th>
                  </tr>
                </thead>
                <tbody>
                  ${dailyBreakdown.map((day, idx) => {
                    const isToday = idx === dailyBreakdown.length - 1;
                    const totalActivity = day.applications + day.connections + day.followups + day.portfolioWork + day.interviews;
                    const hasActivity = totalActivity > 0;
                    const bgColor = isToday ? '#eff6ff' : (hasActivity ? '#f9fafb' : 'white');
                    const appColor = day.applications >= dailyGoal ? '#22c55e' : (day.applications > 0 ? '#3b82f6' : '#d1d5db');
                    const connColor = day.connections > 0 ? '#8b5cf6' : '#d1d5db';
                    const followupColor = day.followups > 0 ? '#f59e0b' : '#d1d5db';
                    const projectColor = day.portfolioWork > 0 ? '#10b981' : '#d1d5db';
                    const interviewColor = day.interviews > 0 ? '#ec4899' : '#d1d5db';
                    
                    const activitySummary = day.activities.length > 0 
                      ? day.activities.join(', ') 
                      : '<span style="color: #d1d5db; font-style: italic;">No activity</span>';
                    
                    return `
                      <tr style="background: ${bgColor}; border-bottom: 1px solid #f3f4f6;">
                        <td style="padding: 8px 4px; font-size: 11px; color: #374151; font-weight: ${isToday ? '600' : '400'}; white-space: nowrap;">
                          ${day.dayName}${isToday ? ' <span style="color: #3b82f6;">(Today)</span>' : ''}
                        </td>
                        <td style="padding: 8px 3px; text-align: center;">
                          <span style="display: inline-block; min-width: 22px; padding: 2px 5px; background: ${day.applications > 0 ? (day.applications >= dailyGoal ? '#dcfce7' : '#dbeafe') : '#f9fafb'}; color: ${appColor}; border-radius: 10px; font-size: 11px; font-weight: 600;">
                            ${day.applications}
                          </span>
                        </td>
                        <td style="padding: 8px 3px; text-align: center;">
                          <span style="display: inline-block; min-width: 22px; padding: 2px 5px; background: ${day.connections > 0 ? '#f3e8ff' : '#f9fafb'}; color: ${connColor}; border-radius: 10px; font-size: 11px; font-weight: 600;">
                            ${day.connections}
                          </span>
                        </td>
                        <td style="padding: 8px 3px; text-align: center;">
                          <span style="display: inline-block; min-width: 22px; padding: 2px 5px; background: ${day.followups > 0 ? '#fef3c7' : '#f9fafb'}; color: ${followupColor}; border-radius: 10px; font-size: 11px; font-weight: 600;">
                            ${day.followups}
                          </span>
                        </td>
                        <td style="padding: 8px 3px; text-align: center;">
                          <span style="display: inline-block; min-width: 22px; padding: 2px 5px; background: ${day.portfolioWork > 0 ? '#d1fae5' : '#f9fafb'}; color: ${projectColor}; border-radius: 10px; font-size: 11px; font-weight: 600;">
                            ${day.portfolioWork}
                          </span>
                        </td>
                        <td style="padding: 8px 3px; text-align: center;">
                          <span style="display: inline-block; min-width: 22px; padding: 2px 5px; background: ${day.interviews > 0 ? '#fce7f3' : '#f9fafb'}; color: ${interviewColor}; border-radius: 10px; font-size: 11px; font-weight: 600;">
                            ${day.interviews}
                          </span>
                        </td>
                        <td style="padding: 8px 4px; font-size: 10px; color: #6b7280;">
                          ${activitySummary}
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
              
              <!-- Weekly Totals -->
              <div style="margin-top: 20px; padding: 15px; background: #f0f9ff; border-radius: 8px;">
                <div style="font-size: 13px; font-weight: 600; color: #1e40af; margin-bottom: 10px;">Weekly Totals</div>
                <table style="width: 100%;">
                  <tr>
                    <td style="padding: 5px 0; font-size: 12px; color: #374151;">Applications:</td>
                    <td style="padding: 5px 0; font-size: 12px; font-weight: 600; color: #3b82f6;">${dailyBreakdown.reduce((sum, d) => sum + d.applications, 0)} / ${weeklyGoal} goal</td>
                    <td style="padding: 5px 0; font-size: 12px; color: #374151;">Outreach:</td>
                    <td style="padding: 5px 0; font-size: 12px; font-weight: 600; color: #8b5cf6;">${dailyBreakdown.reduce((sum, d) => sum + d.connections, 0)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; font-size: 12px; color: #374151;">Follow-ups:</td>
                    <td style="padding: 5px 0; font-size: 12px; font-weight: 600; color: #f59e0b;">${dailyBreakdown.reduce((sum, d) => sum + d.followups, 0)}</td>
                    <td style="padding: 5px 0; font-size: 12px; color: #374151;">Project Work:</td>
                    <td style="padding: 5px 0; font-size: 12px; font-weight: 600; color: #10b981;">${dailyBreakdown.reduce((sum, d) => sum + d.portfolioWork, 0)} sessions</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; font-size: 12px; color: #374151;">Interviews:</td>
                    <td style="padding: 5px 0; font-size: 12px; font-weight: 600; color: #ec4899;">${dailyBreakdown.reduce((sum, d) => sum + d.interviews, 0)}</td>
                    <td colspan="2"></td>
                  </tr>
                </table>
              </div>
              
              <div style="margin-top: 15px; padding: 12px; background: #f9fafb; border-radius: 8px; text-align: center;">
                <span style="font-size: 12px; color: #6b7280;">
                  Active days: <strong style="color: #3b82f6;">${dailyBreakdown.filter(d => d.applications > 0 || d.connections > 0 || d.followups > 0 || d.portfolioWork > 0 || d.interviews > 0).length}/7</strong> | 
                  Days meeting app goal: <strong style="color: #22c55e;">${dailyBreakdown.filter(d => d.applications >= dailyGoal).length}/7</strong>
                </span>
              </div>
            </div>
            
            <!-- Highlights -->
            <div style="background: #ecfdf5; padding: 25px; border-left: 4px solid #22c55e;">
              <h2 style="color: #166534; margin: 0 0 15px 0; font-size: 18px;">This Week's Highlights</h2>
              <ul style="color: #166534; margin: 0; padding-left: 20px; line-height: 1.8;">
                ${aiInsights.highlights.map((h: string) => `<li>${h}</li>`).join('')}
              </ul>
            </div>
            
            <!-- Areas for Improvement -->
            <div style="background: #fffbeb; padding: 25px; border-left: 4px solid #f59e0b;">
              <h2 style="color: #92400e; margin: 0 0 15px 0; font-size: 18px;">Where ${userName} Needs Support</h2>
              <ul style="color: #92400e; margin: 0; padding-left: 20px; line-height: 1.8;">
                ${aiInsights.areasForImprovement.map((a: string) => `<li>${a}</li>`).join('')}
              </ul>
            </div>
            
            <!-- How You Can Help -->
            <div style="background: #f0fdf4; padding: 25px; border-left: 4px solid #22c55e;">
              <h2 style="color: #166534; margin: 0 0 15px 0; font-size: 18px;">How You Can Help This Week</h2>
              <ul style="color: #166534; margin: 0; padding-left: 20px; line-height: 1.8;">
                ${(aiInsights.mentorActions || aiInsights.areasForImprovement).map((a: string) => `<li>${a}</li>`).join('')}
              </ul>
            </div>
            
            <!-- Weekly Focus -->
            <div style="background: #eff6ff; padding: 25px; text-align: center;">
              <h2 style="color: #1e40af; margin: 0 0 10px 0; font-size: 16px;">Priority Area for Mentor Support</h2>
              <p style="color: #1e40af; margin: 0; font-size: 18px; font-weight: bold;">${aiInsights.weeklyFocus}</p>
            </div>
            
            <!-- Motivational Note -->
            <div style="background: linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%); padding: 25px; border-radius: 0 0 12px 12px; text-align: center;">
              <p style="color: white; margin: 0; font-size: 16px; font-style: italic;">"${aiInsights.motivationalNote}"</p>
              <p style="color: rgba(255,255,255,0.8); margin: 15px 0 0 0; font-size: 12px;">- Career Tracker AI</p>
            </div>
            
            <!-- Footer -->
            <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
              <p style="margin: 0;">This mentor progress report is from Career Tracker.</p>
              <p style="margin: 5px 0 0 0;">${userName}'s goal: Land a ${targetRole.toLowerCase()} role</p>
            </div>
            
          </div>
        </body>
        </html>
      `;

      const { error } = await resend.emails.send({
        from: "Career Tracker <onboarding@resend.dev>",
        to: toEmails,
        subject: `[Mentor Update] ${userName}'s Progress - ${weeklyApplied} apps, ${interviewCount} interviews - ${now.toLocaleDateString()}`,
        html: emailHtml,
      });

      if (error) {
        console.error("Email send error:", error);
        return res.status(500).json({ 
          error: `Email failed: ${error.message || 'Unknown error'}`,
          details: error
        });
      }

      res.json({ success: true, message: `Weekly summary sent to ${toEmails.join(', ')}` });
    } catch (error: any) {
      console.error("Error sending weekly summary:", error);
      res.status(500).json({ 
        error: error.message || "Failed to send weekly summary",
        details: error.toString()
      });
    }
  });

  // Get weekly summary preview (for testing)
  app.get("/api/weekly-summary-preview", async (req, res) => {
    try {
      const jobs = await storage.getJobs();
      const backlog = await storage.getPortfolioBacklog();
      const wins = await storage.getWins();
      const settings = await storage.getSettings();
      
      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      
      const weeklyApplied = jobs.filter(
        (j) => j.appliedDate && new Date(j.appliedDate) >= weekAgo
      ).length;
      
      const interviewCount = jobs.filter((j) => j.status === "interview").length;
      const projectsInProgress = backlog.filter((p) => p.status === "in_progress").length;
      const projectsCompleted = backlog.filter(
        (p) => p.status === "completed" && p.completedAt && new Date(p.completedAt) >= weekAgo
      ).length;
      
      const totalApplied = jobs.filter((j) => j.status !== "to_apply").length;
      
      res.json({
        weekEnding: now.toLocaleDateString(),
        weeklyApplied,
        interviewCount,
        projectsInProgress,
        projectsCompleted,
        totalApplied,
        currentStreak: settings?.currentStreak || 0,
        totalWins: wins.length,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get weekly summary" });
    }
  });

  // Certifications
}
