import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MapPin,
  Building2,
  Calendar,
  FileText,
  Trash2,
  Edit,
  Sparkles,
  Loader2,
  ClipboardCheck,
  MessageSquare,
  Copy,
} from "lucide-react";
import { JobSourceIcon } from "@/components/job-card";
import { JobAIHelper } from "@/components/job-ai-helper";
import { replaceHiringManagerName } from "@/lib/job-utils";
import { useToast } from "@/hooks/use-toast";
import type { Job } from "@shared/schema";

const allStatusOptions = [
  { id: "to_apply", label: "To Apply" },
  { id: "applied", label: "Applied Today" },
  { id: "interview", label: "Interview" },
  { id: "offer", label: "Offer" },
  { id: "rejected", label: "Rejected" },
];

interface JobDetailsDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  selectedJob: Job | null;
  setSelectedJob: (job: Job | null) => void;
  hiringManagerNameInput: string;
  setHiringManagerNameInput: (value: string) => void;
  onStatusChange: (jobId: number, newStatus: string, previousStatus?: string, company?: string) => void;
  onSaveHiringManager: (params: { id: number; hiringManagerName: string }) => void;
  onRegenerate: (job: Job) => void;
  isRegenerating: boolean;
  onDelete: (jobId: number) => void;
  isDeleting: boolean;
  onNavigateToInterview: (jobId: number) => void;
}

