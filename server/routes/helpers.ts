import OpenAI from "openai";
import multer from "multer";
import type { Settings } from "@shared/schema";
import { storage } from "../storage";
import { hasUserContext } from "../context";

export const openai = new OpenAI({
  // On Replit, AI Integrations provides these. Elsewhere, set OPENAI_API_KEY (and optionally OPENAI_BASE_URL).
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY ?? process.env.OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL ?? process.env.OPENAI_BASE_URL,
});

export const PLAIN_LANGUAGE_INSTRUCTION = `PLAIN LANGUAGE MODE (the user turned this on): Write every piece of text for the user in plain, literal language. Use short sentences and common words. Say exactly what to do, one step at a time. Avoid idioms, metaphors, sarcasm, hype, and jargon (or explain a term in a few words the first time). Do not use exclamation marks. Keep the same output format that is requested (for example JSON).`;

// Every chat completion for a user with plain-language mode on gets an extra
// system instruction, so individual routes do not need to handle it.
const originalCreate = openai.chat.completions.create.bind(openai.chat.completions);
(openai.chat.completions as any).create = async (params: any, options?: any) => {
  try {
    if (hasUserContext() && Array.isArray(params?.messages)) {
      const settings = await storage.getSettings();
      if (settings?.plainLanguage) {
        params = { ...params, messages: [...params.messages, { role: "system", content: PLAIN_LANGUAGE_INSTRUCTION }] };
      }
    }
  } catch (error) {
    console.error("[AI] Could not read plain-language preference:", error);
  }
  return originalCreate(params, options);
};

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  }
});

export const EST_TIMEZONE = 'America/New_York';

export function toESTDateStr(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-CA', { timeZone: EST_TIMEZONE });
}

export function getESTNow(): { dateStr: string; hour: number; dayOfWeek: number } {
  const now = new Date();
  const dateStr = toESTDateStr(now);
  const hourStr = now.toLocaleString('en-US', { timeZone: EST_TIMEZONE, hour: 'numeric', hour12: false });
  const dayStr = now.toLocaleString('en-US', { timeZone: EST_TIMEZONE, weekday: 'short' });
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { dateStr, hour: parseInt(hourStr), dayOfWeek: dayMap[dayStr] || 0 };
}

export function getESTDayOfWeek(dateStr: string): number {
  const d = new Date(dateStr + 'T12:00:00Z');
  const dayStr = d.toLocaleString('en-US', { timeZone: EST_TIMEZONE, weekday: 'short' });
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return dayMap[dayStr] || 0;
}

