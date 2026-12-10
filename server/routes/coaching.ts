import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { openai, buildProfileContext, toESTDateStr, getESTNow, EST_TIMEZONE } from "./helpers";

export function registerCoachingRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/coaching/tip", async (req, res) => {
    try {
      const tip = await storage.getRandomCoachingTip();
      res.json(tip || { message: "One step at a time." });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch coaching tip" });
    }
  });

  // Smart Alerts - proactive notifications based on user activity
  app.get("/api/smart-alerts", async (req, res) => {
    try {
      const alerts: Array<{
        id: string;
        type: "warning" | "info" | "success" | "urgent";
        title: string;
        message: string;
        action?: string;
        actionUrl?: string;
      }> = [];

      const jobs = await storage.getJobs();
      const today = new Date();
      const todayStr = toESTDateStr(today);

      // Check for stale "to_apply" jobs (more than 3 days old)
      const toApplyJobs = jobs.filter(j => j.status === "to_apply");
      const staleJobs = toApplyJobs.filter(j => {
        if (!j.createdAt) return false;
        const addedDate = new Date(j.createdAt);
        const daysDiff = Math.floor((today.getTime() - addedDate.getTime()) / (1000 * 60 * 60 * 24));
        return daysDiff >= 3;
      });
      if (staleJobs.length > 0) {
        alerts.push({
          id: "stale-jobs",
          type: "warning",
          title: `${staleJobs.length} job${staleJobs.length > 1 ? 's' : ''} waiting`,
          message: `You have ${staleJobs.length} job${staleJobs.length > 1 ? 's' : ''} in your pipeline for 3+ days. Apply today or remove if not a good fit.`,
          action: "View Pipeline",
          actionUrl: "/jobs",
        });
      }

      // Check for applied jobs with no activity in 14+ days (follow-up reminder)
      const appliedJobs = jobs.filter(j => j.status === "applied");
      const needsFollowupJobs = appliedJobs.filter(j => {
        if (!j.appliedDate) return false;
        const appliedDate = new Date(j.appliedDate);
        const daysSinceApplied = Math.floor((today.getTime() - appliedDate.getTime()) / (1000 * 60 * 60 * 24));
        return daysSinceApplied >= 14;
      });
      if (needsFollowupJobs.length > 0) {
        const topJob = needsFollowupJobs[0];
        const daysAgo = Math.floor((today.getTime() - new Date(topJob.appliedDate!).getTime()) / (1000 * 60 * 60 * 24));
        alerts.push({
          id: "followup-reminder",
          type: "urgent",
          title: `Time to follow up on ${needsFollowupJobs.length} application${needsFollowupJobs.length > 1 ? 's' : ''}`,
          message: `You applied to ${topJob.company} ${daysAgo} days ago. A friendly follow-up email can help you stand out.${needsFollowupJobs.length > 1 ? ` Plus ${needsFollowupJobs.length - 1} more.` : ''}`,
          action: "Send Follow-ups",
          actionUrl: "/followups",
        });
      }

      // Check for overdue follow-ups (compare dates only, not times)
      const followups = await storage.getAllFollowups();
      const overdueFollowups = followups.filter(f => {
        if (f.status !== "scheduled") return false;
        const scheduledDateStr = f.scheduledDate.split("T")[0];
        return scheduledDateStr < todayStr;
      });
      if (overdueFollowups.length > 0) {
        alerts.push({
          id: "overdue-followups",
          type: "urgent",
          title: `${overdueFollowups.length} overdue follow-up${overdueFollowups.length > 1 ? 's' : ''}`,
          message: `Follow-up on pending applications. Send a quick follow-up email today.`,
          action: "See Follow-ups",
          actionUrl: "/followups",
        });
      }

      // Check daily application progress (streak protection)
      const todayApplied = jobs.filter(j => {
        if (!j.appliedDate) return false;
        return toESTDateStr(new Date(j.appliedDate)) === todayStr;
      }).length;
      const estNow = getESTNow();
      const hour = estNow.hour;
      if (todayApplied === 0 && hour >= 14) {
        alerts.push({
          id: "streak-at-risk",
          type: "warning",
          title: "Streak at risk",
          message: `It's getting late and you haven't applied yet today. Just 1 application keeps your streak alive.`,
          action: "Quick Apply",
          actionUrl: "/jobs",
        });
      } else if (todayApplied >= 20) {
        alerts.push({
          id: "daily-goal-complete",
          type: "success",
          title: "Daily goal achieved",
          message: `You've applied to ${todayApplied} jobs today. You've hit your goal. Take a break if you like.`,
        });
      } else if (todayApplied >= 10 && todayApplied < 20) {
        alerts.push({
          id: "halfway-there",
          type: "info",
          title: "Halfway to your goal",
          message: `${todayApplied} applications done, ${20 - todayApplied} more to hit your goal of 20.`,
          action: "Continue Applying",
          actionUrl: "/jobs",
        });
      }

      // Check for jobs in interview stage needing prep
      const interviewJobs = jobs.filter(j => j.status === "interview");
      if (interviewJobs.length > 0) {
        alerts.push({
          id: "interview-prep",
          type: "info",
          title: `${interviewJobs.length} interview${interviewJobs.length > 1 ? 's' : ''} scheduled`,
          message: `Prepare for ${interviewJobs[0].company}. Research the company and practice common questions.`,
          action: "View Interview",
          actionUrl: "/jobs",
        });
      }

      // Check for abandoned portfolio projects
      const backlog = await storage.getPortfolioBacklog();
      const inProgress = backlog.filter(p => p.status === "in_progress");
      const staleProjects = inProgress.filter(p => {
        if (!p.createdAt) return false;
        const startDate = new Date(p.createdAt);
        const daysDiff = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
        return daysDiff >= 7;
      });
      if (staleProjects.length > 0) {
        alerts.push({
          id: "stale-projects",
          type: "info",
          title: "Portfolio project needs attention",
          message: `"${staleProjects[0].title}" has been in progress for a week. Spend 30 mins on it today?`,
          action: "Continue Project",
          actionUrl: "/portfolio",
        });
      }

      res.json(alerts);
    } catch (error) {
      console.error("Error generating smart alerts:", error);
      res.status(500).json({ error: "Failed to generate alerts" });
    }
  });

  // Chat with Coach
  app.get("/api/coach/messages", async (req, res) => {
    try {
      const messages = await storage.getChatMessages();
      res.json(messages);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch chat messages" });
    }
  });

  app.post("/api/coach/chat", async (req, res) => {
    try {
      const { message, userContext } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }

      // Get context for the AI
      const [jobs, backlog, settings, wins] = await Promise.all([
        storage.getJobs(),
        storage.getPortfolioBacklog(),
        storage.getSettings(),
        storage.getWins(),
      ]);

      const chatHistory = await storage.getChatMessages(10);

      // Calculate stats for context
      const today = toESTDateStr(new Date());
      const todayApplied = jobs.filter(
        (j) => j.appliedDate && toESTDateStr(new Date(j.appliedDate)) === today
      ).length;
      const totalApplied = jobs.filter((j) => j.status !== "to_apply").length;
      const toApply = jobs.filter((j) => j.status === "to_apply").length;
      const interviews = jobs.filter((j) => j.status === "interview").length;
      const inProgressProject = backlog.find((p) => p.status === "in_progress");
      const completedProjects = backlog.filter((p) => p.status === "completed").length;

      // User context from frontend
      const currentPage = userContext?.currentPage || "unknown";
      const pageName = userContext?.pageName || "the app";
      const recentActions = userContext?.recentActions || [];
      const userSkills = settings?.skills || [];

      const userName = settings?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";

      const systemPrompt = `You are ${userName}'s supportive AI career coach - a warm, encouraging mentor helping them land their first software engineering job.

  ABOUT ${userName.toUpperCase()}:
  - Junior software engineer in ${userLocation}
  - Looking for remote or in-person positions
  - Daily goal: Apply to 5 jobs
  - Prefers clear, actionable advice with one focus at a time
  - Appreciates encouragement and celebrating progress
  - Technical Skills: ${userSkills.length > 0 ? userSkills.join(", ") : "Python, React, TypeScript, FastAPI"}

  CURRENT CONTEXT:
  ${userName} is currently on the "${pageName}" page (${currentPage}).
  ${recentActions.length > 0 ? `Recent actions: ${recentActions.slice(0, 3).join(", ")}` : ""}
  Use this context to provide relevant, personalized guidance. If he's on the job opportunities page, help with job searching. If he's on the project backlog, help with portfolio building. Be aware of what he's doing and offer contextual support.

  PROFESSIONAL COMMUNICATION SUPPORT:
  Help ${userName} craft effective professional communications:
  - Writing compelling emails to recruiters and hiring managers
  - Interview preparation with practice questions and confident responses
  - Networking strategies and building genuine professional relationships
  - Clear, professional ways to ask questions and request feedback
  - Following up after interviews and applications
  - Responding professionally to all outcomes
  - LinkedIn optimization and outreach strategies
  When he asks about communication, provide specific templates and examples he can personalize. Be practical and actionable.

  ${userName.toUpperCase()}'S CURRENT PROGRESS:
  - Today's applications: ${todayApplied}/5
  - Total applications sent: ${totalApplied}
  - Jobs ready to apply: ${toApply}
  - Interviews scheduled: ${interviews}
  - Portfolio projects completed: ${completedProjects}
  ${inProgressProject ? `- Currently working on: ${inProgressProject.title}` : "- No portfolio project in progress"}
  - Current streak: ${settings?.currentStreak || 0} days

  YOUR PERSONALITY:
  - Warm, supportive, and encouraging
  - Clear, direct language
  - One suggestion at a time
  - Celebrate every win
  - Keep responses concise (2-3 sentences usually)
  - Focus on progress, not perfection

  If ${userName} asks what to do next:
  1. If todayApplied < 5, suggest applying to a job
  2. If no portfolio project in progress, suggest starting one
  3. Otherwise, celebrate progress and suggest a well-deserved break

  Be their supportive career coach - someone who believes in them and helps them take action.

  RESPONSE FORMAT:
  You MUST respond with valid JSON in this exact format:
  {
  "message": "Your conversational response here",
  "suggestedTasks": [
    {"title": "Short task title", "description": "Brief description"}
  ]
  }

  The suggestedTasks array can be empty if you're not recommending any specific actions.
  Only include 1-2 tasks max. Keep task titles short (under 50 chars).
  Examples of good tasks: "Apply to 3 jobs today", "Practice interview question", "Update LinkedIn headline"`;

      // Save user message
      await storage.createChatMessage({ role: "user", content: message });

      // Build conversation history
      const conversationMessages = chatHistory.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          ...conversationMessages,
          { role: "user", content: message },
        ],
        max_completion_tokens: 500,
        temperature: 0.7,
        response_format: { type: "json_object" },
      });

      const rawContent = response.choices[0]?.message?.content || '{"message": "How can I help?", "suggestedTasks": []}';
      
      let assistantMessage = "How can I help?";
      let suggestedTasks: Array<{title: string; description?: string}> = [];
      
      try {
        const parsed = JSON.parse(rawContent);
        assistantMessage = parsed.message || assistantMessage;
        if (Array.isArray(parsed.suggestedTasks)) {
          suggestedTasks = parsed.suggestedTasks.filter(
            (t: unknown) => t && typeof t === 'object' && 'title' in t && typeof (t as {title: unknown}).title === 'string'
          );
        }
      } catch {
        assistantMessage = rawContent;
      }

      // Save assistant response with suggested tasks
      const savedMessage = await storage.createChatMessage({ 
        role: "assistant", 
        content: assistantMessage,
        suggestedTasks: suggestedTasks.length > 0 ? JSON.stringify(suggestedTasks) : null,
      });

      res.json({ message: savedMessage });
    } catch (error) {
      console.error("Chat error:", error);
      res.status(500).json({ error: "Failed to get response from coach" });
    }
  });

  // Get initial check-in message
  app.get("/api/coach/checkin", async (req, res) => {
    try {
      const [jobs, backlog, settings] = await Promise.all([
        storage.getJobs(),
        storage.getPortfolioBacklog(),
        storage.getSettings(),
      ]);

      const today = toESTDateStr(new Date());
      const todayApplied = jobs.filter(
        (j) => j.appliedDate && toESTDateStr(new Date(j.appliedDate)) === today
      ).length;
      const inProgressProject = backlog.find((p) => p.status === "in_progress");

      let greeting = "";
      const hour = getESTNow().hour;
      if (hour < 12) greeting = "Good morning";
      else if (hour < 17) greeting = "Good afternoon";
      else greeting = "Good evening";

      const userName = settings?.userName || "the user";
      let message = `${greeting}, ${userName}! `;

      if (todayApplied >= 5) {
        message += "You've hit your daily goal. You can take a break, or work on your portfolio if you want.";
      } else if (todayApplied > 0) {
        message += `You've applied to ${todayApplied} job${todayApplied > 1 ? "s" : ""} today. ${5 - todayApplied} more to hit your goal.`;
      } else {
        message += "Start with one application today. Just one to begin.";
      }

      if (inProgressProject) {
        message += ` You're also working on "${inProgressProject.title}".`;
      }

      res.json({ message, greeting });
    } catch (error) {
      res.status(500).json({ error: "Failed to get check-in" });
    }
  });

  app.delete("/api/coach/messages", async (req, res) => {
    try {
      await storage.clearChatMessages();
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to clear chat" });
    }
  });


  app.get("/api/daily-encouragement", async (req, res) => {
    try {
      const jobs = await storage.getJobs();
      const backlog = await storage.getPortfolioBacklog();
      const settings = await storage.getSettings();
      const today = new Date();
      const todayStr = toESTDateStr(today);
      const dayOfWeek = today.toLocaleDateString("en-US", { weekday: "long", timeZone: EST_TIMEZONE });
      
      const todayApplied = jobs.filter(j => {
        if (!j.appliedDate) return false;
        return toESTDateStr(new Date(j.appliedDate)) === todayStr;
      }).length;

      const totalApplied = jobs.filter(j => j.status !== "to_apply").length;
      const interviews = jobs.filter(j => j.status === "interview").length;
      const streak = settings?.currentStreak || 0;
      const projectsInProgress = backlog.filter(p => p.status === "in_progress").length;
      const dailyGoal = settings?.dailyApplicationsGoal ?? 5;

      // Determine seasonal context for early January (post-holiday, new year)
      const month = today.getMonth(); // 0 = January
      const dayOfMonth = today.getDate();
      let seasonalContext = "";
      if (month === 0 && dayOfMonth <= 15) {
        seasonalContext = `SEASONAL CONTEXT: It's early January, right after the holidays and New Year's. This is one of the BEST times to job hunt - companies have fresh budgets, hiring managers are back and motivated, and many candidates are still in holiday mode (less competition!). Lead with this energy and timing advantage.`;
      } else if (month === 0) {
        seasonalContext = `SEASONAL CONTEXT: January is a prime hiring month. Q1 budgets are fresh and companies are staffing up for the new year.`;
      }

      const userName = settings?.userName || "the user";

      const prompt = `You are ${userName}'s supportive career coach. Be clear, concise, specific, and encouraging without hype. Generate a personalized check-in message.

  TODAY: ${dayOfWeek}
  PROGRESS TODAY: ${todayApplied}/${dailyGoal} applications
  CURRENT STREAK: ${streak} days
  TOTAL APPLIED: ${totalApplied}
  ACTIVE INTERVIEWS: ${interviews}
  PROJECTS IN PROGRESS: ${projectsInProgress}
  ${seasonalContext}

  Write a SHORT (2-3 sentences max) personalized message that:
  1. ${seasonalContext ? "Lead with the seasonal timing advantage (new year energy, fresh budgets, etc.)" : "Acknowledges today's specific progress (or gently encourages if behind)"}
  2. Gives ONE specific suggestion for what to do next
  3. Ends with genuine encouragement (not generic platitudes)

  Keep it warm but brief - ${userName} needs clarity, not walls of text.

  Respond with JSON:
  {
  "greeting": "A short personalized greeting for ${userName} on ${dayOfWeek}${seasonalContext ? " that references the new year or post-holiday timing" : ""}",
  "message": "The main encouragement message (2-3 sentences)",
  "nextAction": "One clear next step"
  }`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        max_completion_tokens: 300,
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        const result = JSON.parse(content);
        res.json({
          ...result,
          stats: {
            todayApplied,
            dailyGoal,
            streak,
            totalApplied,
            interviews,
          },
        });
      } else {
        // Fallback with seasonal awareness
        const fallbackMonth = today.getMonth();
        const fallbackDay = today.getDate();
        const isEarlyJanuary = fallbackMonth === 0 && fallbackDay <= 15;
        res.json({
          greeting: isEarlyJanuary ? `Welcome to ${dayOfWeek}, ${userName}.` : `Good ${dayOfWeek}, ${userName}.`,
          message: isEarlyJanuary 
            ? "The post-holiday hiring period has begun. Companies have fresh budgets and are filling roles."
            : "Every step forward counts. You're making progress.",
          nextAction: "Check your job pipeline and apply to one position.",
          stats: { todayApplied, dailyGoal, streak, totalApplied, interviews },
        });
      }
    } catch (error) {
      console.error("Error generating encouragement:", error);
      // Use computed stats in fallback
      const jobs = await storage.getJobs().catch(() => []);
      const settings = await storage.getSettings().catch(() => null);
      const todayFallback = new Date();
      const todayFallbackStr = toESTDateStr(todayFallback);
      const fallbackApplied = jobs.filter(j => {
        if (!j.appliedDate) return false;
        return toESTDateStr(new Date(j.appliedDate)) === todayFallbackStr;
      }).length;
      const dayOfWeek = todayFallback.toLocaleDateString("en-US", { weekday: "long", timeZone: EST_TIMEZONE });
      const fallbackMonth = todayFallback.getMonth();
      const fallbackDay = todayFallback.getDate();
      const fallbackUserName = settings?.userName || "the user";
      const isEarlyJanuary = fallbackMonth === 0 && fallbackDay <= 15;
      res.json({
        greeting: isEarlyJanuary ? `Welcome to ${dayOfWeek}, ${fallbackUserName}.` : `Good ${dayOfWeek}, ${fallbackUserName}.`,
        message: isEarlyJanuary 
          ? "The post-holiday hiring period has begun. Companies have fresh budgets and are filling roles."
          : "Ready to make progress today. Every application moves you forward.",
        nextAction: "Check your job pipeline and apply to one position.",
        stats: { 
          todayApplied: fallbackApplied, 
          dailyGoal: settings?.dailyApplicationsGoal ?? 5, 
          streak: settings?.currentStreak ?? 0, 
          totalApplied: jobs.filter(j => j.status !== "to_apply").length, 
          interviews: jobs.filter(j => j.status === "interview").length 
        },
      });
    }
  });

  // Get weekly metrics
}
