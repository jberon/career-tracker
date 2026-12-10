import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import * as fs from "fs";
import * as path from "path";
import { openai, buildProfileContext, toESTDateStr, getWeekStartStr, getWeekEndStr, getESTDayOfWeek, getESTDayName, addDaysToDateStr, getESTNow } from "./helpers";
import { calculateScore, generateScorecardPDF, type ScorecardStats, type DailyBreakdown, type ApplicationInsight } from "../scorecard";

export function registerWeeklyRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/weekly/metrics", async (req, res) => {
    try {
      const weekStart = req.query.weekStart as string;
      const jobs = await storage.getJobs();
      const wins = await storage.getWins();
      const backlog = await storage.getPortfolioBacklog();

      // Calculate metrics for the week (Mon-Fri) using EST dates
      const weekStartEst = weekStart || getWeekStartStr(new Date());
      const weekEndEst = addDaysToDateStr(weekStartEst, 5);

      const weekJobs = jobs.filter((j) => {
        if (!j.appliedDate) return false;
        const estDate = toESTDateStr(new Date(j.appliedDate));
        return estDate >= weekStartEst && estDate < weekEndEst;
      });

      const weekWins = wins.filter((w) => {
        const estDate = toESTDateStr(new Date(w.date));
        return estDate >= weekStartEst && estDate < weekEndEst;
      });

      const interviewJobs = jobs.filter((j) => j.status === "interview");
      const projectsInProgress = backlog.filter((p) => p.status === "in_progress");

      res.json({
        weekStart: weekStartEst,
        applicationsThisWeek: weekJobs.length,
        totalApplications: jobs.filter((j) => j.status !== "to_apply").length,
        activeInterviews: interviewJobs.length,
        projectsInProgress: projectsInProgress.length,
        winsThisWeek: weekWins.length,
        pipelineBreakdown: {
          toApply: jobs.filter((j) => j.status === "to_apply").length,
          applied: jobs.filter((j) => j.status === "applied").length,
          interview: interviewJobs.length,
          offer: jobs.filter((j) => j.status === "offer").length,
          rejected: jobs.filter((j) => j.status === "rejected").length,
        },
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch weekly metrics" });
    }
  });

  // Get daily breakdown for a week (Mon-Fri)
  app.get("/api/weekly/daily-breakdown", async (req, res) => {
    try {
      const weekStart = req.query.weekStart as string;
      const jobs = await storage.getJobs();
      const connectionSuggestions = await storage.getAllConnectionSuggestions();

      // Calculate week boundaries using EST
      const weekStartStr = weekStart || getWeekStartStr(new Date());
      
      const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
      const dailyData: Array<{
        day: string;
        date: string;
        applications: number;
        outreach: number;
      }> = [];

      for (let i = 0; i < 5; i++) {
        const dayStr = addDaysToDateStr(weekStartStr, i);

        // Count applications for this day using EST date comparison
        const dayApplications = jobs.filter((j) => {
          if (!j.appliedDate) return false;
          return toESTDateStr(new Date(j.appliedDate)) === dayStr;
        }).length;

        // Count outreach completed for this day using EST
        const dayOutreach = connectionSuggestions.filter((c) => {
          if (!c.contactedDate || c.status !== "completed") return false;
          return toESTDateStr(new Date(c.contactedDate)) === dayStr;
        }).length;

        dailyData.push({
          day: dayNames[i],
          date: dayStr,
          applications: dayApplications,
          outreach: dayOutreach,
        });
      }

      // Calculate totals
      const totalApplications = dailyData.reduce((sum, d) => sum + d.applications, 0);
      const totalOutreach = dailyData.reduce((sum, d) => sum + d.outreach, 0);
      const daysActive = dailyData.filter((d) => d.applications > 0 || d.outreach > 0).length;

      res.json({
        weekStart: weekStartStr,
        dailyData,
        totals: {
          applications: totalApplications,
          outreach: totalOutreach,
          daysActive,
        },
      });
    } catch (error) {
      console.error("Failed to fetch daily breakdown:", error);
      res.status(500).json({ error: "Failed to fetch daily breakdown" });
    }
  });

  // Get or create weekly review
  app.get("/api/weekly/review", async (req, res) => {
    try {
      const weekStart = (req.query.weekStart as string) || getWeekStartStr(new Date());
      let review = await storage.getWeeklyReview(weekStart);

      if (!review) {
        // Create a new review with current metrics (Mon-Fri work week) using EST dates
        const jobs = await storage.getJobs();
        const backlog = await storage.getPortfolioBacklog();
        const weekEndStr = addDaysToDateStr(weekStart, 5);

        const weekApplications = jobs.filter((j) => {
          if (!j.appliedDate) return false;
          const estDate = toESTDateStr(new Date(j.appliedDate));
          return estDate >= weekStart && estDate < weekEndStr;
        }).length;

        review = await storage.createWeeklyReview({
          weekStart,
          applicationsActual: weekApplications,
          interviewsScheduled: jobs.filter((j) => j.status === "interview").length,
          projectsWorkedOn: backlog.filter((p) => p.status === "in_progress").length,
        });
      }

      res.json(review);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch weekly review" });
    }
  });

  // Update weekly review
  app.patch("/api/weekly/review/:id", async (req, res) => {
    try {
      const review = await storage.updateWeeklyReview(parseInt(req.params.id), req.body);
      if (!review) {
        return res.status(404).json({ error: "Weekly review not found" });
      }
      res.json(review);
    } catch (error) {
      res.status(500).json({ error: "Failed to update weekly review" });
    }
  });

  // Generate AI suggestions for the week
  app.post("/api/weekly/generate-plan", async (req, res) => {
    try {
      const jobs = await storage.getJobs();
      const wins = await storage.getWins();
      const backlog = await storage.getPortfolioBacklog();
      const tasks = await storage.getTasks();
      const settings = await storage.getSettings();

      const userName = settings?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";
      const targetRole = settings?.targetRole || "an entry-level role";

      const systemPrompt = `You are ${userName}'s career coach helping them land a software engineering job. The tech job market is tough right now, so we need to be strategic and persistent.

  GOAL: Land a ${targetRole} role
  MARKET REALITY: Competitive market - need high volume applications + quality networking

  CURRENT STATUS:
  - Total jobs in pipeline: ${jobs.length}
  - Applied: ${jobs.filter((j) => j.status === "applied").length}
  - Interviewing: ${jobs.filter((j) => j.status === "interview").length}
  - Portfolio projects in progress: ${backlog.filter((p) => p.status === "in_progress").length}
  - Current streak: ${settings?.currentStreak || 0} days
  - Pending tasks: ${tasks.filter((t) => !t.completed).length}

  RECENT WINS: ${wins.slice(0, 5).map((w) => w.title).join(", ") || "None yet"}

  Based on this, generate a weekly action plan that:
  1. Acknowledges progress while maintaining urgency
  2. Identifies 3 focus areas for the week (prioritize applications and networking)
  3. Suggests specific, achievable daily goals that maximize chances
  4. Emphasizes consistency - every day counts
  5. Keeps a sustainable but determined pace (5 apps/day, active networking)

  Respond with JSON:
  {
  "weeklyHighlight": "One sentence celebrating recent progress",
  "focusAreas": ["Focus 1", "Focus 2", "Focus 3"],
  "dailyGoals": {
    "applications": 5,
    "portfolioMinutes": 30,
    "networkingActions": 2
  },
  "motivationalNote": "Short encouraging message for the week"
  }`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Generate my weekly plan." },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from AI");
      }

      const plan = JSON.parse(content);

      // Save the plan to the weekly review
      const weekStart = req.body.weekStart || toESTDateStr(new Date());
      const reviews = await storage.getWeeklyReviews();
      const existingReview = reviews.find((r) => r.weekStart === weekStart);
      
      if (existingReview) {
        await storage.updateWeeklyReview(existingReview.id, { plan });
      } else {
        await storage.createWeeklyReview({
          weekStart,
          plan,
          applicationsActual: 0,
          interviewsScheduled: 0,
          projectsWorkedOn: 0,
        });
      }

      res.json(plan);
    } catch (error) {
      console.error("Error generating weekly plan:", error);
      res.status(500).json({ error: "Failed to generate weekly plan" });
    }
  });

  // ============== WEEKLY SCORECARD ==============

  // Get all scorecards
  app.get("/api/weekly-scorecard/list", async (req, res) => {
    try {
      const scorecards = await storage.getWeeklyScorecards();
      res.json(scorecards);
    } catch (error) {
      console.error("Error fetching scorecards:", error);
      res.status(500).json({ error: "Failed to fetch scorecards" });
    }
  });

  // Get specific scorecard
  app.get("/api/weekly-scorecard/:id", async (req, res) => {
    try {
      const scorecard = await storage.getWeeklyScorecard(parseInt(req.params.id));
      if (!scorecard) {
        return res.status(404).json({ error: "Scorecard not found" });
      }
      res.json(scorecard);
    } catch (error) {
      console.error("Error fetching scorecard:", error);
      res.status(500).json({ error: "Failed to fetch scorecard" });
    }
  });

  // Generate scorecard for a specific week
  app.post("/api/weekly-scorecard/generate", async (req, res) => {
    try {
      const { weekStart, weekEnd, force } = req.body;
      
      if (!weekStart || !weekEnd) {
        return res.status(400).json({ error: "weekStart and weekEnd are required" });
      }

      // Check if scorecard already exists for this week
      const existing = await storage.getWeeklyScorecardByWeek(weekStart);
      if (existing && !force) {
        return res.json(existing);
      }
      
      // If forcing regeneration, delete the existing scorecard first
      if (existing && force) {
        await storage.deleteWeeklyScorecard(existing.id);
      }

      // Calculate dates - use Saturday 00:00 as exclusive end to include all Friday
      const startDate = new Date(weekStart + "T00:00:00");
      const endDateExclusive = new Date(weekEnd + "T00:00:00");
      endDateExclusive.setDate(endDateExclusive.getDate() + 1); // Saturday 00:00 exclusive

      // Gather stats for the week
      const jobs = await storage.getJobs();
      const allFollowups = await storage.getAllFollowups();
      const backlog = await storage.getPortfolioBacklog();
      const certifications = await storage.getCertifications();
      const connections = await storage.getAllConnectionSuggestions();
      const settings = await storage.getSettings();

      // Applications this week (Mon inclusive to Sat exclusive)
      const appsThisWeek = jobs.filter((j) => {
        if (!j.appliedDate) return false;
        const applied = new Date(j.appliedDate);
        return applied >= startDate && applied < endDateExclusive;
      });

      // Interviews this week (jobs that applied this week and are now in interview status)
      const interviewsThisWeek = jobs.filter((j) => {
        if (j.status !== "interview") return false;
        const dateToCheck = j.appliedDate ? new Date(j.appliedDate) : new Date(j.createdAt);
        return dateToCheck >= startDate && dateToCheck < endDateExclusive;
      });

      // Offers this week (jobs that applied this week and received offers)
      const offersThisWeek = jobs.filter((j) => {
        if (j.status !== "offer") return false;
        const dateToCheck = j.appliedDate ? new Date(j.appliedDate) : new Date(j.createdAt);
        return dateToCheck >= startDate && dateToCheck < endDateExclusive;
      });

      // Outreach/Connections completed this week
      const outreachThisWeek = connections.filter((c) => {
        if (c.status !== "contacted" && c.status !== "completed") return false;
        if (!c.contactedDate) return false;
        const completed = new Date(c.contactedDate);
        return completed >= startDate && completed < endDateExclusive;
      });

      // Follow-ups completed this week
      const followupsCompleted = allFollowups.filter((f) => {
        if (f.status !== "completed") return false;
        const updated = new Date(f.scheduledDate);
        return updated >= startDate && updated < endDateExclusive;
      });

      // Calculate days active (days with any application or outreach) using EST
      const activeDays = new Set<string>();
      appsThisWeek.forEach((j) => {
        if (j.appliedDate) {
          activeDays.add(toESTDateStr(new Date(j.appliedDate)));
        }
      });
      outreachThisWeek.forEach((c) => {
        if (c.contactedDate) activeDays.add(toESTDateStr(new Date(c.contactedDate)));
      });

      // Build daily breakdown for Mon-Fri work week only using EST dates
      const dayNamesMap = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const dailyBreakdown: DailyBreakdown[] = [];
      const startDateStr = toESTDateStr(startDate);
      const endDateStr = toESTDateStr(endDateExclusive);
      let currentDateStr = startDateStr;
      while (currentDateStr < endDateStr) {
        const dayOfWeek = getESTDayOfWeek(currentDateStr);
        // Skip weekends (0 = Sunday, 6 = Saturday)
        if (dayOfWeek !== 0 && dayOfWeek !== 6) {
          const appsOnDay = appsThisWeek.filter((j) => {
            if (!j.appliedDate) return false;
            return toESTDateStr(new Date(j.appliedDate)) === currentDateStr;
          }).length;
          const outreachOnDay = outreachThisWeek.filter((c) => 
            c.contactedDate && toESTDateStr(new Date(c.contactedDate)) === currentDateStr
          ).length;
          
          dailyBreakdown.push({
            day: dayNamesMap[dayOfWeek],
            date: currentDateStr,
            applications: appsOnDay,
            outreach: outreachOnDay,
            projectMinutes: 0,
          });
        }
        currentDateStr = addDaysToDateStr(currentDateStr, 1);
      }

      // Targets from settings (5 work days Mon-Fri)
      const dailyGoal = settings?.dailyApplicationsGoal || 5;
      const appsTarget = dailyGoal * 5; // Mon-Fri work week
      const networkingGoal = settings?.dailyNetworkingActions || 3;
      const outreachTarget = networkingGoal * 5; // Mon-Fri work week

      // Determine active project and cert (presence-only, no progress tracking)
      const activeProject = backlog.find(p => p.status === 'in_progress');
      const activeCert = certifications.find(c => c.status === 'in_progress');

      const stats: ScorecardStats = {
        applicationsTotal: appsThisWeek.length,
        applicationsTarget: appsTarget,
        outreachTotal: outreachThisWeek.length,
        outreachTarget: outreachTarget,
        interviewsThisWeek: interviewsThisWeek.length,
        offersThisWeek: offersThisWeek.length,
        followupsCompleted: followupsCompleted.length,
        daysActive: activeDays.size,
        streakLength: settings?.currentStreak || 0,
        // Presence-only tracking (no progress %)
        hasActiveProject: !!activeProject,
        activeProjectName: activeProject?.title,
        hasActiveCert: !!activeCert,
        activeCertName: activeCert?.name,
      };

      // Calculate score and grade
      const scoreResult = calculateScore(stats);

      // Generate AI insights for application patterns
      let insights: ApplicationInsight | undefined;
      if (appsThisWeek.length > 0) {
        try {
          const jobTitles = appsThisWeek.map(j => j.title).filter(Boolean);
          const companies = appsThisWeek.map(j => j.company).filter(Boolean);
          const skills = settings?.skills || [];
          
          // Analyze patterns
          const titleCounts: Record<string, number> = {};
          jobTitles.forEach(t => {
            const normalized = t.toLowerCase().replace(/\s+/g, ' ').trim();
            titleCounts[normalized] = (titleCounts[normalized] || 0) + 1;
          });
          const topRoles = Object.entries(titleCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([role]) => role.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '));

          // Determine company types
          const companyTypes: string[] = [];
          const techKeywords = ['tech', 'software', 'digital', 'ai', 'data', 'cloud', 'cyber'];
          const startupKeywords = ['startup', 'seed', 'series'];
          const enterpriseKeywords = ['bank', 'insurance', 'health', 'consulting'];
          
          companies.forEach(c => {
            const lower = c.toLowerCase();
            if (techKeywords.some(k => lower.includes(k))) companyTypes.push('tech');
            if (startupKeywords.some(k => lower.includes(k))) companyTypes.push('startup');
            if (enterpriseKeywords.some(k => lower.includes(k))) companyTypes.push('enterprise');
          });

          // Generate pattern summary with AI
          let patternSummary = '';
          if (appsThisWeek.length >= 5) {
            try {
              const aiResponse = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "system",
                    content: "You are a calm, factual career coach. Write 1-2 clear sentences summarizing job application patterns. Be specific and effort-focused. No exclamation points. No hyperbole like 'amazing', 'incredible', 'unstoppable'. Keep it under 50 words."
                  },
                  {
                    role: "user",
                    content: `The user applied to ${appsThisWeek.length} jobs this week. Top roles: ${topRoles.join(', ')}. Companies include: ${companies.slice(0, 5).join(', ')}. Their skills: ${skills.slice(0, 5).join(', ')}. Summarize the pattern and what's working.`
                  }
                ],
                max_tokens: 100,
                temperature: 0.7
              });
              patternSummary = aiResponse.choices[0]?.message?.content?.trim() || '';
            } catch (aiErr) {
              console.error("AI pattern summary failed:", aiErr);
              patternSummary = `You applied to ${appsThisWeek.length} positions focusing on ${topRoles[0] || 'software engineering'} roles.`;
            }
          } else {
            patternSummary = `You submitted ${appsThisWeek.length} applications this week.`;
          }

          // LinkedIn search tips based on settings and patterns
          const linkedInSearchTips: string[] = [];
          const searchLocation = settings?.preferredLocations?.[0] || "Remote";
          if (settings?.targetRole) {
            linkedInSearchTips.push(`Search: "${settings.targetRole}" + ${searchLocation} OR Remote`);
          }
          if (topRoles.length > 0 && topRoles[0] !== settings?.targetRole) {
            linkedInSearchTips.push(`Try: "${topRoles[0]}" - this role appears frequently in your applications.`);
          }
          if (skills.length > 0) {
            const topSkill = skills[0];
            linkedInSearchTips.push(`Filter by "${topSkill}" to find skill-matched roles`);
          }
          linkedInSearchTips.push(`Connect with 3 recruiters posting ${settings?.targetRole || 'Junior Developer'} jobs`);

          insights = {
            topRoles,
            topCompanyTypes: Array.from(new Set(companyTypes)).slice(0, 3),
            patternSummary,
            linkedInSearchTips
          };
        } catch (insightErr) {
          console.error("Failed to generate insights:", insightErr);
        }
      }

      // Get focus project (in_progress or most recently active)
      // Fetch prior week for comparison
      const priorWeekStartStr = addDaysToDateStr(weekStart, -7);
      const priorScorecard = await storage.getWeeklyScorecardByWeek(priorWeekStartStr);

      // Generate PDF with all data
      let pdfPath: string | null = null;
      try {
        pdfPath = await generateScorecardPDF(
          weekStart, 
          weekEnd, 
          stats, 
          scoreResult, 
          dailyBreakdown
        );
      } catch (pdfError) {
        console.error("Failed to generate PDF:", pdfError);
        // Continue without PDF
      }

      // Save to database
      const scorecard = await storage.createWeeklyScorecard({
        weekStart,
        weekEnd,
        grade: scoreResult.grade,
        score: scoreResult.score,
        stats,
        dailyBreakdown,
        highlights: scoreResult.highlights,
        growthAreas: scoreResult.growthAreas,
        encouragement: scoreResult.encouragement,
        pdfPath,
      });

      res.json(scorecard);
    } catch (error) {
      console.error("Error generating scorecard:", error);
      res.status(500).json({ error: "Failed to generate scorecard" });
    }
  });

  // Scorecard PDFs are served by the owner-checked /uploads handler in files.ts

  // ============== SMART JOB DISCOVERY ==============

}
