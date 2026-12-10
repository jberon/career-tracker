export interface CuratedConnection {
  id: number;
  category: "recruiter" | "developer" | "pm" | "mentor" | "community" | "company" | "meetup";
  name: string;
  title: string;
  company: string;
  profileUrl: string;
  message: string;
  priority: number;
}

export const CATEGORY_LABELS: Record<string, string> = {
  recruiter: "Recruiters",
  developer: "Developers in Charlotte",
  pm: "Project Managers",
  mentor: "Mentors & Helpers",
  community: "Communities",
  company: "Companies Hiring",
  meetup: "Meetups",
};

export const charlotteConnections: CuratedConnection[] = [
  // Recruiting Agencies - These help junior devs get placed
  {
    id: 1,
    category: "recruiter",
    name: "AccruePartners Tech Recruiters",
    title: "Tech Recruiting Team",
    company: "AccruePartners",
    profileUrl: "https://www.linkedin.com/company/accruepartners/people/?keywords=recruiter",
    message: "Hi! I'm a junior software engineer in Charlotte looking for my first role. I saw AccruePartners specializes in tech placement - would love to connect and learn about opportunities you're working on.",
    priority: 1,
  },
  {
    id: 2,
    category: "recruiter",
    name: "Motion Recruitment Charlotte",
    title: "Technical Recruiters",
    company: "Motion Recruitment",
    profileUrl: "https://www.linkedin.com/company/motion-recruitment-partners/people/?keywords=charlotte%20recruiter",
    message: "Hey! I'm job hunting for my first software engineering role in Charlotte. I'd love to connect and hear about any junior positions you're filling.",
    priority: 1,
  },
  {
    id: 3,
    category: "recruiter",
    name: "Goodwin Recruiting IT Team",
    title: "IT Recruiters",
    company: "Goodwin Recruiting",
    profileUrl: "https://www.linkedin.com/company/goodwin-recruiting/people/?keywords=IT%20charlotte",
    message: "Hi there! I'm a junior developer in Charlotte searching for my first tech role. Would love to connect and learn about opportunities in the area.",
    priority: 2,
  },
  {
    id: 4,
    category: "recruiter",
    name: "Apollo Technical Charlotte",
    title: "Technical Staffing",
    company: "Apollo Technical",
    profileUrl: "https://www.linkedin.com/company/apollo-technical-llc/people/?keywords=recruiter",
    message: "Hey! Looking for my first software engineering job in Charlotte. I saw Apollo Technical places tech talent - would love to connect!",
    priority: 2,
  },

  // Community Groups - Great for networking
  {
    id: 5,
    category: "community",
    name: "Charlotte Devs Community",
    title: "Developer Community",
    company: "Charlotte Devs",
    profileUrl: "https://www.meetup.com/charlottedevs/",
    message: "Join the Charlotte Devs community! Great place to meet other developers, attend events, and find job leads through their Discord.",
    priority: 1,
  },
  {
    id: 6,
    category: "community",
    name: "Modern Devs Charlotte",
    title: "Tech Meetup Group",
    company: "Modern Devs CLT",
    profileUrl: "https://www.meetup.com/ModernDevsCLT/",
    message: "Modern Devs CLT hosts regular meetups on latest tech. Great way to network with senior devs who can refer you to jobs.",
    priority: 1,
  },
  {
    id: 7,
    category: "community",
    name: "Tech Leaders Charlotte",
    title: "Leadership Meetup",
    company: "Tech Leaders",
    profileUrl: "https://www.meetup.com/tech-leaders-charlotte/",
    message: "Connect with CTOs and engineering managers who are hiring. Even as a junior, showing up to these events can lead to opportunities.",
    priority: 2,
  },
  {
    id: 8,
    category: "community",
    name: "Charlotte Women in Tech",
    title: "Tech Community",
    company: "CWIT",
    profileUrl: "https://www.linkedin.com/company/charlotte-women-in-tech/",
    message: "Charlotte Women in Tech offers mentorship and networking. Even if you're not a member, their events are open and great for meeting people.",
    priority: 3,
  },

  // Major Companies Hiring in Charlotte
  {
    id: 9,
    category: "company",
    name: "Bank of America Engineering",
    title: "Software Engineers",
    company: "Bank of America",
    profileUrl: "https://www.linkedin.com/company/bank-of-america/people/?keywords=software%20engineer%20charlotte",
    message: "Hi! I'm a junior developer in Charlotte interested in BofA's tech team. Would love to hear about your experience there and any advice for breaking in.",
    priority: 1,
  },
  {
    id: 10,
    category: "company",
    name: "Red Ventures Engineering",
    title: "Software Engineers",
    company: "Red Ventures",
    profileUrl: "https://www.linkedin.com/company/red-ventures/people/?keywords=software%20engineer",
    message: "Hey! I'm a junior dev in Charlotte and Red Ventures looks like an awesome place to work. Would love to connect and learn about the engineering culture there.",
    priority: 1,
  },
  {
    id: 11,
    category: "company",
    name: "Lowe's Technology",
    title: "Software Engineers",
    company: "Lowe's",
    profileUrl: "https://www.linkedin.com/company/lowes/people/?keywords=software%20engineer%20charlotte",
    message: "Hi! I'm looking for my first software role in Charlotte. Lowe's tech team sounds interesting - any tips for someone just starting out?",
    priority: 2,
  },
  {
    id: 12,
    category: "company",
    name: "LendingTree Engineering",
    title: "Developers",
    company: "LendingTree",
    profileUrl: "https://www.linkedin.com/company/lendingtree/people/?keywords=software%20engineer%20charlotte",
    message: "Hey! Junior developer here trying to break into Charlotte's tech scene. Would love to hear about your experience at LendingTree!",
    priority: 2,
  },
  {
    id: 13,
    category: "company",
    name: "AvidXchange Tech Team",
    title: "Engineers",
    company: "AvidXchange",
    profileUrl: "https://www.linkedin.com/company/avidxchange/people/?keywords=software%20engineer",
    message: "Hi! I'm a junior dev in Charlotte looking to connect with engineers at AvidXchange. Any advice for someone job hunting for their first role?",
    priority: 2,
  },
  {
    id: 14,
    category: "company",
    name: "Ally Technology",
    title: "Software Engineers",
    company: "Ally Financial",
    profileUrl: "https://www.linkedin.com/company/ally/people/?keywords=software%20engineer%20charlotte",
    message: "Hey! Looking for my first software engineering job and Ally's tech culture sounds great. Would love to connect and hear about your experience.",
    priority: 2,
  },
  {
    id: 15,
    category: "company",
    name: "Truist Technology",
    title: "Developers",
    company: "Truist",
    profileUrl: "https://www.linkedin.com/company/truist/people/?keywords=software%20developer%20charlotte",
    message: "Hi! I'm a junior developer in Charlotte trying to break into fintech. Any insights on the engineering team at Truist?",
    priority: 3,
  },
  {
    id: 16,
    category: "company",
    name: "Spectrum Enterprise IT",
    title: "Engineers",
    company: "Spectrum",
    profileUrl: "https://www.linkedin.com/company/spectrum/people/?keywords=software%20engineer%20charlotte",
    message: "Hey! Junior dev here looking to connect with engineers at Spectrum. Would love to hear about what it's like working there.",
    priority: 3,
  },
  {
    id: 17,
    category: "company",
    name: "Microsoft Charlotte",
    title: "Software Engineers",
    company: "Microsoft",
    profileUrl: "https://www.linkedin.com/company/microsoft/people/?keywords=software%20engineer%20charlotte",
    message: "Hi! I'm a junior developer and Microsoft is my dream company. Would love to connect and get any advice for breaking into the Charlotte office.",
    priority: 3,
  },
  {
    id: 18,
    category: "company",
    name: "Duke Energy IT",
    title: "Developers",
    company: "Duke Energy",
    profileUrl: "https://www.linkedin.com/company/duke-energy-corporation/people/?keywords=software%20developer%20charlotte",
    message: "Hey! Looking for my first software role in Charlotte. Duke Energy's tech modernization sounds interesting - would love to hear about it!",
    priority: 3,
  },

  // Career Pages for Direct Applications
  {
    id: 19,
    category: "company",
    name: "Red Ventures Careers",
    title: "Apply Directly",
    company: "Red Ventures",
    profileUrl: "https://careers.redventures.com/us/en/c/technology-jobs",
    message: "Red Ventures has a Launch Program for new grads. Apply directly and also connect with engineers there to boost your chances.",
    priority: 1,
  },
  {
    id: 20,
    category: "company",
    name: "Bank of America Careers",
    title: "Apply Directly",
    company: "Bank of America",
    profileUrl: "https://careers.bankofamerica.com/en-us/job-search/q-software-developer-c-charlotte-s-north-carolina",
    message: "BofA has lots of entry-level software positions in Charlotte. Apply directly through their careers portal.",
    priority: 1,
  },

  // Developers in Charlotte - Networking & Mentorship
  {
    id: 21,
    category: "developer",
    name: "Charlotte Software Engineers",
    title: "Senior Software Engineer",
    company: "Various Companies",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=senior%20software%20engineer&origin=FACETED_SEARCH",
    message: "Hi! I'm a junior developer in Charlotte looking to grow my network. Would love to connect and learn from your experience in the industry.",
    priority: 1,
  },
  {
    id: 22,
    category: "developer",
    name: "React Developers Charlotte",
    title: "Frontend Developer",
    company: "Charlotte Tech Companies",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=react%20developer&origin=FACETED_SEARCH",
    message: "Hey! I'm learning React and building projects. Would love to connect with other React developers in Charlotte for advice and networking.",
    priority: 1,
  },
  {
    id: 23,
    category: "developer",
    name: "Python Developers Charlotte",
    title: "Python Developer",
    company: "Charlotte Companies",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=python%20developer&origin=FACETED_SEARCH",
    message: "Hi! Python is my strongest language and I'm looking for my first role. Would love to connect with other Python devs in Charlotte!",
    priority: 1,
  },
  {
    id: 24,
    category: "developer",
    name: "Full Stack Developers CLT",
    title: "Full Stack Engineer",
    company: "Charlotte Tech",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=full%20stack%20developer&origin=FACETED_SEARCH",
    message: "Hey! I'm a junior full stack developer. Would love to connect and hear about your journey in tech. Any tips for someone just starting out?",
    priority: 2,
  },

  // Project Managers - They know about openings and can refer
  {
    id: 25,
    category: "pm",
    name: "Tech PMs Charlotte",
    title: "Technical Project Manager",
    company: "Charlotte Companies",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=technical%20project%20manager&origin=FACETED_SEARCH",
    message: "Hi! I'm a junior developer looking for opportunities in Charlotte. PMs often know about upcoming positions - would love to connect!",
    priority: 1,
  },
  {
    id: 26,
    category: "pm",
    name: "Product Managers Charlotte",
    title: "Product Manager",
    company: "Charlotte Tech",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=product%20manager%20software&origin=FACETED_SEARCH",
    message: "Hey! I'm a developer who loves working closely with product teams. Would love to connect and learn about the tech scene in Charlotte.",
    priority: 1,
  },
  {
    id: 27,
    category: "pm",
    name: "Scrum Masters Charlotte",
    title: "Scrum Master / Agile Coach",
    company: "Charlotte Companies",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=scrum%20master&origin=FACETED_SEARCH",
    message: "Hi! I'm familiar with Agile methodologies and looking for my first dev role. Scrum Masters often know team needs - would love to connect!",
    priority: 2,
  },

  // Mentors & Career Helpers
  {
    id: 28,
    category: "mentor",
    name: "Tech Leads Charlotte",
    title: "Engineering Manager / Tech Lead",
    company: "Various Companies",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=engineering%20manager&origin=FACETED_SEARCH",
    message: "Hi! I'm a junior developer looking for mentorship. Would love to connect and learn from your leadership experience in tech.",
    priority: 1,
  },
  {
    id: 29,
    category: "mentor",
    name: "Career Coaches Tech",
    title: "Career Coach / Advisor",
    company: "Career Services",
    profileUrl: "https://www.linkedin.com/search/results/people/?keywords=tech%20career%20coach&origin=FACETED_SEARCH",
    message: "Hey! I'm navigating my job search as a junior developer. Would love to connect with someone who helps people break into tech.",
    priority: 1,
  },
  {
    id: 30,
    category: "mentor",
    name: "Dev Bootcamp Alumni",
    title: "Bootcamp Graduate turned Developer",
    company: "Various Companies",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=bootcamp%20software%20developer&origin=FACETED_SEARCH",
    message: "Hi! I'm job hunting for my first dev role. Love to connect with others who've made the transition - any tips you'd share?",
    priority: 2,
  },
  {
    id: 31,
    category: "mentor",
    name: "CTOs in Charlotte",
    title: "CTO / VP Engineering",
    company: "Charlotte Startups",
    profileUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22103644278%22%5D&keywords=CTO&origin=FACETED_SEARCH",
    message: "Hi! I'm a junior developer interested in the startup scene in Charlotte. Would love to connect and learn about what you look for in new hires.",
    priority: 2,
  },
];

