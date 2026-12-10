import { useState, useEffect, useRef } from "react";
import { useRoute, useLocation } from "wouter";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Building2,
  MapPin,
  Briefcase,
  Plus,
  Trash2,
  Sparkles,
  Copy,
  Check,
  User,
  Mail,
  BookOpen,
  CheckCircle2,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
} from "lucide-react";
import type { Job, Interview, Interviewer } from "@shared/schema";

interface PrepSummary {
  companyOverview: string;
  roleFocus: string[];
  studyChecklist: string[];
}

export default function InterviewPrep() {
  useDocumentTitle("Interview Prep");
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/interview/:jobId");
  const jobId = params?.jobId ? parseInt(params.jobId) : null;

  const [newInterviewer, setNewInterviewer] = useState({ name: "", email: "", role: "" });
  const [interviewNotes, setInterviewNotes] = useState("");
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [isCreatingInterview, setIsCreatingInterview] = useState(false);
  
  const [emailHelperOpen, setEmailHelperOpen] = useState(false);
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

  const { data: job, isLoading: jobLoading } = useQuery<Job>({
    queryKey: ["/api/jobs", jobId],
    enabled: !!jobId,
  });

  const { data: interview, isLoading: interviewLoading } = useQuery<Interview | null>({
    queryKey: ["/api/jobs", jobId, "interview"],
    enabled: !!jobId,
  });

  const { data: interviewers = [], isLoading: interviewersLoading } = useQuery<Interviewer[]>({
    queryKey: ["/api/interviews", interview?.id, "interviewers"],
    enabled: !!interview?.id,
  });

  const createInterviewMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/jobs/${jobId}/interview`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "interview"] });
    },
    onError: () => {
      setIsCreatingInterview(false);
    },
  });

  const addInterviewerMutation = useMutation({
    mutationFn: async (data: { name: string; email: string; role: string }) => {
      return apiRequest("POST", `/api/interviews/${interview?.id}/interviewers`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/interviews", interview?.id, "interviewers"] });
      setNewInterviewer({ name: "", email: "", role: "" });
      toast({ title: "Interviewer added" });
    },
  });

  const deleteInterviewerMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/interviewers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/interviews", interview?.id, "interviewers"] });
    },
  });

  const generatePrepMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/interviews/${interview?.id}/generate-prep`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "interview"] });
      toast({ title: "Prep guide generated!" });
    },
    onError: () => {
      toast({ title: "Failed to generate prep guide", variant: "destructive" });
    },
  });

  const generateThankYouMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/interviews/${interview?.id}/generate-thank-you`, {
        notes: interviewNotes,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "interview"] });
      toast({ title: "Thank-you email generated!" });
    },
    onError: () => {
      toast({ title: "Failed to generate thank-you email", variant: "destructive" });
    },
  });

  const parseEmailMutation = useMutation({
    mutationFn: async (emailContent: string): Promise<EmailSenderInfo> => {
      if (!interview?.id) {
        throw new Error("No interview selected");
      }
      const res = await apiRequest("POST", `/api/interviews/${interview.id}/parse-email`, {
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
      if (!interview?.id) {
        throw new Error("No interview selected");
      }
      const res = await apiRequest("POST", `/api/interviews/${interview.id}/generate-email-response`, {
        incomingEmail,
        preferredDay,
        preferredTime,
        additionalNotes,
        senderName: senderInfo?.senderName,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setGeneratedResponse(data.response);
      toast({ title: "Response drafted!" });
    },
    onError: () => {
      toast({ title: "Failed to generate response", variant: "destructive" });
    },
  });

  const parseTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Cleanup timeout on unmount to prevent memory leaks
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
    
    if (emailContent.trim().length < 50) {
      setSenderInfo(null);
      setParsingAttempted(false);
      return;
    }
    
    parseTimeoutRef.current = setTimeout(() => {
      parseEmailMutation.mutate(emailContent);
    }, 1000);
  };

  const handleCopyResponse = () => {
    if (generatedResponse) {
      navigator.clipboard.writeText(generatedResponse);
      setCopiedResponse(true);
      toast({ title: "Response copied!" });
      setTimeout(() => setCopiedResponse(false), 2000);
    }
  };

  const handleOpenEmailHelper = () => {
    setEmailHelperOpen(true);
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

  useEffect(() => {
    if (interview?.prepNotes) {
      setInterviewNotes(interview.prepNotes);
    }
  }, [interview?.prepNotes]);

  useEffect(() => {
    // Only create interview if job exists and interview doesn't exist
    if (jobId && job && !jobLoading && !interviewLoading && !interview && !isCreatingInterview && !createInterviewMutation.isPending) {
      setIsCreatingInterview(true);
      createInterviewMutation.mutate();
    }
  }, [jobId, job, jobLoading, interview, interviewLoading, isCreatingInterview, createInterviewMutation.isPending]);

  const handleCopyEmail = () => {
    if (interview?.thankYouEmail) {
      navigator.clipboard.writeText(interview.thankYouEmail);
      setCopiedEmail(true);
      toast({ title: "Email copied to clipboard" });
      setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  const prepSummary: PrepSummary | null = (() => {
    if (!interview?.aiPrepSummary) return null;
    try {
      return JSON.parse(interview.aiPrepSummary) as PrepSummary;
    } catch {
      return null;
    }
  })();

  if (jobLoading || interviewLoading) {
    return (
      <div className="p-6 space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Job not found</p>
        <Button variant="ghost" onClick={() => setLocation("/jobs")} className="mt-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Jobs
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <Button
        variant="ghost"
        onClick={() => setLocation("/jobs")}
        data-testid="button-back"
        className="mb-2"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Jobs
      </Button>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold" data-testid="text-page-title">
          Interview Prep
        </h1>
        <p className="text-muted-foreground">
          Get ready for your interview - one step at a time
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg" data-testid="text-job-title">
                {job.title}
              </CardTitle>
              <p className="text-sm text-muted-foreground" data-testid="text-company">
                {job.company}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Badge variant="outline" className="flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {job.location}
          </Badge>
          <Badge variant="outline" className="flex items-center gap-1">
            <Briefcase className="h-3 w-3" />
            {job.locationType}
          </Badge>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="h-5 w-5" />
              Your Interviewers
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Add the people you'll be meeting with
            </p>

            {interviewersLoading ? (
              <Skeleton className="h-12 w-full" />
            ) : (
              <div className="space-y-2">
                {interviewers.map((interviewer) => (
                  <div
                    key={interviewer.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50"
                    data-testid={`interviewer-${interviewer.id}`}
                  >
                    <div>
                      <p className="font-medium">{interviewer.name}</p>
                      {interviewer.role && (
                        <p className="text-sm text-muted-foreground">{interviewer.role}</p>
                      )}
                      {interviewer.email && (
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {interviewer.email}
                        </p>
                      )}
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteInterviewerMutation.mutate(interviewer.id)}
                      data-testid={`button-delete-interviewer-${interviewer.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3 pt-2 border-t">
              <div className="grid gap-2">
                <Label htmlFor="interviewer-name">Name</Label>
                <Input
                  id="interviewer-name"
                  placeholder="e.g. Sarah Johnson"
                  value={newInterviewer.name}
                  onChange={(e) => setNewInterviewer({ ...newInterviewer, name: e.target.value })}
                  data-testid="input-interviewer-name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="interviewer-role">Role (optional)</Label>
                <Input
                  id="interviewer-role"
                  placeholder="e.g. Engineering Manager"
                  value={newInterviewer.role}
                  onChange={(e) => setNewInterviewer({ ...newInterviewer, role: e.target.value })}
                  data-testid="input-interviewer-role"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="interviewer-email">Email (optional)</Label>
                <Input
                  id="interviewer-email"
                  type="email"
                  placeholder="e.g. sarah@company.com"
                  value={newInterviewer.email}
                  onChange={(e) => setNewInterviewer({ ...newInterviewer, email: e.target.value })}
                  data-testid="input-interviewer-email"
                />
              </div>
              <Button
                onClick={() => addInterviewerMutation.mutate(newInterviewer)}
                disabled={!newInterviewer.name || addInterviewerMutation.isPending}
                className="w-full"
                data-testid="button-add-interviewer"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Interviewer
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Study Guide
            </CardTitle>
            <Button
              onClick={() => generatePrepMutation.mutate()}
              disabled={generatePrepMutation.isPending || !interview}
              size="sm"
              data-testid="button-generate-prep"
            >
              {generatePrepMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              {prepSummary ? "Regenerate" : "Generate"}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {prepSummary ? (
              <>
                <div>
                  <h4 className="font-medium mb-2">About {job.company}</h4>
                  <p className="text-sm text-muted-foreground">{prepSummary.companyOverview}</p>
                </div>

                <div>
                  <h4 className="font-medium mb-2">What They'll Likely Evaluate</h4>
                  <ul className="space-y-1">
                    {prepSummary.roleFocus.map((focus, i) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                        <span>{focus}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Your Study Checklist</h4>
                  <ul className="space-y-1">
                    {prepSummary.studyChecklist.map((topic, i) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-xs font-medium shrink-0">
                          {i + 1}
                        </span>
                        <span>{topic}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Sparkles className="h-8 w-8 mx-auto mb-3 opacity-50" />
                <p>Click "Generate" to get an AI-powered study guide</p>
                <p className="text-sm mt-1">tailored to this role and company</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-blue-500/20 bg-blue-500/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Send className="h-5 w-5 text-blue-500" />
            Need Help Responding to an Email?
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Paste any email from the company and I'll help you draft a professional response.
          </p>
          <Button
            onClick={handleOpenEmailHelper}
            disabled={!interview}
            data-testid="button-open-email-helper"
          >
            <Mail className="h-4 w-4 mr-2" />
            Draft Email Response
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            After the Interview
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="interview-notes">
              Interview Notes (helps personalize your thank-you email)
            </Label>
            <Textarea
              id="interview-notes"
              placeholder="What did you discuss? Any specific projects or topics? What excited you about the role?"
              value={interviewNotes}
              onChange={(e) => setInterviewNotes(e.target.value)}
              className="min-h-24"
              data-testid="textarea-interview-notes"
            />
          </div>

          <Button
            onClick={() => generateThankYouMutation.mutate()}
            disabled={generateThankYouMutation.isPending || !interview}
            data-testid="button-generate-thank-you"
          >
            {generateThankYouMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 mr-2" />
            )}
            Generate Thank-You Email
          </Button>

          {interview?.thankYouEmail && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <h4 className="font-medium">Your Thank-You Email</h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyEmail}
                  data-testid="button-copy-email"
                >
                  {copiedEmail ? (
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
              <div
                className="p-4 rounded-md bg-muted/50 whitespace-pre-wrap text-sm"
                data-testid="text-thank-you-email"
              >
                {interview.thankYouEmail}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={emailHelperOpen} onOpenChange={setEmailHelperOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Email Response Helper
            </DialogTitle>
            <DialogDescription>
              Paste the email you received and I'll help you write a response.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="incoming-email">
                Paste the email you received
              </Label>
              <Textarea
                id="incoming-email"
                placeholder="Copy and paste the email from the company here..."
                value={incomingEmail}
                onChange={(e) => handleEmailChange(e.target.value)}
                className="min-h-32"
                data-testid="textarea-incoming-email"
              />
            </div>

            {(parseEmailMutation.isPending || parsingAttempted) && incomingEmail.trim().length >= 50 && (
              <div className={`p-3 rounded-md border ${senderInfo?.senderName ? 'bg-blue-500/10 border-blue-500/20' : 'bg-muted/50 border-muted-foreground/20'}`} data-testid="sender-info-card">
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
                <Label htmlFor="preferred-day">
                  Preferred Day(s) (optional)
                </Label>
                <Input
                  id="preferred-day"
                  placeholder="e.g. Tuesday or Thursday"
                  value={preferredDay}
                  onChange={(e) => setPreferredDay(e.target.value)}
                  data-testid="input-preferred-day"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="preferred-time">
                  Preferred Time (optional)
                </Label>
                <Input
                  id="preferred-time"
                  placeholder="e.g. Morning, after 2pm"
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  data-testid="input-preferred-time"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="additional-notes">
                Anything else to mention? (optional)
              </Label>
              <Input
                id="additional-notes"
                placeholder="e.g. I prefer virtual meetings"
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                data-testid="input-additional-notes"
              />
            </div>

            <Button
              onClick={() => generateEmailResponseMutation.mutate()}
              disabled={!incomingEmail.trim() || generateEmailResponseMutation.isPending}
              className="w-full"
              data-testid="button-generate-response"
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
                      data-testid="button-regenerate-response"
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Regenerate
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyResponse}
                      data-testid="button-copy-response"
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
                  data-testid="text-generated-response"
                >
                  {generatedResponse}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearEmailHelper}
                  className="w-full"
                  data-testid="button-start-fresh"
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
