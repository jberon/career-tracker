import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Lightbulb, 
  Calendar, 
  TrendingUp, 
  Users, 
  Target,
  Clock,
  Sparkles,
  Building2,
  BriefcaseBusiness,
  ArrowRight,
  CheckCircle2,
  Plus,
  Check,
  X,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Settings, DailyTask } from "@shared/schema";

interface MonthlyTips {
  month: string;
  overview: string;
  whyNow: string[];
  actionItems: { title: string; description: string; priority: "high" | "medium" | "low" }[];
  industryInsights: { industry: string; trend: string; action: string }[];
  networkingTips: string[];
  commonMistakes: string[];
}

const MONTHLY_TIPS: Record<string, MonthlyTips> = {
  "January": {
    month: "January",
    overview: "January is one of the BEST months for job hunting. New year, new budgets, new opportunities!",
    whyNow: [
      "Companies get fresh hiring budgets for Q1",
      "Teams are planning growth and need to staff up fast",
      "Less competition - many wait until 'after the holidays'",
      "Hiring managers are refreshed and motivated",
      "New projects kick off requiring new talent",
    ],
    actionItems: [
      { title: "Apply within 48 hours of posting", description: "Be among the first applicants for new Q1 roles", priority: "high" },
      { title: "Update your LinkedIn headline", description: "Add 'Open to Work' and refresh your summary", priority: "high" },
      { title: "Set up job alerts for target companies", description: "Don't miss new postings from your dream companies", priority: "medium" },
      { title: "Reach out to 3 new connections weekly", description: "January networking has higher response rates", priority: "medium" },
      { title: "Polish your portfolio projects", description: "Hiring managers are actively reviewing candidates", priority: "low" },
    ],
    industryInsights: [
      { industry: "FinTech", trend: "Banks & financial services ramping up digital transformation teams", action: "Highlight any finance or data handling experience" },
      { industry: "Healthcare Tech", trend: "Continued investment in patient portals and telehealth", action: "Emphasize security awareness and user-focused design" },
      { industry: "Enterprise SaaS", trend: "Q1 hiring surge for sales engineering and customer-facing roles", action: "Show experience with APIs and integrations" },
    ],
    networkingTips: [
      "Send 'Happy New Year' messages to reconnect with old contacts",
      "Join January tech meetups - attendance is usually strong",
      "Comment on posts from hiring managers at target companies",
      "Ask for informational interviews - people are more receptive now",
    ],
    commonMistakes: [
      "Waiting until 'things settle down' in February",
      "Not customizing applications for each role",
      "Ignoring smaller companies with Q1 funding",
      "Forgetting to follow up after applying",
    ],
  },
  "February": {
    month: "February",
    overview: "February maintains Q1 momentum. Hiring managers are in full swing with budgets approved.",
    whyNow: [
      "Q1 hiring continues at full speed",
      "Companies that delayed in January are now posting",
      "Fewer candidates competing than peak March",
      "Valentine's Day week often has lighter competition",
      "Fiscal year companies have settled their budgets",
    ],
    actionItems: [
      { title: "Follow up on January applications", description: "2-3 weeks is a good time to check in professionally", priority: "high" },
      { title: "Target companies announcing growth", description: "Look for funding news and expansion announcements", priority: "high" },
      { title: "Practice technical interviews", description: "Peak interview season is approaching", priority: "medium" },
      { title: "Request LinkedIn recommendations", description: "Fresh endorsements boost your credibility", priority: "medium" },
      { title: "Attend virtual career fairs", description: "Many companies host Q1 recruiting events", priority: "low" },
    ],
    industryInsights: [
      { industry: "Startups", trend: "Series A/B companies from Q4 are now hiring aggressively", action: "Research recent funding announcements in your area" },
      { industry: "Consulting", trend: "Project staffing picks up for spring initiatives", action: "Highlight adaptability and client-facing skills" },
      { industry: "E-commerce", trend: "Post-holiday analysis driving data team expansion", action: "Show analytics or data visualization experience" },
    ],
    networkingTips: [
      "Attend local or virtual meetups in your field",
      "Engage with content from recruiters at target companies",
      "Offer to help others in your network - it builds goodwill",
      "Set up 2-3 coffee chats per week with industry contacts",
    ],
    commonMistakes: [
      "Assuming January applications are dead - keep following up",
      "Spreading yourself too thin across too many applications",
      "Not preparing for rapid interview scheduling",
      "Neglecting your online presence updates",
    ],
  },
  "March": {
    month: "March",
    overview: "March is peak hiring season! Companies push hard to fill roles before Q2 begins.",
    whyNow: [
      "End of Q1 creates urgency to fill open positions",
      "Annual performance reviews often create new roles",
      "University recruiting season brings energy to hiring teams",
      "Companies want new hires onboarded before summer",
      "Budget 'use it or lose it' pressure kicks in",
    ],
    actionItems: [
      { title: "Apply to 5+ jobs daily this month", description: "Volume matters during peak season", priority: "high" },
      { title: "Be ready for quick interview turnarounds", description: "Companies move fast in March", priority: "high" },
      { title: "Research salary ranges now", description: "Prepare for negotiation discussions", priority: "medium" },
      { title: "Clean up any incomplete applications", description: "Follow up on everything in your pipeline", priority: "medium" },
      { title: "Prepare references list", description: "Have 3-5 contacts ready to speak on your behalf", priority: "low" },
    ],
    industryInsights: [
      { industry: "Banking", trend: "Large banks often expand tech hiring early in the year", action: "Apply to multiple teams at large employers" },
      { industry: "Tech Companies", trend: "Red Ventures and other local tech firms fill Q2 headcount", action: "Leverage local connections for referrals" },
      { industry: "Remote-First", trend: "Fully remote companies ramp up hiring for distributed teams", action: "Highlight async communication and self-management skills" },
    ],
    networkingTips: [
      "Attend career fairs and networking events in person",
      "Ask for warm introductions from 2nd-degree connections",
      "Post about your job search journey on LinkedIn",
      "Join Slack communities for job seekers in your field",
    ],
    commonMistakes: [
      "Being unprepared for multiple interviews in one week",
      "Not negotiating offers - companies expect it",
      "Forgetting to send thank-you notes after interviews",
      "Accepting the first offer without evaluating others",
    ],
  },
  "December": {
    month: "December",
    overview: "December is underrated! Less competition and hiring managers planning for Q1.",
    whyNow: [
      "Many job seekers pause - you'll stand out",
      "Hiring managers use quiet time to review applications",
      "Companies post roles for January starts",
      "Year-end budget spending creates opportunities",
      "Networking events have festive, relaxed atmosphere",
    ],
    actionItems: [
      { title: "Apply to roles posted in December", description: "These often have Q1 start dates with less competition", priority: "high" },
      { title: "Send holiday networking messages", description: "Reconnect with contacts with genuine well-wishes", priority: "high" },
      { title: "Prepare your January strategy", description: "Plan your application targets and schedule", priority: "medium" },
      { title: "Update resume with 2024 achievements", description: "Refresh before the new year rush", priority: "medium" },
      { title: "Complete any portfolio projects", description: "Have everything polished for January", priority: "low" },
    ],
    industryInsights: [
      { industry: "Retail Tech", trend: "Post-holiday hiring for analytics and optimization roles", action: "Apply now for January/February start dates" },
      { industry: "Consulting", trend: "New projects starting in January need staffing now", action: "Reach out to consulting firms proactively" },
      { industry: "Financial Services", trend: "Banks plan Q1 initiatives and begin hiring", action: "Target larger financial institutions near you" },
    ],
    networkingTips: [
      "Attend holiday networking events and company parties",
      "Send personalized year-end messages to key contacts",
      "Volunteer at tech community events for visibility",
      "Schedule January coffee chats before calendars fill up",
    ],
    commonMistakes: [
      "Taking the whole month off from job searching",
      "Assuming no one is hiring in December",
      "Waiting until January 1st to start applying",
      "Not using the holiday downtime to prepare materials",
    ],
  },
};

