import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { MessageCircle, Send, Loader2, Sparkles, Trash2, Plus, Check, Lightbulb, X, Mic, MicOff } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useUserActivity } from "@/contexts/UserActivityContext";
import type { ChatMessage, TaskSuggestion } from "@shared/schema";

interface ContextualTip {
  message: string;
  action?: string;
  prompt?: string;
}

const contextualTips: Record<string, ContextualTip> = {
  "/research": {
    message: "Looking for jobs? I can help you find roles that match your skills!",
    action: "Ask Coach",
    prompt: "Help me find jobs that match my skills",
  },
  "/portfolio": {
    message: "Working on projects? I can help you prioritize and plan.",
    action: "Get Guidance",
    prompt: "Help me decide which portfolio project to work on next",
  },
  "/settings": {
    message: "Updating your profile? Strong skills help me give better recommendations!",
    action: "Review Skills",
    prompt: "Review my skills and suggest what else I should learn",
  },
  "/weekly": {
    message: "Planning your week? Let me help you set achievable goals.",
    action: "Plan Week",
    prompt: "Help me plan my job search activities for this week",
  },
};

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
      isFinal: boolean;
    };
    length: number;
  };
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function CoachChat() {
  const { toast } = useToast();
  const { activity, getContextSummary } = useUserActivity();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isFirstOpen, setIsFirstOpen] = useState(true);
  const [addedTasks, setAddedTasks] = useState<Set<string>>(new Set());
  const [showTip, setShowTip] = useState(true);
  const [lastTipPage, setLastTipPage] = useState("");
  const [isListening, setIsListening] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast({ 
        title: "Speech not supported", 
        description: "Your browser doesn't support speech recognition. Try Chrome or Edge.",
        variant: "destructive" 
      });
      return;
    }

    const recognition: SpeechRecognitionInstance = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalTranscript = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        }
      }
      
      if (finalTranscript) {
        setInput(prev => prev + finalTranscript);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
      if (event.error === 'not-allowed') {
        toast({ 
          title: "Microphone access denied", 
          description: "Please allow microphone access in your browser settings.",
          variant: "destructive" 
        });
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const currentTip = contextualTips[activity.currentPage];
  const hasNewTip = currentTip && activity.currentPage !== lastTipPage && showTip;

  const { data: messages = [], isLoading: messagesLoading } = useQuery<ChatMessage[]>({
    queryKey: ["/api/coach/messages"],
    enabled: isOpen,
  });

  const addTaskMutation = useMutation({
    mutationFn: async (task: TaskSuggestion) => {
      const res = await apiRequest("POST", "/api/tasks", {
        title: task.title,
        description: task.description || "",
        category: "coach",
        completed: false,
      });
      return res.json();
    },
    onSuccess: (_, task) => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setAddedTasks(prev => new Set(prev).add(task.title));
      toast({ title: "Task added!", description: task.title });
    },
  });

  const parseSuggestedTasks = (suggestedTasks: string | null): TaskSuggestion[] => {
    if (!suggestedTasks) return [];
    try {
      const parsed = JSON.parse(suggestedTasks);
      if (Array.isArray(parsed)) {
        return parsed.filter(t => t && typeof t.title === 'string');
      }
    } catch {}
    return [];
  };

  const { data: checkin } = useQuery<{ message: string; greeting: string }>({
    queryKey: ["/api/coach/checkin"],
    enabled: isOpen && isFirstOpen,
  });

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const userContext = {
        currentPage: activity.currentPage,
        pageName: activity.pageName,
        recentActions: activity.recentActions,
      };
      const res = await apiRequest("POST", "/api/coach/chat", { message, userContext });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coach/messages"] });
      setInput("");
      setLastTipPage(activity.currentPage);
      setShowTip(false);
    },
  });

  const clearMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", "/api/coach/messages");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coach/messages"] });
    },
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      setIsFirstOpen(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, []);

  const handleSend = () => {
    if (input.trim() && !chatMutation.isPending) {
      chatMutation.mutate(input.trim());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const quickPrompts = [
    "What should I focus on today?",
    "Help me write a follow-up email",
    "Tips for my upcoming interview",
    "How can I stand out to recruiters?",
  ];

  const handleTipAction = () => {
    if (currentTip?.prompt) {
      setIsOpen(true);
      chatMutation.mutate(currentTip.prompt);
    }
  };

  const dismissTip = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowTip(false);
    setLastTipPage(activity.currentPage);
  };

  return (
    <>
      {hasNewTip && !isOpen && (
        <div
          className="fixed bottom-24 right-6 max-w-xs bg-card border rounded-lg shadow-lg p-3 z-[9998] animate-in slide-in-from-right-5"
          data-testid="coach-tip-bubble"
        >
          <button
            onClick={dismissTip}
            className="absolute top-2 right-2 text-muted-foreground"
            data-testid="button-dismiss-tip"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-start gap-2 pr-4">
            <Lightbulb className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div className="space-y-2">
              <p className="text-sm">{currentTip.message}</p>
              {currentTip.action && (
                <Button size="sm" onClick={handleTipAction} data-testid="button-tip-action">
                  {currentTip.action}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        {!isOpen && (
          <SheetTrigger asChild>
            <button
              className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-xl z-[9999] bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 transition-colors"
              data-testid="button-open-coach"
              type="button"
            >
              <MessageCircle className="h-6 w-6" />
              {hasNewTip && (
                <span className="absolute -top-1 -right-1 h-4 w-4 bg-destructive rounded-full flex items-center justify-center">
                  <Lightbulb className="h-3 w-3 text-destructive-foreground" />
                </span>
              )}
            </button>
          </SheetTrigger>
        )}
      <SheetContent className="w-full sm:max-w-md flex flex-col p-0">
        <SheetHeader className="p-4 pb-2 border-b">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Your Coach
            </SheetTitle>
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => clearMutation.mutate()}
                disabled={clearMutation.isPending}
                data-testid="button-clear-chat"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          <div className="space-y-4">
            {checkin && messages.length === 0 && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="flex-1 space-y-2">
                  <div className="rounded-lg bg-muted p-3 text-sm">
                    {checkin.message}
                  </div>
                </div>
              </div>
            )}

            {messages.map((msg) => {
              const suggestedTasks = msg.role === "assistant" ? parseSuggestedTasks(msg.suggestedTasks) : [];
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
                >
                  {msg.role === "assistant" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Sparkles className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`flex-1 max-w-[80%] ${msg.role === "user" ? "ml-auto" : ""}`}
                  >
                    <div
                      className={`rounded-lg p-3 text-sm ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                      data-testid={`text-message-${msg.id}`}
                    >
                      {msg.content}
                    </div>
                    {suggestedTasks.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {suggestedTasks.map((task, idx) => {
                          const isAdded = addedTasks.has(task.title);
                          return (
                            <Button
                              key={idx}
                              variant="outline"
                              size="sm"
                              className="w-full justify-start gap-2 text-left"
                              onClick={() => addTaskMutation.mutate(task)}
                              disabled={isAdded || addTaskMutation.isPending}
                              data-testid={`button-add-task-${idx}`}
                            >
                              {isAdded ? (
                                <Check className="h-4 w-4 text-green-600" />
                              ) : (
                                <Plus className="h-4 w-4" />
                              )}
                              <span className="truncate">{task.title}</span>
                            </Button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {chatMutation.isPending && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Thinking...
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {messages.length === 0 && !messagesLoading && (
          <div className="px-4 pb-2">
            <p className="text-xs text-muted-foreground mb-2">Quick prompts:</p>
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((prompt) => (
                <Button
                  key={prompt}
                  variant="outline"
                  size="sm"
                  onClick={() => chatMutation.mutate(prompt)}
                  disabled={chatMutation.isPending}
                  data-testid={`button-prompt-${prompt.slice(0, 10)}`}
                >
                  {prompt}
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="p-4 border-t">
          <div className="flex gap-2">
            <Input
              placeholder={isListening ? "Listening..." : "Ask your coach anything..."}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={chatMutation.isPending}
              className={isListening ? "border-primary ring-2 ring-primary/20" : ""}
              data-testid="input-chat-message"
            />
            <Button
              variant={isListening ? "default" : "outline"}
              size="icon"
              onClick={toggleListening}
              disabled={chatMutation.isPending}
              className={isListening ? "bg-red-500 hover:bg-red-600 text-white" : ""}
              data-testid="button-voice-input"
            >
              {isListening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </Button>
            <Button
              onClick={handleSend}
              disabled={!input.trim() || chatMutation.isPending}
              data-testid="button-send-message"
            >
              {chatMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
    </>
  );
}
