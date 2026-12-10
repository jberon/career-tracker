import type { Express } from "express";
import type { DatabaseStorage } from "../storage";
import { openai, buildProfileContext, toESTDateStr } from "./helpers";
import { insertJobSchema } from "@shared/schema";
import { z } from "zod";

export function registerJobsRoutes(app: Express, storage: DatabaseStorage) {
  app.get("/api/jobs", async (req, res) => {
    try {
      const jobs = await storage.getJobs();
      res.json(jobs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch jobs" });
    }
  });

  app.get("/api/jobs/:id", async (req, res) => {
    try {
      const job = await storage.getJob(parseInt(req.params.id));
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }
      res.json(job);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch job" });
    }
  });

  app.post("/api/jobs", async (req, res) => {
    try {
      const jobCreateSchema = insertJobSchema.extend({
        appliedDate: z.coerce.date().nullable().optional(),
      });
      const data = jobCreateSchema.parse(req.body);
      const job = await storage.createJob(data);
      res.status(201).json(job);
    } catch (error: any) {
      console.error("Job creation error:", error);
      if (error?.issues) {
        // Zod validation error
        const issues = error.issues.map((i: any) => `${i.path.join('.')}: ${i.message}`).join(', ');
        res.status(400).json({ error: `Validation failed: ${issues}` });
      } else {
        res.status(400).json({ error: error?.message || "Failed to create job" });
      }
    }
  });

  app.patch("/api/jobs/:id", async (req, res) => {
    try {
      const jobId = parseInt(req.params.id);
      const currentJob = await storage.getJob(jobId);
      if (!currentJob) {
        return res.status(404).json({ error: "Job not found" });
      }

      const partialJobSchema = insertJobSchema.extend({
        appliedDate: z.coerce.date().nullable().optional(),
      }).partial();
      const parsed = partialJobSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
      }

      const newStatus = parsed.data.status;
      const oldStatus = currentJob.status;

      const { ...updateData } = parsed.data;
      const job = await storage.updateJob(jobId, updateData);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }

      // Automation: Create tasks and wins based on status changes
      if (newStatus && newStatus !== oldStatus) {
        const today = toESTDateStr(new Date());
        const existingTasks = await storage.getTasks();
        const taskExists = (title: string) => existingTasks.some(t => t.title === title && !t.completed);

        if (newStatus === "applied") {
          const taskDefs = [
            {
              title: `Connect with ${job.company} employees on LinkedIn`,
              description: `Find 2-3 people at ${job.company} (developers, recruiters, hiring managers) and send connection requests with personalized notes`,
              category: "networking",
            },
            {
              title: `Research ${job.company}`,
              description: `Learn about ${job.company}'s products, culture, tech stack, and recent news to prepare for potential interviews`,
              category: "interview",
            },
            {
              title: `Track ${job.company} application details`,
              description: `Add notes about the ${job.title} role: key requirements, salary range if listed, and any contacts made`,
              category: "coach",
            },
          ];
          for (const def of taskDefs) {
            if (!taskExists(def.title)) {
              await storage.createTask({ ...def, completed: false });
            }
          }

          const existingFollowups = await storage.getFollowupsByJobId(jobId);
          if (existingFollowups.length === 0) {
            const appliedDateStr = job.appliedDate
              ? toESTDateStr(new Date(job.appliedDate))
              : today;
            await storage.scheduleDefaultFollowups(jobId, appliedDateStr);
          }

          await storage.addPoints(10, "job_applied", `Applied to ${job.company}`);

          const allJobs = await storage.getJobs();
          const appliedCount = allJobs.filter(j => j.status !== "to_apply").length;
          
          if (appliedCount === 1) await storage.awardBadge("first_application");
          if (appliedCount === 5) await storage.awardBadge("five_applications");
          if (appliedCount === 10) await storage.awardBadge("ten_applications");
          if (appliedCount === 25) await storage.awardBadge("twenty_five_applications");
          if (appliedCount === 50) await storage.awardBadge("fifty_applications");
          if (appliedCount === 100) await storage.awardBadge("hundred_applications");
        }

        if (newStatus === "interview") {
          const interviewTitle = `Prepare for ${job.company} interview`;
          if (!taskExists(interviewTitle)) {
            await storage.createTask({
              title: interviewTitle,
              description: `Research ${job.company}, review the ${job.title} requirements, and practice common interview questions`,
              category: "interview",
              completed: false,
            });
          }

          await storage.addPoints(25, "interview_scheduled", `Interview scheduled with ${job.company}`);

          const allJobs = await storage.getJobs();
          const interviewCount = allJobs.filter(j => j.status === "interview").length;
          
          if (interviewCount === 1) await storage.awardBadge("first_interview");
          if (interviewCount === 3) await storage.awardBadge("three_interviews");
          if (interviewCount === 5) await storage.awardBadge("five_interviews");
        }

        if (newStatus === "offer") {
          // Auto-log win for getting an offer
          await storage.createWin({
            title: `Received offer from ${job.company}`,
            description: `Got an offer for ${job.title} position`,
            type: "offer_received",
            date: today,
          });

          // Award major points for offer
          await storage.addPoints(100, "offer_received", `Received offer from ${job.company}`);
          await storage.awardBadge("first_offer");
        }
      }

      res.json(job);
    } catch (error) {
      console.error("Failed to update job:", error);
      res.status(500).json({ error: "Failed to update job" });
    }
  });

  app.delete("/api/jobs/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteJob(parseInt(req.params.id));
      if (!deleted) {
        return res.status(404).json({ error: "Job not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete job" });
    }
  });

  // Parse job URL and extract ALL details by fetching the actual page
  app.post("/api/parse-job-url", async (req, res) => {
    try {
      const { jobUrl } = req.body;
      if (!jobUrl) {
        return res.status(400).json({ error: "Job URL is required" });
      }

      const settings = await storage.getSettings();
      const userMaxSalary = settings?.maxSalary || 85000;
      const userExperienceLevel = settings?.experienceLevel || "entry";
      const userSkills = settings?.skills || [];

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(jobUrl);
      } catch {
        return res.status(400).json({ error: "Invalid URL format" });
      }
      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return res.status(400).json({ error: "Only HTTP/HTTPS URLs are supported" });
      }
      const allowedDomains = [
        "indeed.com", "indeedhi.re", "linkedin.com", "glassdoor.com",
        "ziprecruiter.com", "monster.com", "dice.com", "builtin.com",
        "lever.co", "greenhouse.io", "workday.com", "icims.com",
        "smartrecruiters.com", "myworkdayjobs.com", "jobs.lever.co",
        "boards.greenhouse.io", "apply.workable.com", "angel.co",
        "wellfound.com", "simplyhired.com", "careerbuilder.com",
      ];
      const hostname = parsedUrl.hostname.toLowerCase();
      const isDomainAllowed = allowedDomains.some(d => hostname === d || hostname.endsWith("." + d));
      if (!isDomainAllowed) {
        const isJobBoard = hostname.includes("jobs") || hostname.includes("career") || hostname.includes("hire") || hostname.includes("recruit") || hostname.includes("apply");
        if (!isJobBoard) {
          return res.status(400).json({ error: "URL does not appear to be from a recognized job board. Please use a direct job listing URL." });
        }
      }

      const isIndeed = jobUrl.includes("indeed.com") || jobUrl.includes("indeedhi.re");
      const isLinkedIn = jobUrl.includes("linkedin.com");
      const jobSource = isIndeed ? "Indeed" : isLinkedIn ? "LinkedIn" : "Other";

      let normalizedUrl = jobUrl;
      let indeedJobKey = "";
      if (isIndeed) {
        const jkPatterns = [
          /[?&](?:jk|vjk)=([a-f0-9]+)/i,
          /\/viewjob\/([a-f0-9]+)/i,
          /\/clk\?jk=([a-f0-9]+)/i,
          /\/rc\/clk\?jk=([a-f0-9]+)/i,
          /indeed\.com\/m\/viewjob\?jk=([a-f0-9]+)/i,
          /indeedhi\.re\/([a-zA-Z0-9]+)/i,
        ];
        for (const pattern of jkPatterns) {
          const match = jobUrl.match(pattern);
          if (match) {
            indeedJobKey = match[1];
            normalizedUrl = `https://www.indeed.com/viewjob?jk=${indeedJobKey}`;
            break;
          }
        }
      }

      const extractMetaTags = (html: string): Record<string, string> => {
        const meta: Record<string, string> = {};
        const metaRegex = /<meta\s+(?:[^>]*?\s+)?(?:property|name)=["']([^"']+)["']\s+content=["']([^"']*?)["'][^>]*\/?>/gi;
        let match;
        while ((match = metaRegex.exec(html)) !== null) {
          meta[match[1].toLowerCase()] = match[2];
        }
        const altRegex = /<meta\s+content=["']([^"']*?)["']\s+(?:property|name)=["']([^"']+)["'][^>]*\/?>/gi;
        while ((match = altRegex.exec(html)) !== null) {
          meta[match[2].toLowerCase()] = match[1];
        }
        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
        if (titleMatch) meta["page_title"] = titleMatch[1].trim();
        return meta;
      }

      const extractStructuredJobData = (html: string): { company?: string; title?: string; location?: string; description?: string; salary?: string } => {
        const result: { company?: string; title?: string; location?: string; description?: string; salary?: string } = {};
        const jsonLdMatch = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi);
        if (jsonLdMatch) {
          for (const block of jsonLdMatch) {
            try {
              const jsonStr = block.replace(/<\/?script[^>]*>/gi, "");
              const data = JSON.parse(jsonStr);
              const items = Array.isArray(data) ? data : data["@graph"] ? data["@graph"] : [data];
              for (const item of items) {
                if (item["@type"] === "JobPosting") {
                  result.title = item.title;
                  result.company = item.hiringOrganization?.name;
                  result.location = item.jobLocation?.address?.addressLocality;
                  result.description = item.description?.replace(/<[^>]+>/g, " ").substring(0, 2000);
                  if (item.baseSalary) {
                    const sal = item.baseSalary;
                    result.salary = sal.value?.minValue && sal.value?.maxValue
                      ? `$${sal.value.minValue.toLocaleString()} - $${sal.value.maxValue.toLocaleString()}`
                      : sal.value?.value ? `$${sal.value.value.toLocaleString()}` : undefined;
                  }
                  break;
                }
              }
            } catch {}
          }
        }
        const companyPatterns = [
          /data-company="([^"]+)"/i,
          /"companyName"\s*:\s*"([^"]+)"/i,
          /class="[^"]*companyName[^"]*"[^>]*>([^<]+)</i,
          /data-testid="[^"]*company[^"]*"[^>]*>([^<]+)</i,
        ];
        if (!result.company) {
          for (const pat of companyPatterns) {
            const m = html.match(pat);
            if (m) { result.company = m[1].trim(); break; }
          }
        }
        const titlePatterns = [
          /class="[^"]*jobTitle[^"]*"[^>]*>([^<]+)</i,
          /data-testid="[^"]*jobTitle[^"]*"[^>]*>([^<]+)</i,
        ];
        if (!result.title) {
          for (const pat of titlePatterns) {
            const m = html.match(pat);
            if (m) { result.title = m[1].trim(); break; }
          }
        }
        const descMatch = html.match(/id="jobDescriptionText"[^>]*>([\s\S]*?)<\/div>/i);
        if (descMatch && !result.description) {
          result.description = descMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().substring(0, 2000);
        }
        return result;
      }

      const fetchHeaders = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
        "Connection": "keep-alive",
        "Upgrade-Insecure-Requests": "1",
        "Cache-Control": "max-age=0",
      };

      const tryFetchPage = async (url: string): Promise<string> => {
        try {
          const resp = await fetch(url, { headers: fetchHeaders, redirect: "follow" });
          if (!resp.ok) return "";
          const text = await resp.text();
          const blockSignals = ["Authenticating", "unusual traffic", "captcha", "challenge", "robot", "blocked", "Access Denied"];
          if (blockSignals.some(s => text.toLowerCase().includes(s.toLowerCase())) && text.length < 10000) {
            return "";
          }
          return text;
        } catch {
          return "";
        }
      }

      const tryGoogleCache = async (url: string): Promise<string> => {
        try {
          const cacheUrl = `https://webcache.googleusercontent.com/search?q=cache:${encodeURIComponent(url)}`;
          const resp = await fetch(cacheUrl, { headers: fetchHeaders, redirect: "follow" });
          if (resp.ok) {
            const text = await resp.text();
            if (text.length > 1000 && !text.includes("Authenticating")) return text;
          }
        } catch {}
        return "";
      }

      let pageContent = "";
      let extractedData: { company?: string; title?: string; location?: string; description?: string; salary?: string } = {};
      let fetchSucceeded = false;

      try {
        let html = "";
        const urlsToTry = isIndeed && indeedJobKey
          ? [
              normalizedUrl,
              `https://www.indeed.com/viewjob?jk=${indeedJobKey}&viewtype=embedded`,
              `https://www.indeed.com/m/basecamp/viewjob?viewtype=embedded&jk=${indeedJobKey}`,
            ]
          : [normalizedUrl];

        for (const url of urlsToTry) {
          html = await tryFetchPage(url);
          console.log(`[parse-job-url] Fetch ${url}: ${html.length} chars`);
          if (html.length > 2000) break;
        }

        if (isIndeed && html.length < 2000) {
          html = await tryGoogleCache(normalizedUrl);
          console.log(`[parse-job-url] Google cache: ${html.length} chars`);
        }

        if (html && html.length > 500) {
          fetchSucceeded = true;
          extractedData = extractStructuredJobData(html);
          console.log(`[parse-job-url] Extracted: company=${extractedData.company || "none"}, title=${extractedData.title || "none"}`);

          const meta = extractMetaTags(html);
          const metaParts: string[] = [];
          if (meta["og:title"]) metaParts.push(`Title: ${meta["og:title"]}`);
          if (meta["og:description"]) metaParts.push(`Description: ${meta["og:description"]}`);
          if (meta["og:site_name"]) metaParts.push(`Site: ${meta["og:site_name"]}`);
          if (meta["page_title"]) metaParts.push(`Page Title: ${meta["page_title"]}`);
          if (meta["description"]) metaParts.push(`Meta Description: ${meta["description"]}`);

          if (!extractedData.company && meta["og:title"]) {
            const titleParts = meta["og:title"].split(" - ");
            if (titleParts.length >= 2) {
              extractedData.title = extractedData.title || titleParts[0].trim();
              extractedData.company = titleParts[1].trim();
            }
          }
          if (!extractedData.company && meta["page_title"]) {
            const titleParts = meta["page_title"].split(" - ");
            if (titleParts.length >= 2) {
              extractedData.title = extractedData.title || titleParts[0].trim();
              extractedData.company = titleParts[1].replace(/\s*\|.*$/, "").trim();
            }
          }

          const cleanText = html
            .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
            .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .substring(0, 12000);

          const parts: string[] = [];
          if (metaParts.length > 0) parts.push("META TAGS:\n" + metaParts.join("\n"));
          if (extractedData.company) parts.push(`EXTRACTED COMPANY: ${extractedData.company}`);
          if (extractedData.title) parts.push(`EXTRACTED TITLE: ${extractedData.title}`);
          if (extractedData.location) parts.push(`EXTRACTED LOCATION: ${extractedData.location}`);
          if (extractedData.description) parts.push(`EXTRACTED DESCRIPTION: ${extractedData.description}`);
          if (extractedData.salary) parts.push(`EXTRACTED SALARY: ${extractedData.salary}`);
          parts.push("PAGE CONTENT:\n" + cleanText);
          pageContent = parts.join("\n\n");
        }
      } catch (fetchError) {
        console.log("[parse-job-url] Fetch failed:", fetchError);
      }

      const hasGoodContent = fetchSucceeded && (extractedData.company || pageContent.length > 2000);

      const contentContextPrompt = hasGoodContent
        ? `I have fetched the page content from ${jobSource}. Extract the ACTUAL company name, job title, location, and description from this content. Look for EXTRACTED fields first — these are the most reliable.`
        : fetchSucceeded
        ? `I fetched the page but the content may be incomplete (the site may have blocked full access). Look carefully at any EXTRACTED fields, META TAGS, and page text for any company/title mentions.`
        : isIndeed
        ? `The Indeed page could not be fetched (Indeed blocks server-side access). I only have the URL. Set "needsReview" to true so the user can verify/correct the company name and job title. Make your best guess based on the URL structure, but do NOT fabricate specific company names — if you cannot determine the company, use "Company from Indeed" as a placeholder.`
        : `The page could not be fetched. Make reasonable inferences based on the URL structure. Set "needsReview" to true.`;

      const systemPrompt = `You are a job posting parser. Extract job details from the provided content and assess job fit.

${contentContextPrompt}

${isIndeed ? `INDEED-SPECIFIC RULES:
- PRIORITY: Look for "EXTRACTED COMPANY", "EXTRACTED TITLE", "EXTRACTED LOCATION" fields
- Check META TAGS — og:title often contains "Job Title - Company Name"
- Check page_title — follows "Job Title - Company Name - Location | Indeed.com"
- If company cannot be determined, use "Company from Indeed" — NEVER use "Unknown Company"
` : ""}

USER'S PROFILE:
- Experience Level: ${userExperienceLevel} (looking for entry-level/junior positions)
- Max Salary Expectation: $${userMaxSalary.toLocaleString()}
- Skills: ${userSkills.length > 0 ? userSkills.join(", ") : "Python, FastAPI, React, TypeScript, JavaScript, REST APIs, Git"}

Extract ALL of these fields:
- company: The ACTUAL company name (REQUIRED — if not found, use "Company from Indeed"/"Company from LinkedIn" etc.)
- title: The ACTUAL job title (REQUIRED)
- location: City, State or "Remote"
- locationType: "remote", "in-person", or "hybrid". Look for explicit badges/labels. Default to "in-person" only if clearly on-site.
- salaryRange: Salary range string or null
- salaryMin: Minimum salary as number or null
- salaryMax: Maximum salary as number or null
- employmentType: "full-time", "part-time", "contract", or "internship"
- experienceLevel: "entry", "junior", "mid", "senior"
- yearsExperienceRequired: Number or null
- jobDescription: Summary in 3-5 sentences
- keyResponsibilities: Array of responsibilities
- requiredSkills: Array of required skills
- whyApply: One sentence on why this is a good opportunity
- fitScore: 1-5 rating of job fit
- fitWarnings: Array of concerns
- skillMatch: Array of matching user skills
- needsReview: boolean — set true if company/title could not be reliably extracted from page content

IMPORTANT:
- NEVER return "Unknown Company" — use a descriptive placeholder like "Company from Indeed" if truly unknown
- If job requires 3+ years experience or mentions "senior"/"lead"/"principal", mark experienceLevel accordingly
- Jobs with salaries above $${userMaxSalary.toLocaleString()} likely require more experience — add a warning

Respond ONLY with valid JSON.`;

      const userContent = pageContent
        ? `Parse this job posting. URL: ${jobUrl}\n\n${pageContent}`
        : `Parse this job URL (page could not be fetched). URL: ${jobUrl}\nSource: ${jobSource}${indeedJobKey ? `\nIndeed Job Key: ${indeedJobKey}` : ""}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        return res.status(500).json({ error: "Failed to parse job URL" });
      }

      const jobDetails = JSON.parse(content);
      if (extractedData.company && (!jobDetails.company || jobDetails.company.includes("Unknown") || jobDetails.company.includes("from Indeed") || jobDetails.company.includes("from LinkedIn"))) {
        jobDetails.company = extractedData.company;
      }
      if (extractedData.title && (!jobDetails.title || jobDetails.title.includes("Unknown"))) {
        jobDetails.title = extractedData.title;
      }
      const companyIsPlaceholder = !jobDetails.company || jobDetails.company.includes("Unknown") || jobDetails.company.includes("from Indeed") || jobDetails.company.includes("from LinkedIn") || jobDetails.company.includes("from Job Board");
      const titleIsPlaceholder = !jobDetails.title || jobDetails.title.includes("Unknown");
      if (!hasGoodContent || companyIsPlaceholder || titleIsPlaceholder) {
        jobDetails.needsReview = true;
      }
      console.log(`[parse-job-url] Result: company="${jobDetails.company}", title="${jobDetails.title}", needsReview=${jobDetails.needsReview}`);
      res.json(jobDetails);
    } catch (error) {
      console.error("Error parsing job URL:", error);
      res.status(500).json({ error: "Failed to parse job URL" });
    }
  });

  // Generate cover letter, hiring manager message, and notes
  app.post("/api/generate", async (req, res) => {
    try {
      const { jobUrl, jobDescription, company, title } = req.body;
      if (!jobUrl) {
        return res.status(400).json({ error: "Job URL is required" });
      }

      const settings = await storage.getSettings();

      const hasJobDescription = jobDescription && jobDescription.trim().length > 50;
      
      // Fetch completed portfolio projects to include in profile context
      const allPortfolioProjects = await storage.getPortfolioBacklog();
      const completedProjects = allPortfolioProjects
        .filter(p => p.status === "completed")
        .map(p => ({ title: p.title, technologies: p.technologies || [] }));
      
      // Use helper function to build comprehensive profile context
      const profileContext = buildProfileContext(settings || null, completedProjects);

      const userName = (settings as any)?.userName || "the user";
      const userLocation = settings?.preferredLocations?.[0] || "Remote";

      const systemPrompt = `You are an expert career coach helping a junior software engineer named ${userName} find jobs in ${userLocation} or remote positions.

  ${profileContext}

  Generate the following based on the job information provided:

  1. **requiredSkills**: Extract 5-10 key skills/qualifications from the job description (or infer from the role if no description provided)

  2. **notes**: A brief 2-3 sentence summary of the role and why it's a good fit for ${userName}. Focus on the exciting aspects.

  3. **hiringManagerMessage**: A short LinkedIn message (2-3 sentences, MAXIMUM 300 characters) to send to the hiring manager. Should be:
   - Warm and professional but not stiff
   - Mention specific interest in the role/company
   - Include a brief highlight of relevant experience
   - End with a simple ask (would love to connect/chat)
   - NEVER use asterisks, bold, or any markdown formatting

  4. **subjectLine**: A professional email subject line for the job application (10-15 words max). Should be:
   - Clear and professional
   - Include the role title and company name
   - Example format: "Application for [Role] at [Company] - ${userName}"

  5. **coverLetter**: A COMPLETE tailored cover letter that MUST include ALL of these sections:
   
   PARAGRAPH 1 (Opening - REQUIRED): Start with "Dear Hiring Manager," then 2-3 sentences expressing genuine enthusiasm for the specific role and company. Mention how you learned about the position.
   
   PARAGRAPH 2 (Skills & Projects - REQUIRED): 4-5 sentences highlighting 2-3 of ${userName}'s SPECIFIC projects and technical skills that directly match the job requirements.
   
   PARAGRAPH 3 (Value & Fit - REQUIRED): 3-4 sentences about what makes ${userName} a great fit - problem-solving approach, eagerness to learn, passion for clean code, etc.
   
   PARAGRAPH 4 (Closing - REQUIRED): 2-3 sentences thanking them for consideration and expressing interest in discussing further.
   
   SIGNATURE (REQUIRED): End with exactly this format (no brackets, no labels):
   
   Best regards,
   ${userName}
   ${settings?.linkedinProfileUrl || ""}
   ${settings?.githubUrl || ""}
   ${settings?.websiteUrl || ""}
   
   CRITICAL: The cover letter MUST be at least 250 words. Do NOT skip any paragraph. Do NOT use brackets or labels like "[Contact Information]" - just include the URLs directly. NEVER use asterisks, bold, italics, or any markdown formatting - write in plain text only.

  Respond ONLY with valid JSON in this exact format:
  {
  "requiredSkills": ["skill1", "skill2", ...],
  "notes": "Brief summary of the role...",
  "hiringManagerMessage": "Short LinkedIn message...",
  "subjectLine": "Email subject line...",
  "coverLetter": "Full cover letter text..."
  }`;

      const userContent = hasJobDescription 
        ? `Generate content for this job application:

  Company: ${company || "Unknown"}
  Title: ${title || "Software Engineer"}
  Job URL: ${jobUrl}

  JOB DESCRIPTION:
  ${jobDescription}

  Please analyze the job description carefully and tailor all content to match the specific requirements and qualifications listed.`
        : `Generate content for this job application:

  Company: ${company || "Unknown"}
  Title: ${title || "Software Engineer"}  
  Job URL: ${jobUrl}

  Note: No job description was provided. Please make reasonable assumptions based on the role title and company, and create professional content that ${userName} can customize.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 4096,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from AI");
      }

      let parsed;
      try {
        parsed = JSON.parse(content);
      } catch {
        console.error("Failed to parse AI response:", content);
        throw new Error("Invalid AI response format");
      }

      const result = {
        requiredSkills: Array.isArray(parsed.requiredSkills) ? parsed.requiredSkills : [],
        notes: typeof parsed.notes === "string" ? parsed.notes : "",
        hiringManagerMessage: typeof parsed.hiringManagerMessage === "string" ? parsed.hiringManagerMessage : "",
        subjectLine: typeof parsed.subjectLine === "string" ? parsed.subjectLine : `Application for ${title || "Software Engineer"} at ${company || "Company"} - ${userName}`,
        coverLetter: typeof parsed.coverLetter === "string" ? parsed.coverLetter : "",
      };

      res.json(result);
    } catch (error) {
      console.error("Generation error:", error);
      res.status(500).json({ error: "Failed to generate content" });
    }
  });

  // AI Application Helper - Generate answers to application questions
  app.post("/api/jobs/ai-helper", async (req, res) => {
    try {
      const { jobId, question, context } = req.body;
      if (!jobId || !question) {
        return res.status(400).json({ error: "Job ID and question are required" });
      }

      const job = await storage.getJob(jobId);
      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }

      const settings = await storage.getSettings();
      const profileContext = buildProfileContext(settings || null);

      const userName = (settings as any)?.userName || "the user";

      const systemPrompt = `You are helping ${userName}, a junior software engineer, write responses to job application questions.

  ${profileContext}

  COMMUNICATION CONSTRAINTS:
  - Prefers remote work or virtual meetings
  - Cannot drive (no in-person interviews requiring commute unless arranged)
  - Write in first person as ${userName}
  - Keep responses warm but professional, not stiff or overly formal
  - Be specific and use concrete examples from projects and coursework when relevant

  JOB CONTEXT:
  - Company: ${job.company}
  - Role: ${job.title}
  - Location: ${job.location} (${job.locationType})
  ${job.jobDescription ? `- Job Description: ${job.jobDescription.substring(0, 500)}...` : ""}
  ${job.requiredSkills?.length ? `- Required Skills: ${job.requiredSkills.join(", ")}` : ""}
  ${job.notes ? `- Notes about this role: ${job.notes}` : ""}

  Generate a thoughtful, personalized response to the application question. The response should:
  1. Be written in first person as ${userName}
  2. Include specific examples from their projects when relevant
  3. Be concise but thorough (typically 100-200 words unless the question requires more)
  4. Sound genuine and enthusiastic, not generic
  5. Be ready to copy and paste directly into an application
  6. NEVER use asterisks, bold, italics, or any markdown formatting - write in plain text only

  Return ONLY the response text, nothing else.`;

      const userMessage = `Application Question: ${question}
  ${context ? `\nADDITIONAL CONTEXT FROM ${userName.toUpperCase()}:\n${context}\n` : ""}
  Please write a response that ${userName} can copy and paste into the job application.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        temperature: 0.7,
        max_completion_tokens: 1024,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from AI");
      }

      res.json({ response: content.trim() });
    } catch (error) {
      console.error("AI helper error:", error);
      res.status(500).json({ error: "Failed to generate response" });
    }
  });

  app.get("/api/suggested-jobs", async (req, res) => {
    try {
      const jobs = await storage.getSuggestedJobs();
      res.json(jobs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch suggested jobs" });
    }
  });

  // Add suggested job to pipeline
  app.post("/api/suggested-jobs/:id/add-to-pipeline", async (req, res) => {
    try {
      const suggested = await storage.getSuggestedJob(parseInt(req.params.id));
      if (!suggested) {
        return res.status(404).json({ error: "Suggested job not found" });
      }

      // Create actual job from suggested job
      const job = await storage.createJob({
        company: suggested.company,
        title: suggested.title,
        location: suggested.location,
        locationType: suggested.locationType,
        jobUrl: suggested.jobUrl,
        requiredSkills: suggested.requiredSkills,
        notes: suggested.fitReason || undefined,
        status: "to_apply",
      });

      // Mark suggested job as added
      await storage.updateSuggestedJob(suggested.id, { status: "added" });

      res.json(job);
    } catch (error) {
      res.status(500).json({ error: "Failed to add job to pipeline" });
    }
  });

  // Dismiss a suggested job
  app.post("/api/suggested-jobs/:id/dismiss", async (req, res) => {
    try {
      const suggested = await storage.updateSuggestedJob(parseInt(req.params.id), {
        status: "dismissed",
      });
      if (!suggested) {
        return res.status(404).json({ error: "Suggested job not found" });
      }
      res.json(suggested);
    } catch (error) {
      res.status(500).json({ error: "Failed to dismiss job" });
    }
  });

  // Bulk import jobs and score them with AI
  app.post("/api/suggested-jobs/import", async (req, res) => {
    try {
      const { jobs: jobsToImport } = req.body;
      if (!Array.isArray(jobsToImport) || jobsToImport.length === 0) {
        return res.status(400).json({ error: "Jobs array is required" });
      }

      const settings = await storage.getSettings();
      const existingJobs = await storage.getJobs();
      const existingUrls = new Set(existingJobs.map((j) => j.jobUrl).filter(Boolean));

      // Filter out duplicates
      const newJobs = jobsToImport.filter(
        (j: { jobUrl: string }) => j.jobUrl && !existingUrls.has(j.jobUrl)
      );

      if (newJobs.length === 0) {
        return res.json({ imported: 0, message: "All jobs already exist in pipeline" });
      }

      // Score each job with AI
      const profileContext = buildProfileContext(settings || null);
      const userName3 = (settings as any)?.userName || "the user";
      const systemPrompt = `You are helping ${userName3} find the best job matches. Score each job based on fit.

  ${profileContext}

  For each job, provide:
  - fitScore: 1-100 (how well it matches ${userName3}'s profile, education, and skills)
  - fitReason: One sentence explaining the score

  Respond with JSON array matching input order:
  [{"fitScore": 85, "fitReason": "Great match..."}, ...]`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: JSON.stringify(newJobs) },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 2000,
      });

      const content = response.choices[0]?.message?.content;
      let scores: Array<{ fitScore: number; fitReason: string }> = [];
      if (content) {
        try {
          const parsed = JSON.parse(content);
          scores = Array.isArray(parsed) ? parsed : parsed.jobs || parsed.scores || [];
        } catch {
          scores = newJobs.map(() => ({ fitScore: 50, fitReason: "Unable to score" }));
        }
      }

      // Create suggested jobs
      const created = await Promise.all(
        newJobs.map(async (job: { company: string; title: string; location: string; locationType: string; jobUrl: string; requiredSkills?: string[]; source?: string; salaryRange?: string }, i: number) => {
          const score = scores[i] || { fitScore: 50, fitReason: "" };
          return storage.createSuggestedJob({
            company: job.company,
            title: job.title,
            location: job.location,
            locationType: job.locationType || "remote",
            jobUrl: job.jobUrl,
            source: job.source,
            salaryRange: job.salaryRange,
            fitScore: score.fitScore,
            fitReason: score.fitReason,
            requiredSkills: job.requiredSkills,
            status: "new",
          });
        })
      );

      res.json({ imported: created.length, jobs: created });
    } catch (error) {
      console.error("Error importing jobs:", error);
      res.status(500).json({ error: "Failed to import jobs" });
    }
  });

  // Delete a suggested job
  app.delete("/api/suggested-jobs/:id", async (req, res) => {
    try {
      await storage.deleteSuggestedJob(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete suggested job" });
    }
  });

  // Hiring News - Get all news
}
