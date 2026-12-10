import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { openai, buildProfileContext, toESTDateStr } from "./helpers";

export function registerFollowupsRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/followups", async (req, res) => {
    try {
      const followups = await storage.getAllFollowups();
      res.json(followups);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch follow-ups" });
    }
  });

  // Get follow-ups for a specific job
  app.get("/api/jobs/:id/followups", async (req, res) => {
    try {
      const followups = await storage.getFollowupsByJobId(parseInt(req.params.id));
      res.json(followups);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch job follow-ups" });
    }
  });

  // Get due follow-ups (for today or overdue)
  app.get("/api/followups/due", async (req, res) => {
    try {
      const today = toESTDateStr(new Date());
      const followups = await storage.getDueFollowups(today);
      // Enrich with job data
      const enriched = await Promise.all(
        followups.map(async (f) => {
          const job = await storage.getJob(f.jobId);
          return { ...f, job };
        })
      );
      res.json(enriched);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch due follow-ups" });
    }
  });

  // Get all follow-ups with job data
  app.get("/api/followups/all", async (req, res) => {
    try {
      const followups = await storage.getAllFollowups();
      // Enrich with job data
      const enriched = await Promise.all(
        followups.map(async (f) => {
          const job = await storage.getJob(f.jobId);
          return { ...f, job };
        })
      );
      res.json(enriched);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch all follow-ups" });
    }
  });

  // Schedule default follow-ups for a job
  app.post("/api/jobs/:id/followups/schedule", async (req, res) => {
    try {
      const jobId = parseInt(req.params.id);
      const job = await storage.getJob(jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      const existing = await storage.getFollowupsByJobId(jobId);
      if (existing.length > 0) {
        return res.json(existing);
      }
      const appliedDate = job.appliedDate
        ? toESTDateStr(new Date(job.appliedDate))
        : toESTDateStr(new Date());
      const followups = await storage.scheduleDefaultFollowups(jobId, appliedDate);
      res.json(followups);
    } catch (error) {
      res.status(500).json({ error: "Failed to schedule follow-ups" });
    }
  });

  // Update a follow-up
  app.patch("/api/followups/:id", async (req, res) => {
    try {
      const followup = await storage.updateFollowup(parseInt(req.params.id), (({ jobId: _jobId, ...rest }) => rest)(req.body ?? {}));
      if (!followup) {
        return res.status(404).json({ error: "Follow-up not found" });
      }
      res.json(followup);
    } catch (error) {
      res.status(500).json({ error: "Failed to update follow-up" });
    }
  });

  // Generate follow-up email
  app.post("/api/followups/:id/generate-email", async (req, res) => {
    try {
      const followups = await storage.getAllFollowups();
      const followup = followups.find((f) => f.id === parseInt(req.params.id));
      if (!followup) {
        return res.status(404).json({ error: "Follow-up not found" });
      }
      const job = await storage.getJob(followup.jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      const settings = await storage.getSettings();

      const userName = settings?.userName || "the user";
      const systemPrompt = `You are helping ${userName}, a junior software engineer, write a professional follow-up email for a job application.

  CONTEXT:
  - ${userName} applied for ${job.title} at ${job.company}
  - This is follow-up #${followup.sequence} (${followup.sequence === 1 ? "first follow-up, about 1 week after applying" : "second follow-up, about 2 weeks after applying"})
  - LinkedIn: ${settings?.linkedinProfileUrl || ""}
  - Portfolio: ${settings?.websiteUrl || ""}

  Write a brief, professional follow-up email that:
  1. Is warm but not pushy
  2. Reiterates enthusiasm for the role
  3. Offers to provide additional information
  4. Has a clear but soft call to action
  5. Is 3-4 short paragraphs max

  Respond with JSON:
  {
  "subject": "Email subject line",
  "body": "Full email body text"
  }`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Generate the follow-up email." },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from AI");
      }

      const email = JSON.parse(content);
      const fullEmail = `Subject: ${email.subject}\n\n${email.body}`;

      // Save the generated email
      await storage.updateFollowup(followup.id, { generatedEmail: fullEmail });

      res.json({ email: fullEmail, subject: email.subject, body: email.body });
    } catch (error) {
      console.error("Error generating follow-up email:", error);
      res.status(500).json({ error: "Failed to generate follow-up email" });
    }
  });

  // Find recruiter at company and generate personalized LinkedIn message
  app.post("/api/followups/:id/find-recruiter", async (req, res) => {
    try {
      const followups = await storage.getAllFollowups();
      const followup = followups.find((f) => f.id === parseInt(req.params.id));
      if (!followup) {
        return res.status(404).json({ error: "Follow-up not found" });
      }
      const job = await storage.getJob(followup.jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      const settings = await storage.getSettings();
      const profileContext = buildProfileContext(settings || null);

      const userName = settings?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";
      const systemPrompt = `You are helping ${userName}, a junior software engineer in ${userLocation}, find a recruiter or hiring contact at ${job.company} to follow up on their application.

  JOB DETAILS:
  - Position: ${job.title}
  - Company: ${job.company}
  - Location: ${job.location || "Not specified"}
  ${job.jobUrl ? `- Job URL: ${job.jobUrl}` : ""}
  ${job.notes ? `- Notes: ${job.notes}` : ""}

  ${profileContext}

  Generate helpful information about how to find and contact the right person at this company:

  1. **searchTips**: How to find the recruiter/hiring manager on LinkedIn (specific search queries to use)
  2. **likelyTitles**: Job titles to look for (e.g., "Technical Recruiter", "Talent Acquisition", "Engineering Manager")
  3. **linkedInMessage**: A personalized LinkedIn connection request message that:
   - Is warm and professional (not stiff or generic)
   - References the SPECIFIC job he applied for (${job.title})
   - Mentions something about ${job.company} if possible
   - Is brief (under 300 characters for connection request limit)
   - Has a soft ask (interested in learning more about the role/team)
  4. **followUpMessage**: A slightly longer message to send AFTER they connect (for InMail or messaging):
   - References the specific role
   - Briefly highlights the user's relevant experience
   - Asks a thoughtful question about the role/team
   - Ends with a clear but polite call to action

  Respond with JSON:
  {
  "searchTips": ["Tip 1", "Tip 2"],
  "likelyTitles": ["Title 1", "Title 2", "Title 3"],
  "linkedInMessage": "Short connection request message under 300 chars",
  "followUpMessage": "Longer follow-up message for after connecting"
  }`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Generate recruiter search tips and personalized messages." },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from AI");
      }

      const result = JSON.parse(content);
      res.json({
        company: job.company,
        jobTitle: job.title,
        ...result,
      });
    } catch (error) {
      console.error("Error finding recruiter:", error);
      res.status(500).json({ error: "Failed to find recruiter" });
    }
  });

  // ============== WEEKLY HQ ==============

  // Get personalized daily encouragement
}
