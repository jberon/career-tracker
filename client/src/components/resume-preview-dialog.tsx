import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import {
  GraduationCap,
  Code,
  Briefcase,
  Save,
  X,
  Plus,
  Trash2,
  Loader2,
  History,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Education, ProgrammingLanguage, WorkExperience } from "@shared/schema";

interface ResumePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  extractedData: {
    education?: Education[];
    programmingLanguages?: ProgrammingLanguage[];
    workExperience?: WorkExperience[];
  } | null;
  resumeText: string;
  resumePdfUrl?: string | null;
  resumePdfName?: string | null;
  onSave: (data: {
    education: Education[];
    programmingLanguages: ProgrammingLanguage[];
    workExperience: WorkExperience[];
    saveToHistory: boolean;
    historyLabel?: string;
  }) => void;
  isSaving?: boolean;
}

export function ResumePreviewDialog({
  open,
  onOpenChange,
  extractedData,
  resumeText,
  resumePdfUrl,
  resumePdfName,
  onSave,
  isSaving = false,
}: ResumePreviewDialogProps) {
  const { toast } = useToast();
  
  const [education, setEducation] = useState<Education[]>(extractedData?.education || []);
  const [programmingLanguages, setProgrammingLanguages] = useState<ProgrammingLanguage[]>(
    extractedData?.programmingLanguages || []
  );
  const [workExperience, setWorkExperience] = useState<WorkExperience[]>(
    extractedData?.workExperience || []
  );
  const [saveToHistory, setSaveToHistory] = useState(true);
  const [historyLabel, setHistoryLabel] = useState("");

  // Reset local state when extractedData changes or dialog opens with new data
  useEffect(() => {
    if (open && extractedData) {
      setEducation(extractedData.education || []);
      setProgrammingLanguages(extractedData.programmingLanguages || []);
      setWorkExperience(extractedData.workExperience || []);
      setSaveToHistory(true);
      setHistoryLabel("");
    }
  }, [open, extractedData]);

  const [newLangName, setNewLangName] = useState("");
  const [newLangProficiency, setNewLangProficiency] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [newLangContext, setNewLangContext] = useState("");

  const handleAddLanguage = () => {
    if (!newLangName.trim()) return;
    setProgrammingLanguages([
      ...programmingLanguages,
      {
        name: newLangName.trim(),
        proficiency: newLangProficiency,
        context: newLangContext.trim() || undefined,
      },
    ]);
    setNewLangName("");
    setNewLangContext("");
  };

  const handleRemoveLanguage = (index: number) => {
    setProgrammingLanguages(programmingLanguages.filter((_, i) => i !== index));
  };

  const handleRemoveEducation = (index: number) => {
    setEducation(education.filter((_, i) => i !== index));
  };

  const handleRemoveWorkExperience = (index: number) => {
    setWorkExperience(workExperience.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    onSave({
      education,
      programmingLanguages,
      workExperience,
      saveToHistory,
      historyLabel: historyLabel.trim() || undefined,
    });
  };

  const proficiencyColors = {
    beginner: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
    intermediate: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
    advanced: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Code className="h-5 w-5" />
            Review Extracted Resume Data
          </DialogTitle>
          <DialogDescription>
            Review and edit the information extracted from your resume before saving.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 pr-4">
          <div className="space-y-6 py-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Education ({education.length})</h3>
              </div>
              {education.length === 0 ? (
                <p className="text-sm text-muted-foreground">No education records extracted</p>
              ) : (
                <div className="space-y-2">
                  {education.map((edu, index) => (
                    <div
                      key={index}
                      className="flex items-start justify-between gap-2 p-3 rounded-md bg-muted/50"
                    >
                      <div className="flex-1">
                        <div className="font-medium">{edu.degree} in {edu.field}</div>
                        <div className="text-sm text-muted-foreground">{edu.institution}</div>
                        {edu.relevantCoursework && edu.relevantCoursework.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {edu.relevantCoursework.map((course, i) => (
                              <Badge key={i} variant="secondary" className="text-xs">
                                {course}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveEducation(index)}
                        data-testid={`button-remove-education-${index}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Code className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Programming Languages ({programmingLanguages.length})</h3>
              </div>
              {programmingLanguages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No programming languages extracted</p>
              ) : (
                <div className="space-y-2">
                  {programmingLanguages.map((lang, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <span className="font-medium">{lang.name}</span>
                        <Badge className={proficiencyColors[lang.proficiency]}>
                          {lang.proficiency}
                        </Badge>
                        {lang.context && (
                          <span className="text-sm text-muted-foreground truncate">
                            {lang.context}
                          </span>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveLanguage(index)}
                        data-testid={`button-remove-language-${index}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2 items-end mt-3">
                <div className="flex-1">
                  <Label htmlFor="new-lang-name" className="text-xs">Language</Label>
                  <Input
                    id="new-lang-name"
                    placeholder="e.g., Python"
                    value={newLangName}
                    onChange={(e) => setNewLangName(e.target.value)}
                    data-testid="input-new-language-name"
                  />
                </div>
                <div className="w-32">
                  <Label htmlFor="new-lang-proficiency" className="text-xs">Level</Label>
                  <Select value={newLangProficiency} onValueChange={(v) => setNewLangProficiency(v as any)}>
                    <SelectTrigger id="new-lang-proficiency" data-testid="select-new-language-proficiency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <Label htmlFor="new-lang-context" className="text-xs">Context</Label>
                  <Input
                    id="new-lang-context"
                    placeholder="e.g., FastAPI, Flask"
                    value={newLangContext}
                    onChange={(e) => setNewLangContext(e.target.value)}
                    data-testid="input-new-language-context"
                  />
                </div>
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={handleAddLanguage}
                  disabled={!newLangName.trim()}
                  data-testid="button-add-language"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Work Experience ({workExperience.length})</h3>
              </div>
              {workExperience.length === 0 ? (
                <p className="text-sm text-muted-foreground">No work experience extracted</p>
              ) : (
                <div className="space-y-2">
                  {workExperience.map((exp, index) => (
                    <div
                      key={index}
                      className="flex items-start justify-between gap-2 p-3 rounded-md bg-muted/50"
                    >
                      <div className="flex-1">
                        <div className="font-medium">{exp.title}</div>
                        <div className="text-sm text-muted-foreground">
                          {exp.company} | {exp.startDate} - {exp.endDate}
                        </div>
                        {exp.description && (
                          <p className="text-sm mt-1">{exp.description}</p>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveWorkExperience(index)}
                        data-testid={`button-remove-experience-${index}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Save Options</h3>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="save-to-history"
                  checked={saveToHistory}
                  onChange={(e) => setSaveToHistory(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300"
                  data-testid="checkbox-save-to-history"
                />
                <Label htmlFor="save-to-history" className="text-sm">
                  Save this version to resume history
                </Label>
              </div>
              {saveToHistory && (
                <div>
                  <Label htmlFor="history-label" className="text-xs text-muted-foreground">
                    Label (optional)
                  </Label>
                  <Input
                    id="history-label"
                    placeholder="e.g., Technical Resume, General Resume"
                    value={historyLabel}
                    onChange={(e) => setHistoryLabel(e.target.value)}
                    data-testid="input-history-label"
                  />
                </div>
              )}
            </div>
          </div>
        </ScrollArea>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-preview">
            <X className="h-4 w-4 mr-2" />
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} data-testid="button-save-extracted-data">
            {isSaving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save to Profile
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}