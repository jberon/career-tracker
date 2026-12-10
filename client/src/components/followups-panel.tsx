import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Link } from "wouter";
import {
  Mail,
  Clock,
  Check,
  Sparkles,
  RefreshCw,
  Calendar,
  Building2,
  AlertCircle,
  Copy,
  ExternalLink,
  CheckCircle2,
  Users,
  Search,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

interface Job {
  id: number;
  company: string;
  title: string;
  jobUrl?: string | null;
  status: string;
  appliedDate?: string | null;
}

interface Followup {
  id: number;
  jobId: number;
  sequence: number;
  scheduledDate: string;
  status: string;
  emailDraft?: string | null;
  job?: Job;
}

interface FollowupsPanelProps {
  showHeader?: boolean;
}

interface RecruiterInfo {
  company: string;
  jobTitle: string;
  searchTips: string[];
  likelyTitles: string[];
  linkedInMessage: string;
  followUpMessage: string;
}

export function FollowupsPanel({ showHeader = true }: FollowupsPanelProps) {
  const { toast } = useToast();
  const [selectedFollowup, setSelectedFollowup] = useState<Followup | null>(null);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [generatedEmail, setGeneratedEmail] = useState("");
  const [recruiterDialogOpen, setRecruiterDialogOpen] = useState(false);
  const [recruiterInfo, setRecruiterInfo] = useState<RecruiterInfo | null>(null);

  const { data: dueFollowups = [], isLoading: loadingDue } = useQuery<Followup[]>({
    queryKey: ["/api/followups/due"],
  });

  const { data: allFollowups = [], isLoading: loadingAll } = useQuery<Followup[]>({
    queryKey: ["/api/followups/all"],
  });

  const generateFollowupEmailMutation = useMutation({
    mutationFn: async (followupId: number) => {
      const response = await apiRequest("POST", `/api/followups/${followupId}/generate-email`);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/followups/due"] });
      queryClient.invalidateQueries({ queryKey: ["/api/followups/all"] });
      setGeneratedEmail(data.email);
      setEmailDialogOpen(true);
      toast({ title: "Email generated!" });
    },
    onError: () => {
      toast({ title: "Failed to generate email", variant: "destructive" });
    },
  });

  const markFollowupSentMutation = useMutation({
    mutationFn: (followupId: number) =>
      apiRequest("PATCH", `/api/followups/${followupId}`, {
        status: "sent",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/followups/due"] });
      queryClient.invalidateQueries({ queryKey: ["/api/followups/all"] });
      toast({ title: "Marked as sent!" });
    },
  });

  const skipFollowupMutation = useMutation({
    mutationFn: (followupId: number) =>
      apiRequest("PATCH", `/api/followups/${followupId}`, {
        status: "skipped",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/followups/due"] });
      queryClient.invalidateQueries({ queryKey: ["/api/followups/all"] });
      toast({ title: "Follow-up skipped" });
    },
  });

  const findRecruiterMutation = useMutation({
    mutationFn: async (followupId: number) => {
      const response = await apiRequest("POST", `/api/followups/${followupId}/find-recruiter`);
      return response.json();
    },
    onSuccess: (data) => {
      setRecruiterInfo(data);
      setRecruiterDialogOpen(true);
    },
    onError: () => {
      toast({ title: "Failed to find recruiter info", variant: "destructive" });
    },
  });

  const copyToClipboard = (text: string, label?: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label || "Text"} copied to clipboard!` });
  };

  const today = new Date().toISOString().split("T")[0];
  
  const overdueFollowups = dueFollowups.filter(f => f.scheduledDate.split("T")[0] < today);
  const dueTodayFollowups = dueFollowups.filter(f => f.scheduledDate.split("T")[0] === today);
  const upcomingFollowups = allFollowups.filter(f => 
    f.status === "scheduled" && f.scheduledDate.split("T")[0] > today
  );
  const completedFollowups = allFollowups.filter(f => f.status === "sent");

  const getDaysOverdue = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    return Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const isLoading = loadingDue || loadingAll;

  return (
    <div className="space-y-6">
      {showHeader && (
        <div>
          <h2 className="text-xl font-semibold">Follow-up Center</h2>
          <p className="text-muted-foreground text-sm">
            Send follow-up emails to stay top of mind with hiring managers
          </p>
        </div>
      )}

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="py-4">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-primary mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium">Why follow up?</p>
              <p className="text-sm text-muted-foreground">
                Most applicants never follow up. A polite email 7-14 days after applying shows initiative
                and keeps you memorable. Studies show follow-ups can increase response rates by up to 30%.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : dueFollowups.length === 0 && completedFollowups.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <CheckCircle2 className="h-12 w-12 mx-auto text-green-500" />
            <p className="text-lg font-medium">All caught up!</p>
            <p className="text-muted-foreground">
              No follow-ups due right now. Keep applying and they'll show up here automatically
              7 days after you move a job to "Applied."
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {overdueFollowups.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-destructive" />
                <h3 className="text-lg font-semibold text-destructive">
                  Overdue ({overdueFollowups.length})
                </h3>
              </div>
              <div className="space-y-3">
                {overdueFollowups.map((followup) => (
                  <FollowupCard
                    key={followup.id}
                    followup={followup}
                    status="overdue"
                    daysOverdue={getDaysOverdue(followup.scheduledDate)}
                    onGenerate={() => {
                      setSelectedFollowup(followup);
                      generateFollowupEmailMutation.mutate(followup.id);
                    }}
                    onFindRecruiter={() => {
                      setSelectedFollowup(followup);
                      findRecruiterMutation.mutate(followup.id);
                    }}
                    onMarkSent={() => markFollowupSentMutation.mutate(followup.id)}
                    onSkip={() => skipFollowupMutation.mutate(followup.id)}
                    isGenerating={generateFollowupEmailMutation.isPending}
                    isFindingRecruiter={findRecruiterMutation.isPending}
                    formatDate={formatDate}
                  />
                ))}
              </div>
            </div>
          )}

          {dueTodayFollowups.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-500" />
                <h3 className="text-lg font-semibold">Due Today ({dueTodayFollowups.length})</h3>
              </div>
              <div className="space-y-3">
                {dueTodayFollowups.map((followup) => (
                  <FollowupCard
                    key={followup.id}
                    followup={followup}
                    status="today"
                    onGenerate={() => {
                      setSelectedFollowup(followup);
                      generateFollowupEmailMutation.mutate(followup.id);
                    }}
                    onFindRecruiter={() => {
                      setSelectedFollowup(followup);
                      findRecruiterMutation.mutate(followup.id);
                    }}
                    onMarkSent={() => markFollowupSentMutation.mutate(followup.id)}
                    onSkip={() => skipFollowupMutation.mutate(followup.id)}
                    isGenerating={generateFollowupEmailMutation.isPending}
                    isFindingRecruiter={findRecruiterMutation.isPending}
                    formatDate={formatDate}
                  />
                ))}
              </div>
            </div>
          )}

          {upcomingFollowups.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <h3 className="text-lg font-semibold text-muted-foreground">
                  Upcoming ({upcomingFollowups.length})
                </h3>
              </div>
              <div className="space-y-3">
                {upcomingFollowups.slice(0, 5).map((followup) => (
                  <FollowupCard
                    key={followup.id}
                    followup={followup}
                    status="upcoming"
                    onGenerate={() => {
                      setSelectedFollowup(followup);
                      generateFollowupEmailMutation.mutate(followup.id);
                    }}
                    onFindRecruiter={() => {
                      setSelectedFollowup(followup);
                      findRecruiterMutation.mutate(followup.id);
                    }}
                    onMarkSent={() => markFollowupSentMutation.mutate(followup.id)}
                    onSkip={() => skipFollowupMutation.mutate(followup.id)}
                    isGenerating={generateFollowupEmailMutation.isPending}
                    isFindingRecruiter={findRecruiterMutation.isPending}
                    formatDate={formatDate}
                  />
                ))}
                {upcomingFollowups.length > 5 && (
                  <p className="text-sm text-muted-foreground text-center py-2">
                    +{upcomingFollowups.length - 5} more scheduled
                  </p>
                )}
              </div>
            </div>
          )}

          {completedFollowups.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                <h3 className="text-lg font-semibold text-muted-foreground">
                  Completed ({completedFollowups.length})
                </h3>
              </div>
              <div className="space-y-2">
                {completedFollowups.slice(0, 3).map((followup) => (
                  <div
                    key={followup.id}
                    className="flex items-center gap-3 p-3 rounded-md border bg-muted/50"
                    data-testid={`completed-followup-${followup.id}`}
                  >
                    <Check className="h-4 w-4 text-green-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {followup.job?.title} at {followup.job?.company}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Follow-up #{followup.sequence} sent
                      </p>
                    </div>
                  </div>
                ))}
                {completedFollowups.length > 3 && (
                  <p className="text-sm text-muted-foreground text-center">
                    +{completedFollowups.length - 3} more completed
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Follow-up Email for {selectedFollowup?.job?.company}
            </DialogTitle>
            <DialogDescription>
              Copy and send this email to follow up on your application
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-auto min-h-0 space-y-4">
            <div className="p-4 rounded-md border bg-muted/30 whitespace-pre-wrap text-sm">
              {generatedEmail}
            </div>
            <div className="space-y-3">
              <p className="text-sm font-medium">Next steps:</p>
              <ol className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">1</span>
                  <span>Copy the email above</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">2</span>
                  <span>Find the recruiter/hiring manager on LinkedIn or check your application confirmation email</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">3</span>
                  <span>Send via LinkedIn message or email, then click "Mark Sent" below</span>
                </li>
              </ol>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-4 border-t flex-wrap">
            <Button onClick={() => copyToClipboard(generatedEmail, "Email")} data-testid="button-copy-email">
              <Copy className="h-4 w-4 mr-2" />
              Copy Email
            </Button>
            {selectedFollowup?.job?.jobUrl && (
              <Button
                variant="outline"
                onClick={() => window.open(selectedFollowup.job?.jobUrl || "", "_blank")}
                data-testid="button-view-job"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                View Job Post
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => {
                if (selectedFollowup) {
                  markFollowupSentMutation.mutate(selectedFollowup.id);
                  setEmailDialogOpen(false);
                }
              }}
              data-testid="button-mark-sent-dialog"
            >
              <Check className="h-4 w-4 mr-2" />
              Mark Sent
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={recruiterDialogOpen} onOpenChange={setRecruiterDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Find Recruiter at {recruiterInfo?.company}
            </DialogTitle>
            <DialogDescription>
              Search tips and personalized messages to reach out on LinkedIn
            </DialogDescription>
          </DialogHeader>
          {recruiterInfo && (
            <div className="flex-1 overflow-auto min-h-0 space-y-6">
              <div className="space-y-3">
                <h3 className="font-medium flex items-center gap-2">
                  <Search className="h-4 w-4" />
                  How to Find Them on LinkedIn
                </h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {recruiterInfo.searchTips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">{i + 1}</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-medium text-sm">Job Titles to Search For:</h3>
                <div className="flex flex-wrap gap-2">
                  {recruiterInfo.likelyTitles.map((title, i) => (
                    <Badge key={i} variant="secondary">{title}</Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-medium text-sm">Connection Request Message</h3>
                  <Badge variant="outline" className="text-xs">{recruiterInfo.linkedInMessage.length}/300 chars</Badge>
                </div>
                <div className="p-3 rounded-md border bg-muted/30 text-sm">
                  {recruiterInfo.linkedInMessage}
                </div>
                <Button size="sm" onClick={() => copyToClipboard(recruiterInfo.linkedInMessage, "Connection message")} data-testid="button-copy-connection">
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Connection Message
                </Button>
              </div>

              <div className="space-y-3">
                <h3 className="font-medium text-sm">After They Accept (InMail / Message)</h3>
                <div className="p-3 rounded-md border bg-muted/30 text-sm whitespace-pre-wrap">
                  {recruiterInfo.followUpMessage}
                </div>
                <Button size="sm" onClick={() => copyToClipboard(recruiterInfo.followUpMessage, "Follow-up message")} data-testid="button-copy-followup">
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Follow-up Message
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface FollowupCardProps {
  followup: Followup;
  status: "overdue" | "today" | "upcoming";
  daysOverdue?: number;
  onGenerate: () => void;
  onFindRecruiter: () => void;
  onMarkSent: () => void;
  onSkip: () => void;
  isGenerating: boolean;
  isFindingRecruiter: boolean;
  formatDate: (date: string) => string;
}

function FollowupCard({
  followup,
  status,
  daysOverdue,
  onGenerate,
  onFindRecruiter,
  onMarkSent,
  onSkip,
  isGenerating,
  isFindingRecruiter,
  formatDate,
}: FollowupCardProps) {
  const statusStyles = {
    overdue: "border-destructive/30 bg-destructive/5",
    today: "border-amber-500/30 bg-amber-500/5",
    upcoming: "border-muted",
  };

  const statusBadge = {
    overdue: (
      <Badge variant="destructive" className="text-xs">
        {daysOverdue} day{daysOverdue !== 1 ? "s" : ""} overdue
      </Badge>
    ),
    today: (
      <Badge className="text-xs bg-amber-500 text-white">Due today</Badge>
    ),
    upcoming: (
      <Badge variant="secondary" className="text-xs">
        {formatDate(followup.scheduledDate)}
      </Badge>
    ),
  };

  return (
    <Card className={statusStyles[status]} data-testid={`followup-card-${followup.id}`}>
      <CardContent className="py-4">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium">{followup.job?.company}</p>
                <p className="text-sm text-muted-foreground truncate">
                  {followup.job?.title}
                </p>
              </div>
              {statusBadge[status]}
            </div>
            <p className="text-sm text-muted-foreground">
              Follow-up #{followup.sequence} 
              {followup.job?.appliedDate && (
                <> - Applied {formatDate(followup.job.appliedDate)}</>
              )}
            </p>
            <div className="flex items-center gap-2 pt-1 flex-wrap">
              <Button
                size="sm"
                onClick={onGenerate}
                disabled={isGenerating}
                data-testid={`button-generate-${followup.id}`}
              >
                {isGenerating ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Generate Email
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onFindRecruiter}
                disabled={isFindingRecruiter}
                data-testid={`button-find-recruiter-${followup.id}`}
              >
                {isFindingRecruiter ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Users className="h-4 w-4 mr-2" />
                )}
                Find Recruiter
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onMarkSent}
                data-testid={`button-sent-${followup.id}`}
              >
                <Check className="h-4 w-4 mr-2" />
                Mark Sent
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={onSkip}
                className="text-muted-foreground"
                data-testid={`button-skip-${followup.id}`}
              >
                Skip
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
