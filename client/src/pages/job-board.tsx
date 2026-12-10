import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useQuery, useMutation } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FollowupsPanel } from "@/components/followups-panel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  Plus,
  MapPin,
  Building2,
  Sparkles,
  Loader2,
  ClipboardCheck,
  MessageSquare,
  Copy,
  Clock,
  Briefcase,
  Users,
  Globe,
  Code,
  ArrowRight,
  Check,
  AlertCircle,
} from "lucide-react";
import { SiLinkedin, SiIndeed } from "react-icons/si";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, Maximize2, X, ChevronDown, ChevronRight, Mail, RefreshCw, User } from "lucide-react";
import { JobAIHelper } from "@/components/job-ai-helper";
import { DraggableJobCard, JobSourceIcon } from "@/components/job-card";
import { DroppableColumn } from "@/components/droppable-column";
import { ApplicationWizard } from "@/components/application-wizard";
import { JobDetailsDialog } from "@/components/job-details-dialog";
import { isToday, isLinkedInUrl, isIndeedUrl, replaceHiringManagerName } from "@/lib/job-utils";
import type { Job, InsertJob, Settings } from "@shared/schema";

const focusColumns = [
  { id: "to_apply", label: "To Apply", color: "bg-muted" },
  { id: "applied", label: "Applied Today", color: "bg-blue-500/10" },
];

const interviewColumns = [
  { id: "interview", label: "Upcoming Interviews", color: "bg-purple-500/10" },
];

const statusColumns = [...focusColumns, ...interviewColumns];

const allStatusOptions = [
  { id: "to_apply", label: "To Apply" },
  { id: "applied", label: "Applied Today" },
  { id: "interview", label: "Interview" },
  { id: "offer", label: "Offer" },
  { id: "rejected", label: "Rejected" },
];

const locationTypes = [
  { value: "remote", label: "Remote" },
  { value: "in-person", label: "In-Person" },
  { value: "hybrid", label: "Hybrid" },
];