// Generate tips for months not explicitly defined
function getTipsForMonth(monthName: string): MonthlyTips {
  if (MONTHLY_TIPS[monthName]) {
    return MONTHLY_TIPS[monthName];
  }
  
  // Default tips for months without specific content
  return {
    month: monthName,
    overview: `${monthName} offers steady opportunities for job seekers who stay consistent.`,
    whyNow: [
      "Consistent effort compounds over time",
      "New roles are posted every week",
      "Your competition may be slowing down",
      "Building relationships takes time - keep networking",
    ],
    actionItems: [
      { title: "Apply to 3-5 jobs daily", description: "Consistency beats sporadic bursts of activity", priority: "high" },
      { title: "Follow up on pending applications", description: "A polite check-in shows genuine interest", priority: "high" },
      { title: "Expand your target company list", description: "Research companies you haven't considered", priority: "medium" },
      { title: "Work on a portfolio project", description: "Keep your skills sharp and visible", priority: "medium" },
    ],
    industryInsights: [
      { industry: "Technology", trend: "Steady hiring throughout the year", action: "Focus on companies in growth mode" },
      { industry: "Local Market", trend: "Regional employers often hire people who already know the area", action: "Leverage local connections and meetups" },
    ],
    networkingTips: [
      "Attend at least one tech event per month",
      "Engage meaningfully on LinkedIn daily",
      "Reach out to 2-3 new connections weekly",
      "Ask your network about hidden opportunities",
    ],
    commonMistakes: [
      "Losing momentum due to lack of immediate results",
      "Not tracking your applications and follow-ups",
      "Applying without customizing your materials",
      "Neglecting to prepare for interviews",
    ],
  };
}

