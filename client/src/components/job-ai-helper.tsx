import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Sparkles, Send, Loader2, Copy, Check, RefreshCw, Lightbulb, ChevronDown, ChevronUp } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Job } from "@shared/schema";

interface JobAIHelperProps {
  job: Job;
  trigger?: React.ReactNode;
}

const exampleQuestions = [
  "Why do you want to work for our company?",
  "Tell us about a project you're proud of.",
  "What makes you a good fit for this role?",
  "Describe your experience with [technology].",
  "Where do you see yourself in 5 years?",
];

export function JobAIHelper({ job, trigger }: JobAIHelperProps) {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [context, setContext] = useState("");
  const [showContext, setShowContext] = useState(false);
  const [response, setResponse] = useState("");
  const [copied, setCopied] = useState(false);

  const generateMutation = useMutation({
    mutationFn: async (applicationQuestion: string) => {
      const res = await apiRequest("POST", "/api/jobs/ai-helper", {
        jobId: job.id,
        question: applicationQuestion,
        context: context.trim() || undefined,
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to generate response");
      }
      return res.json();
    },
    onSuccess: (data) => {
      setResponse(data.response);
    },
    onError: (error: Error) => {
      toast({
        title: "Generation failed",
        description: error.message || "Could not generate a response. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleGenerate = () => {
    if (!question.trim()) {
      toast({
        title: "Enter a question",
        description: "Please paste or type the application question first.",
        variant: "destructive",
      });
      return;
    }
    generateMutation.mutate(question);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(response);
    setCopied(true);
    toast({
      title: "Copied!",
      description: "Response copied to clipboard. Paste it into your application.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExampleClick = (example: string) => {
    setQuestion(example);
  };

  const handleRegenerate = () => {
    generateMutation.mutate(question);
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm" data-testid="button-ask-ai">
            <Sparkles className="h-4 w-4 mr-2" />
            Ask AI
          </Button>
        )}
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-xl flex flex-col">
        <SheetHeader className="pb-4 border-b">
          <SheetTitle className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-primary" />
            </div>
            <div>
              <div>Application Helper</div>
              <div className="text-sm font-normal text-muted-foreground">
                {job.company} - {job.title}
              </div>
            </div>
          </SheetTitle>
        </SheetHeader>

        <ScrollArea className="flex-1 py-4">
          <div className="space-y-6">
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <Lightbulb className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium mb-1">How to use:</p>
                    <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                      <li>Paste the application question below</li>
                      <li>Click "Generate Response"</li>
                      <li>Copy the answer and paste it into your application</li>
                    </ol>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-3">
              <label className="text-sm font-medium">Application Question</label>
              <Textarea
                placeholder="Paste the application question here..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="min-h-[100px] text-base"
                data-testid="input-application-question"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Examples:</span>
                {exampleQuestions.slice(0, 3).map((q, i) => (
                  <Button
                    key={i}
                    variant="outline"
                    size="sm"
                    className="text-xs h-auto py-1.5"
                    onClick={() => handleExampleClick(q)}
                    data-testid={`button-example-${i}`}
                  >
                    {q}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowContext(!showContext)}
                className="w-full justify-between text-muted-foreground"
                data-testid="button-toggle-context"
              >
                <span>Add extra context (optional)</span>
                {showContext ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
              {showContext && (
                <Textarea
                  placeholder="Add any extra details you want included in your response... (e.g., specific experience, preferences, constraints)"
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  className="min-h-[80px] text-sm"
                  data-testid="input-extra-context"
                />
              )}
            </div>

            <Button
              onClick={handleGenerate}
              disabled={generateMutation.isPending || !question.trim()}
              className="w-full"
              data-testid="button-generate-response"
            >
              {generateMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Generate Response
                </>
              )}
            </Button>

            {response && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-sm font-medium">Your Response</label>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRegenerate}
                      disabled={generateMutation.isPending}
                      data-testid="button-regenerate"
                    >
                      <RefreshCw className="h-4 w-4 mr-1" />
                      Regenerate
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleCopy}
                      data-testid="button-copy-response"
                    >
                      {copied ? (
                        <>
                          <Check className="h-4 w-4 mr-1" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 mr-1" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                </div>
                <Card className="bg-muted/30">
                  <CardContent className="py-4">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed" data-testid="text-ai-response">
                      {response}
                    </p>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
