import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { openai, toESTDateStr } from "./helpers";
import { insertCertificationSchema } from "@shared/schema";

export function registerCertificationsRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/certifications", async (req, res) => {
    try {
      const certifications = await storage.getCertifications();
      res.json(certifications);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch certifications" });
    }
  });

  app.get("/api/certifications/:id", async (req, res) => {
    try {
      const cert = await storage.getCertification(parseInt(req.params.id));
      if (!cert) {
        return res.status(404).json({ error: "Certification not found" });
      }
      res.json(cert);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch certification" });
    }
  });

  app.post("/api/certifications", async (req, res) => {
    try {
      const parsed = insertCertificationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
      }
      const cert = await storage.createCertification(parsed.data);
      res.status(201).json(cert);
    } catch (error) {
      res.status(500).json({ error: "Failed to create certification" });
    }
  });

  app.patch("/api/certifications/:id", async (req, res) => {
    try {
      const certId = parseInt(req.params.id);
      const currentCert = await storage.getCertification(certId);
      if (!currentCert) {
        return res.status(404).json({ error: "Certification not found" });
      }

      const newStatus = req.body.status;
      const oldStatus = currentCert.status;
      let taskId = currentCert.taskId;
      let addedToTasks = currentCert.addedToTasks;

      // Auto-manage tasks based on status changes
      if (newStatus && newStatus !== oldStatus) {
        const today = toESTDateStr(new Date());

        if (newStatus === "in_progress" && !currentCert.taskId) {
          // Create a daily task when starting a certification
          const task = await storage.createTask({
            title: `Work on: ${currentCert.name}`,
            description: `Continue working on your ${currentCert.provider} certification`,
            category: "certification",
            completed: false,
          });
          taskId = task.id;
          addedToTasks = true;
        } else if (newStatus !== "in_progress" && currentCert.taskId) {
          // Remove the task when no longer in progress
          await storage.deleteTask(currentCert.taskId);
          taskId = null;
          addedToTasks = false;
        }

        if (newStatus === "completed") {
          // Auto-log win for completing a certification
          await storage.createWin({
            title: `Earned ${currentCert.name} certification!`,
            description: `Completed ${currentCert.provider} certification - this strengthens your resume`,
            type: "certification_completed",
            date: today,
          });
        }
      }

      const cert = await storage.updateCertification(certId, {
        ...req.body,
        taskId,
        addedToTasks,
      });

      res.json(cert);
    } catch (error) {
      console.error("Failed to update certification:", error);
      res.status(500).json({ error: "Failed to update certification" });
    }
  });

  app.delete("/api/certifications/:id", async (req, res) => {
    try {
      await storage.deleteCertification(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete certification" });
    }
  });

  // Add certification to daily tasks
  app.post("/api/certifications/:id/add-to-tasks", async (req, res) => {
    try {
      const cert = await storage.getCertification(parseInt(req.params.id));
      if (!cert) {
        return res.status(404).json({ error: "Certification not found" });
      }

      // Create a daily task for this certification
      const task = await storage.createTask({
        title: `Work on: ${cert.name}`,
        description: `Continue your ${cert.provider} certification. ${cert.estimatedHours ? `Estimated total: ${cert.estimatedHours}h` : ""}`,
        category: "certification",
        completed: false,
        priority: 1,
      });

      // Update certification to track the task
      const updatedCert = await storage.updateCertification(cert.id, {
        addedToTasks: true,
        taskId: task.id,
        status: "in_progress",
      });

      res.json({ certification: updatedCert, task });
    } catch (error) {
      res.status(500).json({ error: "Failed to add to tasks" });
    }
  });

  // Remove certification from daily tasks
  app.post("/api/certifications/:id/remove-from-tasks", async (req, res) => {
    try {
      const cert = await storage.getCertification(parseInt(req.params.id));
      if (!cert) {
        return res.status(404).json({ error: "Certification not found" });
      }

      // Delete the associated task if it exists
      if (cert.taskId) {
        await storage.deleteTask(cert.taskId);
      }

      // Update certification - reset to not_started so it goes back to Recommended
      const updatedCert = await storage.updateCertification(cert.id, {
        addedToTasks: false,
        taskId: null,
        status: "not_started",
      });

      res.json(updatedCert);
    } catch (error) {
      res.status(500).json({ error: "Failed to remove from tasks" });
    }
  });

  // ============== JOB FOLLOW-UPS ==============

  // Get all follow-ups
}
