import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { openai, buildProfileContext, toESTDateStr } from "./helpers";

export function registerInterviewsRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/jobs/:jobId/interview", async (req, res) => {
    try {
      const interview = await storage.getInterviewByJobId(parseInt(req.params.jobId));
      res.json(interview || null);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch interview" });
    }
  });

  app.post("/api/jobs/:jobId/interview", async (req, res) => {
    try {
      const jobId = parseInt(req.params.jobId);
      if (!(await storage.getJob(jobId))) {
        return res.status(404).json({ error: "Job not found" });
      }
      const existing = await storage.getInterviewByJobId(jobId);
      if (existing) {
        return res.status(400).json({ error: "Interview already exists for this job" });
      }
      const { id: _iid, createdAt: _ica, ...interviewData } = req.body;
      const interview = await storage.createInterview({ jobId, ...interviewData });
      res.status(201).json(interview);
    } catch (error) {
      res.status(500).json({ error: "Failed to create interview" });
    }
  });

  app.patch("/api/interviews/:id", async (req, res) => {
    try {
      const { id: _intId, createdAt: _intCa, jobId: _intJobId, ...intUpdateData } = req.body;
      const interview = await storage.updateInterview(parseInt(req.params.id), intUpdateData);
      if (!interview) {
        return res.status(404).json({ error: "Interview not found" });
      }
      res.json(interview);
    } catch (error) {
      res.status(500).json({ error: "Failed to update interview" });
    }
  });

  // Interviewers
  app.get("/api/interviews/:interviewId/interviewers", async (req, res) => {
    try {
      const interviewers = await storage.getInterviewers(parseInt(req.params.interviewId));
      res.json(interviewers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch interviewers" });
    }
  });

  app.post("/api/interviews/:interviewId/interviewers", async (req, res) => {
    try {
      const interviewId = parseInt(req.params.interviewId);
      if (!(await storage.getInterview(interviewId))) {
        return res.status(404).json({ error: "Interview not found" });
      }
      const { id: _ivId, userId: _ivUser, interviewId: _ivParent, ...interviewerData } = req.body;
      const interviewer = await storage.createInterviewer({ ...interviewerData, interviewId });
      res.status(201).json(interviewer);
    } catch (error) {
      res.status(500).json({ error: "Failed to create interviewer" });
    }
  });

  app.delete("/api/interviewers/:id", async (req, res) => {
    try {
      await storage.deleteInterviewer(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete interviewer" });
    }
  });

  // Connection Suggestions - Uses a curated list of Charlotte, NC tech contacts (only offered to users looking in that area)
  app.get("/api/connection-suggestions", async (req, res) => {
    try {
      const date = req.query.date as string || toESTDateStr(new Date());
      const suggestions = await storage.getConnectionSuggestionsByDate(date);
      res.json(suggestions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch connection suggestions" });
    }
  });

  app.post("/api/connection-suggestions/generate", async (req, res) => {
    try {
      const today = toESTDateStr(new Date());
      const forceRefresh = req.body.refresh === true;
      
      // If not forcing refresh and we already have suggestions for today, return them
      if (!forceRefresh) {
        const existing = await storage.getConnectionSuggestionsByDate(today);
        if (existing.length >= 8) {
          return res.json(existing);
        }
      }

      // The curated list only covers the Charlotte, NC area
      const settings = await storage.getSettings();
      const inCuratedArea = (settings?.preferredLocations ?? []).some(loc => /charlotte/i.test(loc));
      if (!inCuratedArea) {
        return res.json([]);
      }

      // Get all suggestions to track what's been shown
      const allSuggestions = await storage.getAllConnectionSuggestions();
      
      // Get curated IDs that have been shown before (to avoid repeating on refresh)
      const shownCuratedIds = allSuggestions
        .filter(s => s.curatedId)
        .map(s => s.curatedId as number);

      // Clear existing suggestions for today if refreshing
      if (forceRefresh) {
        const existing = await storage.getConnectionSuggestionsByDate(today);
        for (const s of existing) {
          await storage.deleteConnectionSuggestion(s.id);
        }
      }

      // Import curated connections - exclude all previously shown ones
      const { getTodaysConnections, charlotteConnections } = await import("@shared/data/charlotteConnections");
      
      // If we've shown all connections, reset and start over
      const availableCount = charlotteConnections.length - shownCuratedIds.length;
      const excludeIds = availableCount >= 8 ? shownCuratedIds : [];
      
      const curatedConnections = getTodaysConnections(excludeIds, 8);

      const newSuggestions = [];

      for (const curated of curatedConnections) {
        const created = await storage.createConnectionSuggestion({
          date: today,
          name: curated.name,
          title: curated.title,
          company: curated.company,
          profileUrl: curated.profileUrl,
          message: curated.message,
          status: "pending",
          curatedId: curated.id,
          category: curated.category,
        });
        newSuggestions.push(created);
      }

      res.json(newSuggestions);
    } catch (error) {
      console.error("Error generating connection suggestions:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({ error: "Failed to generate connection suggestions", details: errorMessage });
    }
  });

  app.patch("/api/connection-suggestions/:id", async (req, res) => {
    try {
      const updateData = { ...req.body };
      // Set contactedDate and replyCheckDate when marking as contacted
      if (updateData.status === "contacted") {
        const today = new Date();
        updateData.contactedDate = today.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
        // Set reminder to check for replies in 3 days
        const checkDate = new Date(today);
        checkDate.setDate(checkDate.getDate() + 3);
        updateData.replyCheckDate = checkDate.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
        updateData.replyChecked = false;
      }
      const suggestion = await storage.updateConnectionSuggestion(parseInt(req.params.id), updateData);
      if (!suggestion) {
        return res.status(404).json({ error: "Suggestion not found" });
      }
      res.json(suggestion);
    } catch (error) {
      res.status(500).json({ error: "Failed to update suggestion" });
    }
  });

  app.post("/api/connection-suggestions/:id/not-found", async (req, res) => {
    try {
      const { reason, details } = req.body;
      if (!reason) {
        return res.status(400).json({ error: "Reason is required" });
      }
      const suggestion = await storage.markConnectionNotFound(
        parseInt(req.params.id),
        reason,
        details
      );
      if (!suggestion) {
        return res.status(404).json({ error: "Suggestion not found" });
      }
      res.json(suggestion);
    } catch (error) {
      res.status(500).json({ error: "Failed to mark as not found" });
    }
  });

  app.post("/api/connection-suggestions/:id/completed", async (req, res) => {
    try {
      const suggestion = await storage.markConnectionCompleted(parseInt(req.params.id));
      if (!suggestion) {
        return res.status(404).json({ error: "Suggestion not found" });
      }
      res.json(suggestion);
    } catch (error) {
      res.status(500).json({ error: "Failed to mark as completed" });
    }
  });

  // Generate AI interview prep
  app.post("/api/interviews/:id/generate-prep", async (req, res) => {
    try {
      const interview = await storage.getInterview(parseInt(req.params.id));
      if (!interview) {
        return res.status(404).json({ error: "Interview not found" });
      }
      const job = await storage.getJob(interview.jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      const settings = await storage.getSettings();

      const systemPrompt = `You are an interview preparation coach helping a junior software engineer prepare for a job interview.
  Create a concise, actionable prep summary that is easy to scan, with short sections and clear next steps.
  Focus on:
  1. Company overview (2-3 sentences about what they do)
  2. Role focus (2-3 key areas they'll likely evaluate based on the job title)
  3. Study checklist (5-7 specific topics to review, each should be one line)

  Respond ONLY with valid JSON in this exact format:
  {
  "companyOverview": "Brief description of the company",
  "roleFocus": ["Focus area 1", "Focus area 2", "Focus area 3"],
  "studyChecklist": ["Topic 1", "Topic 2", "Topic 3", "Topic 4", "Topic 5"]
  }`;

      const userMessage = `Prepare interview prep for:
  Company: ${job.company}
  Role: ${job.title}
  Location: ${job.location} (${job.locationType})
  Target role: ${settings?.targetRole || "an entry-level role"}
  Skills: ${settings?.skills?.join(", ") || "Python (FastAPI), React/TypeScript, AI/LLM integration, REST APIs"}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        response_format: { type: "json_object" },
        temperature: 0.5,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        return res.status(500).json({ error: "Failed to generate prep" });
      }

      const updated = await storage.updateInterview(interview.id, {
        aiPrepSummary: content,
      });
      res.json(updated);
    } catch (error) {
      console.error("Error generating interview prep:", error);
      res.status(500).json({ error: "Failed to generate interview prep" });
    }
  });

  // Generate interview prep directly from job ID (for wizard popup)
  app.post("/api/jobs/:id/generate-interview-prep", async (req, res) => {
    try {
      const job = await storage.getJob(parseInt(req.params.id));
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      const settings = await storage.getSettings();

      const userName = (settings as any)?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";
      const userSkills = settings?.skills?.join(", ") || "Python (FastAPI), React/TypeScript, AI/LLM integration, REST APIs";

      const systemPrompt = `You are an interview preparation coach helping ${userName}, a junior software engineer, prepare for a job interview.

  Create a calming, well-organized prep guide that is:
  - Easy to digest with clear sections
  - Encouraging and confidence-building
  - Focused on actionable, specific items
  - Written in plain language without overwhelming detail

  Do NOT use any markdown formatting like asterisks, bullet points, or headers. Write in plain text with sentences and paragraphs only.

  Respond ONLY with valid JSON in this exact format:
  {
  "companyOverview": "2-3 sentences about what the company does and their culture. Written as a paragraph.",
  "roleInsights": "2-3 sentences about what this role involves and what they're looking for. Written as a paragraph.",
  "technicalTopics": ["Specific topic 1 to review", "Specific topic 2", "Specific topic 3", "Specific topic 4", "Specific topic 5"],
  "behavioralQuestions": ["Tell me about yourself", "Why do you want to work here?", "Describe a challenging project", "How do you handle feedback?"],
  "questionsToAsk": ["What does a typical day look like?", "How is the team structured?", "What are the biggest challenges?"],
  "confidenceBoost": "A brief, genuine encouraging message for ${userName} about why they're a good fit for this role. 2-3 sentences."
  }`;

      const userMessage = `Prepare interview prep for:
  Company: ${job.company}
  Role: ${job.title}
  Location: ${job.location} (${job.locationType})
  Job Description: ${job.jobDescription || "Not provided"}
  Required Skills: ${job.requiredSkills?.join(", ") || "Not specified"}

  ${userName}'s profile:
  - Target role: ${settings?.targetRole || "an entry-level role"}
  - Location: ${userLocation} (prefers remote or local)
  - Skills: ${userSkills}
  - Looking for a software engineering role`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        response_format: { type: "json_object" },
        temperature: 0.6,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        return res.status(500).json({ error: "Failed to generate prep" });
      }

      let prepData;
      try {
        prepData = JSON.parse(content);
      } catch {
        return res.status(500).json({ error: "Invalid response format" });
      }

      // Provide defaults for any missing fields
      const validatedData = {
        companyOverview: prepData.companyOverview || "Information is being gathered.",
        roleInsights: prepData.roleInsights || "Role details are being prepared.",
        technicalTopics: Array.isArray(prepData.technicalTopics) ? prepData.technicalTopics : [],
        behavioralQuestions: Array.isArray(prepData.behavioralQuestions) ? prepData.behavioralQuestions : [],
        questionsToAsk: Array.isArray(prepData.questionsToAsk) ? prepData.questionsToAsk : [],
        confidenceBoost: prepData.confidenceBoost || "You've prepared well. Trust your skills.",
      };

      // Persist to database for later retrieval
      await storage.updateJob(job.id, { interviewPrepData: JSON.stringify(validatedData) });

      res.json(validatedData);
    } catch (error) {
      console.error("Error generating interview prep from job:", error);
      res.status(500).json({ error: "Failed to generate interview prep" });
    }
  });

  // Generate thank-you email
  app.post("/api/interviews/:id/generate-thank-you", async (req, res) => {
    try {
      const interview = await storage.getInterview(parseInt(req.params.id));
      if (!interview) {
        return res.status(404).json({ error: "Interview not found" });
      }
      const job = await storage.getJob(interview.jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      const interviewers = await storage.getInterviewers(interview.id);
      const { notes } = req.body;

      const systemPrompt = `You are helping a junior software engineer write a thank-you email after a job interview.
  Write a clear, concise, and friendly thank-you email. Keep it professional but warm.
  IMPORTANT: 
  - Avoid buzzwords and corporate jargon
  - Keep it genuine and human
  - 3-4 short paragraphs maximum
  - Reference specific topics discussed if notes are provided
  - Thank them for their time
  - Express continued interest in the role

  Return ONLY the email body text (no subject line, no signature).`;

      const interviewerNames = interviewers.map((i) => i.name).join(", ");
      const userMessage = `Write a thank-you email for:
  Company: ${job.company}
  Role: ${job.title}
  Interviewer(s): ${interviewerNames || "the team"}
  Notes from interview: ${notes || "General interview discussion about the role"}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        temperature: 0.7,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        return res.status(500).json({ error: "Failed to generate email" });
      }

      const updated = await storage.updateInterview(interview.id, {
        thankYouEmail: content,
      });
      res.json(updated);
    } catch (error) {
      console.error("Error generating thank-you email:", error);
      res.status(500).json({ error: "Failed to generate thank-you email" });
    }
  });

  // Parse email to extract sender info
  app.post("/api/interviews/:id/parse-email", async (req, res) => {
    try {
      const interview = await storage.getInterview(parseInt(req.params.id));
      if (!interview) {
        return res.status(404).json({ error: "Interview not found" });
      }
      
      const { emailContent } = req.body;
      
      if (!emailContent) {
        return res.status(400).json({ error: "Email content is required" });
      }

      const parsePrompt = `Extract the sender's information from this email. Return a JSON object with these fields:
  - senderName: The name of the person who sent the email (first and last name if available)
  - senderTitle: Their job title/role if mentioned (e.g. "Recruiter", "HR Manager", "Engineering Manager")
  - senderCompany: The company they work for if mentioned
  - emailType: What type of email this is (e.g. "scheduling", "followup", "rejection", "offer", "question", "intro")

  If a field cannot be determined, use null.

  Return ONLY valid JSON, no markdown or explanation.

  Email to parse:
  ${emailContent}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "user", content: parsePrompt },
        ],
        temperature: 0.3,
        max_tokens: 200,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        return res.status(500).json({ error: "Failed to parse email" });
      }

      try {
        const parsed = JSON.parse(content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim());
        res.json(parsed);
      } catch {
        res.json({ senderName: null, senderTitle: null, senderCompany: null, emailType: null });
      }
    } catch (error) {
      console.error("Error parsing email:", error);
      res.status(500).json({ error: "Failed to parse email" });
    }
  });

  // Generate email response for interview scheduling/communication
  app.post("/api/interviews/:id/generate-email-response", async (req, res) => {
    try {
      const settings = await storage.getSettings();
      const interview = await storage.getInterview(parseInt(req.params.id));
      if (!interview) {
        return res.status(404).json({ error: "Interview not found" });
      }
      const job = await storage.getJob(interview.jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      
      const { incomingEmail, preferredDay, preferredTime, additionalNotes, senderName } = req.body;
      
      if (!incomingEmail) {
        return res.status(400).json({ error: "Incoming email is required" });
      }

      const userName = (settings as any)?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";

      const systemPrompt = `You are helping ${userName} respond to emails about a job opportunity. ${userName} is a junior software engineer who prefers clear, direct communication.

  VOICE & TONE:
  - Clear and direct - say what you mean simply
  - Friendly and warm - like talking to a colleague, not a robot
  - Concise - 2-3 sentences max, never more than 4
  - Natural - how a real person talks, not corporate speak

  ABSOLUTELY AVOID:
  - Buzzwords: "synergy", "leverage", "passionate", "excited to", "touch base", "circle back"
  - Corporate phrases: "per our conversation", "moving forward", "at your earliest convenience"
  - Over-enthusiasm: "I would be thrilled!", "What a great opportunity!"
  - Filler words and fluff

  GOOD EXAMPLES:
  - "Tuesday at 2pm works great for me."
  - "Thanks for the update - I'll review the materials and follow up if I have questions."
  - "I'm available any afternoon this week. Video call works best for me."

  ${userName.toUpperCase()}'S CONSTRAINTS:
  - Prefers virtual/video meetings (doesn't like driving)
  - Located in ${userLocation} (Eastern time)
  - Available and flexible unless specified otherwise

  Return ONLY the email response text. No subject line. No markdown. No explanations.
  Sign off with "Best, ${userName}" or "Thanks, ${userName}"`;

      let userMessage = `Write a response to this email about the ${job.title} position at ${job.company}.

  JOB CONTEXT:
  - Company: ${job.company}
  - Position: ${job.title}
  - Location: ${job.location || 'Not specified'}${job.locationType ? ` (${job.locationType})` : ''}
  ${job.jobDescription ? `- Job Description: ${job.jobDescription.slice(0, 500)}${job.jobDescription.length > 500 ? '...' : ''}` : ''}`;
      
      if (senderName) {
        userMessage += `\n\nSENDER: ${senderName} (use their first name in your response)`;
      }
      
      userMessage += `\n\n--- EMAIL TO RESPOND TO ---
  ${incomingEmail}
  --- END EMAIL ---`;

      if (preferredDay || preferredTime || additionalNotes) {
        userMessage += `\n\n${userName}'s preferences:`;
        if (preferredDay) userMessage += `\n- Preferred day(s): ${preferredDay}`;
        if (preferredTime) userMessage += `\n- Preferred time: ${preferredTime}`;
        if (additionalNotes) userMessage += `\n- Additional notes: ${additionalNotes}`;
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        temperature: 0.7,
        max_tokens: 300,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        return res.status(500).json({ error: "Failed to generate response" });
      }

      res.json({ response: content });
    } catch (error) {
      console.error("Error generating email response:", error);
      res.status(500).json({ error: "Failed to generate email response" });
    }
  });

  // Parse email to extract sender info (job-based - for interview prep wizard)
  app.post("/api/jobs/:id/parse-email", async (req, res) => {
    try {
      const job = await storage.getJob(parseInt(req.params.id));
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      
      const { emailContent } = req.body;
      
      if (!emailContent) {
        return res.status(400).json({ error: "Email content is required" });
      }

      const parsePrompt = `Extract the sender's information from this email. Return a JSON object with these fields:
  - senderName: The name of the person who sent the email (first and last name if available)
  - senderTitle: Their job title/role if mentioned (e.g. "Recruiter", "HR Manager", "Engineering Manager")
  - senderCompany: The company they work for if mentioned
  - emailType: What type of email this is (e.g. "scheduling", "followup", "rejection", "offer", "question", "intro")

  If a field cannot be determined, use null.

  Return ONLY valid JSON, no markdown or explanation.

  Email to parse:
  ${emailContent}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "user", content: parsePrompt },
        ],
        temperature: 0.3,
        max_tokens: 200,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        return res.status(500).json({ error: "Failed to parse email" });
      }

      try {
        const parsed = JSON.parse(content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim());
        res.json(parsed);
      } catch {
        res.json({ senderName: null, senderTitle: null, senderCompany: null, emailType: null });
      }
    } catch (error) {
      console.error("Error parsing email:", error);
      res.status(500).json({ error: "Failed to parse email" });
    }
  });

  // Generate email response (job-based - for interview prep wizard)
  app.post("/api/jobs/:id/generate-email-response", async (req, res) => {
    try {
      const settings = await storage.getSettings();
      const job = await storage.getJob(parseInt(req.params.id));
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      
      const { incomingEmail, preferredDay, preferredTime, additionalNotes, senderName } = req.body;
      
      if (!incomingEmail) {
        return res.status(400).json({ error: "Incoming email is required" });
      }

      const userName = (settings as any)?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";

      const systemPrompt = `You are helping ${userName} respond to emails about a job opportunity. ${userName} is a junior software engineer who prefers clear, direct communication.

  VOICE & TONE:
  - Clear and direct - say what you mean simply
  - Friendly and warm - like talking to a colleague, not a robot
  - Concise - 2-3 sentences max, never more than 4
  - Natural - how a real person talks, not corporate speak

  ABSOLUTELY AVOID:
  - Buzzwords: "synergy", "leverage", "passionate", "excited to", "touch base", "circle back"
  - Corporate phrases: "per our conversation", "moving forward", "at your earliest convenience"
  - Over-enthusiasm: "I would be thrilled!", "What a great opportunity!"
  - Filler words and fluff

  GOOD EXAMPLES:
  - "Tuesday at 2pm works great for me."
  - "Thanks for the update - I'll review the materials and follow up if I have questions."
  - "I'm available any afternoon this week. Video call works best for me."

  ${userName.toUpperCase()}'S CONSTRAINTS:
  - Prefers virtual/video meetings (doesn't like driving)
  - Located in ${userLocation} (Eastern time)
  - Available and flexible unless specified otherwise

  Return ONLY the email response text. No subject line. No markdown. No explanations.
  Sign off with "Best, ${userName}" or "Thanks, ${userName}"`;

      let userMessage = `Write a response to this email about the ${job.title} position at ${job.company}.

  JOB CONTEXT:
  - Company: ${job.company}
  - Position: ${job.title}
  - Location: ${job.location || 'Not specified'}${job.locationType ? ` (${job.locationType})` : ''}
  ${job.jobDescription ? `- Job Description: ${job.jobDescription.slice(0, 500)}${job.jobDescription.length > 500 ? '...' : ''}` : ''}
  ${job.coverLetter ? `- Cover Letter ${userName} Submitted: ${job.coverLetter.slice(0, 300)}${job.coverLetter.length > 300 ? '...' : ''}` : ''}`;
      
      if (senderName) {
        userMessage += `\n\nSENDER: ${senderName} (use their first name in your response)`;
      }
      
      userMessage += `\n\n--- EMAIL TO RESPOND TO ---
  ${incomingEmail}
  --- END EMAIL ---`;

      if (preferredDay || preferredTime || additionalNotes) {
        userMessage += `\n\n${userName}'s preferences:`;
        if (preferredDay) userMessage += `\n- Preferred day(s): ${preferredDay}`;
        if (preferredTime) userMessage += `\n- Preferred time: ${preferredTime}`;
        if (additionalNotes) userMessage += `\n- Additional notes: ${additionalNotes}`;
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        temperature: 0.7,
        max_tokens: 300,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        return res.status(500).json({ error: "Failed to generate response" });
      }

      res.json({ response: content });
    } catch (error) {
      console.error("Error generating email response:", error);
      res.status(500).json({ error: "Failed to generate email response" });
    }
  });

  // Send weekly summary email with AI insights and charts
}
