import { useQuery, useMutation } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { 
  RefreshCw, 
  Users, 
  Copy, 
  Check,
  ChevronRight,
  ChevronDown,
  X,
  Inbox,
  MessageCircle,
  Building2,
  Calendar,
  Loader2,
  Plus,
  Send,
  Trash2,
  RotateCcw,
  Eye,
  EyeOff,
} from "lucide-react";
import { SiLinkedin } from "react-icons/si";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

interface NetworkingSuggestion {
  id: number;
  category: string;
  name: string;
  title: string;
  company: string;
  specialty: string;
  profileUrl: string;
  message: string;
  whyReachOut: string;
  platform?: string | null;
  eventDate?: string | null;
  eventLocation?: string | null;
  joinUrl?: string | null;
  contactRole?: string | null;
  status: string;
  notFoundReason?: string | null;
  createdAt: string;
  contactedAt?: string | null;
}

function formatDateLabel(dateString: string): string {
  const date = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  const dateEST = date.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const todayEST = today.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const yesterdayEST = yesterday.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  
  if (dateEST === todayEST) return "Today";
  if (dateEST === yesterdayEST) return "Yesterday";
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" });
}

function groupByDate(items: NetworkingSuggestion[]): { date: string; label: string; items: NetworkingSuggestion[] }[] {
  const groups: Record<string, NetworkingSuggestion[]> = {};
  
  items.forEach((item) => {
    // Use contactedAt if available, fall back to createdAt
    const dateValue = item.contactedAt || item.createdAt;
    if (!dateValue) return;
    const dateKey = new Date(dateValue).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    if (!groups[dateKey]) groups[dateKey] = [];
    groups[dateKey].push(item);
  });
  
  return Object.entries(groups)
    .sort(([a], [b]) => b.localeCompare(a)) // Most recent first
    .map(([date, items]) => ({
      date,
      label: formatDateLabel(items[0].contactedAt || items[0].createdAt),
      items,
    }));
}

interface RecruiterConnection {
  id: number;
  recruiterName: string | null;
  title: string | null;
  company: string | null;
  linkedinUrl: string;
  linkedinHandle: string | null;
  context: string | null;
  generatedMessage: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
}

interface ConversationResponse {
  id: number;
  personName: string | null;
  company: string | null;
  conversationContext: string;
  suggestedResponse: string;
  responseType: string | null;
  createdAt: string;
}

const categoryConfig = {
  recruiter: {
    label: "Recruiters",
    icon: Users,
  },
  community: {
    label: "Communities",
    icon: MessageCircle,
  },
  company: {
    label: "Companies",
    icon: Building2,
  },
  meetup: {
    label: "Meetups",
    icon: Calendar,
  },
};

