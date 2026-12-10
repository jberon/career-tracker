import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Link,
  Loader2,
  Copy,
  Check,
  Sparkles,
  Building,
  MapPin,
  Briefcase,
  Save,
  Trash2,
  Clock,
  Download,
} from "lucide-react";
import { Document, Paragraph, TextRun, Packer } from "docx";
import { saveAs } from "file-saver";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { SavedCoverLetter } from "@shared/schema";

interface GenerateResult {
  coverLetter: string;
  requiredSkills: string[];
  notes: string;
  hiringManagerMessage: string;
  jobDetails: {
    company: string;
    title: string;
    location: string;
    locationType: string;
  };
}

async function downloadCoverLetterAsDocx(coverLetter: string, company: string, title: string) {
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

export default function CoverLetterPage() {
  useDocumentTitle("Cover Letter");
  const { toast } = useToast();
  const [jobUrl, setJobUrl] = useState("");
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedSavedId, setCopiedSavedId] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);

  const { data: savedLetters = [], isError: savedLettersError } = useQuery<SavedCoverLetter[]>({
    queryKey: ["/api/saved-cover-letters"],
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!result) return;
      return apiRequest("POST", "/api/saved-cover-letters", {
        company: result.jobDetails.company,
        title: result.jobDetails.title,
        jobUrl: jobUrl,
        coverLetter: result.coverLetter,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/saved-cover-letters"] });
      setSaved(true);
      toast({
        title: "Saved!",
        description: "Cover letter saved to your history.",
      });
    },
    onError: () => {
      toast({
        title: "Save Failed",
        description: "Could not save the cover letter.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/saved-cover-letters/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/saved-cover-letters"] });
      toast({
        title: "Deleted",
        description: "Cover letter removed from history.",
      });
    },
  });

  const generateMutation = useMutation({
    mutationFn: async (url: string) => {
      // First, try to parse job details from the URL (this fetches the actual page)
      let jobDetails = {
        company: "Company from Job Board",
        title: "Software Engineer",
        location: "Unknown",
        locationType: "unknown",
      };
      let jobDescription = "";
      
      try {
        const parseRes = await apiRequest("POST", "/api/parse-job-url", { jobUrl: url });
        const parsed = await parseRes.json();
        if (parsed && !parsed.error) {
          jobDetails = {
            company: parsed.company || "Company from Job Board",
            title: parsed.title || "Software Engineer",
            location: parsed.location || "Unknown",
            locationType: parsed.locationType || "unknown",
          };
          // Collect the full job description for cover letter generation
          jobDescription = parsed.jobDescription || "";
          if (parsed.keyResponsibilities?.length) {
            jobDescription += "\n\nKey Responsibilities:\n" + parsed.keyResponsibilities.join("\n");
          }
          if (parsed.requiredSkills?.length) {
            jobDescription += "\n\nRequired Skills:\n" + parsed.requiredSkills.join(", ");
          }
        }
      } catch {
        // Continue with defaults if parsing fails
      }
      
      // Generate cover letter content with full job details
      const generateRes = await apiRequest("POST", "/api/generate", { 
        jobUrl: url,
        company: jobDetails.company,
        title: jobDetails.title,
        jobDescription: jobDescription,
      });
      const generated = await generateRes.json();
      
      return {
        ...generated,
        jobDetails,
      };
    },
    onSuccess: (data) => {
      setResult(data);
      setSaved(false);
      toast({
        title: "Cover Letter Ready!",
        description: "Your personalized cover letter has been generated.",
      });
    },
    onError: () => {
      toast({
        title: "Generation Failed",
        description: "Could not generate the cover letter. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (savedLettersError) {
    return (
      <div className="p-6 max-w-4xl mx-auto" data-testid="error-cover-letter">
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground mb-4">Something went wrong loading saved cover letters.</p>
            <button onClick={() => window.location.reload()} className="text-primary underline" data-testid="button-retry">Try Again</button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleGenerate = () => {
    if (!jobUrl.trim()) {
      toast({
        title: "URL Required",
        description: "Please paste a job posting URL first.",
        variant: "destructive",
      });
      return;
    }
    generateMutation.mutate(jobUrl);
  };

  const handleCopy = async () => {
    if (!result?.coverLetter) return;
    try {
      await navigator.clipboard.writeText(result.coverLetter);
      setCopied(true);
      toast({
        title: "Copied!",
        description: "Cover letter copied to clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Copy Failed",
        description: "Please select and copy the text manually.",
        variant: "destructive",
      });
    }
  };

  const handleCopySaved = async (letter: SavedCoverLetter) => {
    try {
      await navigator.clipboard.writeText(letter.coverLetter);
      setCopiedSavedId(letter.id);
      toast({
        title: "Copied!",
        description: "Cover letter copied to clipboard.",
      });
      setTimeout(() => setCopiedSavedId(null), 2000);
    } catch {
      toast({
        title: "Copy Failed",
        description: "Please select and copy the text manually.",
        variant: "destructive",
      });
    }
  };

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <div className="flex justify-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <FileText className="h-8 w-8 text-primary" />
          </div>
        </div>
        <h1 className="text-2xl font-bold" data-testid="text-page-title">
          Cover Letter Generator
        </h1>
        <p className="text-muted-foreground">
          Paste a job link and get a personalized cover letter in seconds
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
              1
            </span>
            Paste the job posting URL
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Link className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Paste job URL from LinkedIn, Indeed, etc."
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                className="pl-10"
                data-testid="input-job-url"
              />
            </div>
            <Button
              onClick={handleGenerate}
              disabled={generateMutation.isPending || !jobUrl.trim()}
              className="w-full sm:w-auto"
              data-testid="button-generate"
            >
              {generateMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              Generate
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Works with LinkedIn, Indeed, company career pages, and more
          </p>
        </CardContent>
      </Card>

      {generateMutation.isPending && (
        <Card>
          <CardContent className="py-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
            <p className="mt-4 text-muted-foreground">
              Writing your cover letter...
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              This usually takes 10-15 seconds
            </p>
          </CardContent>
        </Card>
      )}

      {result && !generateMutation.isPending && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                  2
                </span>
                Job Details
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3">
                <Badge variant="secondary" className="gap-1">
                  <Building className="h-3 w-3" />
                  {result.jobDetails.company}
                </Badge>
                <Badge variant="secondary" className="gap-1">
                  <Briefcase className="h-3 w-3" />
                  {result.jobDetails.title}
                </Badge>
                <Badge variant="secondary" className="gap-1">
                  <MapPin className="h-3 w-3" />
                  {result.jobDetails.location}
                </Badge>
                <Badge variant="outline">
                  {result.jobDetails.locationType}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <CardTitle className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                    3
                  </span>
                  Your Cover Letter
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    onClick={() => saveMutation.mutate()}
                    variant={saved ? "default" : "outline"}
                    disabled={saveMutation.isPending || saved}
                    data-testid="button-save"
                  >
                    {saved ? (
                      <>
                        <Check className="h-4 w-4 mr-2" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        Save
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={handleCopy}
                    variant={copied ? "default" : "outline"}
                    data-testid="button-copy"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4 mr-2" />
                        Copied!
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
            </CardHeader>
            <CardContent>
              <Textarea
                value={result.coverLetter}
                readOnly
                className="min-h-[400px] font-mono text-sm resize-none"
                data-testid="textarea-cover-letter"
              />
              <p className="text-xs text-muted-foreground mt-3">
                Review the letter and make any personal touches before sending
              </p>
            </CardContent>
          </Card>


          <div className="text-center p-4 rounded-md bg-green-500/10 border border-green-500/20">
            <p className="text-sm font-medium text-green-700 dark:text-green-400">
              You're doing great! Each application brings you closer to your goal.
            </p>
          </div>
        </>
      )}

      {savedLetters.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-muted-foreground" />
              Saved Cover Letters
              <Badge variant="secondary">{savedLetters.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {savedLetters.map((letter) => (
                <div
                  key={letter.id}
                  className="p-4 rounded-md border bg-muted/30 space-y-3"
                  data-testid={`saved-letter-${letter.id}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="gap-1">
                        <Building className="h-3 w-3" />
                        {letter.company}
                      </Badge>
                      <Badge variant="outline" className="gap-1">
                        <Briefcase className="h-3 w-3" />
                        {letter.title}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground whitespace-nowrap">
                      Saved {formatDate(letter.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        downloadCoverLetterAsDocx(letter.coverLetter, letter.company, letter.title);
                        toast({ title: "Cover letter downloaded!" });
                      }}
                      data-testid={`button-download-saved-${letter.id}`}
                    >
                      <Download className="h-3 w-3 mr-1" />
                      Download
                    </Button>
                    <Button
                      variant={copiedSavedId === letter.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleCopySaved(letter)}
                      data-testid={`button-copy-saved-${letter.id}`}
                    >
                      {copiedSavedId === letter.id ? (
                        <>
                          <Check className="h-3 w-3 mr-1" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 mr-1" />
                          Copy
                        </>
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteMutation.mutate(letter.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-saved-${letter.id}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <details className="group">
                    <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
                      Show full letter
                    </summary>
                    <Textarea
                      value={letter.coverLetter}
                      readOnly
                      className="mt-2 min-h-[200px] font-mono text-xs resize-none"
                    />
                  </details>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
