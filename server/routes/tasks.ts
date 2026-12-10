import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { openai } from "./helpers";
import { insertDailyTaskSchema, insertWinSchema } from "@shared/schema";

export function registerTasksRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/tasks", async (req, res) => {
    try {
      const tasks = await storage.getTasks();
      res.json(tasks);
    } catch (error) {
      console.error("Failed to fetch tasks:", error);
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  app.post("/api/tasks", async (req, res) => {
    try {
      const data = insertDailyTaskSchema.parse(req.body);
      const task = await storage.createTask(data);
      res.status(201).json(task);
    } catch (error) {
      res.status(400).json({ error: "Invalid task data" });
    }
  });

  app.patch("/api/tasks/:id", async (req, res) => {
    try {
      const taskId = parseInt(req.params.id);
      const currentTask = await storage.getTask(taskId);
      const wasCompleted = currentTask?.completed;
      
      const { id: _id, createdAt: _createdAt, ...taskUpdateData } = req.body;
      const task = await storage.updateTask(taskId, taskUpdateData);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }

      // Award points when task is completed
      if (req.body.completed === true && !wasCompleted) {
        await storage.addPoints(5, "task_completed", `Completed: ${task.title}`);
      }

      res.json(task);
    } catch (error) {
      res.status(500).json({ error: "Failed to update task" });
    }
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    try {
      await storage.deleteTask(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete task" });
    }
  });

  // Snooze a task until a specific date
  app.post("/api/tasks/:id/snooze", async (req, res) => {
    try {
      const { until } = req.body;
      if (!until) {
        return res.status(400).json({ error: "Missing 'until' date" });
      }
      const task = await storage.snoozeTask(parseInt(req.params.id), until);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      res.status(500).json({ error: "Failed to snooze task" });
    }
  });

  // Archive old completed tasks and unsnooze expired tasks (maintenance endpoint)
  app.post("/api/tasks/maintenance", async (req, res) => {
    try {
      const archived = await storage.archiveOldCompletedTasks();
      const unsnoozed = await storage.unsnoozeExpiredTasks();
      res.json({ archived, unsnoozed });
    } catch (error) {
      res.status(500).json({ error: "Failed to run task maintenance" });
    }
  });

  // AI Task Recommendations
  app.get("/api/tasks/recommendations", async (req, res) => {
    try {
      const jobs = await storage.getJobs();
      const tasks = await storage.getTasks();
      const backlog = await storage.getPortfolioBacklog();
      const settings = await storage.getSettings();

      const incompleteTasks = tasks.filter((t) => !t.completed).map((t) => t.title);
      const activeInterviews = jobs.filter((j) => j.status === "interview");
      const toApplyJobs = jobs.filter((j) => j.status === "to_apply");
      const inProgressProjects = backlog.filter((p) => p.status === "in_progress");

      const hasLinkedIn = settings?.linkedinProfileUrl && settings.linkedinProfileUrl.length > 10;
      const hasGitHub = settings?.githubUrl && settings.githubUrl.length > 10;
      const hasWebsite = settings?.websiteUrl && settings.websiteUrl.length > 10;

      const userName = (settings as any)?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";

      const prompt = `You are a job search coach helping ${userName}, a junior software engineer in ${userLocation}.
  Based on their current situation, suggest 3-4 actionable tasks they can do today.

  Current context:
  - Jobs to apply: ${toApplyJobs.length}
  - Active interviews: ${activeInterviews.length} ${activeInterviews.length > 0 ? `(${activeInterviews.map((j) => j.company).join(", ")})` : ""}
  - Portfolio projects in progress: ${inProgressProjects.length}
  - Existing tasks: ${incompleteTasks.length > 0 ? incompleteTasks.join(", ") : "None"}
  - Target role: ${settings?.targetRole || "an entry-level role"}

  ${userName}'s existing profiles (DO NOT suggest creating these):
  - LinkedIn: ${hasLinkedIn ? "YES, already has one" : "No"}
  - GitHub: ${hasGitHub ? "YES, already has one" : "No"}
  - Portfolio website: ${hasWebsite ? "YES, already has one" : "No"}

  IMPORTANT: ${userName} already has LinkedIn and GitHub accounts. DO NOT suggest creating accounts they already have.
  Instead, suggest USING these platforms (e.g., "Connect with 3 engineers on LinkedIn" or "Update GitHub README").

  Generate 3-4 NEW task suggestions that are NOT already in the user's task list.
  Focus on high-impact activities: applications, interview prep, networking, portfolio work.

  Return a JSON array of task objects with this structure:
  [
  {
    "title": "Short task title (under 50 chars)",
    "description": "Brief description of what to do",
    "category": "networking|interview|portfolio|certification|coach"
  }
  ]

  Keep tasks specific and actionable. Examples:
  - "Send 3 LinkedIn connection requests" (networking)
  - "Practice STAR method for Bank of America" (interview)
  - "Add README to portfolio project" (portfolio)`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
        response_format: { type: "json_object" },
      });

      const content = response.choices[0]?.message?.content || "{}";
      let recommendations: { title: string; description: string; category: string }[] = [];
      
      try {
        const parsed = JSON.parse(content);
        const tasks = Array.isArray(parsed) ? parsed : (parsed.tasks || parsed.recommendations || []);
        recommendations = tasks
          .filter((t: unknown) => t && typeof t === "object" && "title" in t)
          .map((t: { title: string; description?: string; category?: string }) => ({
            title: String(t.title || "").slice(0, 50),
            description: String(t.description || ""),
            category: ["networking", "interview", "portfolio", "certification", "coach"].includes(t.category || "") 
              ? t.category! 
              : "coach",
          }))
          .slice(0, 4);
      } catch {
        console.error("Failed to parse AI recommendations:", content);
      }

      res.json(recommendations);
    } catch (error) {
      console.error("Task recommendations error:", error);
      res.json([]);
    }
  });


  app.get("/api/wins", async (req, res) => {
    try {
      const wins = await storage.getWins();
      res.json(wins);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch wins" });
    }
  });

  app.post("/api/wins", async (req, res) => {
    try {
      const data = insertWinSchema.parse(req.body);
      const win = await storage.createWin(data);
      res.status(201).json(win);
    } catch (error) {
      res.status(400).json({ error: "Invalid win data" });
    }
  });

  app.delete("/api/wins/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteWin(parseInt(req.params.id));
      if (!deleted) {
        return res.status(404).json({ error: "Win not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete win" });
    }
  });

  // Coaching tip
}
