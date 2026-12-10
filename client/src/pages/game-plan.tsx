import { useQuery, useMutation } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  Target,
  Briefcase,
  Layers,
  Flame,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Check,
  ListTodo,
  GraduationCap,
  Code,
  MessageSquare,
  Users,
  Star,
  Mail,
  Clock,
  Plus,
  Trash2,
  Lightbulb,
  FileText,
  X,
  Save,
  ChevronDown,
  ChevronUp,
  CalendarClock,
  ExternalLink,
  Bell,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import type { Job, PortfolioBacklog, Settings, DailyTask, JobFollowup, RecruiterSuggestion } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";

const categoryIcons: Record<string, typeof ListTodo> = {
  certification: GraduationCap,
  portfolio: Code,
  coach: MessageSquare,
  networking: Users,
  interview: Star,
  default: ListTodo,
};

const encouragingMessages = [
  "One step at a time is a good pace.",
  "Every application brings you closer to your goal.",
  "Small progress is still progress. Keep going!",
  "Today is a fresh start. Let's make it count!",
  "You're building something great. Stay focused!",
  "Remember: consistency beats intensity.",
  "Your portfolio is growing stronger every day.",
  "The right job is out there waiting for you.",
];

export default function GamePlan() {
  useDocumentTitle("Today's Game Plan");
  const { toast } = useToast();

  const { data: jobs = [] } = useQuery<Job[]>({
    queryKey: ["/api/jobs"],
  });

  const { data: backlog = [] } = useQuery<PortfolioBacklog[]>({
    queryKey: ["/api/portfolio-backlog"],
  });

  const { data: settings } = useQuery<Settings>({
    queryKey: ["/api/settings"],
  });

  const { data: tasks = [] } = useQuery<DailyTask[]>({
    queryKey: ["/api/tasks"],
  });

  interface DueFollowup extends JobFollowup {
    job?: Job;
  }

  const { data: dueFollowups = [] } = useQuery<DueFollowup[]>({
    queryKey: ["/api/followups/due"],
  });

  const { data: suggestions = [] } = useQuery<RecruiterSuggestion[]>({
    queryKey: ["/api/recruiter-suggestions"],
  });

  interface DailyEncouragement {
    greeting: string;
    message: string;
    nextAction: string;
    stats: {
      todayApplied: number;
      dailyGoal: number;
      streak: number;
      totalApplied: number;
      interviews: number;
    };
  }

  const { data: encouragement, isLoading: loadingEncouragement } = useQuery<DailyEncouragement>({
    queryKey: ["/api/daily-encouragement"],
    staleTime: 1000 * 60 * 5,
  });

  interface SmartAlert {
    id: string;
    type: "warning" | "info" | "success" | "urgent";
    title: string;
    message: string;
    action?: string;
    actionUrl?: string;
  }

  const { data: smartAlerts = [] } = useQuery<SmartAlert[]>({
    queryKey: ["/api/smart-alerts"],
    refetchInterval: 60000,
  });

  const completeTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      return apiRequest("PATCH", `/api/tasks/${taskId}`, { completed: true });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Task completed! Great work!" });
    },
  });

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [selectedTask, setSelectedTask] = useState<DailyTask | null>(null);
  const [taskNotes, setTaskNotes] = useState("");
  const [showAllTasks, setShowAllTasks] = useState(false);
  const [emailReminderDismissed, setEmailReminderDismissed] = useState(false);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    const dismissedDate = localStorage.getItem("emailReminderDismissed");
    if (dismissedDate !== today) {
      setEmailReminderDismissed(false);
    } else {
      setEmailReminderDismissed(true);
    }
  }, []);

  const dismissEmailReminder = () => {
    const today = new Date().toISOString().split("T")[0];
    localStorage.setItem("emailReminderDismissed", today);
    setEmailReminderDismissed(true);
    toast({ title: "Reminder dismissed for today" });
  };
  const MAX_FOCUS_TASKS = 3;
  const MAX_FOCUS_FOLLOWUPS = 2;

  const updateTaskNotesMutation = useMutation({
    mutationFn: async ({ taskId, notes }: { taskId: number; notes: string }) => {
      return apiRequest("PATCH", `/api/tasks/${taskId}`, { notes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Notes saved!" });
    },
    onError: () => {
      toast({ title: "Failed to save notes", variant: "destructive" });
    },
  });

  const handleOpenTaskDetail = (task: DailyTask) => {
    setSelectedTask(task);
    setTaskNotes(task.notes || "");
  };

  const handleSaveNotes = () => {
    if (selectedTask) {
      updateTaskNotesMutation.mutate({ taskId: selectedTask.id, notes: taskNotes });
    }
  };

  const handleClearNotes = () => {
    setTaskNotes("");
    if (selectedTask) {
      updateTaskNotesMutation.mutate({ taskId: selectedTask.id, notes: "" });
    }
  };

  interface TaskRecommendation {
    title: string;
    description: string;
    category: string;
  }

  const { data: recommendations = [], isLoading: loadingRecommendations, refetch: refetchRecommendations } = useQuery<TaskRecommendation[]>({
    queryKey: ["/api/tasks/recommendations"],
    enabled: showRecommendations,
  });

  const addTaskMutation = useMutation({
    mutationFn: async (task: { title: string; description?: string; category?: string }) => {
      return apiRequest("POST", "/api/tasks", task);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setNewTaskTitle("");
      toast({ title: "Task added!" });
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

  const snoozeTaskMutation = useMutation({
    mutationFn: async ({ taskId, until }: { taskId: number; until: string }) => {
      return apiRequest("POST", `/api/tasks/${taskId}/snooze`, { until });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Task snoozed until later" });
    },
    onError: () => {
      toast({ title: "Failed to snooze task", variant: "destructive" });
    },
  });

  const handleSnoozeTask = (taskId: number, days: number) => {
    const until = new Date();
    until.setDate(until.getDate() + days);
    snoozeTaskMutation.mutate({ taskId, until: until.toISOString().split("T")[0] });
  };

  const handleAddTask = () => {
    if (newTaskTitle.trim()) {
      addTaskMutation.mutate({ title: newTaskTitle.trim(), category: "coach" });
    }
  };

  const handleAddRecommendation = (rec: TaskRecommendation) => {
    addTaskMutation.mutate({
      title: rec.title,
      description: rec.description,
      category: rec.category,
    });
  };

  const generateFollowupEmailMutation = useMutation({
    mutationFn: async (followupId: number) => {
      const response = await apiRequest("POST", `/api/followups/${followupId}/generate-email`);
      return response.json();
    },
    onSuccess: (data) => {
      navigator.clipboard.writeText(data.body);
      toast({ title: "Email generated and copied!" });
      queryClient.invalidateQueries({ queryKey: ["/api/followups/due"] });
    },
    onError: () => {
      toast({ title: "Failed to generate email", variant: "destructive" });
    },
  });

  const markFollowupSentMutation = useMutation({
    mutationFn: async (followupId: number) => {
      return apiRequest("PATCH", `/api/followups/${followupId}`, { 
        status: "sent",
        completedAt: new Date().toISOString(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/followups/due"] });
      toast({ title: "Follow-up marked as sent!" });
    },
  });

  const incompleteTasks = tasks
    .filter(t => !t.completed)
    .sort((a, b) => {
      const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };
      const aPriority = priorityOrder[a.priority || 'medium'] ?? 1;
      const bPriority = priorityOrder[b.priority || 'medium'] ?? 1;
      if (aPriority !== bPriority) return aPriority - bPriority;
      const aTime = a.estimatedMinutes || 30;
      const bTime = b.estimatedMinutes || 30;
      return aTime - bTime;
    });
  const completedTasks = tasks.filter(t => t.completed);
  
  const prioritizedFollowups = [...dueFollowups].sort((a, b) => {
    const aDate = a.scheduledDate ? new Date(a.scheduledDate).getTime() : Infinity;
    const bDate = b.scheduledDate ? new Date(b.scheduledDate).getTime() : Infinity;
    return aDate - bDate;
  });

  const todayMessage = encouragingMessages[new Date().getDay() % encouragingMessages.length];
  const currentStreak = settings?.currentStreak || 0;

  const getTodayEST = () => {
    const now = new Date();
    const estString = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    return estString;
  };
  
  const todayEST = getTodayEST();
  const todayApplied = jobs.filter((j) => {
    if (!j.appliedDate) return false;
    const appliedDateEST = new Date(j.appliedDate).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    return appliedDateEST === todayEST;
  }).length;
  
  const todayOutreach = suggestions.filter((s) => {
    if (s.status !== "contacted") return false;
    // Use contactedAt if available, fall back to createdAt for legacy data
    const contactedDate = s.contactedAt || s.createdAt;
    if (!contactedDate) return false;
    const contactedDateEST = new Date(contactedDate).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    return contactedDateEST === todayEST;
  }).length;

  const totalApplied = jobs.filter((j) => j.status !== "to_apply").length;
  const toApplyCount = jobs.filter((j) => j.status === "to_apply").length;
  const inProgressProject = backlog.find((p) => p.status === "in_progress");
  const nextProject = backlog.find((p) => p.status === "not_started");

  const goalsEnabled = settings?.goalsEnabled !== false;
  // With goals turned off there is no daily target; progress is shown as a count only
  const dailyGoal = goalsEnabled ? (settings?.dailyApplicationsGoal ?? 5) : Infinity;
  const remainingToday = goalsEnabled ? Math.max(dailyGoal - todayApplied, 0) : 1;
  const dailyProjectMinutes = settings?.dailyProjectMinutes ?? 30;
  const dailyOutreachGoal = settings?.dailyNetworkingActions ?? 5;
  const remainingOutreach = Math.max(dailyOutreachGoal - todayOutreach, 0);

  const urgentAlerts = smartAlerts.filter(a => a.type === "urgent");

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2 flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold" data-testid="text-page-title">
              {(!loadingEncouragement && encouragement?.greeting) || (settings?.userName ? `Hi, ${settings.userName}` : "Welcome back")}
            </h1>
            {(encouragement?.stats?.streak ?? currentStreak) > 0 && (
              <Badge variant="secondary" className="gap-1">
                <Flame className="h-3 w-3" />
                {encouragement?.stats?.streak ?? currentStreak} day streak
              </Badge>
            )}
          </div>
          <p className="text-lg text-muted-foreground" data-testid="text-encouragement">
            {loadingEncouragement ? todayMessage : encouragement?.message || todayMessage}
          </p>
          {encouragement?.nextAction && (
            <p className="text-sm text-primary font-medium" data-testid="text-next-action">
              <Sparkles className="h-3 w-3 inline mr-1" />
              {encouragement.nextAction}
            </p>
          )}
        </div>

        {smartAlerts.length > 0 && (
          <Link href="/notifications">
            <Button 
              variant="outline" 
              size="icon" 
              className="relative shrink-0"
              data-testid="button-notifications"
            >
              <Bell className="h-5 w-5" />
              <span className={`absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold text-white ${urgentAlerts.length > 0 ? 'bg-destructive' : 'bg-amber-500'}`}>
                {smartAlerts.length}
              </span>
            </Button>
          </Link>
        )}
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Target className="h-5 w-5 text-primary" />
            Today's Focus
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/jobs" className="block">
              <div className={`p-4 rounded-md border hover-elevate cursor-pointer ${remainingToday === 0 ? 'bg-green-500/10 border-green-500/30' : 'bg-background'}`} data-testid="focus-applications">
                <div className="flex items-center gap-2 mb-2">
                  <Briefcase className={`h-5 w-5 ${remainingToday === 0 ? 'text-green-600 dark:text-green-400' : 'text-primary'}`} />
                  <span className="font-medium">Applications</span>
                  {remainingToday === 0 && <CheckCircle2 className="h-4 w-4 text-green-500 ml-auto" />}
                </div>
                <p className="text-3xl font-bold" data-testid="text-remaining-count">
                  {goalsEnabled ? `${todayApplied}/${dailyGoal}` : todayApplied}
                </p>
                <p className="text-sm text-muted-foreground">
                  {!goalsEnabled
                    ? (todayApplied === 1 ? "application today" : "applications today")
                    : remainingToday > 0
                    ? `${remainingToday} left today`
                    : toApplyCount > 0 ? `${toApplyCount} more in pipeline` : "Goal reached!"}
                </p>
              </div>
            </Link>

            <Link href="/outreach" className="block">
              <div className={`p-4 rounded-md border hover-elevate cursor-pointer ${remainingOutreach === 0 ? 'bg-green-500/10 border-green-500/30' : todayOutreach > 0 ? 'bg-violet-500/10 border-violet-500/30' : 'bg-background'}`} data-testid="focus-outreach">
                <div className="flex items-center gap-2 mb-2">
                  <Users className={`h-5 w-5 ${remainingOutreach === 0 ? 'text-green-600 dark:text-green-400' : todayOutreach > 0 ? 'text-violet-600 dark:text-violet-400' : 'text-muted-foreground'}`} />
                  <span className="font-medium">Outreach</span>
                  {remainingOutreach === 0 && <CheckCircle2 className="h-4 w-4 text-green-500 ml-auto" />}
                </div>
                <p className="text-3xl font-bold" data-testid="text-outreach-count">
                  {todayOutreach}/{dailyOutreachGoal}
                </p>
                <p className="text-sm text-muted-foreground">
                  {remainingOutreach > 0 
                    ? `${remainingOutreach} left today`
                    : "Goal reached!"}
                </p>
              </div>
            </Link>

            <Link href={inProgressProject ? `/portfolio/${inProgressProject.id}` : "/portfolio"} className="block">
              <div className={`p-4 rounded-md border hover-elevate cursor-pointer ${inProgressProject ? 'bg-background' : 'bg-amber-500/10 border-amber-500/30'}`} data-testid="focus-project">
                <div className="flex items-center gap-2 mb-2">
                  <Code className={`h-5 w-5 ${inProgressProject ? 'text-blue-600 dark:text-blue-400' : 'text-amber-600 dark:text-amber-400'}`} />
                  <span className="font-medium">Project</span>
                </div>
                <p className="text-lg font-semibold truncate">
                  {inProgressProject ? inProgressProject.title : "Start a project"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {inProgressProject 
                    ? `${dailyProjectMinutes} min today`
                    : nextProject ? `Try: ${nextProject.title.slice(0, 25)}...` : "Pick from backlog"}
                </p>
              </div>
            </Link>
          </div>
        </CardContent>
      </Card>

      {!emailReminderDismissed && (
        <Card className="border-blue-500/30 bg-blue-500/5 animate-pulse-subtle" data-testid="card-email-reminder">
          <CardContent className="flex items-center gap-4 py-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-blue-500/30 text-blue-600 dark:text-blue-400 animate-pulse">
              <Mail className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Check your email</p>
              <p className="text-sm text-muted-foreground">
                Recruiters and hiring managers may have responded to your applications.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={dismissEmailReminder}
              className="border-blue-500/50 hover:bg-blue-500/10"
              data-testid="button-dismiss-email-reminder"
            >
              <Check className="h-4 w-4 mr-2" />
              Done
            </Button>
          </CardContent>
        </Card>
      )}

      {prioritizedFollowups.length > 0 && (
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock className="h-5 w-5 text-amber-500" />
              Priority Follow-ups
              {prioritizedFollowups.length > MAX_FOCUS_FOLLOWUPS && (
                <Badge variant="outline" className="text-muted-foreground ml-2">
                  +{prioritizedFollowups.length - MAX_FOCUS_FOLLOWUPS} more
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Focus on these first:
            </p>
            {prioritizedFollowups.slice(0, MAX_FOCUS_FOLLOWUPS).map((followup) => (
              <div
                key={followup.id}
                className="flex items-start gap-3 p-4 rounded-md bg-background border"
                data-testid={`followup-${followup.id}`}
              >
                <Mail className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-2">
                  <div>
                    <p className="font-medium">
                      {followup.job?.title} at {followup.job?.company}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Follow-up #{followup.sequence}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      size="sm"
                      onClick={() => generateFollowupEmailMutation.mutate(followup.id)}
                      disabled={generateFollowupEmailMutation.isPending}
                      data-testid={`button-generate-email-${followup.id}`}
                    >
                      {generateFollowupEmailMutation.isPending ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4 mr-2" />
                      )}
                      Generate Email
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => markFollowupSentMutation.mutate(followup.id)}
                      disabled={markFollowupSentMutation.isPending}
                      data-testid={`button-mark-sent-${followup.id}`}
                    >
                      <Check className="h-4 w-4 mr-2" />
                      {markFollowupSentMutation.isPending ? "Sending..." : "Mark Sent"}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {prioritizedFollowups.length > MAX_FOCUS_FOLLOWUPS && (
              <Link href="/followups">
                <Button variant="outline" className="w-full" data-testid="button-view-all-followups">
                  View All {prioritizedFollowups.length} Follow-ups
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ListTodo className="h-5 w-5" />
              Tasks
            </CardTitle>
            <div className="flex items-center gap-2">
              {incompleteTasks.length > MAX_FOCUS_TASKS && (
                <Badge variant="outline" className="text-muted-foreground">
                  +{incompleteTasks.length - MAX_FOCUS_TASKS} more
                </Badge>
              )}
              <Badge variant="secondary">
                {completedTasks.length} done
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Add a task..."
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddTask()}
              data-testid="input-new-task"
            />
            <Button
              onClick={handleAddTask}
              disabled={!newTaskTitle.trim() || addTaskMutation.isPending}
              data-testid="button-add-task"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowRecommendations(!showRecommendations)}
              data-testid="button-get-recommendations"
            >
              <Lightbulb className="h-4 w-4" />
              {showRecommendations ? "Hide" : "AI Suggestions"}
            </Button>
            {incompleteTasks.length > MAX_FOCUS_TASKS && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAllTasks(!showAllTasks)}
                data-testid="button-show-all-tasks"
              >
                {showAllTasks ? <ChevronUp className="h-4 w-4 mr-1" /> : <ChevronDown className="h-4 w-4 mr-1" />}
                {showAllTasks ? "Less" : `All ${incompleteTasks.length}`}
              </Button>
            )}
          </div>

          {showRecommendations && (
            <div className="p-4 rounded-md border border-primary/20 bg-primary/5 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <p className="text-sm font-medium">AI Suggestions</p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => refetchRecommendations()}
                  disabled={loadingRecommendations}
                  className="ml-auto"
                  data-testid="button-refresh-recommendations"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingRecommendations ? "animate-spin" : ""}`} />
                </Button>
              </div>
              {loadingRecommendations ? (
                <div className="space-y-2">
                  <Skeleton className="h-12" />
                  <Skeleton className="h-12" />
                </div>
              ) : recommendations.length > 0 ? (
                <div className="space-y-2">
                  {recommendations.map((rec, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-3 p-3 rounded-md bg-background border"
                      data-testid={`recommendation-${index}`}
                    >
                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="font-medium text-sm">{rec.title}</p>
                        {rec.description && (
                          <p className="text-xs text-muted-foreground">{rec.description}</p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleAddRecommendation(rec)}
                        disabled={addTaskMutation.isPending}
                        data-testid={`button-add-recommendation-${index}`}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-2">
                  No suggestions available.
                </p>
              )}
            </div>
          )}

          <Tabs defaultValue="active" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="active" data-testid="tab-active-tasks">
                Active ({incompleteTasks.length})
              </TabsTrigger>
              <TabsTrigger value="completed" data-testid="tab-completed-tasks">
                Done ({completedTasks.length})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="active" className="mt-4">
              {incompleteTasks.length > 0 ? (
                <div className="space-y-2">
                  {(showAllTasks ? incompleteTasks : incompleteTasks.slice(0, MAX_FOCUS_TASKS)).map((task) => {
                    const Icon = categoryIcons[task.category || "default"] || ListTodo;
                    const isApplicationTask = /apply|application/i.test(task.title);
                    const isApplicationComplete = isApplicationTask && todayApplied >= dailyGoal;
                    return (
                      <div
                        key={task.id}
                        className={`flex items-start gap-3 p-3 rounded-md border bg-background group hover-elevate cursor-pointer ${isApplicationComplete ? "opacity-60" : ""}`}
                        data-testid={`task-${task.id}`}
                        onClick={() => handleOpenTaskDetail(task)}
                      >
                        <Button
                          variant={isApplicationComplete ? "default" : "outline"}
                          size="icon"
                          className="shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            completeTaskMutation.mutate(task.id);
                          }}
                          disabled={completeTaskMutation.isPending}
                          data-testid={`button-complete-task-${task.id}`}
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                            <p className={`font-medium text-sm ${isApplicationComplete ? "line-through" : ""}`}>{task.title}</p>
                            {task.notes && (
                              <FileText className="h-3 w-3 text-muted-foreground shrink-0" />
                            )}
                          </div>
                          {task.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1">{task.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSnoozeTask(task.id, 1);
                            }}
                            disabled={snoozeTaskMutation.isPending}
                            data-testid={`button-snooze-task-${task.id}`}
                            title="Snooze"
                          >
                            <CalendarClock className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteTaskMutation.mutate(task.id);
                            }}
                            disabled={deleteTaskMutation.isPending}
                            data-testid={`button-delete-task-${task.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  {!showAllTasks && incompleteTasks.length > MAX_FOCUS_TASKS && (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => setShowAllTasks(true)}
                      data-testid="button-expand-tasks"
                    >
                      <ChevronDown className="h-4 w-4 mr-2" />
                      Show {incompleteTasks.length - MAX_FOCUS_TASKS} More
                    </Button>
                  )}
                </div>
              ) : (
                <div className="text-center py-6 space-y-2">
                  <ListTodo className="h-10 w-10 mx-auto text-muted-foreground" />
                  <p className="text-muted-foreground">No tasks yet</p>
                </div>
              )}
            </TabsContent>
            <TabsContent value="completed" className="mt-4">
              {completedTasks.length > 0 ? (
                <div className="space-y-2">
                  {completedTasks.slice(0, 5).map((task) => {
                    const Icon = categoryIcons[task.category || "default"] || ListTodo;
                    return (
                      <div
                        key={task.id}
                        className="flex items-start gap-3 p-3 rounded-md border bg-muted/50"
                        data-testid={`completed-task-${task.id}`}
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                          <Check className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                            <p className="font-medium text-sm line-through text-muted-foreground">{task.title}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-6">
                  <Check className="h-10 w-10 mx-auto text-muted-foreground" />
                  <p className="text-muted-foreground">No completed tasks yet</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Briefcase className="h-4 w-4" />
              Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div className="p-3 rounded-md bg-muted/50">
                <p className="text-2xl font-bold" data-testid="text-to-apply-count">
                  {toApplyCount}
                </p>
                <p className="text-xs text-muted-foreground">To Apply</p>
              </div>
              <div className="p-3 rounded-md bg-muted/50">
                <p className="text-2xl font-bold" data-testid="text-total-applied">
                  {totalApplied}
                </p>
                <p className="text-xs text-muted-foreground">Applied</p>
              </div>
            </div>
            <Button variant="outline" className="w-full" asChild data-testid="button-view-pipeline">
              <Link href="/jobs">View Pipeline</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Layers className="h-4 w-4" />
              Projects
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {inProgressProject ? (
              <div className="space-y-2">
                <div className="p-3 rounded-md bg-muted/50">
                  <p className="font-medium text-sm" data-testid="text-current-project">
                    {inProgressProject.title}
                  </p>
                  <Progress value={inProgressProject.progress || 0} className="h-2 mt-2" />
                </div>
              </div>
            ) : (
              <div className="text-center py-2">
                <p className="text-sm text-muted-foreground">No active project</p>
              </div>
            )}
            <Button variant="outline" className="w-full" asChild data-testid="button-view-portfolio">
              <Link href="/portfolio">View Backlog</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-muted/30">
        <CardContent className="pt-6">
          <div className="text-center space-y-2">
            <p className="text-sm text-muted-foreground">Remember:</p>
            <p className="text-lg font-medium">
              "The secret of getting ahead is getting started."
            </p>
            <p className="text-xs text-muted-foreground">- Mark Twain</p>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!selectedTask} onOpenChange={(open) => !open && setSelectedTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedTask && (
                <>
                  {(() => {
                    const Icon = categoryIcons[selectedTask.category || "default"] || ListTodo;
                    return <Icon className="h-5 w-5" />;
                  })()}
                  Task Details
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              View details and add notes.
            </DialogDescription>
          </DialogHeader>

          {selectedTask && (
            <div className="space-y-4">
              <div className="space-y-3">
                <h4 className="font-semibold text-lg">{selectedTask.title}</h4>
                {selectedTask.description && (
                  <div className="text-sm text-muted-foreground space-y-2">
                    {selectedTask.description.split(/(?=\d+\.\s)/).map((section, i) => {
                      const trimmed = section.trim();
                      if (!trimmed) return null;
                      if (/^\d+\./.test(trimmed)) {
                        return (
                          <div key={i} className="flex gap-2">
                            <span className="font-medium text-foreground">{trimmed.match(/^\d+\./)?.[0]}</span>
                            <span>{trimmed.replace(/^\d+\.\s*/, '')}</span>
                          </div>
                        );
                      }
                      return <p key={i}>{trimmed}</p>;
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4 flex-wrap text-sm text-muted-foreground">
                <Badge variant="outline">{selectedTask.category}</Badge>
                {selectedTask.estimatedMinutes && (
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {selectedTask.estimatedMinutes} min
                  </span>
                )}
                {selectedTask.completed && (
                  <Badge variant="secondary">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Completed
                  </Badge>
                )}
              </div>

              {selectedTask.actionUrl && (
                <Button variant="outline" size="sm" asChild>
                  <a href={selectedTask.actionUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open Link
                  </a>
                </Button>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Notes
                </label>
                <Textarea
                  placeholder="Add notes..."
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  className="min-h-[80px]"
                  data-testid="textarea-task-notes"
                />
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    onClick={handleSaveNotes}
                    disabled={updateTaskNotesMutation.isPending}
                    data-testid="button-save-notes"
                  >
                    <Save className="h-4 w-4 mr-2" />
                    Save
                  </Button>
                  {taskNotes && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleClearNotes}
                      disabled={updateTaskNotesMutation.isPending}
                      data-testid="button-clear-notes"
                    >
                      <X className="h-4 w-4 mr-2" />
                      Clear
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t flex-wrap">
                {!selectedTask.completed && (
                  <Button
                    onClick={() => {
                      completeTaskMutation.mutate(selectedTask.id);
                      setSelectedTask(null);
                    }}
                    disabled={completeTaskMutation.isPending}
                    data-testid="button-complete-task-dialog"
                  >
                    <Check className="h-4 w-4 mr-2" />
                    Complete
                  </Button>
                )}
                <Button
                  variant="destructive"
                  onClick={() => {
                    deleteTaskMutation.mutate(selectedTask.id);
                    setSelectedTask(null);
                  }}
                  disabled={deleteTaskMutation.isPending}
                  data-testid="button-delete-task-dialog"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
