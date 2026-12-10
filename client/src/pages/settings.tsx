import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ResumePreviewDialog } from "@/components/resume-preview-dialog";
import {
  Settings as SettingsIcon,
  User,
  MapPin,
  Briefcase,
  Save,
  ExternalLink,
  Plus,
  X,
  Globe,
  Mail,
  Send,
  Target,
  Clock,
  Users,
  Code,
  FileText,
  DollarSign,
  Upload,
  Loader2,
  Eye,
  Brain,
  CheckCircle2,
  Sparkles,
  History,
  RefreshCw,
  Trash2,
  LogOut,
  Accessibility,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { SiLinkedin, SiIndeed, SiGithub } from "react-icons/si";
import type { Settings as SettingsType, ProgrammingLanguage, Education, ProjectHighlight, WorkExperience, ProfileCertification, ResumeHistory } from "@shared/schema";
import { Briefcase as BriefcaseIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GraduationCap } from "lucide-react";

const DEFAULT_SKILLS: string[] = [];

export default function Settings() {
  useDocumentTitle("Settings");
  const { toast } = useToast();
  const { user, logout } = useAuth();
  const [settings, setSettings] = useState<Partial<SettingsType>>({
    linkedinProfileUrl: "",
    githubUrl: "",
    websiteUrl: "",
    targetRole: "",
    preferredLocations: [],
    remotePreference: true,
    inPersonPreference: true,
    notificationEmail: "",
    notificationEmails: [],
    dailyReminderTime: "09:00",
    dailyApplicationsGoal: 5,
    dailyProjectMinutes: 30,
    dailyNetworkingActions: 5,
    skills: DEFAULT_SKILLS,
    resumeText: "",
    maxSalary: 85000,
    experienceLevel: "entry",
  });
  const [newLocation, setNewLocation] = useState("");
  const [newSkill, setNewSkill] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const [isReparsingResume, setIsReparsingResume] = useState(false);
  const [isSavingPreview, setIsSavingPreview] = useState(false);
  
  // Resume preview dialog state
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [pendingExtractedData, setPendingExtractedData] = useState<{
    education?: Education[];
    programmingLanguages?: ProgrammingLanguage[];
    workExperience?: WorkExperience[];
  } | null>(null);
  const [pendingResumeText, setPendingResumeText] = useState("");
  const [pendingResumePdfUrl, setPendingResumePdfUrl] = useState<string | null>(null);
  const [pendingResumePdfName, setPendingResumePdfName] = useState<string | null>(null);
  
  // Programming languages form state
  const [newLangName, setNewLangName] = useState("");
  const [newLangProficiency, setNewLangProficiency] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [newLangContext, setNewLangContext] = useState("");
  
  // Education form state
  const [newEduInstitution, setNewEduInstitution] = useState("");
  const [newEduDegree, setNewEduDegree] = useState("");
  const [newEduField, setNewEduField] = useState("");
  const [newEduCoursework, setNewEduCoursework] = useState("");
  
  // Work experience form state
  const [newWorkCompany, setNewWorkCompany] = useState("");
  const [newWorkTitle, setNewWorkTitle] = useState("");
  const [newWorkDescription, setNewWorkDescription] = useState("");
  const [newWorkDates, setNewWorkDates] = useState("");

  const { data: savedSettings, isLoading } = useQuery<SettingsType>({
    queryKey: ["/api/settings"],
  });

  const { data: resumeHistoryData } = useQuery<ResumeHistory[]>({
    queryKey: ["/api/resume/history"],
  });

  const { data: portfolioProjects } = useQuery<Array<{ id: number; title: string; technologies: string[]; status: string }>>({
    queryKey: ["/api/portfolio-backlog"],
  });

  const completedProjects = portfolioProjects?.filter(p => p.status === "completed") || [];

  useEffect(() => {
    if (savedSettings) {
      setSettings({
        ...savedSettings,
        skills: savedSettings.skills && savedSettings.skills.length > 0 
          ? savedSettings.skills 
          : DEFAULT_SKILLS,
      });
    }
  }, [savedSettings]);

  const saveMutation = useMutation({
    mutationFn: async (data: Partial<SettingsType>) => {
      return apiRequest("POST", "/api/settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Settings saved successfully" });
    },
    onError: () => {
      toast({ title: "Failed to save settings", variant: "destructive" });
    },
  });

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      toast({ title: "Please upload a PDF file", variant: "destructive" });
      return;
    }

    setIsUploadingPdf(true);
    try {
      const formData = new FormData();
      formData.append("resume", file);

      const response = await fetch("/api/resume/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let errorMessage = "Failed to upload PDF";
        try {
          const error = await response.json();
          errorMessage = error.error || errorMessage;
        } catch {}
        throw new Error(errorMessage);
      }

      const { text, pdfUrl, pdfName, extractedData } = await response.json();
      
      // Store pending data and open preview dialog
      setPendingResumeText(text);
      setPendingResumePdfUrl(pdfUrl);
      setPendingResumePdfName(pdfName);
      setPendingExtractedData(extractedData);
      setPreviewDialogOpen(true);
      
    } catch (error: any) {
      toast({ 
        title: "Upload failed", 
        description: error.message || "Please try pasting your resume instead",
        variant: "destructive" 
      });
    } finally {
      setIsUploadingPdf(false);
      event.target.value = "";
    }
  };

  const handleReparseResume = async () => {
    const currentResumeText = settings.resumeText;
    if (!currentResumeText?.trim()) {
      toast({ title: "No resume text to parse", variant: "destructive" });
      return;
    }

    setIsReparsingResume(true);
    try {
      const response = await fetch("/api/resume/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText: currentResumeText }),
      });

      if (!response.ok) {
        let errorMessage = "Failed to parse resume";
        try {
          const error = await response.json();
          errorMessage = error.error || errorMessage;
        } catch {}
        throw new Error(errorMessage);
      }

      const { extractedData } = await response.json();
      
      // Store pending data and open preview dialog
      setPendingResumeText(currentResumeText);
      setPendingResumePdfUrl(settings.resumePdfUrl || null);
      setPendingResumePdfName(settings.resumePdfName || null);
      setPendingExtractedData(extractedData);
      setPreviewDialogOpen(true);
      
    } catch (error: any) {
      toast({ 
        title: "Parse failed", 
        description: error.message || "Please try again",
        variant: "destructive" 
      });
    } finally {
      setIsReparsingResume(false);
    }
  };

  const handleSavePreviewData = async (data: {
    education: Education[];
    programmingLanguages: ProgrammingLanguage[];
    workExperience: WorkExperience[];
    saveToHistory: boolean;
    historyLabel?: string;
  }) => {
    setIsSavingPreview(true);
    try {
      // Update settings with extracted data
      await apiRequest("PATCH", "/api/settings", {
        resumeText: pendingResumeText,
        resumePdfUrl: pendingResumePdfUrl,
        resumePdfName: pendingResumePdfName,
        education: data.education,
        programmingLanguages: data.programmingLanguages,
        workExperience: data.workExperience,
      });

      // Save to history if requested
      if (data.saveToHistory) {
        await apiRequest("POST", "/api/resume/history", {
          resumeText: pendingResumeText,
          resumePdfUrl: pendingResumePdfUrl,
          resumePdfName: pendingResumePdfName,
          education: data.education,
          programmingLanguages: data.programmingLanguages,
          workExperience: data.workExperience,
          label: data.historyLabel,
          isActive: true,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/resume/history"] });
      }

      // Refresh settings
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      
      setPreviewDialogOpen(false);
      toast({ 
        title: "Resume data saved", 
        description: data.saveToHistory ? "Also saved to resume history" : undefined 
      });
    } catch (error: any) {
      toast({ 
        title: "Save failed", 
        description: error.message || "Please try again",
        variant: "destructive" 
      });
    } finally {
      setIsSavingPreview(false);
    }
  };

  const handleAddLocation = () => {
    if (newLocation && !settings.preferredLocations?.includes(newLocation)) {
      setSettings({
        ...settings,
        preferredLocations: [...(settings.preferredLocations || []), newLocation],
      });
      setNewLocation("");
    }
  };

  const handleRemoveLocation = (location: string) => {
    setSettings({
      ...settings,
      preferredLocations: settings.preferredLocations?.filter((l) => l !== location) || [],
    });
  };

  const handleAddSkill = () => {
    if (newSkill && !settings.skills?.includes(newSkill)) {
      setSettings({
        ...settings,
        skills: [...(settings.skills || []), newSkill],
      });
      setNewSkill("");
    }
  };

  const handleRemoveSkill = (skill: string) => {
    setSettings({
      ...settings,
      skills: settings.skills?.filter((s) => s !== skill) || [],
    });
  };

  const handleAddEmail = () => {
    if (newEmail && !settings.notificationEmails?.includes(newEmail)) {
      setSettings({
        ...settings,
        notificationEmails: [...(settings.notificationEmails || []), newEmail],
      });
      setNewEmail("");
    }
  };

  const handleRemoveEmail = (email: string) => {
    setSettings({
      ...settings,
      notificationEmails: settings.notificationEmails?.filter((e) => e !== email) || [],
    });
  };

  const handleAddProgrammingLanguage = () => {
    if (newLangName) {
      const newLang: ProgrammingLanguage = {
        name: newLangName,
        proficiency: newLangProficiency,
        context: newLangContext || undefined,
      };
      setSettings({
        ...settings,
        programmingLanguages: [...(settings.programmingLanguages || []), newLang],
      });
      setNewLangName("");
      setNewLangProficiency("intermediate");
      setNewLangContext("");
    }
  };

  const handleRemoveProgrammingLanguage = (name: string) => {
    setSettings({
      ...settings,
      programmingLanguages: settings.programmingLanguages?.filter((l) => l.name !== name) || [],
    });
  };

  const handleAddEducation = () => {
    if (newEduInstitution && newEduDegree && newEduField) {
      const newEdu: Education = {
        institution: newEduInstitution,
        degree: newEduDegree,
        field: newEduField,
        relevantCoursework: newEduCoursework ? newEduCoursework.split(",").map(c => c.trim()).filter(Boolean) : undefined,
      };
      setSettings({
        ...settings,
        education: [...(settings.education || []), newEdu],
      });
      setNewEduInstitution("");
      setNewEduDegree("");
      setNewEduField("");
      setNewEduCoursework("");
    }
  };

  const handleRemoveEducation = (institution: string) => {
    setSettings({
      ...settings,
      education: settings.education?.filter((e) => e.institution !== institution) || [],
    });
  };

  const handleAddWorkExperience = () => {
    if (newWorkCompany && newWorkTitle) {
      const newExp: WorkExperience = {
        company: newWorkCompany,
        title: newWorkTitle,
        startDate: newWorkDates || "Recent",
        description: newWorkDescription || undefined,
      };
      setSettings({
        ...settings,
        workExperience: [...(settings.workExperience || []), newExp],
      });
      setNewWorkCompany("");
      setNewWorkTitle("");
      setNewWorkDescription("");
      setNewWorkDates("");
    }
  };

  const handleRemoveWorkExperience = (company: string) => {
    setSettings({
      ...settings,
      workExperience: settings.workExperience?.filter((e) => e.company !== company) || [],
    });
  };

  const handleSave = () => {
    saveMutation.mutate(settings);
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-32" />
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6 space-y-4">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Settings</h1>
          <p className="text-muted-foreground">
            Configure your job search preferences
          </p>
        </div>
        <Button onClick={handleSave} disabled={saveMutation.isPending} data-testid="button-save-settings">
          <Save className="h-4 w-4 mr-2" />
          Save Changes
        </Button>
      </div>

      <Card data-testid="card-ai-profile-summary" className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" />
            What the AI Knows About You
          </CardTitle>
          <CardDescription>
            This is what the AI uses when writing cover letters and giving you coaching advice. Everything here can be edited in the sections below.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <GraduationCap className="h-4 w-4 text-primary" />
                Education
              </div>
              {settings.education && settings.education.length > 0 ? (
                <div className="space-y-1">
                  {settings.education.map((edu, i) => (
                    <div key={i} className="text-sm">
                      <p className="font-medium">{edu.degree} in {edu.field}</p>
                      <p className="text-muted-foreground">{edu.institution}</p>
                      {edu.relevantCoursework && edu.relevantCoursework.length > 0 && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Coursework: {edu.relevantCoursework.slice(0, 3).join(", ")}
                          {edu.relevantCoursework.length > 3 && ` +${edu.relevantCoursework.length - 3} more`}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No education added yet</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Code className="h-4 w-4 text-primary" />
                Programming Languages
              </div>
              {settings.programmingLanguages && settings.programmingLanguages.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {settings.programmingLanguages.map((lang, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">
                      {lang.name}
                      <span className="ml-1 opacity-60">({lang.proficiency})</span>
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No languages added yet</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Briefcase className="h-4 w-4 text-primary" />
                Work Experience
              </div>
              {settings.workExperience && settings.workExperience.length > 0 ? (
                <div className="space-y-1">
                  {settings.workExperience.map((exp, i) => (
                    <div key={i} className="text-sm">
                      <p className="font-medium">{exp.title}</p>
                      <p className="text-muted-foreground">{exp.company}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No work experience added yet</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Sparkles className="h-4 w-4 text-primary" />
                Completed Training Projects
              </div>
              {completedProjects.length > 0 ? (
                <div className="space-y-1">
                  {completedProjects.map((project) => (
                    <div key={project.id} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      <span>{project.title}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Complete projects in Portfolio Backlog to show them here</p>
              )}
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <FileText className="h-4 w-4 text-primary" />
              Resume Summary
            </div>
            {settings.resumeText ? (
              <p className="text-sm text-muted-foreground line-clamp-3">
                {settings.resumeText.substring(0, 300)}...
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">No resume uploaded yet. Add one below!</p>
            )}
          </div>

          {settings.additionalContext && (
            <>
              <Separator />
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <User className="h-4 w-4 text-primary" />
                  Additional Context
                </div>
                <p className="text-sm text-muted-foreground">
                  {settings.additionalContext}
                </p>
              </div>
            </>
          )}

          <div className="pt-2 text-xs text-muted-foreground flex items-center gap-2">
            <CheckCircle2 className="h-3 w-3 text-green-500" />
            The AI uses all of this when writing cover letters, scoring jobs, and giving coaching advice.
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-profile-settings">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Profile Settings
          </CardTitle>
          <CardDescription>
            Your profile information for personalized cover letters
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="linkedin" className="flex items-center gap-2">
              <SiLinkedin className="h-4 w-4" />
              LinkedIn Profile URL
            </Label>
            <Input
              id="linkedin"
              placeholder="https://linkedin.com/in/yourprofile"
              value={settings.linkedinProfileUrl || ""}
              onChange={(e) =>
                setSettings({ ...settings, linkedinProfileUrl: e.target.value })
              }
              data-testid="input-linkedin-url"
            />
            <p className="text-xs text-muted-foreground">
              Used for generating personalized outreach messages
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="github" className="flex items-center gap-2">
              <SiGithub className="h-4 w-4" />
              GitHub Profile URL
            </Label>
            <Input
              id="github"
              placeholder="https://github.com/yourprofile"
              value={settings.githubUrl || ""}
              onChange={(e) =>
                setSettings({ ...settings, githubUrl: e.target.value })
              }
              data-testid="input-github-url"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="website" className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              Portfolio Website
            </Label>
            <Input
              id="website"
              placeholder="https://yourwebsite.com"
              value={settings.websiteUrl || ""}
              onChange={(e) =>
                setSettings({ ...settings, websiteUrl: e.target.value })
              }
              data-testid="input-website-url"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="role" className="flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              Target Role
            </Label>
            <Input
              id="role"
              placeholder="e.g., Junior Software Engineer"
              value={settings.targetRole || ""}
              onChange={(e) =>
                setSettings({ ...settings, targetRole: e.target.value })
              }
              data-testid="input-target-role"
            />
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-resume-settings">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Resume & Experience
          </CardTitle>
          <CardDescription>
            Upload a PDF or paste your resume to help find better-matched jobs
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Label htmlFor="resume" className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Your Resume
              </Label>
              {!settings.resumePdfUrl && (
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handlePdfUpload}
                    className="hidden"
                    id="pdf-upload"
                    data-testid="input-resume-upload"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => document.getElementById("pdf-upload")?.click()}
                    disabled={isUploadingPdf}
                    data-testid="button-upload-resume"
                  >
                    {isUploadingPdf ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4 mr-2" />
                        Upload PDF
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
            
            {settings.resumePdfUrl ? (
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border">
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-primary" />
                  <div>
                    <p className="font-medium">{settings.resumePdfName || "Resume.pdf"}</p>
                    <p className="text-sm text-muted-foreground">PDF attached</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(settings.resumePdfUrl!, "_blank")}
                    data-testid="button-view-resume"
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    View
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleReparseResume}
                    disabled={isReparsingResume || !settings.resumeText}
                    data-testid="button-reparse-resume"
                  >
                    {isReparsingResume ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-2" />
                    )}
                    Re-parse
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSettings({ ...settings, resumePdfUrl: null, resumePdfName: null, resumeText: "" })}
                    data-testid="button-remove-resume"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center border border-dashed rounded-lg">
                No resume attached. Upload a PDF to get personalized cover letters.
              </p>
            )}
          </div>

          {/* Resume History Section */}
          {resumeHistoryData && resumeHistoryData.length > 0 && (
            <>
              <Separator />
              <div className="space-y-4">
                <Label className="flex items-center gap-2 text-base font-medium">
                  <History className="h-4 w-4" />
                  Resume History ({resumeHistoryData.length})
                </Label>
                <p className="text-sm text-muted-foreground">
                  Previous resume versions you can restore
                </p>
                <div className="space-y-2">
                  {resumeHistoryData.map((resume) => (
                    <div
                      key={resume.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {resume.label || `Resume ${resume.id}`}
                          </span>
                          {resume.isActive && (
                            <Badge variant="secondary" className="text-xs">Active</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {new Date(resume.createdAt).toLocaleDateString()} - 
                          {resume.programmingLanguages?.length || 0} languages, 
                          {resume.education?.length || 0} education records
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {!resume.isActive && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              try {
                                await apiRequest("POST", `/api/resume/history/${resume.id}/activate`, {});
                                queryClient.invalidateQueries({ queryKey: ["/api/resume/history"] });
                                queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
                                toast({ title: "Resume restored" });
                              } catch (error) {
                                toast({ title: "Failed to restore resume", variant: "destructive" });
                              }
                            }}
                            data-testid={`button-restore-resume-${resume.id}`}
                          >
                            Restore
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={async () => {
                            try {
                              await apiRequest("DELETE", `/api/resume/history/${resume.id}`, {});
                              queryClient.invalidateQueries({ queryKey: ["/api/resume/history"] });
                              toast({ title: "Resume deleted" });
                            } catch (error) {
                              toast({ title: "Failed to delete resume", variant: "destructive" });
                            }
                          }}
                          data-testid={`button-delete-resume-${resume.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <Separator />

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="maxSalary" className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Maximum Salary Range
              </Label>
              <div className="flex items-center gap-3">
                <Input
                  id="maxSalary"
                  type="number"
                  placeholder="85000"
                  value={settings.maxSalary || 85000}
                  onChange={(e) =>
                    setSettings({ ...settings, maxSalary: parseInt(e.target.value) || 85000 })
                  }
                  className="w-32"
                  data-testid="input-max-salary"
                />
                <span className="text-muted-foreground text-sm">per year</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Jobs requiring more experience than entry-level (with higher salaries) will be filtered out
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-detailed-profile">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5" />
            Detailed Profile for AI
          </CardTitle>
          <CardDescription>
            This information helps the AI write accurate cover letters and answer questions about your background
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          <div className="space-y-4">
            <Label className="text-base font-medium">Programming Languages</Label>
            <p className="text-sm text-muted-foreground">
              Add your programming languages with proficiency level
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              <Input
                placeholder="Language name (e.g., Python)"
                value={newLangName}
                onChange={(e) => setNewLangName(e.target.value)}
                data-testid="input-lang-name"
              />
              <Select
                value={newLangProficiency}
                onValueChange={(value: "beginner" | "intermediate" | "advanced") => setNewLangProficiency(value)}
              >
                <SelectTrigger data-testid="select-lang-proficiency">
                  <SelectValue placeholder="Proficiency" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">Beginner</SelectItem>
                  <SelectItem value="intermediate">Intermediate</SelectItem>
                  <SelectItem value="advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
              <Input
                placeholder="Context (e.g., coursework, projects)"
                value={newLangContext}
                onChange={(e) => setNewLangContext(e.target.value)}
                data-testid="input-lang-context"
              />
            </div>
            <Button
              variant="secondary"
              onClick={handleAddProgrammingLanguage}
              disabled={!newLangName}
              data-testid="button-add-language"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Language
            </Button>
            <div className="flex flex-wrap gap-2">
              {(settings.programmingLanguages || []).map((lang) => (
                <Badge key={lang.name} variant="secondary" className="gap-1 py-1">
                  <span className="font-medium">{lang.name}</span>
                  <span className="text-muted-foreground">({lang.proficiency})</span>
                  {lang.context && <span className="text-muted-foreground">- {lang.context}</span>}
                  <button
                    onClick={() => handleRemoveProgrammingLanguage(lang.name)}
                    className="ml-1 hover:text-destructive"
                    data-testid={`button-remove-lang-${lang.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <Label className="text-base font-medium">Education</Label>
            <p className="text-sm text-muted-foreground">
              Add your degrees and relevant coursework
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              <Input
                placeholder="Institution"
                value={newEduInstitution}
                onChange={(e) => setNewEduInstitution(e.target.value)}
                data-testid="input-edu-institution"
              />
              <Input
                placeholder="Degree (e.g., B.S.)"
                value={newEduDegree}
                onChange={(e) => setNewEduDegree(e.target.value)}
                data-testid="input-edu-degree"
              />
              <Input
                placeholder="Field of Study"
                value={newEduField}
                onChange={(e) => setNewEduField(e.target.value)}
                data-testid="input-edu-field"
              />
            </div>
            <Input
              placeholder="Relevant coursework (comma-separated): Data Structures, Algorithms, Databases"
              value={newEduCoursework}
              onChange={(e) => setNewEduCoursework(e.target.value)}
              data-testid="input-edu-coursework"
            />
            <Button
              variant="secondary"
              onClick={handleAddEducation}
              disabled={!newEduInstitution || !newEduDegree || !newEduField}
              data-testid="button-add-education"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Education
            </Button>
            <div className="space-y-2">
              {(settings.education || []).map((edu) => (
                <div
                  key={edu.institution}
                  className="flex items-start justify-between p-3 bg-muted/50 rounded-md"
                  data-testid={`edu-entry-${edu.institution}`}
                >
                  <div>
                    <p className="font-medium">{edu.degree} in {edu.field}</p>
                    <p className="text-sm text-muted-foreground">{edu.institution}</p>
                    {edu.relevantCoursework && edu.relevantCoursework.length > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Coursework: {edu.relevantCoursework.join(", ")}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveEducation(edu.institution)}
                    data-testid={`button-remove-edu-${edu.institution}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <Label className="text-base font-medium">Work Experience</Label>
            <p className="text-sm text-muted-foreground">
              Add any work experience, internships, or relevant projects
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                placeholder="Company/Organization"
                value={newWorkCompany}
                onChange={(e) => setNewWorkCompany(e.target.value)}
                data-testid="input-work-company"
              />
              <Input
                placeholder="Job Title/Role"
                value={newWorkTitle}
                onChange={(e) => setNewWorkTitle(e.target.value)}
                data-testid="input-work-title"
              />
            </div>
            <Input
              placeholder="Dates (e.g., Jan 2024 - Present)"
              value={newWorkDates}
              onChange={(e) => setNewWorkDates(e.target.value)}
              data-testid="input-work-dates"
            />
            <Textarea
              placeholder="Brief description of your responsibilities and achievements..."
              value={newWorkDescription}
              onChange={(e) => setNewWorkDescription(e.target.value)}
              className="min-h-[80px] resize-y"
              data-testid="input-work-description"
            />
            <Button
              variant="secondary"
              onClick={handleAddWorkExperience}
              disabled={!newWorkCompany || !newWorkTitle}
              data-testid="button-add-work"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Experience
            </Button>
            <div className="space-y-2">
              {(settings.workExperience || []).map((exp) => (
                <div
                  key={`${exp.company}-${exp.title}`}
                  className="flex items-start justify-between p-3 bg-muted/50 rounded-md"
                  data-testid={`work-entry-${exp.company}`}
                >
                  <div>
                    <p className="font-medium">{exp.title}</p>
                    <p className="text-sm text-muted-foreground">{exp.company} - {exp.startDate}{exp.endDate ? ` to ${exp.endDate}` : ""}</p>
                    {exp.description && (
                      <p className="text-xs text-muted-foreground mt-1">{exp.description}</p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveWorkExperience(exp.company)}
                    data-testid={`button-remove-work-${exp.company}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <Label htmlFor="additionalContext" className="text-base font-medium">
              Additional Context for AI
            </Label>
            <p className="text-sm text-muted-foreground">
              Anything else the AI should know when writing cover letters or answering questions about you
            </p>
            <Textarea
              id="additionalContext"
              placeholder="Examples:
- I completed an embedded systems project using C and assembly in my coursework
- I have experience with agile development from my capstone project
- I prefer remote work due to transportation constraints
- I'm particularly interested in fintech and healthcare technology"
              value={settings.additionalContext || ""}
              onChange={(e) =>
                setSettings({ ...settings, additionalContext: e.target.value })
              }
              className="min-h-[150px] resize-y"
              data-testid="input-additional-context"
            />
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-location-settings">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Location Preferences
          </CardTitle>
          <CardDescription>
            Set your preferred job locations and work style
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>Remote Jobs</Label>
                <p className="text-sm text-muted-foreground">
                  Show remote job opportunities
                </p>
              </div>
              <Switch
                checked={settings.remotePreference || false}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, remotePreference: checked })
                }
                data-testid="switch-remote"
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>In-Person Jobs</Label>
                <p className="text-sm text-muted-foreground">
                  Show in-person job opportunities
                </p>
              </div>
              <Switch
                checked={settings.inPersonPreference || false}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, inPersonPreference: checked })
                }
                data-testid="switch-in-person"
              />
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <Label>Preferred Locations</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Add a city..."
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddLocation();
                  }
                }}
                data-testid="input-new-location"
              />
              <Button
                variant="secondary"
                onClick={handleAddLocation}
                data-testid="button-add-location"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {settings.preferredLocations?.map((location) => (
                <Badge key={location} variant="secondary" className="gap-1">
                  {location}
                  <button
                    onClick={() => handleRemoveLocation(location)}
                    className="ml-1 hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              The first location is treated as your primary one. Add more if you are open to them.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-skills">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code className="h-5 w-5" />
            Your Skills
          </CardTitle>
          <CardDescription>
            Skills extracted from your LinkedIn, GitHub, and resume. Used to match you with relevant jobs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Add a skill..."
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddSkill();
                }
              }}
              data-testid="input-new-skill"
            />
            <Button
              variant="secondary"
              onClick={handleAddSkill}
              data-testid="button-add-skill"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(settings.skills || []).map((skill) => (
              <Badge key={skill} variant="secondary" className="gap-1">
                {skill}
                <button
                  onClick={() => handleRemoveSkill(skill)}
                  className="ml-1 hover:text-destructive"
                  data-testid={`button-remove-skill-${skill}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Based on your GitHub projects (Python, FastAPI, React, TypeScript) and portfolio. Add or remove skills as needed.
          </p>
        </CardContent>
      </Card>

      <Card data-testid="card-daily-targets">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Daily Targets
          </CardTitle>
          <CardDescription>
            Set your daily goals for applications, project work, and networking
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between gap-4 rounded-md border p-3">
            <div>
              <Label htmlFor="goals-enabled">Use a daily application goal</Label>
              <p className="text-sm text-muted-foreground">
                Turn this off to see your progress as counts, without daily targets.
              </p>
            </div>
            <Switch
              id="goals-enabled"
              checked={settings.goalsEnabled !== false}
              onCheckedChange={(checked) => setSettings({ ...settings, goalsEnabled: checked })}
              data-testid="switch-goals-enabled"
            />
          </div>
          <div className="grid gap-6 md:grid-cols-3 items-end">
            <div className="space-y-2">
              <Label htmlFor="daily-apps" className="flex items-center gap-2">
                <Briefcase className="h-4 w-4" />
                Applications per day
              </Label>
              <Input
                id="daily-apps"
                type="number"
                min={1}
                max={50}
                disabled={settings.goalsEnabled === false}
                value={settings.dailyApplicationsGoal || 5}
                onChange={(e) =>
                  setSettings({ ...settings, dailyApplicationsGoal: parseInt(e.target.value) || 5 })
                }
                data-testid="input-daily-applications"
              />
              <p className="text-xs text-muted-foreground">
                Your daily application goal
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="daily-project" className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Project minutes per day
              </Label>
              <Input
                id="daily-project"
                type="number"
                min={5}
                max={240}
                step={5}
                value={settings.dailyProjectMinutes || 30}
                onChange={(e) =>
                  setSettings({ ...settings, dailyProjectMinutes: parseInt(e.target.value) || 30 })
                }
                data-testid="input-daily-project-minutes"
              />
              <p className="text-xs text-muted-foreground">
                Time for portfolio projects
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="daily-networking" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Networking per day
              </Label>
              <Input
                id="daily-networking"
                type="number"
                min={1}
                max={10}
                value={settings.dailyNetworkingActions || 2}
                onChange={(e) =>
                  setSettings({ ...settings, dailyNetworkingActions: parseInt(e.target.value) || 2 })
                }
                data-testid="input-daily-networking"
              />
              <p className="text-xs text-muted-foreground">
                LinkedIn connections to make
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-notifications">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Emails
          </CardTitle>
          <CardDescription>
            Optional check-in and weekly recap emails. They are off until you turn them on.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label>Automatic Emails</Label>
              <p className="text-sm text-muted-foreground">
                Enable daily accountability and weekly recap emails
              </p>
            </div>
            <Switch
              checked={settings.emailNotificationsEnabled || false}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, emailNotificationsEnabled: checked })
              }
              data-testid="switch-email-notifications"
            />
          </div>
          <Separator />
          <div className="space-y-2">
            <Label>Recipient</Label>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" data-testid="text-account-email">{user?.email}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Emails go to the address you signed up with.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await apiRequest("POST", "/api/send-weekly-summary", {});
                toast({ title: `Test email sent to ${user?.email}` });
              } catch (error: any) {
                const errorMsg = error?.message || "Failed to send email. Make sure the email service is configured.";
                toast({ title: errorMsg, variant: "destructive" });
              }
            }}
            data-testid="button-send-test-email"
          >
            <Send className="h-4 w-4 mr-2" />
            Send Test Email
          </Button>
        </CardContent>
      </Card>

      <Card data-testid="card-comfort">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Accessibility className="h-5 w-5" />
            Comfort and accessibility
          </CardTitle>
          <CardDescription>
            Change how the app looks and how the AI coach writes. Saved with "Save Changes".
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="pref-motion">Reduce motion</Label>
              <p className="text-sm text-muted-foreground">Turns off animations and pulsing effects.</p>
            </div>
            <Switch
              id="pref-motion"
              checked={settings.reducedMotion || false}
              onCheckedChange={(checked) => setSettings({ ...settings, reducedMotion: checked })}
              data-testid="switch-reduced-motion"
            />
          </div>
          <Separator />
          <div className="space-y-2">
            <Label>Color theme</Label>
            <RadioGroup
              value={settings.contrastMode || "calm"}
              onValueChange={(value) => setSettings({ ...settings, contrastMode: value })}
              className="gap-2"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="calm" id="pref-contrast-calm" data-testid="radio-pref-contrast-calm" />
                <Label htmlFor="pref-contrast-calm" className="font-normal">Calm (soft colors)</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="high" id="pref-contrast-high" data-testid="radio-pref-contrast-high" />
                <Label htmlFor="pref-contrast-high" className="font-normal">High contrast (stronger text and borders)</Label>
              </div>
            </RadioGroup>
          </div>
          <Separator />
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="pref-plain">Plain-language AI</Label>
              <p className="text-sm text-muted-foreground">The AI coach uses short, literal sentences without idioms or hype.</p>
            </div>
            <Switch
              id="pref-plain"
              checked={settings.plainLanguage || false}
              onCheckedChange={(checked) => setSettings({ ...settings, plainLanguage: checked })}
              data-testid="switch-plain-language"
            />
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-account">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Account
          </CardTitle>
          <CardDescription>Signed in as {user?.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign out
          </Button>
        </CardContent>
      </Card>

      <Card data-testid="card-resources">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SettingsIcon className="h-5 w-5" />
            Helpful Resources
          </CardTitle>
          <CardDescription>
            External resources to help with your job search
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <a
              href="https://www.linkedin.com/jobs/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-muted/50 rounded-md hover-elevate"
            >
              <SiLinkedin className="h-6 w-6 text-[#0077B5]" />
              <div className="flex-1">
                <p className="font-medium">LinkedIn Jobs</p>
                <p className="text-sm text-muted-foreground">Find job postings</p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>
            <a
              href="https://www.indeed.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-muted/50 rounded-md hover-elevate"
            >
              <SiIndeed className="h-6 w-6 text-[#2164f3]" />
              <div className="flex-1">
                <p className="font-medium">Indeed</p>
                <p className="text-sm text-muted-foreground">Job search engine</p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>
            <a
              href="https://www.glassdoor.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-muted/50 rounded-md hover-elevate"
            >
              <div className="h-6 w-6 bg-[#0caa41] rounded text-white flex items-center justify-center text-xs font-bold">
                G
              </div>
              <div className="flex-1">
                <p className="font-medium">Glassdoor</p>
                <p className="text-sm text-muted-foreground">Company reviews & salaries</p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>
            <a
              href="https://www.levels.fyi/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-muted/50 rounded-md hover-elevate"
            >
              <div className="h-6 w-6 bg-gradient-to-r from-purple-500 to-pink-500 rounded text-white flex items-center justify-center text-xs font-bold">
                L
              </div>
              <div className="flex-1">
                <p className="font-medium">Levels.fyi</p>
                <p className="text-sm text-muted-foreground">Tech salary data</p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>
          </div>
        </CardContent>
      </Card>

      {/* Resume Preview Dialog */}
      <ResumePreviewDialog
        open={previewDialogOpen}
        onOpenChange={setPreviewDialogOpen}
        extractedData={pendingExtractedData}
        resumeText={pendingResumeText}
        resumePdfUrl={pendingResumePdfUrl}
        resumePdfName={pendingResumePdfName}
        onSave={handleSavePreviewData}
        isSaving={isSavingPreview}
      />
    </div>
  );
}
