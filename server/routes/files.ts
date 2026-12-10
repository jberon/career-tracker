import type { Express, Request, Response } from "express";
import type { DatabaseStorage } from "../storage";
import { PDFParse } from "pdf-parse";
import * as fs from "fs/promises";
import * as path from "path";
import { upload, openai, buildProfileContext } from "./helpers";
import { insertImportantFileSchema, insertResumeHistorySchema } from "@shared/schema";
import { withUserContext } from "../auth";
import { randomUUID } from "crypto";

export function registerFilesRoutes(app: Express, storage: DatabaseStorage) {
  app.post("/api/resume/upload", upload.single("resume"), withUserContext, async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No PDF file uploaded" });
      }

      const parser = new PDFParse({ data: req.file.buffer });
      const result = await parser.getText();
      const text = result.text?.trim() || "";

      if (!text) {
        return res.status(400).json({ error: "Could not extract text from PDF. Please try pasting your resume instead." });
      }

      // Save the PDF file to disk
      const fs = await import("fs/promises");
      const path = await import("path");
      const uploadsDir = path.join(process.cwd(), "uploads");
      await fs.mkdir(uploadsDir, { recursive: true });
      
      const fileName = `resume_${req.session.userId}_${randomUUID()}.pdf`;
      const filePath = path.join(uploadsDir, fileName);
      await fs.writeFile(filePath, req.file.buffer);
      
      const pdfUrl = `/uploads/${fileName}`;
      const pdfName = req.file.originalname || "resume.pdf";

      // Use AI to parse and extract structured data from resume
      let extractedData = null;
      try {
        const parseResponse = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: `You are a resume parser. Extract structured information from the resume text provided.
              
  Return a JSON object with EXACTLY this structure (no markdown, just raw JSON):
  {
  "education": [
    {
      "institution": "University name",
      "degree": "Degree type (e.g., Bachelor of Science)",
      "field": "Field of study (e.g., Computer Science)",
      "relevantCoursework": ["Course 1", "Course 2", "Course 3"]
    }
  ],
  "programmingLanguages": [
    {
      "name": "Language name",
      "proficiency": "beginner" | "intermediate" | "advanced",
      "context": "Brief context about usage (optional)"
    }
  ],
  "workExperience": [
    {
      "company": "Company name",
      "title": "Job title",
      "startDate": "Start date or year",
      "endDate": "End date, year, or 'Present'",
      "description": "Brief description of role and achievements"
    }
  ]
  }

  Rules:
  - For proficiency, infer from context: primary languages = advanced, secondary = intermediate, mentioned = beginner
  - Include all programming languages, frameworks, and technologies mentioned
  - For education, extract any degrees, certifications, or relevant coursework
  - For work experience, include internships, personal projects described as work, freelance work
  - If a section has no data, return an empty array []
  - Return ONLY valid JSON, no explanation or markdown`
            },
            {
              role: "user",
              content: `Parse this resume and extract structured data:\n\n${text}`
            }
          ],
          temperature: 0.2,
        });

        const content = parseResponse.choices[0]?.message?.content || "";
        // Clean up potential markdown formatting
        const cleanJson = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        extractedData = JSON.parse(cleanJson);
        
        // Always save resume text and PDF metadata
        const updates: any = {
          resumeText: text,
          resumePdfUrl: pdfUrl,
          resumePdfName: pdfName,
        };
        
        // Add extracted structured data if available
        if (extractedData?.education?.length > 0) {
          updates.education = extractedData.education;
        }
        if (extractedData?.programmingLanguages?.length > 0) {
          updates.programmingLanguages = extractedData.programmingLanguages;
        }
        if (extractedData?.workExperience?.length > 0) {
          updates.workExperience = extractedData.workExperience;
        }
        
        await storage.updateSettings(updates);
      } catch (parseError) {
        console.error("AI resume parsing error:", parseError);
        // Still save resume text even if AI parsing fails
        await storage.updateSettings({
          resumeText: text,
          resumePdfUrl: pdfUrl,
          resumePdfName: pdfName,
        });
      }

      res.json({ text, pdfUrl, pdfName, extractedData });
    } catch (error) {
      console.error("PDF parsing error:", error);
      res.status(500).json({ error: "Failed to parse PDF. Please try pasting your resume instead." });
    }
  });

  // Re-parse existing resume text with AI
  app.post("/api/resume/parse", async (req, res) => {
    try {
      const { resumeText } = req.body;
      
      if (!resumeText || typeof resumeText !== 'string') {
        return res.status(400).json({ error: "Resume text is required" });
      }

      const parseResponse = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a resume parser. Extract structured information from the resume text provided.
              
  Return a JSON object with EXACTLY this structure (no markdown, just raw JSON):
  {
  "education": [
    {
      "institution": "University name",
      "degree": "Degree type (e.g., Bachelor of Science)",
      "field": "Field of study (e.g., Computer Science)",
      "relevantCoursework": ["Course 1", "Course 2", "Course 3"]
    }
  ],
  "programmingLanguages": [
    {
      "name": "Language name",
      "proficiency": "beginner" | "intermediate" | "advanced",
      "context": "Brief context about usage (optional)"
    }
  ],
  "workExperience": [
    {
      "company": "Company name",
      "title": "Job title",
      "startDate": "Start date",
      "endDate": "End date or Present",
      "description": "Brief description of responsibilities"
    }
  ]
  }

  Extract all relevant information. For proficiency, use "advanced" for primary languages mentioned prominently, "intermediate" for secondary languages, and "beginner" for languages mentioned briefly.`
            },
            {
              role: "user",
              content: `Parse this resume:\n\n${resumeText}`
            }
          ],
          temperature: 0.3,
          max_tokens: 2000,
        });

        const content = parseResponse.choices[0]?.message?.content || "{}";
        const cleanJson = content.replace(/\`\`\`json\n?/g, "").replace(/\`\`\`\n?/g, "").trim();
        const extractedData = JSON.parse(cleanJson);

        res.json({ extractedData });
    } catch (error) {
      console.error("Resume parse error:", error);
      res.status(500).json({ error: "Failed to parse resume. Please try again." });
    }
  });

  // Resume History endpoints
  app.get("/api/resume/history", async (req, res) => {
    try {
      const history = await storage.getResumeHistory();
      res.json(history);
    } catch (error) {
      console.error("Failed to fetch resume history:", error);
      res.status(500).json({ error: "Failed to fetch resume history" });
    }
  });

  app.get("/api/resume/history/:id", async (req, res) => {
    try {
      const resume = await storage.getResumeHistoryById(parseInt(req.params.id));
      if (!resume) {
        return res.status(404).json({ error: "Resume not found" });
      }
      res.json(resume);
    } catch (error) {
      console.error("Failed to fetch resume:", error);
      res.status(500).json({ error: "Failed to fetch resume" });
    }
  });

  app.post("/api/resume/history", async (req, res) => {
    try {
      const parsed = insertResumeHistorySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
      }

      const resume = await storage.createResumeHistory(parsed.data);
      res.json(resume);
    } catch (error) {
      console.error("Failed to save resume:", error);
      res.status(500).json({ error: "Failed to save resume" });
    }
  });

  app.delete("/api/resume/history/:id", async (req, res) => {
    try {
      await storage.deleteResumeHistory(parseInt(req.params.id));
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete resume:", error);
      res.status(500).json({ error: "Failed to delete resume" });
    }
  });

  app.post("/api/resume/history/:id/activate", async (req, res) => {
    try {
      const resume = await storage.setActiveResume(parseInt(req.params.id));
      if (!resume) {
        return res.status(404).json({ error: "Resume not found" });
      }
      res.json(resume);
    } catch (error) {
      console.error("Failed to activate resume:", error);
      res.status(500).json({ error: "Failed to activate resume" });
    }
  });

  // Serve uploaded files - only to the account that uploaded them (file names contain the owner id)
  // Only plain file names are accepted (no encoded slashes, dots-only segments, or escapes),
  // and the owner prefix is checked on the exact name that is served.
  const SAFE_NAME = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)?$/;
  const uploadsRoot = path.resolve("uploads");
  const serveOwnFile = (subdir: string, prefixFor: (userId: string) => string) =>
    (req: Request, res: Response) => {
      const userId = req.session.userId;
      const name = req.params.filename;
      if (!userId || !SAFE_NAME.test(name) || !name.startsWith(prefixFor(userId))) {
        return res.status(404).send("Not found");
      }
      res.sendFile(path.join(subdir, name), { root: uploadsRoot, dotfiles: "deny" }, (err) => {
        if (err && !res.headersSent) res.status(404).send("Not found");
      });
    };
  app.get("/uploads/scorecards/:filename", serveOwnFile("scorecards", (id) => `scorecard-${id}-`));
  app.get("/uploads/:filename", serveOwnFile("", (id) => `resume_${id}_`));
  app.use("/uploads", (_req, res) => res.status(404).send("Not found"));

  // Important Files
  app.get("/api/files", async (req, res) => {
    try {
      const files = await storage.getImportantFiles();
      res.json(files);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch files" });
    }
  });

  app.get("/api/files/:id", async (req, res) => {
    try {
      const file = await storage.getImportantFile(parseInt(req.params.id));
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      res.json(file);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch file" });
    }
  });

  app.post("/api/files", async (req, res) => {
    try {
      const data = insertImportantFileSchema.parse(req.body);
      const file = await storage.createImportantFile(data);
      res.status(201).json(file);
    } catch (error) {
      res.status(400).json({ error: "Invalid file data" });
    }
  });

  app.patch("/api/files/:id", async (req, res) => {
    try {
      // Get the existing file first to check if it's a resume
      const existingFile = await storage.getImportantFile(parseInt(req.params.id));
      
      const file = await storage.updateImportantFile(parseInt(req.params.id), req.body);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      // If this is a resume being modified, auto-create a reminder to get a second pair of eyes on it
      if (existingFile?.type === "resume" || file.type === "resume") {
        // Check if content was actually modified
        const contentChanged = req.body.content && req.body.content !== existingFile?.content;
        if (contentChanged) {
          // Check if there's already an open resume review task
          const tasks = await storage.getTasks();
          const existingReviewTask = tasks.find(
            t => !t.completed && t.title.toLowerCase().includes("resume") && t.title.toLowerCase().includes("review")
          );
          
          if (!existingReviewTask) {
            await storage.createTask({
              title: "Ask someone you trust to review your updated resume",
              description: "You changed your resume. Optional: ask a mentor, friend, or career coach to read it before you use it in applications.",
              category: "coach",
              completed: false,
            });
          }
        }
      }

      res.json(file);
    } catch (error) {
      res.status(500).json({ error: "Failed to update file" });
    }
  });

  app.delete("/api/files/:id", async (req, res) => {
    try {
      await storage.deleteImportantFile(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete file" });
    }
  });

  // Portfolio Backlog
}
