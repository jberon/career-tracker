import { Document, Paragraph, TextRun, Packer } from "docx";
import { saveAs } from "file-saver";
import type { Job } from "@shared/schema";

export function isToday(dateValue: string | Date | null | undefined): boolean {
  if (!dateValue) return false;
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  const todayEST = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const dateEST = date.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  return todayEST === dateEST;
}

export function isLinkedInUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return url.toLowerCase().includes("linkedin.com");
}

export function isIndeedUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return url.toLowerCase().includes("indeed.com");
}

export function replaceHiringManagerName(text: string, name: string): string {
  if (!name.trim()) return text;
  return text
    .replace(/\[Hiring Manager's Name\]/gi, name)
    .replace(/\[Hiring Manager Name\]/gi, name)
    .replace(/Hi \[Hiring Manager's Name\]/gi, `Hi ${name}`)
    .replace(/Dear Hiring Manager,/gi, `Dear ${name},`);
}

export async function downloadCoverLetterAsDocx(coverLetter: string, company: string, title: string) {
  const paragraphs = coverLetter.split('\n').filter(line => line.trim()).map(line => 
    new Paragraph({
      children: [new TextRun({ text: line })],
      spacing: { after: 200 },
    })
  );

  const doc = new Document({
    sections: [{
      children: paragraphs,
    }],
  });

  const blob = await Packer.toBlob(doc);
  const sanitizedCompany = company.replace(/[^a-zA-Z0-9]/g, '_');
  const sanitizedTitle = title.replace(/[^a-zA-Z0-9]/g, '_');
  const fileName = `Cover_Letter_${sanitizedCompany}_${sanitizedTitle}.docx`;
  saveAs(blob, fileName);
}

export function isArchivedJob(job: Job): boolean {
  if (job.status !== "rejected") return false;
  if (!job.appliedDate) return false;
  const appliedDate = job.appliedDate instanceof Date ? job.appliedDate : new Date(job.appliedDate);
  const daysSinceApplied = Math.floor((Date.now() - appliedDate.getTime()) / (1000 * 60 * 60 * 24));
  return daysSinceApplied > 14;
}