export function getESTDayName(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00Z');
  return d.toLocaleDateString('en-US', { timeZone: EST_TIMEZONE, weekday: 'short', month: 'short', day: 'numeric' });
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00Z');
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

export function getWeekStartStr(date: Date): string {
  const estDateStr = toESTDateStr(date);
  const d = new Date(estDateStr + 'T12:00:00Z');
  const estDayStr = d.toLocaleString('en-US', { timeZone: EST_TIMEZONE, weekday: 'short' });
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const day = dayMap[estDayStr] || 0;
  if (day === 0) {
    d.setDate(d.getDate() - 6);
  } else if (day === 6) {
    d.setDate(d.getDate() - 5);
  } else {
    d.setDate(d.getDate() - day + 1);
  }
  return toESTDateStr(d);
}

export function getWeekEndStr(date: Date): string {
  const estDateStr = toESTDateStr(date);
  const d = new Date(estDateStr + 'T12:00:00Z');
  const estDayStr = d.toLocaleString('en-US', { timeZone: EST_TIMEZONE, weekday: 'short' });
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const day = dayMap[estDayStr] || 0;
  if (day === 0) {
    d.setDate(d.getDate() - 2);
  } else if (day === 6) {
    d.setDate(d.getDate() - 1);
  } else {
    d.setDate(d.getDate() - day + 5);
  }
  return toESTDateStr(d);
}

export function buildProfileContext(settings: Settings | null, completedProjects?: Array<{title: string, technologies: string[]}>): string {
  const userSkills = settings?.skills?.length ? settings.skills : [];

  const programmingLanguagesContext = settings?.programmingLanguages?.length
    ? settings.programmingLanguages.map(lang =>
        `${lang.name} (${lang.proficiency}${lang.context ? `, ${lang.context}` : ""})`
      ).join(", ")
    : null;

  const educationContext = settings?.education?.length
    ? settings.education.map(edu => {
        let eduStr = `${edu.degree} in ${edu.field} from ${edu.institution}`;
        if (edu.relevantCoursework?.length) {
          eduStr += ` - Relevant Coursework: ${edu.relevantCoursework.join(", ")}`;
        }
        return eduStr;
      }).join("; ")
    : null;

  const workExperienceContext = settings?.workExperience?.length
    ? settings.workExperience.map(exp => {
        let expStr = `${exp.title} at ${exp.company} (${exp.startDate}${exp.endDate ? ` - ${exp.endDate}` : " - Present"})`;
        if (exp.description) expStr += `: ${exp.description}`;
        if (exp.achievements?.length) expStr += ` Achievements: ${exp.achievements.join("; ")}`;
        if (exp.technologies?.length) expStr += ` Technologies: ${exp.technologies.join(", ")}`;
        return expStr;
      }).join("; ")
    : null;

  const certificationsContext = settings?.certifications?.length
    ? settings.certifications.map(cert =>
        `${cert.name} from ${cert.issuer}${cert.dateEarned ? ` (${cert.dateEarned})` : ""}`
      ).join(", ")
    : null;

  const projectHighlightsContext = settings?.projectHighlights?.length
    ? settings.projectHighlights.map(proj => {
        let projStr = `${proj.name}: ${proj.description}`;
        if (proj.technologies?.length) projStr += ` (${proj.technologies.join(", ")})`;
        if (proj.highlights?.length) projStr += ` - ${proj.highlights.join("; ")}`;
        return projStr;
      }).join("; ")
    : null;

  const additionalContext = settings?.additionalContext || null;
  const hasResume = settings?.resumeText && settings.resumeText.trim().length > 100;

  const userName = settings?.userName?.trim() || "the user";
  const label = settings?.userName?.trim() ? `${settings.userName.trim().toUpperCase()}'S` : "THE USER'S";
  const locations = settings?.preferredLocations?.filter(Boolean) ?? [];

  const lines = [`${label} PROFILE:`];
  if (settings?.userName?.trim()) lines.push(`- Name: ${settings.userName.trim()}`);
  lines.push(`- Location preferences: ${locations.length ? locations.join(", ") : "not specified"}`);
  lines.push(`- Target role: ${settings?.targetRole || "not specified"}`);
  if (settings?.linkedinProfileUrl) lines.push(`- LinkedIn: ${settings.linkedinProfileUrl}`);
  if (settings?.githubUrl) lines.push(`- GitHub: ${settings.githubUrl}`);
  if (settings?.websiteUrl) lines.push(`- Website: ${settings.websiteUrl}`);
  lines.push(`- Skills: ${userSkills.length ? userSkills.join(", ") : "not specified yet"}`);
  let profile = lines.join("\n");

  if (programmingLanguagesContext) {
    profile += `\n- Programming Languages: ${programmingLanguagesContext}`;
  }

  if (educationContext) {
    profile += `\n- Education: ${educationContext}`;
  }

  if (workExperienceContext) {
    profile += `\n- Work Experience: ${workExperienceContext}`;
  }

  if (certificationsContext) {
    profile += `\n- Certifications: ${certificationsContext}`;
  }

  if (projectHighlightsContext) {
    profile += `\n- Projects: ${projectHighlightsContext}`;
  }

  if (additionalContext) {
    profile += `\n\nADDITIONAL CONTEXT FROM THE USER:\n${additionalContext}`;
  }

  if (completedProjects && completedProjects.length > 0) {
    const projectsList = completedProjects.map(p =>
      `${p.title}${p.technologies?.length ? ` (${p.technologies.join(", ")})` : ""}`
    ).join("; ");
    profile += `\n\nCOMPLETED TRAINING PROJECTS (skills acquired through platform exercises):\n${projectsList}`;
  }

  if (hasResume) {
    profile += `\n\n${label} RESUME (use this to tailor responses with specific experience and achievements):\n${settings.resumeText}`;
  }

  return profile;
}

export type { Settings };
