import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, Upload } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useDocumentTitle } from "@/hooks/use-document-title";
import type { Settings } from "@shared/schema";

const splitList = (value: string) =>
  value.split(",").map((s) => s.trim()).filter(Boolean);

type Step = { title: string; description: string };
const STEPS: Step[] = [
  { title: "Welcome", description: "Tell us what to call you and the kind of role you want." },
  { title: "Where you want to work", description: "Add places you would work. You can include remote." },
  { title: "Your skills", description: "List skills you want employers to notice. Short is fine." },
  { title: "Your resume", description: "Optional. The AI coach uses it to tailor cover letters and advice." },
  { title: "Daily goals", description: "Pick a pace that works for you, or turn number goals off." },
  { title: "Comfort settings", description: "Adjust how the app looks and how the AI writes to you." },
];

export default function Onboarding({ settings }: { settings: Partial<Settings> }) {
  useDocumentTitle("Getting started");
  const [step, setStep] = useState(0);
  const [userName, setUserName] = useState(settings.userName ?? "");
  const [targetRole, setTargetRole] = useState(settings.targetRole ?? "");
  const [locations, setLocations] = useState((settings.preferredLocations ?? []).join(", "));
  const [remote, setRemote] = useState(settings.remotePreference ?? true);
  const [skills, setSkills] = useState((settings.skills ?? []).join(", "));
  const [resumeText, setResumeText] = useState(settings.resumeText ?? "");
  const [resumeFileName, setResumeFileName] = useState<string | null>(settings.resumePdfName ?? null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [goalsEnabled, setGoalsEnabled] = useState(settings.goalsEnabled ?? true);
  const [dailyGoal, setDailyGoal] = useState(settings.dailyApplicationsGoal ?? 5);
  const [reducedMotion, setReducedMotion] = useState(settings.reducedMotion ?? false);
  const [contrastMode, setContrastMode] = useState(settings.contrastMode ?? "calm");
  const [plainLanguage, setPlainLanguage] = useState(settings.plainLanguage ?? false);

  const finish = useMutation({
    mutationFn: async () => {
      const body: Partial<Settings> = {
        userName: userName.trim() || null,
        targetRole: targetRole.trim() || null,
        preferredLocations: splitList(locations),
        remotePreference: remote,
        skills: splitList(skills),
        goalsEnabled,
        dailyApplicationsGoal: Math.max(1, Math.min(50, Number(dailyGoal) || 1)),
        reducedMotion,
        contrastMode,
        plainLanguage,
        onboardingCompleted: true,
      };
      // Only send pasted text; an uploaded PDF already saved its text
      if (resumeText.trim() && !resumeFileName) body.resumeText = resumeText.trim();
      const res = await apiRequest("PATCH", "/api/settings", body);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["/api/settings"], data);
    },
  });

  const uploadResume = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const form = new FormData();
      form.append("resume", file);
      const res = await fetch("/api/resume/upload", { method: "POST", body: form, credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Upload failed.");
      setResumeFileName(data.pdfName || file.name);
      setResumeText(data.text || "");
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const isLast = step === STEPS.length - 1;
  const current = STEPS[step];
  const headingId = "onboarding-step-title";

  return (
    <main className="min-h-screen w-full flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-lg space-y-4">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Step {step + 1} of {STEPS.length}
          </p>
          <Progress value={((step + 1) / STEPS.length) * 100} aria-label="Setup progress" />
        </div>

        <Card aria-labelledby={headingId}>
          <CardHeader>
            <CardTitle id={headingId}>{current.title}</CardTitle>
            <CardDescription>{current.description}</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {step === 0 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="ob-name">What should we call you?</Label>
                  <Input id="ob-name" value={userName} onChange={(e) => setUserName(e.target.value)} autoComplete="given-name" data-testid="input-onboarding-name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ob-role">Target role</Label>
                  <Input id="ob-role" placeholder="Example: Junior Data Analyst" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} data-testid="input-onboarding-role" />
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="ob-locations">Cities or regions</Label>
                  <Input id="ob-locations" placeholder="Example: Austin, TX; separate with commas" value={locations} onChange={(e) => setLocations(e.target.value)} data-testid="input-onboarding-locations" />
                  <p className="text-sm text-muted-foreground">Separate places with commas.</p>
                </div>
                <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                  <Label htmlFor="ob-remote">Open to remote work</Label>
                  <Switch id="ob-remote" checked={remote} onCheckedChange={setRemote} data-testid="switch-onboarding-remote" />
                </div>
              </>
            )}

            {step === 2 && (
              <div className="space-y-2">
                <Label htmlFor="ob-skills">Skills</Label>
                <Textarea id="ob-skills" rows={4} placeholder="Example: Excel, SQL, attention to detail, customer support" value={skills} onChange={(e) => setSkills(e.target.value)} data-testid="input-onboarding-skills" />
                <p className="text-sm text-muted-foreground">Separate skills with commas.</p>
              </div>
            )}

            {step === 3 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="ob-resume-file">Upload a PDF</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="ob-resume-file"
                      type="file"
                      accept="application/pdf"
                      disabled={uploading}
                      onChange={(e) => e.target.files?.[0] && uploadResume(e.target.files[0])}
                      data-testid="input-onboarding-resume-file"
                    />
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Uploading" /> : <Upload className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
                  </div>
                  {resumeFileName && <p className="text-sm text-muted-foreground">Saved: {resumeFileName}</p>}
                  {uploadError && <p role="alert" className="text-sm text-destructive">{uploadError}</p>}
                </div>
                {!resumeFileName && (
                  <div className="space-y-2">
                    <Label htmlFor="ob-resume-text">Or paste the text</Label>
                    <Textarea id="ob-resume-text" rows={6} value={resumeText} onChange={(e) => setResumeText(e.target.value)} data-testid="input-onboarding-resume-text" />
                  </div>
                )}
                <p className="text-sm text-muted-foreground">You can skip this and add it later in Settings.</p>
              </>
            )}

            {step === 4 && (
              <>
                <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                  <div>
                    <Label htmlFor="ob-goals">Use a daily application goal</Label>
                    <p className="text-sm text-muted-foreground">Turn this off to track progress without daily numbers.</p>
                  </div>
                  <Switch id="ob-goals" checked={goalsEnabled} onCheckedChange={setGoalsEnabled} data-testid="switch-onboarding-goals" />
                </div>
                {goalsEnabled && (
                  <div className="space-y-2">
                    <Label htmlFor="ob-goal-number">Applications per day</Label>
                    <Input id="ob-goal-number" type="number" min={1} max={50} value={dailyGoal} onChange={(e) => setDailyGoal(Number(e.target.value))} className="w-32" data-testid="input-onboarding-goal" />
                    <p className="text-sm text-muted-foreground">A small number you can keep up with works better than a big one. You can change it anytime.</p>
                  </div>
                )}
              </>
            )}

            {step === 5 && (
              <>
                <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                  <div>
                    <Label htmlFor="ob-motion">Reduce motion</Label>
                    <p className="text-sm text-muted-foreground">Turns off animations and pulsing effects.</p>
                  </div>
                  <Switch id="ob-motion" checked={reducedMotion} onCheckedChange={setReducedMotion} data-testid="switch-onboarding-motion" />
                </div>
                <div className="space-y-2 rounded-md border p-3">
                  <Label>Color theme</Label>
                  <RadioGroup value={contrastMode} onValueChange={setContrastMode} className="gap-2">
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="calm" id="ob-contrast-calm" data-testid="radio-contrast-calm" />
                      <Label htmlFor="ob-contrast-calm" className="font-normal">Calm (soft colors)</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="high" id="ob-contrast-high" data-testid="radio-contrast-high" />
                      <Label htmlFor="ob-contrast-high" className="font-normal">High contrast (stronger text and borders)</Label>
                    </div>
                  </RadioGroup>
                </div>
                <div className="flex items-center justify-between gap-4 rounded-md border p-3">
                  <div>
                    <Label htmlFor="ob-plain">Plain-language AI</Label>
                    <p className="text-sm text-muted-foreground">The AI coach uses short, literal sentences without idioms or hype.</p>
                  </div>
                  <Switch id="ob-plain" checked={plainLanguage} onCheckedChange={setPlainLanguage} data-testid="switch-onboarding-plain" />
                </div>
              </>
            )}

            {finish.isError && (
              <p role="alert" className="text-sm text-destructive">Could not save your answers. Please try again.</p>
            )}
          </CardContent>

          <CardFooter className="flex justify-between gap-2">
            <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={step === 0 || finish.isPending} data-testid="button-onboarding-back">
              Back
            </Button>
            {isLast ? (
              <Button onClick={() => finish.mutate()} disabled={finish.isPending} data-testid="button-onboarding-finish">
                {finish.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                Finish setup
              </Button>
            ) : (
              <Button onClick={() => setStep(step + 1)} disabled={uploading} data-testid="button-onboarding-next">
                {step === 3 && !resumeFileName && !resumeText.trim() ? "Skip for now" : "Next"}
              </Button>
            )}
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