export function JobDetailsDialog({
  isOpen,
  onOpenChange,
  selectedJob,
  setSelectedJob,
  hiringManagerNameInput,
  setHiringManagerNameInput,
  onStatusChange,
  onSaveHiringManager,
  onRegenerate,
  isRegenerating,
  onDelete,
  isDeleting,
  onNavigateToInterview,
}: JobDetailsDialogProps) {
  const { toast } = useToast();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open && selectedJob && hiringManagerNameInput !== (selectedJob.hiringManagerName || "")) {
        onSaveHiringManager({ 
          id: selectedJob.id, 
          hiringManagerName: hiringManagerNameInput 
        });
      }
      onOpenChange(open);
    }}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Job Details</DialogTitle>
          <DialogDescription>
            View and manage job application details
          </DialogDescription>
        </DialogHeader>
        {selectedJob && (
          <div className="flex flex-col min-h-0 flex-1">
            <div className="bg-gradient-to-br from-primary/15 via-primary/10 to-transparent p-6 border-b">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="h-14 w-14 rounded-xl bg-primary/20 flex items-center justify-center flex-shrink-0 ring-2 ring-primary/30">
                    <Building2 className="h-7 w-7 text-primary" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-xl font-bold">{selectedJob.company}</h2>
                    <p className="text-muted-foreground">{selectedJob.title}</p>
                    <div className="flex items-center gap-3 pt-1 flex-wrap">
                      <Badge
                        variant={
                          selectedJob.locationType === "remote"
                            ? "default"
                            : selectedJob.locationType === "in-person"
                            ? "secondary"
                            : "outline"
                        }
                      >
                        {selectedJob.locationType === "remote"
                          ? "Remote"
                          : selectedJob.locationType === "in-person"
                          ? "In-Person"
                          : "Hybrid"}
                      </Badge>
                      <span className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" />
                        {selectedJob.location}
                      </span>
                      {selectedJob.appliedDate && (
                        <span className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5" />
                          {new Date(selectedJob.appliedDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <Select
                  value={selectedJob.status}
                  onValueChange={(value) => {
                    const previousStatus = selectedJob.status;
                    onStatusChange(selectedJob.id, value, previousStatus, selectedJob.company);
                    setSelectedJob({ ...selectedJob, status: value });
                    if (value === "interview" && previousStatus !== "interview") {
                      onOpenChange(false);
                    }
                  }}
                >
                  <SelectTrigger className="w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {allStatusOptions.map((col) => (
                      <SelectItem key={col.id} value={col.id}>
                        {col.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {selectedJob.jobUrl && (
                <div className="mt-4">
                  <a
                    href={selectedJob.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                  >
                    <JobSourceIcon url={selectedJob.jobUrl} className="h-4 w-4" />
                    View Original Job Posting
                  </a>
                </div>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="hiring-manager-name" className="text-sm font-medium flex items-center gap-2">
                  <span>Hiring Manager Name</span>
                  <span className="text-xs text-muted-foreground font-normal">(optional)</span>
                </Label>
                <Input
                  id="hiring-manager-name"
                  placeholder="e.g., Sarah Johnson"
                  value={hiringManagerNameInput}
                  onChange={(e) => setHiringManagerNameInput(e.target.value)}
                  data-testid="input-hiring-manager-name"
                />
                <p className="text-xs text-muted-foreground">
                  Adding a name will personalize your message and cover letter automatically
                </p>
              </div>

              {selectedJob.subjectLine && (
                <Card className="border-indigo-500/20 bg-indigo-500/5">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                          <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                        </div>
                        <CardTitle className="text-base">Subject Line</CardTitle>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(selectedJob.subjectLine || "");
                          toast({ title: "Subject line copied!" });
                        }}
                        data-testid="button-copy-subject-line"
                        className="text-indigo-600 dark:text-indigo-400"
                      >
                        <Copy className="h-4 w-4 mr-1" />
                        Copy
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="text-sm font-medium">
                      {selectedJob.subjectLine}
                    </div>
                  </CardContent>
                </Card>
              )}

              {selectedJob.requiredSkills && selectedJob.requiredSkills.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
                      <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    </div>
                    <h3 className="font-semibold">Key Skills Required</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedJob.requiredSkills.map((skill, index) => (
                      <Badge 
                        key={index} 
                        variant="secondary" 
                        className="px-3 py-1 text-sm bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20"
                      >
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {selectedJob.hiringManagerMessage && (
                <Card className="border-blue-500/20 bg-blue-500/5">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                          <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        </div>
                        <CardTitle className="text-base">Hiring Manager Message</CardTitle>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const personalizedMessage = replaceHiringManagerName(
                            selectedJob.hiringManagerMessage || "",
                            hiringManagerNameInput
                          );
                          navigator.clipboard.writeText(personalizedMessage);
                          toast({ title: "Message copied!" });
                        }}
                        data-testid="button-copy-hiring-message"
                        className="text-blue-600 dark:text-blue-400"
                      >
                        <Copy className="h-4 w-4 mr-1" />
                        Copy
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="text-sm leading-relaxed whitespace-pre-wrap">
                      {replaceHiringManagerName(selectedJob.hiringManagerMessage, hiringManagerNameInput)}
                    </div>
                  </CardContent>
                </Card>
              )}

              {selectedJob.coverLetter && (
                <Card className="border-emerald-500/20 bg-emerald-500/5">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                          <FileText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <CardTitle className="text-base">Cover Letter</CardTitle>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const personalizedLetter = replaceHiringManagerName(
                            selectedJob.coverLetter || "",
                            hiringManagerNameInput
                          );
                          navigator.clipboard.writeText(personalizedLetter);
                          toast({ title: "Cover letter copied!" });
                        }}
                        data-testid="button-copy-cover-letter"
                        className="text-emerald-600 dark:text-emerald-400"
                      >
                        <Copy className="h-4 w-4 mr-1" />
                        Copy
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="text-sm leading-relaxed whitespace-pre-wrap max-h-56 overflow-y-auto">
                      {replaceHiringManagerName(selectedJob.coverLetter, hiringManagerNameInput)}
                    </div>
                  </CardContent>
                </Card>
              )}

              {selectedJob.notes && (
                <Card className="border-amber-500/20 bg-amber-500/5">
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                        <Edit className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      </div>
                      <CardTitle className="text-base">Notes</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="text-sm leading-relaxed">
                      {selectedJob.notes}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            <div className="p-4 border-t bg-muted/30 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <JobAIHelper 
                  job={selectedJob} 
                  trigger={
                    <Button data-testid="button-ask-ai-coach">
                      <Sparkles className="h-4 w-4 mr-2" />
                      Ask AI Coach
                    </Button>
                  }
                />
                {selectedJob.status === "interview" && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      onOpenChange(false);
                      onNavigateToInterview(selectedJob.id);
                    }}
                    data-testid="button-interview-prep"
                  >
                    <ClipboardCheck className="h-4 w-4 mr-2" />
                    Interview Prep
                  </Button>
                )}
                {selectedJob.jobUrl && (
                  <Button
                    variant="outline"
                    onClick={() => onRegenerate(selectedJob)}
                    disabled={isRegenerating}
                    data-testid="button-regenerate"
                  >
                    {isRegenerating ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4 mr-2" />
                    )}
                    Regenerate
                  </Button>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDelete(selectedJob.id)}
                disabled={isDeleting}
                data-testid="button-delete-job"
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-1" />
                {isDeleting ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
