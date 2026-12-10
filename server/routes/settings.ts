import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { z } from "zod";
import { insertSettingsSchema } from "@shared/schema";
import { currentUserEmail } from "../auth";

export function registerSettingsRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/settings", async (req, res) => {
    try {
      const settings = await storage.getSettings();
      res.json(settings || {});
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch settings" });
    }
  });

  app.post("/api/settings", async (req, res) => {
    try {
      const data = insertSettingsSchema.parse(req.body);
      const settings = await storage.saveSettings(data);
      res.json(settings);
    } catch (error) {
      console.error("Failed to save settings:", error);
      res.status(400).json({ error: "Invalid settings data" });
    }
  });

  // Partial settings update
  app.patch("/api/settings", async (req, res) => {
    try {
      const partialSettingsSchema = insertSettingsSchema.partial();
      const parsed = partialSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
      }
      const settings = await storage.updateSettings(parsed.data);
      if (!settings) {
        return res.status(404).json({ error: "Settings not found" });
      }
      res.json(settings);
    } catch (error) {
      console.error("Failed to update settings:", error);
      res.status(400).json({ error: "Invalid settings data" });
    }
  });

  // PDF Resume Upload - Extract text from PDF

  app.get("/api/points", async (req, res) => {
    try {
      const points = await storage.getUserPoints();
      res.json(points);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch points" });
    }
  });

  app.get("/api/points/transactions", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const transactions = await storage.getPointTransactions(limit);
      res.json(transactions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch transactions" });
    }
  });

  app.post("/api/points/add", async (req, res) => {
    try {
      const pointsAddSchema = z.object({
        points: z.number().int().positive().max(100),
        action: z.enum(["job_applied", "interview_scheduled", "offer_received", "task_completed", "project_started", "project_completed", "recruiter_contacted"]),
        description: z.string().min(1).max(500),
      });
      const parsed = pointsAddSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request", details: parsed.error.issues });
      }
      const { points, action, description } = parsed.data;
      const maxPointsPerAction: Record<string, number> = {
        job_applied: 10, interview_scheduled: 25, offer_received: 100,
        task_completed: 5, project_started: 15, project_completed: 50,
        recruiter_contacted: 15,
      };
      const cappedPoints = Math.min(points, maxPointsPerAction[action] || 10);
      const transaction = await storage.addPoints(cappedPoints, action, description);
      res.json(transaction);
    } catch (error) {
      res.status(500).json({ error: "Failed to add points" });
    }
  });

  // Gamification - Badges
  app.get("/api/badges", async (req, res) => {
    try {
      const badges = await storage.getEarnedBadges();
      res.json(badges);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch badges" });
    }
  });

  app.post("/api/badges/award", async (req, res) => {
    try {
      const { badgeId } = req.body;
      if (!badgeId) {
        return res.status(400).json({ error: "Badge ID required" });
      }
      const badge = await storage.awardBadge(badgeId);
      if (!badge) {
        return res.json({ alreadyEarned: true });
      }
      res.json(badge);
    } catch (error) {
      res.status(500).json({ error: "Failed to award badge" });
    }
  });

  app.get("/api/badges/check/:badgeId", async (req, res) => {
    try {
      const hasBadge = await storage.hasBadge(req.params.badgeId);
      res.json({ hasBadge });
    } catch (error) {
      res.status(500).json({ error: "Failed to check badge" });
    }
  });


  // Sends a test check-in email to the signed-in user's own address
  app.post("/api/admin/test-accountability-email", async (req, res) => {
    try {
      const { testAccountabilityEmail, getTodayActivity, getWeeklyActivitySummary } = await import("../scheduler");
      const email = await currentUserEmail(req);
      if (!email) return res.status(401).json({ error: "Please sign in" });
      
      const activity = await getTodayActivity();
      const summary = await getWeeklyActivitySummary();
      
      await testAccountabilityEmail(email);
      
      res.json({
        success: true,
        message: "Accountability email sent",
        todayActivity: activity,
        weeklySummary: summary
      });
    } catch (error) {
      console.error("[ADMIN] Failed to send accountability email:", error);
      res.status(500).json({ 
        success: false, 
        error: "Failed to send accountability email",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Cron endpoint - called by external scheduler (cron-job.org) at 5pm ET weekdays
  app.get("/api/cron/accountability-check", async (req, res) => {
    const cronSecret = req.query.secret;
    const expectedSecret = process.env.CRON_SECRET;
    
    if (!expectedSecret || cronSecret !== expectedSecret) {
      console.log("[CRON] Unauthorized request - invalid or missing secret");
      return res.status(401).json({ error: "Unauthorized" });
    }
    
    try {
      console.log("[CRON] Running accountability check from external trigger");
      const { runDailyAccountabilityCheck } = await import("../scheduler");
      await runDailyAccountabilityCheck();
      
      res.json({
        success: true,
        message: "Accountability check completed",
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("[CRON] Accountability check failed:", error);
      res.status(500).json({ 
        success: false, 
        error: "Accountability check failed",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // ============================================
  // INBOUND RECRUITER CONNECTIONS
  // ============================================

  // Get all recruiter connections

  app.get("/api/cron/weekly-recap", async (req, res) => {
    const cronSecret = req.query.secret;
    const expectedSecret = process.env.CRON_SECRET;
    
    if (!expectedSecret || cronSecret !== expectedSecret) {
      console.log("[CRON] Unauthorized request - invalid or missing secret");
      return res.status(401).json({ error: "Unauthorized" });
    }
    
    try {
      console.log("[CRON] Sending weekly recap email from external trigger");
      const { sendWeeklyRecapEmail } = await import("../scheduler");
      await sendWeeklyRecapEmail();
      
      res.json({
        success: true,
        message: "Weekly recap email sent",
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("[CRON] Weekly recap failed:", error);
      res.status(500).json({ 
        success: false, 
        error: "Weekly recap failed",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });
}