const PRIORITY_CATEGORIES = ["recruiter", "developer", "pm", "mentor"];

export function getTodaysConnections(
  contactedIds: number[],
  count: number = 8
): CuratedConnection[] {
  const today = new Date();
  const dayOfYear = Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) /
      (1000 * 60 * 60 * 24)
  );

  const available = charlotteConnections.filter(
    (c) => !contactedIds.includes(c.id)
  );

  if (available.length === 0) {
    return charlotteConnections.slice(0, count);
  }

  const result: CuratedConnection[] = [];
  const targetPerCategory = Math.ceil(count / PRIORITY_CATEGORIES.length);
  
  const categoryConnections: Record<string, CuratedConnection[]> = {};
  for (const category of PRIORITY_CATEGORIES) {
    const catItems = available.filter((c) => c.category === category);
    catItems.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      const aIndex = (a.id + dayOfYear) % Math.max(catItems.length, 1);
      const bIndex = (b.id + dayOfYear) % Math.max(catItems.length, 1);
      return aIndex - bIndex;
    });
    categoryConnections[category] = catItems;
  }

  let deficit = 0;
  for (const category of PRIORITY_CATEGORIES) {
    const catItems = categoryConnections[category];
    const toTake = Math.min(catItems.length, targetPerCategory + deficit);
    result.push(...catItems.slice(0, toTake));
    deficit = targetPerCategory - toTake + deficit;
  }

  if (result.length < count) {
    const remaining = available.filter((c) => !result.includes(c));
    remaining.sort((a, b) => a.priority - b.priority);
    result.push(...remaining.slice(0, count - result.length));
  }

  return result.slice(0, count);
}
