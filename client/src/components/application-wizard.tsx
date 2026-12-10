import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sparkles,
  Loader2,
  ClipboardCheck,
  Copy,
  Briefcase,
  Globe,
  Download,
  MessageSquare,
} from "lucide-react";
import { SiLinkedin, SiGithub } from "react-icons/si";
import { JobAIHelper } from "@/components/job-ai-helper";
import { replaceHiringManagerName, downloadCoverLetterAsDocx } from "@/lib/job-utils";
import { useToast } from "@/hooks/use-toast";
import type { Job, Settings } from "@shared/schema";

interface ApplicationWizardProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  wizardJob: Job | null;
  settings: Settings | undefined;
  hiringManagerNameInput: string;
  setHiringManagerNameInput: (value: string) => void;
  hiringContactLinkedIn: string;
  setHiringContactLinkedIn: (value: string) => void;
  isGenerating: boolean;
  onSaveHiringManager: (params: { id: number; hiringManagerName: string; hiringContactLinkedIn?: string }) => void;
  onMarkApplied: (job: Job) => void;
}

export function ApplicationWizard({
  isOpen,
  onOpenChange,
  wizardJob,
  settings,
  hiringManagerNameInput,
  setHiringManagerNameInput,
  hiringContactLinkedIn,
  setHiringContactLinkedIn,
  isGenerating,
  onSaveHiringManager,
  onMarkApplied,
}: ApplicationWizardProps) {
  const { toast } = useToast();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open && wizardJob) {
        if (hiringManagerNameInput || hiringContactLinkedIn) {
          onSaveHiringManager({
            id: wizardJob.id,
            hiringManagerName: hiringManagerNameInput,
            hiringContactLinkedIn: hiringContactLinkedIn || undefined,
          });
        }
      }
      onOpenChange(open);
    }}>
      <DialogContent className="!max-w-[95vw] w-[95vw] h-[95vh] flex flex-col overflow-hidden">
        {wizardJob && (
          <>
            <DialogHeader className="flex-shrink-0 pb-4 border-b">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <DialogTitle className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Briefcase className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <div>{wizardJob.company}</div>
                    <div className="text-sm font-normal text-muted-foreground">{wizardJob.title}</div>
                  </div>
                </DialogTitle>
                
                <div className="flex items-center gap-3 flex-wrap">
                  <JobAIHelper 
                    job={wizardJob} 
                    trigger={
                      <Button variant="default" size="sm" data-testid="button-wizard-ai-helper">
                        <Sparkles className="h-3 w-3 mr-1" />
                        Ask AI
                      </Button>
                    }
                  />
                  
                  {settings && (
                    <>
                      <div className="h-4 w-px bg-border" />
                      <span className="text-xs text-muted-foreground">Your profiles:</span>
                    {settings.linkedinProfileUrl && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(settings.linkedinProfileUrl || "");
                          toast({ title: "LinkedIn URL copied!" });
                        }}
                        data-testid="button-copy-linkedin"
                      >
                        <SiLinkedin className="h-3 w-3 mr-1" />
                        LinkedIn
                        <Copy className="h-3 w-3 ml-1 opacity-50" />
                      </Button>
                    )}
                    {settings.githubUrl && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(settings.githubUrl || "");
                          toast({ title: "GitHub URL copied!" });
                        }}
                        data-testid="button-copy-github"
                      >
                        <SiGithub className="h-3 w-3 mr-1" />
                        GitHub
                        <Copy className="h-3 w-3 ml-1 opacity-50" />
                      </Button>
                    )}
                    {settings.websiteUrl && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(settings.websiteUrl || "");
                          toast({ title: "Website URL copied!" });
                        }}
                        data-testid="button-copy-website"
                      >
                        <Globe className="h-3 w-3 mr-1" />
                        Website
                        <Copy className="h-3 w-3 ml-1 opacity-50" />
                      </Button>
                    )}
                    </>
                  )}
                </div>
              </div>
            </DialogHeader>

            {isGenerating ? (
              <div className="flex-1 flex flex-col items-center justify-center space-y-3">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-muted-foreground">Generating your application materials...</p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto py-3">
                <div className="space-y-3">
                  {wizardJob.coverLetter && (
                    <Button
                      className="w-full h-10"
                      onClick={() => {
                        const coverLetter = replaceHiringManagerName(wizardJob.coverLetter || "", hiringManagerNameInput);
                        const subject = wizardJob.subjectLine || `Application for ${wizardJob.title} at ${wizardJob.company}`;
                        const allMaterials = `SUBJECT LINE:\n${subject}\n\n---\n\nCOVER LETTER:\n${coverLetter}`;
                        navigator.clipboard.writeText(allMaterials);
                        toast({ title: "All materials copied!", description: "Ready to paste into your application" });
                      }}
                      data-testid="button-copy-all-wizard"
                    >
                      <Copy className="h-5 w-5 mr-2" />
                      Copy All Materials
                    </Button>
                  )}

                  {wizardJob.subjectLine && (
                    <div className="p-3 bg-indigo-500/10 rounded-md border border-indigo-500/20">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Subject Line</p>
                          <p className="text-sm">{wizardJob.subjectLine}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            navigator.clipboard.writeText(wizardJob.subjectLine || "");
                            toast({ title: "Subject line copied!" });
                          }}
                          data-testid="button-copy-subject-wizard"
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {wizardJob.coverLetter && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium">Cover Letter</Label>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const text = replaceHiringManagerName(wizardJob.coverLetter || "", hiringManagerNameInput);
                              downloadCoverLetterAsDocx(text, wizardJob.company, wizardJob.title);
                              toast({ title: "Cover letter downloaded!" });
                            }}
                            data-testid="button-download-cover-letter-wizard"
                          >
                            <Download className="h-3 w-3 mr-1" />
                            Download
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const text = replaceHiringManagerName(wizardJob.coverLetter || "", hiringManagerNameInput);
                              navigator.clipboard.writeText(text);
                              toast({ title: "Cover letter copied!" });
                            }}
                            data-testid="button-copy-cover-letter-wizard"
                          >
                            <Copy className="h-3 w-3 mr-1" />
                            Copy
                          </Button>
                        </div>
                      </div>
                      <div className="bg-muted/50 rounded-md p-3 text-sm whitespace-pre-wrap leading-relaxed">
                        {replaceHiringManagerName(wizardJob.coverLetter, hiringManagerNameInput)}
                      </div>
                    </div>
                  )}

                  {wizardJob.hiringManagerMessage && (
                    <div className="space-y-2 p-3 bg-violet-500/10 rounded-md border border-violet-500/20">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                          <Label className="text-xs font-medium text-violet-600 dark:text-violet-400">Recruiter Message</Label>
                          <span className="text-xs text-muted-foreground">
                            ({replaceHiringManagerName(wizardJob.hiringManagerMessage, hiringManagerNameInput).length}/300)
                          </span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const text = replaceHiringManagerName(wizardJob.hiringManagerMessage || "", hiringManagerNameInput);
                            navigator.clipboard.writeText(text);
                            toast({ title: "Message copied!", description: "Paste into LinkedIn connection request" });
                          }}
                          data-testid="button-copy-recruiter-message"
                        >
                          <Copy className="h-3 w-3 mr-1" />
                          Copy
                        </Button>
                      </div>
                      <div className="bg-background/50 rounded-md p-2 text-sm whitespace-pre-wrap">
                        {replaceHiringManagerName(wizardJob.hiringManagerMessage, hiringManagerNameInput)}
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          placeholder="Recruiter name"
                          value={hiringManagerNameInput}
                          onChange={(e) => setHiringManagerNameInput(e.target.value)}
                          className="flex-1 h-8 text-sm"
                          data-testid="input-recruiter-name-wizard"
                        />
                        <Input
                          placeholder="LinkedIn URL"
                          value={hiringContactLinkedIn}
                          onChange={(e) => setHiringContactLinkedIn(e.target.value)}
                          className="flex-1 h-8 text-sm"
                          data-testid="input-recruiter-linkedin-wizard"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex-shrink-0 flex items-center justify-between pt-4 border-t gap-3">
              <Button
                variant="ghost"
                onClick={() => onOpenChange(false)}
                data-testid="button-wizard-back"
              >
                Cancel
              </Button>

              <Button
                onClick={() => onMarkApplied(wizardJob)}
                disabled={isGenerating}
                data-testid="button-wizard-finish"
              >
                <ClipboardCheck className="h-4 w-4 mr-2" />
                Mark Applied
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
