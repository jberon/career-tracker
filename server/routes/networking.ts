import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { openai, buildProfileContext } from "./helpers";

export function registerNetworkingRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/recruiter-suggestions", async (req, res) => {
    try {
      const suggestions = await storage.getRecruiterSuggestions();
      res.json(suggestions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recruiter suggestions" });
    }
  });

  // Recruiter Suggestions - Update status
  app.patch("/api/recruiter-suggestions/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const suggestions = await storage.getRecruiterSuggestions();
      const current = suggestions.find(s => s.id === id);
      const wasContacted = current?.status === "contacted";
      
      const suggestion = await storage.updateRecruiterSuggestion(id, req.body);
      if (!suggestion) {
        return res.status(404).json({ error: "Suggestion not found" });
      }

      // Award points when marking as contacted
      if (req.body.status === "contacted" && !wasContacted) {
        await storage.addPoints(15, "recruiter_contacted", `Connected with ${suggestion.name} at ${suggestion.company}`);
        
        // Check badge thresholds
        const allSuggestions = await storage.getRecruiterSuggestions();
        const contactedCount = allSuggestions.filter(s => s.status === "contacted").length;
        
        if (contactedCount === 1) await storage.awardBadge("first_recruiter_contact");
        if (contactedCount === 5) await storage.awardBadge("five_recruiter_contacts");
      }

      res.json(suggestion);
    } catch (error) {
      res.status(500).json({ error: "Failed to update suggestion" });
    }
  });

  // Recruiter Suggestions - Generate with AI
  app.post("/api/recruiter-suggestions/generate", async (req, res) => {
    try {
      const { category = "all" } = req.body;
      const existingCompanies = await storage.getAllRecruiterCompanies();

      const settings = await storage.getSettings();
      const userName = settings?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";
      const targetRole = settings?.targetRole || "an entry-level role";
      const userSkills = settings?.skills || [];

      const profileContext = `${userName}'s profile:
  - Skills: ${userSkills.join(", ")}
  - Location: ${userLocation} (prefers local connections first)
  - Goal: ${targetRole} role
${settings?.linkedinProfileUrl ? `  - LinkedIn: ${settings.linkedinProfileUrl}\n` : ""}${settings?.githubUrl ? `  - GitHub: ${settings.githubUrl}\n` : ""}${settings?.websiteUrl ? `  - Portfolio: ${settings.websiteUrl}\n` : ""}${settings?.additionalContext ? `  - Notes from the user: ${settings.additionalContext}\n` : ""}`;

      const prompts: Record<string, { system: string; count: number }> = {
        recruiter: {
          system: `You are a career networking assistant helping ${userName} find tech recruiters in ${userLocation}.

  Generate 3 recruiter profiles to reach out to on LinkedIn:
  - Tech recruiters, talent acquisition specialists at ${userLocation} companies

  ${profileContext}
  ${existingCompanies.length > 0 ? `AVOID these companies: ${existingCompanies.join(", ")}` : ""}

  Respond with JSON:
  {
  "suggestions": [
    {
      "name": "Full Name",
      "title": "Senior Tech Recruiter",
      "company": "Company Name",
      "specialty": "enterprise|fintech|tech",
      "message": "Short personalized connection message under 300 chars",
      "whyReachOut": "Why connect with this person"
    }
  ]
  }`,
          count: 3
        },
        community: {
          system: `You are a career networking assistant helping ${userName} find developer communities to join in ${userLocation}.

  Generate 3 developer community suggestions:
  - ${userLocation}-based Slack/Discord communities
  - LinkedIn groups for developers
  - Professional organizations (meetup groups, professional associations)
  - Include async-friendly communities (written chat, recorded talks) alongside live ones

  ${profileContext}

  Respond with JSON:
  {
  "suggestions": [
    {
      "name": "Community Name",
      "title": "Developer Community",
      "company": "Platform or Host Organization",
      "specialty": "tech|networking|career",
      "platform": "Slack|Discord|LinkedIn|Meetup",
      "joinUrl": "URL to join or search for the community",
      "message": "Introduction message the user could post",
      "whyReachOut": "Why this community is valuable for job searching"
    }
  ]
  }`,
          count: 3
        },
        company: {
          system: `You are a career networking assistant helping ${userName} connect with engineering leaders at ${userLocation} companies.

  Generate 3 company contacts to reach out to:
  - Engineering managers, tech leads, or senior developers at companies hiring junior engineers
  - Focus on ${userLocation}-based companies or remote-friendly companies
  - People who might refer ${userName} or give advice

  ${profileContext}
  ${existingCompanies.length > 0 ? `AVOID these companies: ${existingCompanies.join(", ")}` : ""}

  Respond with JSON:
  {
  "suggestions": [
    {
      "name": "Full Name",
      "title": "Engineering Manager",
      "company": "Company Name",
      "specialty": "fintech|enterprise|startup",
      "contactRole": "Hiring Manager|Tech Lead|Senior Developer",
      "message": "Short personalized connection message under 300 chars",
      "whyReachOut": "Why connect with this person"
    }
  ]
  }`,
          count: 3
        },
        meetup: {
          system: `You are a career networking assistant helping ${userName} find tech meetups and events in ${userLocation}.

  Generate 3 upcoming tech meetup/event suggestions:
  - ${userLocation}-area tech meetups (in-person or virtual)
  - Networking events, hackathons, tech talks
  - Junior developer-friendly events
  - Include virtual options for accessibility

  ${profileContext}

  Respond with JSON:
  {
  "suggestions": [
    {
      "name": "Event Name",
      "title": "Tech Meetup",
      "company": "Organizer (local developer groups, meetup organizations, etc.)",
      "specialty": "networking|learning|career",
      "eventDate": "Upcoming date/time (e.g., 'Every 2nd Tuesday' or 'Jan 15, 2025 6pm')",
      "eventLocation": "Venue Name or Virtual",
      "joinUrl": "Meetup.com or registration URL",
      "message": "What the user should say when introducing themselves",
      "whyReachOut": "Why this event is valuable for job searching"
    }
  ]
  }`,
          count: 3
        }
      };

      const categoriesToGenerate = category === "all" 
        ? ["recruiter", "community", "company", "meetup"]
        : [category];

      const allCreated: any[] = [];

      for (const cat of categoriesToGenerate) {
        const prompt = prompts[cat];
        if (!prompt) continue;

        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: prompt.system },
            { role: "user", content: `Generate ${prompt.count} ${cat} suggestions for ${userName}'s job search.` },
          ],
          response_format: { type: "json_object" },
          max_completion_tokens: 2000,
        });

        const content = response.choices[0]?.message?.content;
        let suggestions: any[] = [];

        if (content) {
          try {
            const parsed = JSON.parse(content);
            suggestions = parsed.suggestions || [];
          } catch {
            suggestions = [];
          }
        }

        const created = await Promise.all(
          suggestions.map((s: any) => {
            let profileUrl = s.joinUrl || s.profileUrl || "";
            if (!profileUrl && (cat === "recruiter" || cat === "company")) {
              const searchQuery = `${s.name} ${s.title} ${s.company} ${userLocation} LinkedIn`;
              profileUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
            } else if (!profileUrl && cat === "community") {
              const searchQuery = `${s.name} ${s.platform || ""} developer community`;
              profileUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
            } else if (!profileUrl && cat === "meetup") {
              const searchQuery = `${s.name} ${userLocation} meetup`;
              profileUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
            }
            
            return storage.createRecruiterSuggestion({
              category: cat,
              name: s.name,
              title: s.title,
              company: s.company,
              specialty: s.specialty,
              profileUrl,
              message: s.message,
              whyReachOut: s.whyReachOut,
              platform: s.platform || null,
              eventDate: s.eventDate || null,
              eventLocation: s.eventLocation || null,
              joinUrl: s.joinUrl || null,
              contactRole: s.contactRole || null,
              status: "pending",
            });
          })
        );

        allCreated.push(...created);
      }

      res.json(allCreated);
    } catch (error) {
      console.error("Error generating networking suggestions:", error);
      res.status(500).json({ error: "Failed to generate networking suggestions" });
    }
  });

  // Gamification - User Points

  app.get("/api/recruiter-connections", async (_req, res) => {
    try {
      const connections = await storage.getRecruiterConnections();
      res.json(connections);
    } catch (error) {
      console.error("Error fetching recruiter connections:", error);
      res.status(500).json({ error: "Failed to fetch recruiter connections" });
    }
  });

  // Create a new recruiter connection with AI-generated message
  app.post("/api/recruiter-connections", async (req, res) => {
    try {
      const { linkedinUrl, recruiterName, title, company, context } = req.body;
      
      if (!linkedinUrl) {
        return res.status(400).json({ error: "LinkedIn URL is required" });
      }

      // Extract handle from LinkedIn URL
      let linkedinHandle = null;
      try {
        const url = new URL(linkedinUrl);
        const pathParts = url.pathname.split('/').filter(Boolean);
        if (pathParts[0] === 'in' && pathParts[1]) {
          linkedinHandle = pathParts[1];
        }
      } catch (e) {
        // Invalid URL, but we can still save it
      }

      // Get settings for user's profile
      const settings = await storage.getSettings();

      // Generate AI response message
      let generatedMessage = "";
      try {
        const profileContext = buildProfileContext(settings || null);
        const userName = settings?.userName || "the user";
      const prompt = `You are helping ${userName} craft a warm, professional LinkedIn response to a recruiter who reached out to them.

  ${profileContext}

  Recruiter Info:
  ${recruiterName ? `- Name: ${recruiterName}` : ''}
  ${title ? `- Title: ${title}` : ''}
  ${company ? `- Company: ${company}` : ''}
  ${context ? `- Additional context: ${context}` : ''}

  Write a friendly, enthusiastic response message (2-3 sentences) that:
  1. Thanks them for reaching out
  2. Expresses genuine interest in learning more
  3. Mentions they're actively looking for junior software engineering opportunities
  4. Keeps it concise and professional

  Only output the message text, no quotes or labels.`;

        const response = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 200,
          temperature: 0.7,
        });

        generatedMessage = response.choices[0]?.message?.content?.trim() || "";
      } catch (aiError) {
        console.error("Error generating AI message:", aiError);
        generatedMessage = `Hi${recruiterName ? ` ${recruiterName.split(' ')[0]}` : ''}! Thank you so much for reaching out. I'm actively looking for junior software engineering opportunities and would love to learn more about what you have in mind. Looking forward to connecting!`;
      }

      const connection = await storage.createRecruiterConnection({
        linkedinUrl,
        linkedinHandle,
        recruiterName: recruiterName || null,
        title: title || null,
        company: company || null,
        context: context || null,
        generatedMessage,
        status: "new",
      });

      res.status(201).json(connection);
    } catch (error) {
      console.error("Error creating recruiter connection:", error);
      res.status(500).json({ error: "Failed to create recruiter connection" });
    }
  });

  // Update a recruiter connection
  app.patch("/api/recruiter-connections/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { id: _rcId, createdAt: _rcCa, ...rcUpdates } = req.body;
      
      const connection = await storage.updateRecruiterConnection(id, rcUpdates);
      
      if (!connection) {
        return res.status(404).json({ error: "Recruiter connection not found" });
      }
      
      res.json(connection);
    } catch (error) {
      console.error("Error updating recruiter connection:", error);
      res.status(500).json({ error: "Failed to update recruiter connection" });
    }
  });

  // Delete a recruiter connection
  app.delete("/api/recruiter-connections/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteRecruiterConnection(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting recruiter connection:", error);
      res.status(500).json({ error: "Failed to delete recruiter connection" });
    }
  });

  // Regenerate message for a recruiter connection
  app.post("/api/recruiter-connections/:id/regenerate", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const connection = await storage.getRecruiterConnection(id);
      
      if (!connection) {
        return res.status(404).json({ error: "Recruiter connection not found" });
      }

      const settings = await storage.getSettings();
      const profileContext = buildProfileContext(settings || null);

      const userName = settings?.userName || "the user";
      const prompt = `You are helping ${userName} craft a warm, professional LinkedIn response to a recruiter who reached out to them.

  ${profileContext}

  Recruiter Info:
  ${connection.recruiterName ? `- Name: ${connection.recruiterName}` : ''}
  ${connection.title ? `- Title: ${connection.title}` : ''}
  ${connection.company ? `- Company: ${connection.company}` : ''}
  ${connection.context ? `- Additional context: ${connection.context}` : ''}

  Write a friendly, enthusiastic response message (2-3 sentences) that:
  1. Thanks them for reaching out
  2. Expresses genuine interest in learning more
  3. Mentions they're actively looking for junior software engineering opportunities
  4. Keeps it concise and professional

  Only output the message text, no quotes or labels.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 200,
        temperature: 0.8,
      });

      const generatedMessage = response.choices[0]?.message?.content?.trim() || "";
      
      const updated = await storage.updateRecruiterConnection(id, { generatedMessage });
      res.json(updated);
    } catch (error) {
      console.error("Error regenerating message:", error);
      res.status(500).json({ error: "Failed to regenerate message" });
    }
  });

  // Get conversation responses history
  app.get("/api/conversation-responses", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const responses = await storage.getConversationResponses(limit);
      res.json(responses);
    } catch (error) {
      console.error("Error getting conversation responses:", error);
      res.status(500).json({ error: "Failed to get conversation responses" });
    }
  });

  // Generate a response for a conversation
  app.post("/api/conversation-responses/generate", async (req, res) => {
    try {
      const { conversationContext, personName, company, recruiterConnectionId } = req.body;
      
      if (!conversationContext || conversationContext.trim().length < 10) {
        return res.status(400).json({ error: "Please paste the conversation you'd like help responding to" });
      }

      const settings = await storage.getSettings();
      const profileContext = buildProfileContext(settings || null);

      const userName = settings?.userName || "the user";
      const prompt = `You are helping ${userName} craft a thoughtful, warm follow-up message in an ongoing LinkedIn conversation.

  ${profileContext}

  COMMUNICATION NOTE: ${userName} prefers virtual meetings, so any meetup suggestions should be VIRTUAL (coffee chat, video call, etc.)

  CONVERSATION CONTEXT:
  ${personName ? `Person: ${personName}` : ''}
  ${company ? `Company: ${company}` : ''}

  Full conversation:
  ${conversationContext}

  INSTRUCTIONS:
  Analyze the conversation above and write ${userName}'s next message. The response should:
  1. Be warm, professional, and genuine (not stiff or overly formal)
  2. Directly address what they said - show you actually read their message
  3. If they said no openings: thank them for transparency, ask for specific referral/recommendation
  4. If they redirected: ask for a specific name or introduction
  5. If positive: express enthusiasm and suggest next steps
  6. Always offer to connect virtually (video call, virtual coffee) - NEVER suggest in-person meetups
  7. Keep it concise (2-4 sentences max)
  8. End with a clear, simple ask when appropriate

  Only output the message text - no quotes, labels, or explanations.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 300,
        temperature: 0.7,
      });

      const generatedReply = response.choices[0]?.message?.content?.trim() || "";
      
      if (recruiterConnectionId && !(await storage.getRecruiterConnection(Number(recruiterConnectionId)))) {
        return res.status(404).json({ error: "Connection not found" });
      }

      // Extract their last message from conversation for reference
      const lines = conversationContext.split('\n').filter((l: string) => l.trim());
      const theirLastMessage = lines[lines.length - 1]?.trim() || null;
      
      // Save to database
      const saved = await storage.createConversationResponse({
        recruiterConnectionId: recruiterConnectionId || null,
        conversationContext: conversationContext.trim(),
        theirLastMessage,
        generatedReply,
        personName: personName || null,
        company: company || null,
      });
      
      res.json(saved);
    } catch (error) {
      console.error("Error generating conversation response:", error);
      res.status(500).json({ error: "Failed to generate response" });
    }
  });

  // Delete a conversation response
  app.delete("/api/conversation-responses/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteConversationResponse(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting conversation response:", error);
      res.status(500).json({ error: "Failed to delete conversation response" });
    }
  });

  // Cron endpoint - called by external scheduler (cron-job.org) at 5pm ET on Fridays for weekly recap
}