export default function Outreach() {
  useDocumentTitle("Recruiter Outreach");
  const { toast } = useToast();
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [mainTab, setMainTab] = useState("find");
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    recruiter: true,
    community: false,
    company: false,
    meetup: false,
  });
  const [conversationText, setConversationText] = useState("");
  const [personName, setPersonName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);

  const { data: suggestions = [], isLoading: suggestionsLoading } = useQuery<NetworkingSuggestion[]>({
    queryKey: ["/api/recruiter-suggestions"],
  });

  const { data: conversationResponses = [], isLoading: responsesLoading } = useQuery<ConversationResponse[]>({
    queryKey: ["/api/conversation-responses"],
  });

  const generateMutation = useMutation({
    mutationFn: async (category?: string) => {
      return apiRequest("POST", "/api/recruiter-suggestions/generate", { category });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recruiter-suggestions"] });
      toast({ title: "New suggestions ready!" });
    },
    onError: () => {
      toast({ title: "Failed to generate suggestions", variant: "destructive" });
    },
  });

  const markContactedMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("PATCH", `/api/recruiter-suggestions/${id}`, { status: "contacted" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recruiter-suggestions"] });
      toast({ title: "Marked as done!" });
    },
  });

  const markNotFoundMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      return apiRequest("PATCH", `/api/recruiter-suggestions/${id}`, { 
        status: "not_found",
        notFoundReason: reason
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recruiter-suggestions"] });
      toast({ title: "Marked as not found" });
    },
  });

  const generateReplyMutation = useMutation({
    mutationFn: async (data: { conversationContext: string; personName?: string; company?: string }) => {
      const res = await apiRequest("POST", "/api/conversation-responses/generate", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversation-responses"] });
      setConversationText("");
      setPersonName("");
      setCompanyName("");
      toast({ title: "Reply generated!" });
    },
    onError: () => {
      toast({ title: "Failed to generate reply", variant: "destructive" });
    },
  });

  const deleteResponseMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/conversation-responses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversation-responses"] });
    },
  });

  const copyMessage = (id: number, message: string) => {
    navigator.clipboard.writeText(message);
    setCopiedId(id);
    toast({ title: "Message copied!" });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getSuggestionsByCategory = (category: string) => {
    return suggestions.filter(s => (s.category || "recruiter") === category);
  };

  const getPendingSuggestions = (category: string) => {
    return getSuggestionsByCategory(category).filter(s => s.status === "pending");
  };

  const getCompletedSuggestions = (category: string) => {
    return getSuggestionsByCategory(category).filter(s => s.status !== "pending");
  };

  const isValidLinkedInUrl = (url: string) => {
    return url.includes("linkedin.com") || url.includes("linkedin.");
  };

  const toggleCategory = (category: string) => {
    setOpenCategories(prev => ({ ...prev, [category]: !prev[category] }));
  };

  const renderSuggestionCard = (suggestion: NetworkingSuggestion) => {
    return (
      <Card key={suggestion.id} data-testid={`suggestion-${suggestion.id}`}>
        <CardContent className="p-4 space-y-3">
          <div>
            <h3 className="font-semibold">{suggestion.name}</h3>
            <p className="text-sm text-muted-foreground">
              {suggestion.title} at {suggestion.company}
            </p>
          </div>

          <div className="p-3 rounded-md bg-muted/50 text-sm italic">
            "{suggestion.message}"
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => copyMessage(suggestion.id, suggestion.message)}
              data-testid={`button-copy-${suggestion.id}`}
            >
              {copiedId === suggestion.id ? (
                <Check className="h-3 w-3 mr-1" />
              ) : (
                <Copy className="h-3 w-3 mr-1" />
              )}
              Copy Message
            </Button>
            <Button
              variant="outline"
              size="sm"
              asChild
              data-testid={`button-linkedin-${suggestion.id}`}
            >
              <a href={suggestion.profileUrl} target="_blank" rel="noopener noreferrer">
                <SiLinkedin className="h-3 w-3 mr-1" />
                Find on LinkedIn
              </a>
            </Button>
            <Button
              size="sm"
              onClick={() => markContactedMutation.mutate(suggestion.id)}
              disabled={markContactedMutation.isPending}
              data-testid={`button-done-${suggestion.id}`}
            >
              <Check className="h-3 w-3 mr-1" />
              Mark Done
            </Button>
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid={`button-notfound-${suggestion.id}`}
                >
                  <X className="h-3 w-3 mr-1" />
                  Not Found
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Why couldn't you find them?</DialogTitle>
                  <DialogDescription>
                    Select the reason so we can improve future suggestions
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-2 pt-4">
                  {[
                    { value: "name_too_common", label: "Name too common" },
                    { value: "wrong_company", label: "Not at this company" },
                    { value: "profile_private", label: "Profile is private" },
                    { value: "person_left_company", label: "Person left company" },
                    { value: "other", label: "Other reason" },
                  ].map((reason) => (
                    <Button
                      key={reason.value}
                      variant="outline"
                      className="w-full justify-start"
                      onClick={() => markNotFoundMutation.mutate({ id: suggestion.id, reason: reason.value })}
                      data-testid={`button-reason-${reason.value}`}
                    >
                      {reason.label}
                    </Button>
                  ))}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderFindConnections = () => {
    if (suggestionsLoading) {
      return (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      );
    }

    const categories = ["recruiter", "community", "company", "meetup"];
    const hasAnySuggestions = categories.some(cat => getPendingSuggestions(cat).length > 0);
    const totalCompleted = categories.reduce((sum, cat) => sum + getCompletedSuggestions(cat).length, 0);

    if (!hasAnySuggestions && totalCompleted === 0) {
      return (
        <Card>
          <CardContent className="p-8 text-center">
            <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No connections yet</h3>
            <p className="text-muted-foreground mb-4">Generate suggestions to start networking</p>
            <Button
              onClick={() => generateMutation.mutate("all")}
              disabled={generateMutation.isPending}
              data-testid="button-generate-first"
            >
              {generateMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Generate Suggestions
            </Button>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="space-y-4">
        <div className="space-y-3">
          {categories.map((category) => {
            const pending = getPendingSuggestions(category);
            if (pending.length === 0) return null;
            
            const config = categoryConfig[category as keyof typeof categoryConfig];
            const Icon = config.icon;
            const isOpen = openCategories[category];

            return (
              <Collapsible key={category} open={isOpen} onOpenChange={() => toggleCategory(category)}>
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-start gap-2 h-auto py-3"
                    data-testid={`collapse-${category}`}
                  >
                    <ChevronRight className={`h-4 w-4 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                    <Icon className="h-4 w-4" />
                    <span className="font-medium">{config.label}</span>
                    <Badge variant="secondary" className="ml-auto">
                      {pending.length}
                    </Badge>
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-3 pl-6 pt-2">
                  {pending.map((s) => renderSuggestionCard(s))}
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </div>

        {totalCompleted > 0 && (
          <div className="pt-4 border-t">
            <Button
              variant="ghost"
              className="w-full justify-start gap-2"
              onClick={() => setShowCompleted(!showCompleted)}
              data-testid="button-toggle-completed"
            >
              {showCompleted ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              {showCompleted ? "Hide" : "Show"} Completed ({totalCompleted})
            </Button>

            {showCompleted && (
              <div className="space-y-4 mt-3">
                {(() => {
                  const allCompleted = suggestions.filter(s => s.status !== "pending");
                  const groupedByDate = groupByDate(allCompleted);
                  
                  return groupedByDate.map((group) => (
                    <div key={group.date} className="space-y-2">
                      <div className="flex items-center gap-2 pl-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <p className="text-sm font-medium text-muted-foreground">{group.label}</p>
                        <Badge variant="secondary" className="text-xs">{group.items.length}</Badge>
                      </div>
                      {group.items.map((s) => {
                        const config = categoryConfig[s.category as keyof typeof categoryConfig];
                        const Icon = config?.icon || Users;
                        return (
                          <Card key={s.id} className="opacity-60" data-testid={`completed-${s.id}`}>
                            <CardContent className="p-3">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <Icon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                  <div>
                                    <p className="font-medium text-sm">{s.name}</p>
                                    <p className="text-xs text-muted-foreground">{s.title} at {s.company}</p>
                                  </div>
                                </div>
                                <Badge variant={s.status === "contacted" ? "default" : "secondary"} className="text-xs">
                                  {s.status === "contacted" ? "Done" : s.status === "not_found" ? "Not Found" : s.status}
                                </Badge>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  ));
                })()}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderReplyHelper = () => {
    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="p-4 space-y-4">
            <p className="text-sm text-muted-foreground">
              Paste a LinkedIn conversation and get a suggested reply
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Person's name (optional)"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                data-testid="input-person-name"
              />
              <Input
                placeholder="Company (optional)"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                data-testid="input-company-name"
              />
            </div>
            <Textarea
              placeholder="Paste the conversation here..."
              value={conversationText}
              onChange={(e) => setConversationText(e.target.value)}
              className="min-h-[120px]"
              data-testid="input-conversation"
            />
            <Button
              onClick={() => generateReplyMutation.mutate({
                conversationContext: conversationText,
                personName: personName || undefined,
                company: companyName || undefined,
              })}
              disabled={!conversationText.trim() || generateReplyMutation.isPending}
              className="w-full"
              data-testid="button-generate-reply"
            >
              {generateReplyMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Generate Reply
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {responsesLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : conversationResponses.length > 0 && (
          <div className="space-y-3">
            <h3 className="font-medium text-sm text-muted-foreground">Recent Replies</h3>
            {conversationResponses.slice(0, 5).map((response) => (
              <Card key={response.id} data-testid={`response-${response.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="text-sm text-muted-foreground">
                      {response.personName && `To: ${response.personName}`}
                      {response.company && ` at ${response.company}`}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => copyMessage(response.id + 20000, response.suggestedResponse)}
                        data-testid={`button-copy-response-${response.id}`}
                      >
                        {copiedId === response.id + 20000 ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteResponseMutation.mutate(response.id)}
                        data-testid={`button-delete-response-${response.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="p-3 rounded-md bg-muted/50 text-sm">
                    {response.suggestedResponse}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6" />
          <h1 className="text-2xl font-bold" data-testid="text-page-title">
            Networking & Outreach
          </h1>
        </div>
        {mainTab === "find" && (
          <Button
            variant="outline"
            onClick={() => generateMutation.mutate("all")}
            disabled={generateMutation.isPending}
            data-testid="button-refresh"
          >
            {generateMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RotateCcw className="h-4 w-4 mr-2" />
            )}
            Refresh
          </Button>
        )}
      </div>

      <Tabs value={mainTab} onValueChange={setMainTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2" data-testid="tabs-main">
          <TabsTrigger value="find" data-testid="tab-find">
            Find Connections
          </TabsTrigger>
          <TabsTrigger value="reply" data-testid="tab-reply">
            Reply Helper
          </TabsTrigger>
        </TabsList>

        <TabsContent value="find" className="mt-4">
          <p className="text-muted-foreground mb-4">
            Connect with recruiters, peers, and mentors. Curated contacts are currently available for the Charlotte, NC area; everyone can use the AI suggestions.
          </p>
          {renderFindConnections()}
        </TabsContent>

        <TabsContent value="reply" className="mt-4">
          {renderReplyHelper()}
        </TabsContent>
      </Tabs>
    </div>
  );
}