export default function JobBoard() {
  useDocumentTitle("Job Pipeline");
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [hiringManagerNameInput, setHiringManagerNameInput] = useState("");
  const [hiringContactLinkedIn, setHiringContactLinkedIn] = useState("");
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [isProgressOpen, setIsProgressOpen] = useState(false);
  const [isHistoryFullScreen, setIsHistoryFullScreen] = useState(false);
  const [historySearchQuery, setHistorySearchQuery] = useState("");
  const [historyStatusFilter, setHistoryStatusFilter] = useState<"all" | "applied" | "interview" | "offer" | "rejected">("all");
  const [historyLocationFilter, setHistoryLocationFilter] = useState<"all" | "remote" | "hybrid" | "in-person">("all");
  const [searchQuery, setSearchQuery] = useState("");
  
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardJob, setWizardJob] = useState<Job | null>(null);
  const [isInterviewPrepOpen, setIsInterviewPrepOpen] = useState(false);
  const [interviewPrepJob, setInterviewPrepJob] = useState<Job | null>(null);
  const [interviewPrepStep, setInterviewPrepStep] = useState(1);
  const [interviewPrepData, setInterviewPrepData] = useState<{
    companyOverview?: string;
    roleInsights?: string;
    technicalTopics?: string[];
    behavioralQuestions?: string[];
    questionsToAsk?: string[];
    confidenceBoost?: string;
  } | null>(null);
  const [interviewNotes, setInterviewNotes] = useState("");
  const [wizardStep, setWizardStep] = useState(1);
  
  const [emailReplyHelperOpen, setEmailReplyHelperOpen] = useState(false);
  const [incomingEmail, setIncomingEmail] = useState("");
  const [preferredDay, setPreferredDay] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [generatedResponse, setGeneratedResponse] = useState("");
  const [copiedResponse, setCopiedResponse] = useState(false);
  interface EmailSenderInfo {
    senderName: string | null;
    senderTitle: string | null;
    senderCompany: string | null;
    emailType: string | null;
  }
  const [senderInfo, setSenderInfo] = useState<EmailSenderInfo | null>(null);
  const [parsingAttempted, setParsingAttempted] = useState(false);
  const parseTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const [newJob, setNewJob] = useState<Partial<InsertJob>>({
    company: "",
    title: "",
    location: "",
    locationType: "remote",
    status: "to_apply",
    jobUrl: "",
    jobDescription: "",
    notes: "",
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const { data: jobs, isLoading } = useQuery<Job[]>({
    queryKey: ["/api/jobs"],
  });

  const { data: settings } = useQuery<Settings>({
    queryKey: ["/api/settings"],
  });

  const generateCoverLetterMutation = useMutation({
    mutationFn: async ({ jobId, jobUrl, jobDescription, company, title }: { jobId: number; jobUrl: string; jobDescription?: string; company?: string; title?: string }) => {
      const response = await apiRequest("POST", "/api/generate", { jobUrl, jobDescription, company, title });
      if (!response.ok) {
        throw new Error("Failed to generate content");
      }
      const data = await response.json();
      
      const normalizedData = {
        coverLetter: data.coverLetter || "",
        hiringManagerMessage: data.hiringManagerMessage || "",
        subjectLine: data.subjectLine || "",
        notes: data.notes || "",
        requiredSkills: Array.isArray(data.requiredSkills) ? data.requiredSkills : [],
      };
      
      if (!normalizedData.coverLetter) {
        throw new Error("No cover letter in response");
      }
      
      const updateResponse = await apiRequest("PATCH", `/api/jobs/${jobId}`, normalizedData);
      if (!updateResponse.ok) {
        throw new Error("Failed to save generated content");
      }
      
      if (normalizedData.coverLetter && company && title) {
        await apiRequest("POST", "/api/saved-cover-letters", {
          company,
          title,
          jobUrl,
          coverLetter: normalizedData.coverLetter,
        }).catch(() => {});
      }
      
      return { jobId, company, title, ...normalizedData };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/saved-cover-letters"] });
      if (selectedJob && selectedJob.id === data.jobId) {
        setSelectedJob({
          ...selectedJob,
          coverLetter: data.coverLetter,
          hiringManagerMessage: data.hiringManagerMessage,
          subjectLine: data.subjectLine,
          notes: data.notes || selectedJob.notes,
          requiredSkills: data.requiredSkills,
        });
      }
      if (wizardJob && wizardJob.id === data.jobId) {
        setWizardJob({
          ...wizardJob,
          coverLetter: data.coverLetter,
          hiringManagerMessage: data.hiringManagerMessage,
          subjectLine: data.subjectLine,
          notes: data.notes || wizardJob.notes,
          requiredSkills: data.requiredSkills,
        });
      }
      toast({ title: "Materials ready! Follow the steps to apply." });
    },
    onError: () => {
      toast({ title: "Generation failed. You can regenerate from the job details.", variant: "destructive" });
    },
  });

  const addJobMutation = useMutation({
    mutationFn: async (job: Partial<InsertJob>) => {
      const response = await apiRequest("POST", "/api/jobs", job);
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to add job");
      }
      return response.json() as Promise<Job>;
    },
    onSuccess: (createdJob) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      setIsAddDialogOpen(false);
      setNewJob({
        company: "",
        title: "",
        location: "",
        locationType: "remote",
        status: "to_apply",
        jobUrl: "",
        jobDescription: "",
        notes: "",
      });
      
      setWizardJob(createdJob);
      setWizardStep(1);
      setHiringManagerNameInput("");
      setHiringContactLinkedIn("");
      setIsWizardOpen(true);
      
      if (createdJob?.jobUrl && createdJob?.id) {
        toast({ title: "Generating your application materials..." });
        generateCoverLetterMutation.mutate({ 
          jobId: createdJob.id, 
          jobUrl: createdJob.jobUrl,
          jobDescription: createdJob.jobDescription || undefined,
          company: createdJob.company,
          title: createdJob.title,
        });
      }
    },
    onError: () => {
      toast({ title: "Failed to add job", variant: "destructive" });
    },
  });

  const updateJobMutation = useMutation({
    mutationFn: async ({ id, status, appliedDate }: { id: number; status: string; appliedDate?: string }) => {
      const payload: { status: string; appliedDate?: string } = { status };
      if (appliedDate) {
        payload.appliedDate = appliedDate;
      }
      return apiRequest("PATCH", `/api/jobs/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    },
  });

  const saveHiringManagerNameMutation = useMutation({
    mutationFn: async ({ id, hiringManagerName, hiringContactLinkedIn }: { id: number; hiringManagerName: string; hiringContactLinkedIn?: string }) => {
      const payload: { hiringManagerName: string; hiringContactLinkedIn?: string } = { hiringManagerName };
      if (hiringContactLinkedIn) {
        payload.hiringContactLinkedIn = hiringContactLinkedIn;
      }
      return apiRequest("PATCH", `/api/jobs/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: async (task: { title: string; description: string; category: string; priority: number }) => {
      return apiRequest("POST", "/api/tasks", task);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });

  const deleteJobMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/jobs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      setIsViewDialogOpen(false);
      toast({ title: "Job deleted" });
    },
    onError: () => {
      toast({
        title: "Could not delete job",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const [urlInputStep, setUrlInputStep] = useState<"url" | "review" | "done">("url");
  const [reviewData, setReviewData] = useState<{
    company: string;
    title: string;
    location: string;
    locationType: string;
    jobDescription: string;
    notes: string;
    needsReview: boolean;
  } | null>(null);
  const [parsedJobData, setParsedJobData] = useState<{
    company: string;
    title: string;
    location: string;
    locationType: string;
    salaryRange?: string;
    employmentType?: string;
    experienceLevel?: string;
    jobDescription?: string;
    keyResponsibilities?: string[];
    requiredSkills?: string[];
    whyApply?: string;
  } | null>(null);

  const parseJobUrlMutation = useMutation({
    mutationFn: async (jobUrl: string) => {
      const response = await apiRequest("POST", "/api/parse-job-url", { jobUrl });
      return response.json();
    },
    onSuccess: (data) => {
      setParsedJobData(data);
      const parsed = {
        company: data.company || "",
        title: data.title || "",
        location: data.location || "",
        locationType: data.locationType || "remote",
        jobDescription: data.jobDescription || "",
        notes: data.whyApply ? `Why apply: ${data.whyApply}` : "",
        needsReview: !!data.needsReview,
      };

      if (data.needsReview) {
        const isPlaceholder = (val: string, ...keywords: string[]) => keywords.some(k => val.includes(k));
        setReviewData({
          ...parsed,
          company: isPlaceholder(parsed.company, "from Indeed", "from LinkedIn", "from Job Board", "Unknown") ? "" : parsed.company,
          title: isPlaceholder(parsed.title, "from Indeed", "from LinkedIn", "Unknown", "Job Title") ? "" : parsed.title,
        });
        setUrlInputStep("review");
      } else {
        addJobMutation.mutate({
          ...newJob,
          jobUrl: data.jobUrl ?? newJob.jobUrl,
          company: parsed.company,
          title: parsed.title,
          location: parsed.location,
          locationType: parsed.locationType,
          jobDescription: parsed.jobDescription,
          notes: parsed.notes,
        });
      }
    },
    onError: () => {
      toast({ title: "Could not parse URL. Try a different job link.", variant: "destructive" });
    },
  });

  const handleStatusChange = async (jobId: number, newStatus: string, previousStatus?: string, company?: string) => {
    const appliedDate = newStatus === "applied" && previousStatus !== "applied" 
      ? new Date().toISOString() 
      : undefined;
    await updateJobMutation.mutateAsync({ id: jobId, status: newStatus, appliedDate });
    
    if (newStatus === "applied" && previousStatus !== "applied" && company) {
      const appliedJob = jobs?.find(j => j.id === jobId);
      const jobSourceLabel = isIndeedUrl(appliedJob?.jobUrl) ? "Indeed" : isLinkedInUrl(appliedJob?.jobUrl) ? "LinkedIn" : "a job board";
      const linkedinMessage = `Hi [Name], I recently applied for a position at ${company} and noticed your profile. I'm interested in ${settings?.targetRole || "roles"} like the one there. Would love to connect and learn more about your experience at ${company}. Thanks!`;
      
      createTaskMutation.mutate({
        title: `Connect with ${company} employees on LinkedIn`,
        description: `After applying to ${company} (found on ${jobSourceLabel}), reach out to 2-3 employees:\n\n1. Search "${company}" on LinkedIn\n2. Filter by "People" and look for engineers, recruiters, or hiring managers\n3. Send personalized connection requests\n\nSuggested message:\n"${linkedinMessage}"\n\nTips: Keep it friendly and genuine. Mention the specific role you applied for. Ask a thoughtful question about the company culture or team.`,
        category: "networking",
        priority: 2,
      });
      
      toast({
        title: "Networking task created!",
        description: `Connect with ${company} employees on LinkedIn to boost your application.`,
        duration: 6000,
      });
    }

    if (newStatus === "interview" && previousStatus !== "interview") {
      const job = jobs?.find(j => j.id === jobId);
      if (job) {
        openInterviewPrepWizard({...job, status: newStatus});
      }
    }
  };

  const openInterviewPrepWizard = (job: Job) => {
    setInterviewPrepJob(job);
    setInterviewPrepStep(1);
    setInterviewNotes(job.interviewNotes || "");
    setIsInterviewPrepOpen(true);
    
    if (job.interviewPrepData) {
      try {
        setInterviewPrepData(JSON.parse(job.interviewPrepData));
      } catch {
        generateInterviewPrepMutation.mutate(job.id);
      }
    } else {
      setInterviewPrepData(null);
      generateInterviewPrepMutation.mutate(job.id);
    }
  };

  const generateInterviewPrepMutation = useMutation({
    mutationFn: async (jobId: number) => {
      const response = await apiRequest("POST", `/api/jobs/${jobId}/generate-interview-prep`, {});
      return response.json();
    },
    onSuccess: (data) => {
      setInterviewPrepData(data);
    },
    onError: () => {
      toast({ title: "Could not generate prep materials. You can try again.", variant: "destructive" });
    },
  });

  const saveInterviewNotesMutation = useMutation({
    mutationFn: async ({ jobId, notes }: { jobId: number; notes: string }) => {
      return apiRequest("PATCH", `/api/jobs/${jobId}`, { interviewNotes: notes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      toast({ title: "Notes saved!" });
    },
  });

  const parseEmailMutation = useMutation({
    mutationFn: async (emailContent: string): Promise<EmailSenderInfo> => {
      if (!interviewPrepJob) {
        throw new Error("No job selected");
      }
      const res = await apiRequest("POST", `/api/jobs/${interviewPrepJob.id}/parse-email`, {
        emailContent,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setSenderInfo(data);
      setParsingAttempted(true);
    },
    onError: () => {
      setSenderInfo(null);
      setParsingAttempted(true);
    },
  });

  const generateEmailResponseMutation = useMutation({
    mutationFn: async (): Promise<{ response: string }> => {
      if (!interviewPrepJob) {
        throw new Error("No job selected");
      }
      const res = await apiRequest("POST", `/api/jobs/${interviewPrepJob.id}/generate-email-response`, {
        incomingEmail,
        preferredDay,
        preferredTime,
        additionalNotes,
        senderName: senderInfo?.senderName || null,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setGeneratedResponse(data.response);
    },
    onError: () => {
      toast({ title: "Failed to generate response", variant: "destructive" });
    },
  });

  useEffect(() => {
    return () => {
      if (parseTimeoutRef.current) {
        clearTimeout(parseTimeoutRef.current);
      }
    };
  }, []);

  const handleEmailChange = (emailContent: string) => {
    setIncomingEmail(emailContent);
    
    if (parseTimeoutRef.current) {
      clearTimeout(parseTimeoutRef.current);
    }
    
    if (emailContent.trim().length >= 50) {
      setParsingAttempted(false);
      parseTimeoutRef.current = setTimeout(() => {
        parseEmailMutation.mutate(emailContent);
      }, 1000);
    } else {
      setSenderInfo(null);
      setParsingAttempted(false);
    }
  };

  const handleCopyResponse = () => {
    navigator.clipboard.writeText(generatedResponse);
    setCopiedResponse(true);
    setTimeout(() => setCopiedResponse(false), 2000);
  };

  const handleClearEmailHelper = () => {
    setIncomingEmail("");
    setPreferredDay("");
    setPreferredTime("");
    setAdditionalNotes("");
    setGeneratedResponse("");
    setSenderInfo(null);
    setParsingAttempted(false);
  };

  const matchesSearch = (job: Job): boolean => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    const locationMatch = job.location ? job.location.toLowerCase().includes(query) : false;
    return (
      job.company.toLowerCase().includes(query) ||
      job.title.toLowerCase().includes(query) ||
      locationMatch
    );
  };

  const getJobsByStatus = (status: string) => {
    if (status === "applied") {
      const todayJobs = jobs?.filter((job) => job.status === "applied" && isToday(job.appliedDate) && matchesSearch(job)) || [];
      return todayJobs.sort((a, b) => {
        const dateA = a.appliedDate ? new Date(a.appliedDate).getTime() : 0;
        const dateB = b.appliedDate ? new Date(b.appliedDate).getTime() : 0;
        return dateB - dateA;
      });
    }
    
    return jobs?.filter((job) => job.status === status && matchesSearch(job)) || [];
  };

  const allHistoricalJobs = jobs?.filter(
    (job) => job.status !== "to_apply" && job.appliedDate
  ) || [];
  
  const filteredHistoricalJobs = allHistoricalJobs.filter((job) => {
    if (historySearchQuery.trim()) {
      const query = historySearchQuery.toLowerCase();
      const locationMatch = job.location ? job.location.toLowerCase().includes(query) : false;
      if (!job.company.toLowerCase().includes(query) && 
          !job.title.toLowerCase().includes(query) && 
          !locationMatch) {
        return false;
      }
    }
    if (historyStatusFilter !== "all" && job.status !== historyStatusFilter) {
      return false;
    }
    if (historyLocationFilter !== "all" && job.locationType !== historyLocationFilter) {
      return false;
    }
    return true;
  });


  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const job = active.data.current?.job as Job | undefined;
    if (job) {
      setActiveJob(job);
      setIsProgressOpen(true);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveJob(null);

    if (!over) return;

    const job = active.data.current?.job as Job | undefined;
    const newStatus = over.id as string;

    if (job && newStatus && job.status !== newStatus) {
      handleStatusChange(job.id, newStatus, job.status, job.company);
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-9 w-24" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Job Board</h1>
          <p className="text-muted-foreground text-sm">
            Track applications across stages
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search jobs..."
              aria-label="Search jobs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-[200px]"
              data-testid="input-search-jobs"
            />
          </div>
        <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
          setIsAddDialogOpen(open);
          if (!open) {
            setUrlInputStep("url");
            setParsedJobData(null);
            setReviewData(null);
          }
        }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-job">
              <Plus className="h-4 w-4 mr-2" />
              Add Job
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{urlInputStep === "review" ? "Verify Job Details" : "Add New Job"}</DialogTitle>
              <DialogDescription>
                {urlInputStep === "review"
                  ? "The job site blocked automatic parsing. Please enter the company name and job title."
                  : "Paste a job URL from LinkedIn, Indeed, or any job board"}
              </DialogDescription>
            </DialogHeader>
            
            {urlInputStep === "review" && reviewData ? (
              <div className="space-y-4 mt-4">
                <div className="text-center py-2 space-y-2">
                  <div className="h-12 w-12 mx-auto rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                    <AlertCircle className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Copy the company name and job title from the job posting
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Company Name *</label>
                    <Input
                      placeholder="e.g. Google, Microsoft, Acme Corp"
                      value={reviewData.company}
                      onChange={(e) => setReviewData({ ...reviewData, company: e.target.value })}
                      className="h-11"
                      data-testid="input-review-company"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Job Title *</label>
                    <Input
                      placeholder="e.g. Junior Software Engineer"
                      value={reviewData.title}
                      onChange={(e) => setReviewData({ ...reviewData, title: e.target.value })}
                      className="h-11"
                      data-testid="input-review-title"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Location</label>
                    <Input
                      placeholder="e.g. Charlotte, NC or Remote"
                      value={reviewData.location || ""}
                      onChange={(e) => setReviewData({ ...reviewData, location: e.target.value })}
                      className="h-11"
                      data-testid="input-review-location"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 h-11"
                    onClick={() => {
                      setUrlInputStep("url");
                      setReviewData(null);
                    }}
                    data-testid="button-review-back"
                  >
                    Back
                  </Button>
                  <Button
                    className="flex-1 h-11"
                    onClick={() => {
                      if (reviewData.company && reviewData.title) {
                        addJobMutation.mutate({
                          ...newJob,
                          company: reviewData.company,
                          title: reviewData.title,
                          location: reviewData.location || "Remote",
                          locationType: reviewData.locationType,
                          jobDescription: reviewData.jobDescription,
                          notes: reviewData.notes,
                        });
                      }
                    }}
                    disabled={!reviewData.company || !reviewData.title || addJobMutation.isPending}
                    data-testid="button-review-submit"
                  >
                    {addJobMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Job
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ) : (
            <div className="space-y-4 mt-4">
              <div className="text-center py-4 space-y-3">
                <div className="h-14 w-14 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                  <Briefcase className="h-7 w-7 text-primary" />
                </div>
                <div className="flex items-center justify-center gap-3 text-muted-foreground">
                  <SiLinkedin className="h-5 w-5" />
                  <SiIndeed className="h-5 w-5" />
                  <Globe className="h-5 w-5" />
                </div>
                <p className="text-muted-foreground text-sm">
                  Paste the job URL and everything will be auto-filled
                </p>
              </div>
              
              <Input
                placeholder="Paste job URL from LinkedIn, Indeed, etc."
                value={newJob.jobUrl || ""}
                onChange={(e) =>
                  setNewJob({ ...newJob, jobUrl: e.target.value })
                }
                className="text-center h-12"
                data-testid="input-job-url"
                autoFocus
              />
              <Button
                className="w-full h-12"
                onClick={() => {
                  if (newJob.jobUrl) {
                    parseJobUrlMutation.mutate(newJob.jobUrl);
                  }
                }}
                disabled={!newJob.jobUrl || parseJobUrlMutation.isPending || addJobMutation.isPending}
                data-testid="button-autofill"
              >
                {parseJobUrlMutation.isPending || addJobMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {parseJobUrlMutation.isPending ? "Analyzing..." : "Adding..."}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Add Job
                  </>
                )}
              </Button>
            </div>
            )}
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <Tabs defaultValue="pipeline" className="w-full">
        <TabsList data-testid="tabs-job-board">
          <TabsTrigger value="pipeline" data-testid="tab-pipeline">
            <Briefcase className="h-4 w-4 mr-2" />
            Pipeline
          </TabsTrigger>
          <TabsTrigger value="followups" data-testid="tab-followups">
            <Clock className="h-4 w-4 mr-2" />
            Follow-ups
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline" className="mt-4 space-y-4">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
        {/* Focus Zone: To Apply + Applied Today */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
          {/* To Apply - minimal width (1/6) */}
          <div className="md:col-span-1">
            <div className={`p-2 rounded-t-md ${focusColumns[0].color} border-b`}>
              <div className="flex items-center justify-between gap-1">
                <h3 className="font-semibold text-sm">{focusColumns[0].label}</h3>
                <Badge variant="secondary" className="text-xs">
                  {getJobsByStatus(focusColumns[0].id).length}
                </Badge>
              </div>
            </div>
            <DroppableColumn id={focusColumns[0].id}>
              <div className="space-y-1">
                {getJobsByStatus(focusColumns[0].id).map((job) => (
                  <DraggableJobCard
                    key={job.id}
                    job={job}
                    compact
                    onClick={() => {
                      setSelectedJob(job);
                      setHiringManagerNameInput(job.hiringManagerName || "");
                      setIsViewDialogOpen(true);
                    }}
                  />
                ))}
              </div>
              {getJobsByStatus(focusColumns[0].id).length === 0 && (
                <div className="text-center py-4 text-muted-foreground text-xs">
                  Add jobs
                </div>
              )}
            </DroppableColumn>
          </div>
          
          {/* Applied Today - main focus (5/6), grid layout for 20+ items */}
          <div className="md:col-span-5">
            <div className={`p-2 rounded-t-md ${focusColumns[1].color} border-b`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-sm">{focusColumns[1].label}</h3>
                <Badge variant="secondary" className="text-xs">
                  {getJobsByStatus(focusColumns[1].id).length}
                  {settings?.goalsEnabled !== false && `/${settings?.dailyApplicationsGoal ?? 5}`}
                </Badge>
              </div>
            </div>
            <DroppableColumn id={focusColumns[1].id}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                {getJobsByStatus(focusColumns[1].id).map((job) => (
                  <DraggableJobCard
                    key={job.id}
                    job={job}
                    compact
                    onClick={() => {
                      setSelectedJob(job);
                      setHiringManagerNameInput(job.hiringManagerName || "");
                      setIsViewDialogOpen(true);
                    }}
                  />
                ))}
              </div>
              {getJobsByStatus(focusColumns[1].id).length === 0 && (
                <div className="text-center py-6 text-muted-foreground text-sm">
                  Drag jobs here when applied
                </div>
              )}
            </DroppableColumn>
          </div>
        </div>
        
        {/* Interview Tracker - Focused section to help the user prepare */}
        <Card>
          <CardHeader className="py-3 px-4">
            <button 
              type="button"
              onClick={() => setIsProgressOpen(!isProgressOpen)}
              className="w-full flex items-center justify-between gap-4 text-left hover-elevate rounded-md p-2 -m-2"
              data-testid="button-toggle-interviews"
            >
              <div className="flex items-center gap-3">
                {isProgressOpen ? (
                  <ChevronDown className="h-5 w-5 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                )}
                <span className="font-medium">Interview Tracker</span>
              </div>
              <Badge 
                variant="outline" 
                className="bg-purple-500/10 border-0"
              >
                {getJobsByStatus("interview").length} upcoming
              </Badge>
            </button>
          </CardHeader>
          {/* Always render content but collapse visually - keeps drop zones active */}
          <CardContent className={`p-3 pt-0 transition-all ${isProgressOpen ? '' : 'max-h-0 overflow-hidden p-0'}`}>
            <DroppableColumn id="interview">
              {getJobsByStatus("interview").length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No interviews scheduled yet</p>
                  <p className="text-xs mt-1">Drag jobs here when you get interview invites</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {getJobsByStatus("interview").map((job) => (
                    <DraggableJobCard
                      key={job.id}
                      job={job}
                      interviewMode
                      onClick={() => openInterviewPrepWizard(job)}
                      onPrepClick={() => openInterviewPrepWizard(job)}
                    />
                  ))}
                </div>
              )}
            </DroppableColumn>
          </CardContent>
        </Card>
        
        <DragOverlay>
          {activeJob ? (
            <Card className="cursor-grabbing shadow-lg">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center">
                    <Building2 className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{activeJob.company}</p>
                    <p className="text-xs text-muted-foreground">{activeJob.title}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Application History - Quick Access Card */}
      {allHistoricalJobs.length > 0 && (
        <Card className="mt-8">
          <CardHeader className="py-4">
            <button 
              type="button"
              className="w-full flex items-center justify-between gap-4 text-left hover-elevate rounded-md p-2 -m-2"
              onClick={() => setIsHistoryFullScreen(true)}
              data-testid="button-open-history"
            >
              <div className="flex items-center gap-3">
                <Clock className="h-5 w-5 text-muted-foreground" />
                <div>
                  <CardTitle className="text-lg">Application History</CardTitle>
                  <p className="text-sm text-muted-foreground font-normal">
                    {allHistoricalJobs.length} total application{allHistoricalJobs.length !== 1 ? 's' : ''} - click to search and filter
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{allHistoricalJobs.length}</Badge>
                <Maximize2 className="h-4 w-4 text-muted-foreground" />
              </div>
            </button>
          </CardHeader>
        </Card>
      )}

      {/* Full-Screen Application History Dialog */}
      <Dialog open={isHistoryFullScreen} onOpenChange={setIsHistoryFullScreen}>
        <DialogContent className="max-w-6xl w-[95vw] h-[90vh] flex flex-col p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Application History</DialogTitle>
            <DialogDescription>
              Search and filter your application history
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col h-full">
            {/* Header */}
            <div className="p-6 border-b space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold">Application History</h2>
                  <p className="text-muted-foreground text-sm">
                    {filteredHistoricalJobs.length} of {allHistoricalJobs.length} applications
                  </p>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={() => setIsHistoryFullScreen(false)}
                  data-testid="button-close-history"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              
              {/* Filters */}
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by company, title, or location..."
                    value={historySearchQuery}
                    onChange={(e) => setHistorySearchQuery(e.target.value)}
                    className="pl-9"
                    data-testid="input-history-search"
                  />
                </div>
                <Select
                  value={historyStatusFilter}
                  onValueChange={(value: "all" | "applied" | "interview" | "offer" | "rejected") => setHistoryStatusFilter(value)}
                >
                  <SelectTrigger className="w-[140px]" data-testid="select-history-status">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="applied">Applied</SelectItem>
                    <SelectItem value="interview">Interview</SelectItem>
                    <SelectItem value="offer">Offer</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={historyLocationFilter}
                  onValueChange={(value: "all" | "remote" | "hybrid" | "in-person") => setHistoryLocationFilter(value)}
                >
                  <SelectTrigger className="w-[140px]" data-testid="select-history-location">
                    <SelectValue placeholder="Location" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="remote">Remote</SelectItem>
                    <SelectItem value="hybrid">Hybrid</SelectItem>
                    <SelectItem value="in-person">In-Person</SelectItem>
                  </SelectContent>
                </Select>
                {(historySearchQuery || historyStatusFilter !== "all" || historyLocationFilter !== "all") && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => {
                      setHistorySearchQuery("");
                      setHistoryStatusFilter("all");
                      setHistoryLocationFilter("all");
                    }}
                    data-testid="button-clear-filters"
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            </div>
            
            {/* Table */}
            <div className="flex-1 overflow-auto p-6">
              {filteredHistoricalJobs.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Search className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="text-lg font-medium">No applications found</p>
                  <p className="text-sm">Try adjusting your search or filters</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[200px]">Company</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead className="w-[100px]">Status</TableHead>
                      <TableHead className="w-[100px]">Type</TableHead>
                      <TableHead className="w-[150px]">Location</TableHead>
                      <TableHead className="w-[120px]">Applied</TableHead>
                      <TableHead className="w-[80px] text-right">Link</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredHistoricalJobs
                      .sort((a, b) => {
                        const dateA = a.appliedDate ? new Date(a.appliedDate).getTime() : 0;
                        const dateB = b.appliedDate ? new Date(b.appliedDate).getTime() : 0;
                        return dateB - dateA;
                      })
                      .map((job) => (
                      <TableRow 
                        key={job.id} 
                        className="hover-elevate cursor-pointer"
                        onClick={() => {
                          setSelectedJob(job);
                          setHiringManagerNameInput(job.hiringManagerName || "");
                          setIsHistoryFullScreen(false);
                          setIsViewDialogOpen(true);
                        }}
                        data-testid={`history-row-${job.id}`}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <Building2 className="h-3.5 w-3.5 text-primary" />
                            </div>
                            <span className="truncate">{job.company}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground truncate">{job.title}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              job.status === "applied" ? "secondary" :
                              job.status === "interview" ? "default" :
                              job.status === "offer" ? "default" :
                              "outline"
                            }
                            className={`text-xs ${
                              job.status === "offer" ? "bg-green-500/10 text-green-700" :
                              job.status === "interview" ? "bg-purple-500/10 text-purple-700" :
                              ""
                            }`}
                          >
                            {job.status === "applied" ? "Applied" :
                             job.status === "interview" ? "Interview" :
                             job.status === "offer" ? "Offer" :
                             job.status === "rejected" ? "Rejected" : job.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              job.locationType === "remote"
                                ? "default"
                                : job.locationType === "in-person"
                                ? "secondary"
                                : "outline"
                            }
                            className="text-xs"
                          >
                            {job.locationType === "remote"
                              ? "Remote"
                              : job.locationType === "in-person"
                              ? "In-Person"
                              : "Hybrid"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3 w-3 flex-shrink-0" />
                            <span className="truncate">{job.location}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {job.appliedDate && new Date(job.appliedDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          {job.jobUrl && (
                            <a
                              href={job.jobUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                              data-testid={`history-link-${job.id}`}
                            >
                              <JobSourceIcon url={job.jobUrl} className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
        </TabsContent>

        <TabsContent value="followups" className="mt-4">
          <FollowupsPanel showHeader={true} />
        </TabsContent>
      </Tabs>

      <JobDetailsDialog
        isOpen={isViewDialogOpen}
        onOpenChange={setIsViewDialogOpen}
        selectedJob={selectedJob}
        setSelectedJob={setSelectedJob}
        hiringManagerNameInput={hiringManagerNameInput}
        setHiringManagerNameInput={setHiringManagerNameInput}
        onStatusChange={handleStatusChange}
        onSaveHiringManager={(params) => saveHiringManagerNameMutation.mutate(params)}
        onRegenerate={(job) => {
          if (job.jobUrl) {
            generateCoverLetterMutation.mutate({
              jobId: job.id,
              jobUrl: job.jobUrl,
              jobDescription: job.jobDescription || undefined,
              company: job.company,
              title: job.title,
            });
          }
        }}
        isRegenerating={generateCoverLetterMutation.isPending}
        onDelete={(jobId) => deleteJobMutation.mutate(jobId)}
        isDeleting={deleteJobMutation.isPending}
        onNavigateToInterview={(jobId) => setLocation(`/interview/${jobId}`)}
      />

      <ApplicationWizard
        isOpen={isWizardOpen}
        onOpenChange={(open) => {
          setIsWizardOpen(open);
          if (!open) {
            setWizardJob(null);
            setWizardStep(1);
          }
        }}
        wizardJob={wizardJob}
        settings={settings}
        hiringManagerNameInput={hiringManagerNameInput}
        setHiringManagerNameInput={setHiringManagerNameInput}
        hiringContactLinkedIn={hiringContactLinkedIn}
        setHiringContactLinkedIn={setHiringContactLinkedIn}
        isGenerating={generateCoverLetterMutation.isPending}
        onSaveHiringManager={(params) => saveHiringManagerNameMutation.mutate(params)}
        onMarkApplied={(job) => {
          if (hiringManagerNameInput || hiringContactLinkedIn) {
            saveHiringManagerNameMutation.mutate({
              id: job.id,
              hiringManagerName: hiringManagerNameInput,
              hiringContactLinkedIn: hiringContactLinkedIn || undefined,
            });
          }
          handleStatusChange(job.id, "applied", job.status, job.company);
          setIsWizardOpen(false);
          toast({ 
            title: "Application complete!", 
            description: `${job.company} moved to Applied Today.` 
          });
        }}
      />

      {/* Interview Prep Wizard */}
      <Dialog open={isInterviewPrepOpen} onOpenChange={setIsInterviewPrepOpen}>
        <DialogContent className="!max-w-[90vw] w-[90vw] h-[90vh] flex flex-col p-0">
          <DialogHeader className="flex-shrink-0 p-4 pb-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                  <ClipboardCheck className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <DialogTitle className="text-xl">
                    {interviewPrepJob ? `Interview Prep: ${interviewPrepJob.company}` : "Interview Prep"}
                  </DialogTitle>
                  <DialogDescription>
                    {interviewPrepJob?.title || "Preparing your interview guide"}
                  </DialogDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {[1, 2, 3].map((step) => (
                  <div
                    key={step}
                    className={`h-2 w-8 rounded-full transition-colors ${
                      step <= interviewPrepStep ? 'bg-purple-500' : 'bg-muted'
                    }`}
                  />
                ))}
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {interviewPrepStep === 1 && (
              <div className="space-y-4">
                <div className="text-center py-4">
                  <h3 className="text-lg font-semibold mb-2">Step 1: Know the Company</h3>
                  <p className="text-muted-foreground">Let's learn about {interviewPrepJob?.company} so you feel confident</p>
                </div>
                
                {generateInterviewPrepMutation.isPending ? (
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
                    <p className="text-muted-foreground">Preparing your personalized study guide...</p>
                  </div>
                ) : interviewPrepData ? (
                  <Card>
                    <CardContent className="p-4 space-y-4">
                      <div>
                        <h4 className="font-medium mb-2 flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-purple-500" />
                          Company Overview
                        </h4>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                          {interviewPrepData.companyOverview || "Company information is being gathered..."}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2 flex items-center gap-2">
                          <Briefcase className="h-4 w-4 text-purple-500" />
                          About This Role
                        </h4>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                          {interviewPrepData.roleInsights || "Role insights are being prepared..."}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ) : interviewPrepJob ? (
                  <Card>
                    <CardContent className="p-8 text-center">
                      <Button onClick={() => generateInterviewPrepMutation.mutate(interviewPrepJob.id)}>
                        <Sparkles className="h-4 w-4 mr-2" />
                        Generate Study Guide
                      </Button>
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            )}

            {interviewPrepStep === 2 && (
              <div className="space-y-4">
                <div className="text-center py-4">
                  <h3 className="text-lg font-semibold mb-2">Step 2: Review Technical Topics</h3>
                  <p className="text-muted-foreground">Focus on these areas to feel prepared</p>
                </div>
                
                <Card>
                  <CardContent className="p-4 space-y-4">
                    <h4 className="font-medium flex items-center gap-2">
                      <Code className="h-4 w-4 text-purple-500" />
                      Topics to Freshen Up
                    </h4>
                    {interviewPrepData?.technicalTopics?.length ? (
                      <div className="space-y-2">
                        {interviewPrepData.technicalTopics.map((topic, i) => (
                          <div key={i} className="flex items-start gap-3 p-3 rounded-md bg-muted/50">
                            <Badge variant="outline" className="mt-0.5">{i + 1}</Badge>
                            <p className="text-sm">{topic}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Loading technical topics...</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {interviewPrepStep === 3 && (
              <div className="space-y-4">
                <div className="text-center py-4">
                  <h3 className="text-lg font-semibold mb-2">Step 3: Practice Questions</h3>
                  <p className="text-muted-foreground">Common questions they might ask</p>
                </div>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-purple-500" />
                        Behavioral Questions
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {interviewPrepData?.behavioralQuestions?.map((q, i) => (
                        <div key={i} className="p-2 rounded-md bg-muted/50 text-sm">{q}</div>
                      )) || <p className="text-sm text-muted-foreground">Loading...</p>}
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Users className="h-4 w-4 text-purple-500" />
                        Questions to Ask Them
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {interviewPrepData?.questionsToAsk?.map((q, i) => (
                        <div key={i} className="p-2 rounded-md bg-muted/50 text-sm">{q}</div>
                      )) || <p className="text-sm text-muted-foreground">Loading...</p>}
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

          </div>

          {/* Navigation */}
          <div className="flex-shrink-0 flex items-center justify-between p-4 border-t gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                if (interviewPrepStep === 1) {
                  setIsInterviewPrepOpen(false);
                } else {
                  setInterviewPrepStep(interviewPrepStep - 1);
                }
              }}
              data-testid="button-interview-back"
            >
              {interviewPrepStep === 1 ? "Close" : "Back"}
            </Button>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  handleClearEmailHelper();
                  setEmailReplyHelperOpen(true);
                }}
                data-testid="button-reply-to-email"
              >
                <Mail className="h-4 w-4 mr-2" />
                Reply to Email
              </Button>
              <span className="text-sm text-muted-foreground">
                Step {interviewPrepStep} of 3
              </span>
            </div>

            <Button
              onClick={() => {
                if (interviewPrepStep < 3) {
                  setInterviewPrepStep(interviewPrepStep + 1);
                } else {
                  setIsInterviewPrepOpen(false);
                  toast({ 
                    title: "You're ready!", 
                    description: `Good luck with your ${interviewPrepJob?.company} interview!` 
                  });
                }
              }}
              data-testid="button-interview-next"
            >
              {interviewPrepStep < 3 ? (
                <>
                  Next
                  <ArrowRight className="h-4 w-4 ml-2" />
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Done
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Email Reply Helper Dialog */}
      <Dialog open={emailReplyHelperOpen} onOpenChange={setEmailReplyHelperOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Reply to Email - {interviewPrepJob?.company}
            </DialogTitle>
            <DialogDescription>
              Paste the email you received and I'll help you write a clear, friendly response.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="incoming-email-wizard">
                Paste the email you received
              </Label>
              <Textarea
                id="incoming-email-wizard"
                placeholder="Copy and paste the email from the company here..."
                value={incomingEmail}
                onChange={(e) => handleEmailChange(e.target.value)}
                className="min-h-32"
                data-testid="textarea-incoming-email-wizard"
              />
            </div>

            {(parseEmailMutation.isPending || parsingAttempted) && incomingEmail.trim().length >= 50 && (
              <div className={`p-3 rounded-md border ${senderInfo?.senderName ? 'bg-blue-500/10 border-blue-500/20' : 'bg-muted/50 border-muted-foreground/20'}`} data-testid="sender-info-card-wizard">
                {parseEmailMutation.isPending ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Identifying who sent this...
                  </div>
                ) : senderInfo?.senderName ? (
                  <div className="space-y-1">
                    <p className="text-sm font-medium flex items-center gap-2">
                      <User className="h-4 w-4 text-blue-500" />
                      You're responding to: {senderInfo.senderName}
                    </p>
                    {senderInfo.senderTitle && (
                      <p className="text-sm text-muted-foreground pl-6">
                        {senderInfo.senderTitle}{senderInfo.senderCompany ? ` at ${senderInfo.senderCompany}` : ''}
                      </p>
                    )}
                    {senderInfo.emailType && (
                      <p className="text-xs text-muted-foreground pl-6 capitalize">
                        Email type: {senderInfo.emailType}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Couldn't identify the sender. I'll still help you draft a response.
                  </p>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="preferred-day-wizard">
                  Preferred Day(s) (optional)
                </Label>
                <Input
                  id="preferred-day-wizard"
                  placeholder="e.g. Tuesday or Thursday"
                  value={preferredDay}
                  onChange={(e) => setPreferredDay(e.target.value)}
                  data-testid="input-preferred-day-wizard"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="preferred-time-wizard">
                  Preferred Time (optional)
                </Label>
                <Input
                  id="preferred-time-wizard"
                  placeholder="e.g. Morning, after 2pm"
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  data-testid="input-preferred-time-wizard"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="additional-notes-wizard">
                Anything else to mention? (optional)
              </Label>
              <Input
                id="additional-notes-wizard"
                placeholder="e.g. I prefer virtual meetings"
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                data-testid="input-additional-notes-wizard"
              />
            </div>

            <Button
              onClick={() => generateEmailResponseMutation.mutate()}
              disabled={!incomingEmail.trim() || generateEmailResponseMutation.isPending}
              className="w-full"
              data-testid="button-generate-response-wizard"
            >
              {generateEmailResponseMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              Draft My Response
            </Button>

            {generatedResponse && (
              <div className="space-y-3 pt-4 border-t">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <h4 className="font-medium">Your Response</h4>
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => generateEmailResponseMutation.mutate()}
                      disabled={generateEmailResponseMutation.isPending}
                      data-testid="button-regenerate-response-wizard"
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Regenerate
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyResponse}
                      data-testid="button-copy-response-wizard"
                    >
                      {copiedResponse ? (
                        <>
                          <Check className="h-4 w-4 mr-2" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 mr-2" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                </div>
                <div
                  className="p-4 rounded-md bg-muted/50 whitespace-pre-wrap text-sm"
                  data-testid="text-generated-response-wizard"
                >
                  {generatedResponse}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearEmailHelper}
                  className="w-full"
                  data-testid="button-start-fresh-wizard"
                >
                  Start Fresh
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