export default function HiringTips() {
  useDocumentTitle("Hiring Tips");
  const { toast } = useToast();
  const currentMonth = new Date().toLocaleDateString("en-US", { month: "long" });
  const tips = getTipsForMonth(currentMonth);
  const [addedItems, setAddedItems] = useState<Set<number>>(new Set());
  const [dismissedItems, setDismissedItems] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem("dismissedActionItems");
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const handleDismissItem = (title: string) => {
    const newDismissed = new Set(dismissedItems).add(title);
    setDismissedItems(newDismissed);
    localStorage.setItem("dismissedActionItems", JSON.stringify(Array.from(newDismissed)));
    toast({ title: "Item dismissed" });
  };

  const handleRestoreAll = () => {
    setDismissedItems(new Set());
    localStorage.removeItem("dismissedActionItems");
    toast({ title: "All items restored" });
  };

  const visibleActionItems = tips.actionItems.filter(item => !dismissedItems.has(item.title));
  
  const { data: settings, isError: settingsError } = useQuery<Settings>({
    queryKey: ["/api/settings"],
  });

  const { data: tasks = [], isError: tasksError } = useQuery<DailyTask[]>({
    queryKey: ["/api/tasks"],
  });

  const addTaskMutation = useMutation({
    mutationFn: async (item: { title: string; description: string }) => {
      return apiRequest("POST", "/api/tasks", {
        title: item.title,
        description: item.description,
        category: "job_search",
        completed: false,
        priority: 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Added to your task list!" });
    },
    onError: () => {
      toast({ title: "Failed to add task", variant: "destructive" });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      return apiRequest("DELETE", `/api/tasks/${taskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Task removed" });
    },
    onError: () => {
      toast({ title: "Failed to remove task", variant: "destructive" });
    },
  });

  if (settingsError || tasksError) {
    return (
      <div className="p-6 max-w-4xl mx-auto" data-testid="error-hiring-tips">
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground mb-4">Something went wrong loading hiring tips.</p>
            <button onClick={() => window.location.reload()} className="text-primary underline" data-testid="button-retry">Try Again</button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleAddTask = (item: { title: string; description: string }, index: number) => {
    addTaskMutation.mutate(item);
    setAddedItems(prev => new Set(prev).add(index));
  };

  const handleRemoveTask = (title: string, index: number) => {
    const task = tasks.find(t => t.title === title);
    if (task) {
      deleteTaskMutation.mutate(task.id);
      setAddedItems(prev => {
        const newSet = new Set(prev);
        newSet.delete(index);
        return newSet;
      });
    }
  };

  const getTaskForTitle = (title: string) => {
    return tasks.find(task => task.title === title);
  };

  const isTaskAlreadyAdded = (title: string, index: number) => {
    if (addedItems.has(index)) return true;
    return tasks.some(task => task.title === title);
  };

  const priorityColors = {
    high: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    medium: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    low: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto" data-testid="page-hiring-tips">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary">
            <Lightbulb className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" data-testid="text-page-title">{tips.month} Hiring Tips</h1>
            <p className="text-muted-foreground">Strategic insights to maximize your job search</p>
          </div>
        </div>
      </div>

      <Card className="border-primary/20 bg-primary/5" data-testid="card-overview">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <Sparkles className="h-8 w-8 text-primary shrink-0 mt-1" />
            <div>
              <h2 className="text-lg font-semibold mb-2">Why {tips.month} Matters</h2>
              <p className="text-muted-foreground mb-4">{tips.overview}</p>
              <ul className="space-y-2">
                {tips.whyNow.map((reason, index) => (
                  <li key={index} className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-action-items">
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Action Items for {tips.month}
              </CardTitle>
              <CardDescription>Focus on these to maximize your results</CardDescription>
            </div>
            {dismissedItems.size > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={handleRestoreAll}
                data-testid="button-restore-all"
              >
                Restore {dismissedItems.size} dismissed
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {visibleActionItems.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <CheckCircle2 className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>All action items cleared!</p>
              <Button
                size="sm"
                variant="outline"
                onClick={handleRestoreAll}
                className="mt-3"
                data-testid="button-restore-items"
              >
                Restore items
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleActionItems.map((item, displayIndex) => {
                const originalIndex = tips.actionItems.findIndex(i => i.title === item.title);
                const alreadyAdded = isTaskAlreadyAdded(item.title, originalIndex);
                return (
                  <div key={item.title} className="flex items-start gap-4 p-3 rounded-md bg-muted/50 group">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold">
                      {displayIndex + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-medium">{item.title}</h3>
                        <Badge className={priorityColors[item.priority]} variant="secondary">
                          {item.priority}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{item.description}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      {alreadyAdded ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled
                          data-testid={`button-task-added-${originalIndex}`}
                        >
                          <Check className="h-4 w-4 mr-1" />
                          Added
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={addTaskMutation.isPending}
                          onClick={() => handleAddTask(item, originalIndex)}
                          data-testid={`button-add-task-${originalIndex}`}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add Task
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDismissItem(item.title)}
                        data-testid={`button-dismiss-item-${originalIndex}`}
                        title="Dismiss this item"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-industry-insights">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Industry Insights
          </CardTitle>
          <CardDescription>Where opportunities are growing this month</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {tips.industryInsights.map((insight, index) => (
              <div key={index} className="border-l-2 border-primary/50 pl-4 py-2">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline">{insight.industry}</Badge>
                </div>
                <p className="text-sm mb-2">{insight.trend}</p>
                <div className="flex items-center gap-2 text-sm text-primary">
                  <ArrowRight className="h-3 w-3" />
                  <span className="font-medium">{insight.action}</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        <Card data-testid="card-networking">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Networking Tips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {tips.networkingTips.map((tip, index) => (
                <li key={index} className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card data-testid="card-mistakes">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Common Mistakes to Avoid
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {tips.commonMistakes.map((mistake, index) => (
                <li key={index} className="flex items-start gap-2 text-sm">
                  <span className="text-destructive shrink-0">X</span>
                  <span>{mistake}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {settings?.targetRole && (
        <Card className="bg-muted/30" data-testid="card-personalized">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-4">
              <BriefcaseBusiness className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                Tips tailored for: <span className="font-medium text-foreground">{settings.targetRole}</span>
                {settings.preferredLocations && settings.preferredLocations.length > 0 && (
                  <> in {settings.preferredLocations.join(", ")}</>
                )}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Focus on companies actively hiring for junior roles. Your Python, React, and TypeScript skills 
              are in high demand. Prioritize applications to local companies and remote-friendly teams.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
