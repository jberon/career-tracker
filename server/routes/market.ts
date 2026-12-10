import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { openai, buildProfileContext, toESTDateStr } from "./helpers";
import { z } from "zod";

export function registerMarketRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/hiring-news", async (req, res) => {
    try {
      const news = await storage.getHiringNews();
      const dismissals = await storage.getJobDismissals();
      
      // Filter out dismissed jobs based on company+title match
      const dismissedKeys = new Set(
        dismissals.map(d => `${d.company?.toLowerCase()}-${d.jobTitle?.toLowerCase()}`)
      );
      
      // Extract patterns from dismissals to filter future jobs
      const dismissedCompanies = new Set(
        dismissals.filter(d => d.reason === "wrong_industry" || d.reason === "not_interested")
          .map(d => d.company?.toLowerCase())
          .filter(Boolean)
      );
      
      const filteredNews = news.filter(item => {
        // Normalize the job title by stripping the "Company is hiring:" prefix
        const normalizedTitle = item.title
          ?.replace(`${item.company} is hiring: `, "")
          ?.toLowerCase() || "";
        
        // Check if this exact job was dismissed
        const jobKey = `${item.company?.toLowerCase()}-${normalizedTitle}`;
        if (dismissedKeys.has(jobKey)) return false;
        
        // If same company was dismissed multiple times, filter it out
        const companyDismissCount = dismissals.filter(
          d => d.company?.toLowerCase() === item.company?.toLowerCase()
        ).length;
        if (companyDismissCount >= 2) return false;
        
        return true;
      });
      
      res.json(filteredNews);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch hiring news" });
    }
  });

  // Hiring News - Clear all news
  app.delete("/api/hiring-news", async (req, res) => {
    try {
      await storage.clearHiringNews();
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to clear hiring news" });
    }
  });

  // Job Dismissals - Dismiss a job with feedback
  app.post("/api/job-dismissals", async (req, res) => {
    try {
      const jobDismissalInputSchema = z.object({
        jobTitle: z.string().min(1),
        company: z.string().min(1),
        reason: z.string().min(1),
        customReason: z.string().optional().nullable(),
      });
      const parsed = jobDismissalInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
      }
      const { jobTitle, company, reason, customReason } = parsed.data;
      
      // Extract keywords based on the reason
      let keywords: string[] = [];
      
      if (reason === "wrong_tech") {
        // Extract technology keywords from the job title
        const techKeywords = ["java", "c#", ".net", "ruby", "go", "rust", "scala", "kotlin", "swift", "android", "ios", "php", "perl", "cobol", "salesforce", "sap"];
        keywords = techKeywords.filter(tech => 
          jobTitle.toLowerCase().includes(tech) || (customReason && customReason.toLowerCase().includes(tech))
        );
        if (customReason) {
          // Add any custom tech mentioned
          const customTechs = customReason.split(/[,\s]+/).filter((w: string) => w.length > 2);
          keywords = [...keywords, ...customTechs];
        }
      } else if (reason === "too_senior") {
        keywords = ["senior", "lead", "principal", "staff", "architect"];
      } else if (reason === "wrong_industry") {
        const industries = ["finance", "banking", "insurance", "healthcare", "medical", "pharmaceutical", "defense", "government"];
        keywords = industries.filter(ind => 
          company.toLowerCase().includes(ind) || (customReason && customReason.toLowerCase().includes(ind))
        );
      }
      
      const dismissal = await storage.createJobDismissal({
        jobTitle,
        company,
        reason,
        customReason: customReason || null,
        keywords: keywords.length > 0 ? keywords : null,
      });
      
      // Note: Hiring news cleanup could be added here if needed
      
      res.json(dismissal);
    } catch (error) {
      console.error("Error creating job dismissal:", error);
      res.status(500).json({ error: "Failed to dismiss job" });
    }
  });

  // Job Dismissals - Get patterns for filtering
  app.get("/api/job-dismissals/patterns", async (req, res) => {
    try {
      const patterns = await storage.getDismissalPatterns();
      res.json(patterns);
    } catch (error) {
      res.status(500).json({ error: "Failed to get dismissal patterns" });
    }
  });

  // Job Dismissals - Get all dismissals
  app.get("/api/job-dismissals", async (req, res) => {
    try {
      const dismissals = await storage.getJobDismissals();
      res.json(dismissals);
    } catch (error) {
      res.status(500).json({ error: "Failed to get job dismissals" });
    }
  });

  // Saved Cover Letters - Get all
  app.get("/api/saved-cover-letters", async (req, res) => {
    try {
      const letters = await storage.getSavedCoverLetters();
      res.json(letters);
    } catch (error) {
      res.status(500).json({ error: "Failed to get saved cover letters" });
    }
  });

  // Saved Cover Letters - Create new
  app.post("/api/saved-cover-letters", async (req, res) => {
    try {
      const { company, title, jobUrl, coverLetter } = req.body;
      
      if (!company || !title || !coverLetter) {
        return res.status(400).json({ error: "Missing required fields" });
      }
      
      const letter = await storage.createSavedCoverLetter({
        company,
        title,
        jobUrl: jobUrl || null,
        coverLetter,
      });
      
      res.json(letter);
    } catch (error) {
      res.status(500).json({ error: "Failed to save cover letter" });
    }
  });

  // Saved Cover Letters - Delete
  app.delete("/api/saved-cover-letters/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteSavedCoverLetter(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete cover letter" });
    }
  });

  // Recruiter Suggestions - Get all

  app.post("/api/hiring-news/generate", async (req, res) => {
    try {
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
      const joobleApiKey = process.env.JOOBLE_API_KEY;

      if (!joobleApiKey) {
        return res.status(500).json({ error: "Jooble API key not configured" });
      }

      // Get user settings for skills-based matching
      const settings = await storage.getSettings();
      const userSkills = settings?.skills || [];
      const skillsList = userSkills.join(", ");

      // Get existing news to avoid duplicates
      const existingNews = await storage.getHiringNews();
      const existingUrls = new Set(existingNews.map(n => n.sourceUrl).filter(Boolean));

      // Search 7 main industries - each will get up to 10 jobs (mix of local and remote)
      const industrySearches = [
        { keywords: "junior software developer", industry: "tech" },
        { keywords: "junior developer healthcare hospital medical", industry: "healthcare" },
        { keywords: "junior software engineer fintech financial bank payment", industry: "fintech" },
        { keywords: "junior developer ecommerce retail shopping", industry: "retail" },
        { keywords: "junior developer startup early stage", industry: "startup" },
        { keywords: "junior software engineer saas cloud software service", industry: "saas" },
        { keywords: "junior software developer enterprise corporate", industry: "enterprise" },
      ];

      // Fetch jobs from multiple industry searches - local first, then remote
      const allJobs: Array<{ title: string; company: string; snippet: string; link: string; source: string; industry: string; location: string; locationType: string }> = [];
      
      // Search locally first - get 6 jobs per industry
      for (const search of industrySearches) {
        try {
          const joobleResponse = await fetch(`https://jooble.org/api/${joobleApiKey}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              keywords: search.keywords + " full time",
              location: settings?.preferredLocations?.[0] || "Remote",
              radius: 50,
              page: 1,
            }),
          });

          if (joobleResponse.ok) {
            const data = await joobleResponse.json();
            const searchJobs = (data.jobs || []).slice(0, 6).map((job: { title: string; company: string; snippet: string; link: string; source: string; location: string }) => ({
              ...job,
              industry: search.industry,
              location: job.location || settings?.preferredLocations?.[0] || "Remote",
              locationType: "onsite",
            }));
            allJobs.push(...searchJobs);
          }
        } catch (err) {
          console.error(`Failed to fetch ${search.industry} local jobs:`, err);
        }
      }

      // Search for remote jobs to supplement - get 6 jobs per industry
      for (const search of industrySearches) {
        try {
          const joobleResponse = await fetch(`https://jooble.org/api/${joobleApiKey}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              keywords: search.keywords + " remote full time",
              location: "Remote",
              page: 1,
            }),
          });

          if (joobleResponse.ok) {
            const data = await joobleResponse.json();
            const searchJobs = (data.jobs || []).slice(0, 6).map((job: { title: string; company: string; snippet: string; link: string; source: string; location: string }) => ({
              ...job,
              industry: search.industry,
              location: job.location || "Remote",
              locationType: "remote",
            }));
            allJobs.push(...searchJobs);
          }
        } catch (err) {
          console.error(`Failed to fetch ${search.industry} remote jobs:`, err);
        }
      }

      // Deduplicate by job link and skip jobs already in database
      const seenLinks = new Set<string>();
      const jobs = allJobs.filter(job => {
        if (seenLinks.has(job.link)) return false;
        if (existingUrls.has(job.link)) return false;
        seenLinks.add(job.link);
        return true;
      });

      // Filter for junior-friendly software engineering roles only
      const seniorKeywords = ["senior", "lead", "principal", "staff", "manager", "director", "architect", "sr.", "sr "];
      const excludeKeywords = ["accountant", "accounting", "nurse", "nursing", "therapist", "pharmacist", "physician", "medical assistant", "dental", "dental hygienist", "radiology", "technician", "mechanic", "electrician", "plumber", "hvac", "driver", "warehouse", "retail associate", "cashier", "sales representative", "customer service", "administrative", "receptionist", "secretary", "clerk", "teacher", "instructor", "trainer"];
      const softwareKeywords = ["software", "developer", "engineer", "programming", "frontend", "backend", "fullstack", "full-stack", "full stack", "web dev", "react", "python", "javascript", "typescript", "node", "api", "coding", "programmer"];
      
      const filteredJobs = jobs
        .filter((job: { title: string; snippet: string; industry: string; location: string; locationType: string }) => {
          const titleLower = job.title.toLowerCase();
          const snippetLower = (job.snippet || "").toLowerCase();
          const combined = titleLower + " " + snippetLower;
          
          // Exclude senior roles
          const isSenior = seniorKeywords.some(kw => titleLower.includes(kw.toLowerCase()));
          if (isSenior) return false;
          
          // Exclude non-tech jobs
          const isExcluded = excludeKeywords.some(kw => titleLower.includes(kw));
          if (isExcluded) return false;
          
          // Must be software-related
          const isSoftware = softwareKeywords.some(kw => combined.includes(kw));
          return isSoftware;
        })
        .slice(0, 70);

      // Clean HTML entities, tags, and API metadata from text
      const cleanText = (text: string): string => {
        if (!text) return "";
        return text
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/<\/?b>/g, "")
          .replace(/<\/?i>/g, "")
          .replace(/<\/?strong>/g, "")
          .replace(/<\/?em>/g, "")
          .replace(/<[^>]*>/g, "")
          // Remove common API metadata patterns
          .replace(/\.\.\.Posted:[^.]+\./g, "")
          .replace(/Posted:\s*[A-Za-z]+\s*\d+,?\s*\d*/g, "")
          .replace(/Category:[^.]+/g, "")
          .replace(/Subcategory:[^.]+/g, "")
          .replace(/Schedule:[^.]+/g, "")
          .replace(/Shift:[^.]+/g, "")
          .replace(/Travel:[^.]+/g, "")
          .replace(/Obtain:[^.]+/g, "")
          .replace(/Potential for Remote Work:[^.]+/g, "")
          .replace(/Job Type:[^.]+/g, "")
          .replace(/Pay:\s*\$[^\s.]+/g, "")
          .replace(/Duration:\s*[^\s.]+/g, "")
          .replace(/Location Remote/g, "Remote position")
          .replace(/\s+/g, " ")
          .replace(/\.\.\./g, "...")
          .replace(/\s*\.\s*\.\s*/g, ". ")
          .trim();
      };
      
      // Generate a clean fallback summary when AI doesn't provide one
      const generateFallbackSummary = (title: string, company: string, snippet: string): string => {
        const cleanedSnippet = cleanText(snippet);
        
        // Try to extract meaningful description from snippet
        const sentences = cleanedSnippet.split(/[.!?]+/).filter(s => s.trim().length > 20);
        const meaningfulSentence = sentences.find(s => 
          !s.toLowerCase().includes("posted") && 
          !s.toLowerCase().includes("category") &&
          !s.toLowerCase().includes("schedule") &&
          s.trim().length > 30
        );
        
        if (meaningfulSentence && meaningfulSentence.trim().length > 40) {
          return meaningfulSentence.trim().slice(0, 200) + (meaningfulSentence.length > 200 ? "..." : "");
        }
        
        // If no good sentence, create a generic but helpful summary
        return `${company} is looking for a ${title}. Review the full job posting to see requirements and apply.`;
      };

      // Determine industry from job details
      const getIndustry = (title: string, snippet: string): string => {
        const combined = (title + " " + snippet).toLowerCase();
        if (combined.includes("fintech") || combined.includes("bank") || combined.includes("financial")) return "fintech";
        if (combined.includes("health") || combined.includes("medical") || combined.includes("pharma")) return "healthcare";
        if (combined.includes("startup")) return "startup";
        if (combined.includes("saas") || combined.includes("software as a service")) return "saas";
        if (combined.includes("enterprise")) return "enterprise";
        if (combined.includes("marketing") || combined.includes("advertis")) return "marketing";
        if (combined.includes("retail") || combined.includes("ecommerce") || combined.includes("e-commerce")) return "retail";
        return "tech";
      };

      // Use AI to filter and generate summaries for relevant jobs only
      const jobsForAI = filteredJobs.map((job: { title: string; company: string; snippet: string; industry: string; location: string; locationType: string }) => ({
        title: job.title,
        company: job.company,
        description: cleanText(job.snippet),
        industry: job.industry,
        location: job.location,
        locationType: job.locationType,
      }));

      const userName = settings?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";

      const aiPrompt = `You are helping ${userName}, a junior software engineer in ${userLocation}, find RELEVANT job listings. Keep explanations SHORT and CLEAR.

  ${userName}'s skills: ${skillsList}

  IMPORTANT: Only include jobs that ACTUALLY match ${userName}'s software engineering skills. 
  EXCLUDE jobs that are:
  - Non-technical (accountant, analyst, sales, marketing, HR, recruiter)
  - Require technologies ${userName} doesn't know (Java, C#, .NET, Ruby, Go) unless also using their skills
  - Senior/Lead roles requiring 5+ years experience
  - Completely unrelated to software development

  For each RELEVANT job, provide:
  1. isRelevant: true (only include if truly relevant)
  2. summary: A 1-2 sentence plain English explanation
  3. relevance: Why this job matches ${userName}'s skills specifically
  4. actionItem: One clear next step
  5. industry: Assign the most fitting industry based on the company/role:
   - "fintech" for banking, payments, financial services
   - "healthcare" for medical, health, pharma companies
   - "retail" for ecommerce, retail, consumer goods
   - "saas" for B2B software companies
   - "startup" for small/early-stage companies
   - "enterprise" for large corporations
   - "tech" for general tech companies

  Jobs to evaluate:
  ${JSON.stringify(jobsForAI, null, 2)}

  Respond with JSON (ONLY include relevant jobs):
  {
  "jobs": [
    {
      "title": "exact job title from input",
      "isRelevant": true,
      "summary": "Plain English summary",
      "relevance": "How it matches the user's skills",
      "actionItem": "One clear action",
      "industry": "tech|fintech|healthcare|retail|saas|startup|enterprise"
    }
  ]
  }`;

      let aiSummaries: Record<string, { summary: string; relevance: string; actionItem: string; isRelevant: boolean; industry: string }> = {};
      
      try {
        const aiResponse = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: aiPrompt }],
          response_format: { type: "json_object" },
          max_completion_tokens: 2000,
        });

        const aiContent = aiResponse.choices[0]?.message?.content;
        if (aiContent) {
          const parsed = JSON.parse(aiContent);
          (parsed.jobs || []).forEach((job: { title: string; summary: string; relevance: string; actionItem: string; isRelevant: boolean; industry: string }) => {
            aiSummaries[job.title] = {
              summary: job.summary,
              relevance: job.relevance,
              actionItem: job.actionItem,
              isRelevant: job.isRelevant !== false,
              industry: job.industry || "tech",
            };
          });
        }
      } catch (aiError) {
        console.error("AI summary generation failed, using defaults:", aiError);
      }

      const generateSearchUrl = (company: string, title: string, source: string | null | undefined) => {
        const searchQuery = `${title} ${company}`.trim();
        if ((source || "").toLowerCase().includes("indeed")) {
          return `https://www.indeed.com/jobs?q=${encodeURIComponent(searchQuery)}&sort=date`;
        }
        return `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(searchQuery)}&f_E=2&sortBy=R`;
      };

      const getSourceName = (source: string | null | undefined, link: string | null | undefined) => {
        const safeLink = (link || "").toLowerCase();
        const safeSource = (source || "").toLowerCase();
        if (safeLink.includes("indeed.com") || safeSource.includes("indeed")) return "Indeed";
        if (safeLink.includes("linkedin.com") || safeSource.includes("linkedin")) return "LinkedIn";
        return source || "Job Board";
      };

      const created = await Promise.all(
        filteredJobs.map((job: { title: string; company: string; snippet: string; link: string; source: string; industry: string; location: string; locationType: string }) => {
          const aiData = aiSummaries[job.title];
          const sourceName = getSourceName(job.source, job.link);
          const sourceUrl = job.link || generateSearchUrl(job.company, job.title, job.source);
          return storage.createHiringNews({
            title: `${job.company} is hiring: ${job.title}`,
            summary: aiData?.summary || generateFallbackSummary(job.title, job.company, job.snippet),
            company: job.company,
            category: "hiring",
            industry: aiData?.industry || job.industry || getIndustry(job.title, job.snippet || ""),
            relevance: aiData?.relevance || `This role could match your ${userSkills.slice(0, 3).join(", ")} skills.`,
            actionItem: aiData?.actionItem || `Review the job description and apply if it matches your experience.`,
            sourceUrl: sourceUrl,
            sourceName: sourceName,
            location: job.location,
            locationType: job.locationType,
            date: today,
          });
        })
      );

      res.json(created);
    } catch (error) {
      console.error("Error fetching hiring news:", error);
      res.status(500).json({ error: "Failed to fetch hiring news" });
    }
  });

  // Admin endpoints for debugging dev/prod sync
}
