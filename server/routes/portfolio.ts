import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { openai, buildProfileContext, toESTDateStr } from "./helpers";
import { insertPortfolioBacklogSchema } from "@shared/schema";

export function registerPortfolioRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/portfolio-backlog", async (req, res) => {
    try {
      const backlog = await storage.getPortfolioBacklog();
      res.json(backlog);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch portfolio backlog" });
    }
  });

  app.post("/api/portfolio-backlog", async (req, res) => {
    try {
      const data = insertPortfolioBacklogSchema.parse(req.body);
      const item = await storage.createPortfolioBacklogItem(data);
      res.status(201).json(item);
    } catch (error) {
      res.status(400).json({ error: "Invalid portfolio item data" });
    }
  });

  app.patch("/api/portfolio-backlog/:id", async (req, res) => {
    try {
      const itemId = parseInt(req.params.id);
      const currentItem = await storage.getPortfolioBacklogItem(itemId);
      if (!currentItem) {
        return res.status(404).json({ error: "Portfolio item not found" });
      }

      // Validate status if provided
      const validStatuses = ["not_started", "in_progress", "completed"];
      if (req.body.status && !validStatuses.includes(req.body.status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(", ")}` });
      }

      // Validate progress if provided
      if (req.body.progress !== undefined) {
        const progress = Number(req.body.progress);
        if (isNaN(progress) || progress < 0 || progress > 100) {
          return res.status(400).json({ error: "Progress must be a number between 0 and 100" });
        }
      }

      // Validate difficulty if provided
      if (req.body.difficulty !== undefined) {
        const difficulty = Number(req.body.difficulty);
        if (isNaN(difficulty) || difficulty < 1 || difficulty > 3) {
          return res.status(400).json({ error: "Difficulty must be 1, 2, or 3" });
        }
      }

      const newStatus = req.body.status;
      const oldStatus = currentItem.status;

      const item = await storage.updatePortfolioBacklogItem(itemId, req.body);
      if (!item) {
        return res.status(404).json({ error: "Portfolio item not found" });
      }

      // Automation: Create tasks and wins based on status changes
      if (newStatus && newStatus !== oldStatus) {
        const today = toESTDateStr(new Date());

        if (newStatus === "in_progress") {
          // Auto-create multiple tasks for this project
          await storage.createTask({
            title: `Set up ${item.title} project repository`,
            description: `Create a new GitHub repo for ${item.title}, initialize with README, .gitignore, and project structure`,
            category: "portfolio",
            completed: false,
          });

          await storage.createTask({
            title: `Build core features for ${item.title}`,
            description: item.requirements?.length 
              ? `Focus on: ${item.requirements.slice(0, 2).join(", ")}`
              : `Implement the main functionality for ${item.title}`,
            category: "portfolio",
            completed: false,
          });

          await storage.createTask({
            title: `Add README and docs to ${item.title}`,
            description: `Write a professional README with project description, tech stack (${item.technologies?.join(", ") || "your chosen stack"}), setup instructions, and screenshots`,
            category: "portfolio",
            completed: false,
          });

          await storage.createTask({
            title: `Deploy ${item.title} live`,
            description: `Deploy the project so it's accessible online - makes your portfolio much stronger for recruiters`,
            category: "portfolio",
            completed: false,
          });

          // Award points for starting project
          await storage.addPoints(15, "project_started", `Started project: ${item.title}`);
          
          // Check badge threshold
          const allProjects = await storage.getPortfolioBacklog();
          const startedCount = allProjects.filter(p => p.status === "in_progress" || p.status === "completed").length;
          if (startedCount === 1) await storage.awardBadge("first_project");
        }

        if (newStatus === "completed") {
          // Auto-log win for completing a project
          await storage.createWin({
            title: `Completed: ${item.title}`,
            description: `Finished building a ${item.category} project that ${item.whyItHelps?.toLowerCase() || "strengthens your portfolio"}`,
            type: "project_completed",
            date: today,
          });

          // Award points for completing project
          await storage.addPoints(50, "project_completed", `Completed project: ${item.title}`);
          await storage.awardBadge("project_completed");
          
          // Check badge threshold for multiple projects
          const allProjects = await storage.getPortfolioBacklog();
          const completedCount = allProjects.filter(p => p.status === "completed").length;
          if (completedCount === 3) await storage.awardBadge("three_projects");
        }
      }

      res.json(item);
    } catch (error) {
      console.error("Failed to update portfolio item:", error);
      res.status(500).json({ error: "Failed to update portfolio item" });
    }
  });

  app.get("/api/portfolio-backlog/:id", async (req, res) => {
    try {
      const item = await storage.getPortfolioBacklogItem(parseInt(req.params.id));
      if (!item) {
        return res.status(404).json({ error: "Portfolio item not found" });
      }
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch portfolio item" });
    }
  });

  app.delete("/api/portfolio-backlog/:id", async (req, res) => {
    try {
      const deleted = await storage.deletePortfolioBacklogItem(parseInt(req.params.id));
      if (!deleted) {
        return res.status(404).json({ error: "Portfolio item not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete portfolio item" });
    }
  });

  app.post("/api/portfolio-backlog/:id/generate-steps", async (req, res) => {
    try {
      const item = await storage.getPortfolioBacklogItem(parseInt(req.params.id));
      if (!item) {
        return res.status(404).json({ error: "Portfolio item not found" });
      }

      const settings = await storage.getSettings();
      const userName = (settings as any)?.userName || "the user";

      const systemPrompt = `You are a patient coding mentor helping ${userName}, a junior developer, build portfolio projects.

  Generate a step-by-step implementation guide for this project. Each step should be:
  - Clear and specific (one action per step)
  - Small enough to complete in 15-30 minutes
  - Written in simple, encouraging language
  - Actionable (start with a verb)

  Project: ${item.title}
  Description: ${item.description}
  Technologies: ${item.technologies?.join(", ") || "Not specified"}
  ${item.industry ? `Industry: ${item.industry}` : ""}

  Requirements to fulfill:
  ${item.requirements?.map((r, i) => `${i + 1}. ${r}`).join("\n") || "None specified"}

  Generate 10-15 implementation steps. Format as JSON:
  {
  "steps": [
    "Step 1 description",
    "Step 2 description",
    ...
  ]
  }`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Generate the step-by-step implementation guide." },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 2000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from AI");
      }

      const result = JSON.parse(content);
      const updated = await storage.updatePortfolioBacklogItem(parseInt(req.params.id), {
        detailedSteps: result.steps,
      });

      res.json(updated);
    } catch (error) {
      console.error("Error generating steps:", error);
      res.status(500).json({ error: "Failed to generate steps" });
    }
  });

  // Generate full project documentation (specs + README + steps + business value)
  app.post("/api/portfolio-backlog/:id/generate-docs", async (req, res) => {
    try {
      const item = await storage.getPortfolioBacklogItem(parseInt(req.params.id));
      if (!item) {
        return res.status(404).json({ error: "Portfolio item not found" });
      }

      const industryContext: Record<string, string> = {
        fintech: "Financial technology companies processing billions in transactions, where reliability and security directly impact user trust and regulatory compliance",
        healthcare: "Healthcare systems where software quality affects patient outcomes, HIPAA compliance is mandatory, and integration with existing medical systems is critical",
        ecommerce: "Online retail where conversion rates, page load times, and checkout friction directly impact revenue - every 100ms of latency costs sales",
        social: "Social platforms where user engagement, content moderation, and real-time interactions determine platform growth and advertiser revenue",
        gaming: "Gaming companies where performance, low latency, and engaging user experiences are non-negotiable for player retention",
        productivity: "B2B SaaS where user onboarding, feature adoption, and workflow automation directly correlate with subscription retention",
        edtech: "Educational technology where learning outcomes, student engagement tracking, and instructor tools impact institutional adoption",
      };

      const settings2 = await storage.getSettings();
      const userName2 = (settings2 as any)?.userName || "the user";

      const systemPrompt = `You are a senior engineering leader and career coach helping ${userName2}, a junior software engineer, build portfolio projects that will land them a job.

  CRITICAL: ${userName2} needs to understand WHY this project matters, not just HOW to build it. Every artifact must connect technical work to business value.

  Project: ${item.title}
  Description: ${item.description}
  Technologies: ${item.technologies?.join(", ") || "Not specified"}
  Industry: ${item.industry || "General SaaS"}
  Industry Context: ${item.industry ? industryContext[item.industry] || "Technology companies building scalable solutions" : "Technology companies building scalable solutions"}
  Difficulty: ${item.difficulty}/3
  Estimated Hours: ${item.estimatedHours}

  Requirements:
  ${item.requirements?.map((r, i) => `${i + 1}. ${r}`).join("\n") || "None specified"}

  Generate COMPREHENSIVE documentation with strong business value focus:

  1. **businessContext** (2-3 paragraphs): The real-world business context. Why do companies build this? What market need does it address? What's the competitive landscape? Include specific examples of companies that have built similar solutions and why.

  2. **targetUsers** (2-3 paragraphs): Who actually uses this type of system? Describe their daily pain points, what they're trying to accomplish, and how this solution transforms their workflow. Make it vivid and relatable.

  3. **problemsSolved** (array of 4-5 strings): Specific business problems this project demonstrates ${userName2} can solve. Each should be a complete sentence starting with a verb, focused on BUSINESS outcomes (not technical tasks). Example: "Reduces customer churn by providing real-time usage insights that enable proactive outreach"

  4. **quantifiableImpact** (array of 4-5 strings): Realistic metrics and KPIs this type of project typically improves. Frame as achievements ${userName2} could discuss. Example: "Decreased page load time by 40%, improving conversion rates" or "Automated manual process saving 10+ hours per week"

  5. **interviewTalkingPoints** (array of 5-6 strings): Complete sentences ${userName2} can use in interviews to discuss this project. Each should demonstrate: a) understanding of business context, b) technical decision-making, c) results orientation. Example: "I chose PostgreSQL over MongoDB because the relational data model better supported the complex queries needed for financial reporting, which was the primary use case for this dashboard."

  6. **resumeBullets** (array of 4-5 strings): Ready-to-use resume bullet points following the format: Action verb + what you built + business impact. Example: "Engineered real-time notification system processing 10K+ events/day, reducing user response time by 60%"

  7. **whyItHelps** (1 paragraph): Direct explanation of why this specific project will help ${userName2} get hired. Connect the skills demonstrated to what employers are looking for in junior developers.

  8. **detailedSpecs**: Technical specification document that OPENS with a "Business Requirements" section explaining the business context, then covers:
   - Business Requirements & Success Criteria (what does success look like from a business perspective?)
   - User Stories (as a [user type], I want [action] so that [business benefit])
   - Architecture overview
   - Data models and database schema
   - API endpoints with expected request/response
   - Component structure
   - Security & authentication approach
   - Third-party integrations
   - Testing strategy (including how to validate business requirements are met)
   - Deployment and monitoring considerations

  9. **readme**: Professional README.md that leads with the problem being solved and business value, then covers:
   - Project title with badges
   - Problem Statement (what problem does this solve?)
   - Solution Overview (how does this project solve it?)
   - Key Features (tied to user benefits)
   - Tech stack with brief justification for each choice
   - Getting started / Installation
   - Usage examples with screenshots placeholder
   - API documentation (if applicable)
   - Contributing guidelines
   - License

  10. **steps** (12-15 strings): Implementation steps that include context on WHY each step matters:
    - Each step should be clear and completable in 15-30 minutes
    - Include brief rationale connecting to business value where relevant
    - Start with verbs
    - Keep language simple and encouraging

  Format response as JSON with all these fields.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Generate complete project documentation with comprehensive business value context, technical specs, README, and implementation steps. Make the business value crystal clear throughout." },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 8000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from AI");
      }

      const result = JSON.parse(content);
      const updated = await storage.updatePortfolioBacklogItem(parseInt(req.params.id), {
        detailedSpecs: result.detailedSpecs,
        readme: result.readme,
        detailedSteps: result.steps,
        whyItHelps: result.whyItHelps,
        businessContext: result.businessContext,
        targetUsers: result.targetUsers,
        problemsSolved: result.problemsSolved,
        quantifiableImpact: result.quantifiableImpact,
        interviewTalkingPoints: result.interviewTalkingPoints,
        resumeBullets: result.resumeBullets,
      });

      res.json(updated);
    } catch (error) {
      console.error("Error generating docs:", error);
      res.status(500).json({ error: "Failed to generate documentation" });
    }
  });

  // Generate portfolio projects
  app.post("/api/generate-portfolio-projects", async (req, res) => {
    try {
      const { industry } = req.body || {};
      const settings = await storage.getSettings();

      const industries = {
        fintech: "Financial Technology (fintech) - payment systems, banking apps, trading platforms, budgeting tools",
        healthcare: "Healthcare & MedTech - patient portals, appointment systems, health tracking, telemedicine",
        ecommerce: "E-commerce & Retail - online stores, inventory management, product catalogs, checkout systems",
        edtech: "Education Technology - learning platforms, course management, quiz systems, student dashboards",
        saas: "SaaS & Productivity - project management, team collaboration, workflow automation, dashboards",
        social: "Social & Media - social networks, content platforms, messaging, user engagement features",
        climate: "Climate & Sustainability - carbon tracking, energy monitoring, sustainability dashboards",
        gaming: "Gaming & Entertainment - game mechanics, leaderboards, achievements, interactive experiences",
      };

      const selectedIndustry = industry && industries[industry as keyof typeof industries]
        ? industries[industry as keyof typeof industries]
        : null;

      const userSkills = settings?.skills || [];
      const skillsList = userSkills.join(", ");

      const userName = (settings as any)?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";

      const systemPrompt = `You are a career coach helping ${userName}, a junior-to-mid level software engineer in ${userLocation}, build an impressive portfolio.

  ## ${userName}'s Current Skills
  Based on their profile, ${userName} is proficient in: ${skillsList}

  STRONG SKILLS (use these as foundation):
  ${userSkills.slice(0, 5).map(s => `- ${s}`).join("\n")}

  SKILL GAPS (stretch goals for growth - suggest these in projects):
  - Node.js/Express backend (many employers want JavaScript full-stack)
  - PostgreSQL (production-grade relational databases)
  - Testing (unit tests, integration tests, test-driven development)
  - CI/CD automation (GitHub Actions, deployment pipelines)
  - Authentication systems (OAuth, JWT, sessions)

  ## Project Design Philosophy
  Each project should:
  1. BUILD ON the user's existing strengths so they can move quickly
  2. INTRODUCE 1-2 gap skills per project (not all at once - that's overwhelming)
  3. BE ACHIEVABLE in the estimated hours - accurate, realistic time estimates matter
  4. RESULT IN something demo-worthy for interviews

  ${selectedIndustry ? `## Industry Focus
  Generate ALL 5 projects for the ${selectedIndustry} industry. 
  Include a variety of project types (backend, fullstack, ai, frontend) so the user has options within this industry.` : `## Industry Mix
  Generate projects spread across different industries (1-2 each from fintech, healthcare, ecommerce, edtech, saas).`}

  ## Generate ${selectedIndustry ? '5' : '6'} Projects
  ${selectedIndustry ? 'All 5 projects must be for this specific industry.' : 'Spread across multiple industries.'}

  Include a mix of difficulties:
  - Easy (1): ~8-15 hours, uses mostly existing skills + 1 new concept
  - Medium (2): ~20-40 hours, combines 2-3 technologies with 1 gap skill
  - Challenging (3): ~50-80 hours, production-quality with multiple gap skills

  For each project provide:
  - title: Short, memorable project name
  - description: 2-3 sentences explaining what it does
  - category: "fullstack", "backend", "frontend", or "ai"
  - industry: "${selectedIndustry ? industry : 'one of: fintech, healthcare, ecommerce, edtech, saas, social, climate, gaming'}"
  - difficulty: 1, 2, or 3
  - estimatedHours: Realistic estimate (err on the generous side)
  - requirements: Array of 5-7 specific, checkable acceptance criteria
  - technologies: Array of specific tools/frameworks to use
  - skillGap: The main skill gap this project addresses (one of: "nodejs", "postgresql", "testing", "cicd", "auth")
  - whyItHelps: Why this project makes him more hireable

  Respond in JSON:
  {
  "projects": [
    {
      "title": "...",
      "description": "...",
      "category": "...",
      "industry": "${industry || '...'}",
      "difficulty": 2,
      "estimatedHours": 25,
      "requirements": ["...", "..."],
      "technologies": ["...", "..."],
      "skillGap": "nodejs",
      "whyItHelps": "..."
    }
  ]
  }`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: industry 
              ? `Generate 5 portfolio project ideas for ${userName}, ALL focused on the ${industry} industry. Include 2 easy, 2 medium, and 1 challenging project.`
              : `Generate 6 diverse portfolio project ideas for ${userName} across different industries (1-2 per industry).`,
          },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 5000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from AI");
      }

      const result = JSON.parse(content);

      // Save projects to backlog
      const savedProjects = [];
      for (let i = 0; i < result.projects.length; i++) {
        const project = result.projects[i];
        const saved = await storage.createPortfolioBacklogItem({
          title: project.title,
          description: project.description,
          category: project.category,
          industry: project.industry || industry || "saas",
          difficulty: project.difficulty,
          estimatedHours: project.estimatedHours,
          requirements: project.requirements,
          technologies: project.technologies,
          whyItHelps: project.whyItHelps,
          status: "not_started",
          progress: 0,
          priority: i,
        });
        savedProjects.push(saved);
      }

      res.json({ success: true, count: result.projects.length, projects: savedProjects });
    } catch (error) {
      console.error("Error generating portfolio projects:", error);
      res.status(500).json({ error: "Failed to generate portfolio projects" });
    }
  });

  // Wins
}
