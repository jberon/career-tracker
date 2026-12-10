import { useQuery, useMutation } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Calendar,
  Target,
  TrendingUp,
  Briefcase,
  Code,
  Users,
  CheckCircle2,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Flame,
  Trophy,
  Award,
  Star,
  GraduationCap,
  Heart,
  BookOpen,
  Send,
  Zap,
  Rocket,
  MessageSquare,
  FileText,
  Download,
  ClipboardList,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import type { Job, PortfolioBacklog, Win, Settings, Certification, DailyTask, UserPoints, Badge as BadgeType, PointTransaction } from "@shared/schema";

interface WeeklyMetrics {
  weekStart: string;
  applicationsThisWeek: number;
  totalApplications: number;
  activeInterviews: number;
  projectsInProgress: number;
  winsThisWeek: number;
  pipelineBreakdown: {
    toApply: number;
    applied: number;
    interview: number;
    offer: number;
    rejected: number;
  };
}

interface WeeklyPlan {
  weeklyHighlight: string;
  focusAreas: string[];
  dailyGoals: {
    applications: number;
    portfolioMinutes: number;
    networkingActions: number;
  };
  motivationalNote: string;
}

interface Milestone {
  id: string;
  label: string;
  description: string;
  category: "applications" | "interviews" | "projects" | "certifications" | "streaks" | "networking" | "coach";
  metric: string;
  threshold: number;
  current: number;
  icon: typeof Trophy;
}

interface WeeklyScorecard {
  id: number;
  weekStart: string;
  weekEnd: string;
  grade: string;
  score: number;
  stats: {
    applicationsTotal: number;
    applicationsTarget: number;
    outreachTotal: number;
    outreachTarget: number;
    daysActive: number;
    interviewsThisWeek: number;
    followupsCompleted: number;
  };
  highlights: string[] | null;
  growthAreas: string[] | null;
  encouragement: string | null;
  pdfPath: string | null;
}

const iconMap: Record<string, typeof Trophy> = {
  Trophy,
  Flame,
  Briefcase,
  CheckCircle2,
  Calendar,
  TrendingUp,
  Target,
  Star,
  GraduationCap,
  Code,
  Users,
  Rocket,
  Award,
  Zap,
};

// Get the Monday of the work week (Mon-Fri)
// On Saturday/Sunday, returns the previous Monday (completed work week)
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  if (day === 0) {
    // Sunday: go back to previous Monday (6 days back)
    d.setDate(d.getDate() - 6);
  } else if (day === 6) {
    // Saturday: go back to previous Monday (5 days back)
    d.setDate(d.getDate() - 5);
  } else {
    // Weekday: go to this week's Monday
    const diff = d.getDate() - day + 1;
    d.setDate(diff);
  }
  d.setHours(0, 0, 0, 0);
  return d;
}

// Work week is Mon-Fri (4 days from Monday)
function formatWeekRange(weekStart: string): string {
  const start = new Date(weekStart);
  const end = new Date(start);
  end.setDate(end.getDate() + 4); // Monday + 4 = Friday
  const options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${start.toLocaleDateString("en-US", options)} - ${end.toLocaleDateString("en-US", options)}`;
}

export default function WeeklyHQ() {
  useDocumentTitle("Weekly HQ");
  const { toast } = useToast();
  const [weekOffset, setWeekOffset] = useState(0);

  const currentWeekStart = getWeekStart(new Date());
  const selectedWeekStart = new Date(currentWeekStart);
  selectedWeekStart.setDate(selectedWeekStart.getDate() + weekOffset * 7);
  const weekStartStr = selectedWeekStart.toISOString().split("T")[0];

  const isCurrentWeek = weekOffset === 0;

  const { data: metrics, isLoading: loadingMetrics } = useQuery<WeeklyMetrics>({
    queryKey: ["/api/weekly/metrics", weekStartStr],
    queryFn: async () => {
      const response = await fetch(`/api/weekly/metrics?weekStart=${weekStartStr}`);
      if (!response.ok) throw new Error("Failed to fetch");
      return response.json();
    },
  });

  interface DailyBreakdown {
    weekStart: string;
    dailyData: Array<{
      day: string;
      date: string;
      applications: number;
      outreach: number;
    }>;
    totals: {
      applications: number;
      outreach: number;
      daysActive: number;
    };
  }

  const { data: dailyBreakdown, isLoading: loadingDailyBreakdown } = useQuery<DailyBreakdown>({
    queryKey: ["/api/weekly/daily-breakdown", weekStartStr],
    queryFn: async () => {
      const response = await fetch(`/api/weekly/daily-breakdown?weekStart=${weekStartStr}`);
      if (!response.ok) throw new Error("Failed to fetch");
      return response.json();
    },
  });

  const { data: plan, isLoading: loadingPlan, isFetched: planFetched } = useQuery<WeeklyPlan | null>({
    queryKey: ["/api/weekly/plan", weekStartStr],
    queryFn: async () => {
      const response = await fetch(`/api/weekly/review?weekStart=${weekStartStr}`);
      if (!response.ok) return null;
      const data = await response.json();
      if (!data || !data.plan) return null;
      return data.plan;
    },
  });

  const { data: jobs = [] } = useQuery<Job[]>({ queryKey: ["/api/jobs"] });
  const { data: backlog = [] } = useQuery<PortfolioBacklog[]>({ queryKey: ["/api/portfolio-backlog"] });
  const { data: wins = [] } = useQuery<Win[]>({ queryKey: ["/api/wins"] });
  const { data: settings } = useQuery<Settings>({ queryKey: ["/api/settings"] });
  const { data: certifications = [] } = useQuery<Certification[]>({ queryKey: ["/api/certifications"] });
  const { data: tasks = [] } = useQuery<DailyTask[]>({ queryKey: ["/api/tasks"] });
  const { data: userPoints } = useQuery<UserPoints>({ queryKey: ["/api/points"] });
  const { data: earnedBadges = [] } = useQuery<BadgeType[]>({ queryKey: ["/api/badges"] });
  const { data: transactions = [] } = useQuery<PointTransaction[]>({ queryKey: ["/api/points/transactions"] });

  // Work week is Mon-Fri (4 days from Monday = Friday)
  const weekEndDate = new Date(selectedWeekStart);
  weekEndDate.setDate(weekEndDate.getDate() + 4);
  const weekEndStr = weekEndDate.toISOString().split("T")[0];

  const { data: allScorecards = [], isLoading: loadingScorecards } = useQuery<WeeklyScorecard[]>({
    queryKey: ["/api/weekly-scorecard/list"],
    queryFn: async () => {
      const response = await fetch(`/api/weekly-scorecard/list`);
      if (!response.ok) return [];
      return response.json();
    },
  });

  const scorecard = allScorecards.find((s) => s.weekStart === weekStartStr) || null;
  const loadingScorecard = loadingScorecards;
  const pastScorecards = allScorecards.filter((s) => s.weekStart !== weekStartStr);

  const generateScorecardMutation = useMutation({
    mutationFn: async (options?: { force?: boolean }) => {
      const response = await apiRequest("POST", "/api/weekly-scorecard/generate", {
        weekStart: weekStartStr,
        weekEnd: weekEndStr,
        force: options?.force ?? false,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/weekly-scorecard/list"] });
      toast({ title: "Weekly scorecard generated!" });
    },
    onError: () => {
      toast({ title: "Failed to generate scorecard", variant: "destructive" });
    },
  });

  const generatePlanMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/weekly/generate-plan", { weekStart: weekStartStr });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/weekly/plan", weekStartStr] });
      toast({ title: "Weekly plan generated!" });
    },
    onError: () => {
      toast({ title: "Failed to generate plan", variant: "destructive" });
    },
  });

  const [autoGenerated, setAutoGenerated] = useState(false);
  if (isCurrentWeek && planFetched && !plan && !autoGenerated && !generatePlanMutation.isPending) {
    setAutoGenerated(true);
    generatePlanMutation.mutate();
  }

  const dailyGoal = settings?.dailyApplicationsGoal ?? 5;
  const goalsEnabled = settings?.goalsEnabled !== false;
  const weeklyGoal = dailyGoal * 5; // Mon-Fri work week
  const weekProgress = metrics
    ? Math.min((metrics.applicationsThisWeek / weeklyGoal) * 100, 100)
    : 0;

  const currentStreak = settings?.currentStreak || 0;
  const totalApplications = jobs.filter((j) => j.status !== "to_apply").length;
  const interviewCount = jobs.filter((j) => j.status === "interview").length;
  const offers = jobs.filter((j) => j.status === "offer").length;
  const completedProjects = backlog.filter((p) => p.status === "completed").length;
  const inProgressProjects = backlog.filter((p) => p.status === "in_progress").length;
  const completedCerts = certifications.filter((c) => c.status === "completed").length;
  const inProgressCerts = certifications.filter((c) => c.status === "in_progress").length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const totalJobsAdded = jobs.length;
  const jobsWithCoverLetter = jobs.filter(j => j.coverLetter).length;
  const jobsWithNotes = jobs.filter(j => j.notes).length;
  const totalWins = wins.length;
  const hasSettings = settings?.linkedinProfileUrl || settings?.githubUrl || settings?.websiteUrl;

  const totalPoints = userPoints?.totalPoints || 0;
  const level = userPoints?.level || 1;
  const pointsInLevel = totalPoints % 100;
  const pointsToNextLevel = 100 - pointsInLevel;

  const milestones: Milestone[] = [
    { id: "jobs-added-1", label: "First Job Added", description: "Journey begins!", category: "applications", metric: "jobs-added", threshold: 1, current: totalJobsAdded, icon: Send },
    { id: "cover-letter-1", label: "First Cover Letter", description: "Personalized your approach!", category: "applications", metric: "cover-letters", threshold: 1, current: jobsWithCoverLetter, icon: Send },
    { id: "profile-1", label: "Profile Setup", description: "Made it your own!", category: "coach", metric: "profile", threshold: 1, current: hasSettings ? 1 : 0, icon: Users },
    { id: "app-1", label: "First Application", description: "You took the first step!", category: "applications", metric: "applications", threshold: 1, current: totalApplications, icon: Briefcase },
    { id: "app-5", label: "5 Applications", description: "Building momentum!", category: "applications", metric: "applications", threshold: 5, current: totalApplications, icon: Briefcase },
    { id: "app-10", label: "10 Applications", description: "Double digits!", category: "applications", metric: "applications", threshold: 10, current: totalApplications, icon: TrendingUp },
    { id: "app-25", label: "25 Applications", description: "Quarter century of tries!", category: "applications", metric: "applications", threshold: 25, current: totalApplications, icon: Target },
    { id: "app-50", label: "50 Applications", description: "Halfway to 100!", category: "applications", metric: "applications", threshold: 50, current: totalApplications, icon: Trophy },
    { id: "app-100", label: "100 Applications", description: "Century club!", category: "applications", metric: "applications", threshold: 100, current: totalApplications, icon: Rocket },
    { id: "int-1", label: "First Interview", description: "They want to meet you!", category: "interviews", metric: "interviews", threshold: 1, current: interviewCount, icon: Star },
    { id: "int-3", label: "3 Interviews", description: "Getting noticed!", category: "interviews", metric: "interviews", threshold: 3, current: interviewCount, icon: Star },
    { id: "int-5", label: "5 Interviews", description: "Interview pro!", category: "interviews", metric: "interviews", threshold: 5, current: interviewCount, icon: Trophy },
    { id: "offer-1", label: "First Offer", description: "You did it!", category: "interviews", metric: "offers", threshold: 1, current: offers, icon: Trophy },
    { id: "proj-started-1", label: "Started First Project", description: "Building begins!", category: "projects", metric: "projects-started", threshold: 1, current: inProgressProjects + completedProjects, icon: Code },
    { id: "proj-done-1", label: "First Project Complete", description: "Shipped it!", category: "projects", metric: "projects-done", threshold: 1, current: completedProjects, icon: CheckCircle2 },
    { id: "proj-done-3", label: "3 Projects Complete", description: "Solid portfolio!", category: "projects", metric: "projects-done", threshold: 3, current: completedProjects, icon: Trophy },
    { id: "cert-started-1", label: "Started First Certification", description: "Leveling up skills!", category: "certifications", metric: "certs-started", threshold: 1, current: inProgressCerts + completedCerts, icon: BookOpen },
    { id: "cert-done-1", label: "First Certification", description: "Certified!", category: "certifications", metric: "certs-done", threshold: 1, current: completedCerts, icon: GraduationCap },
    { id: "streak-3", label: "3-Day Streak", description: "Consistency starting!", category: "streaks", metric: "streak", threshold: 3, current: currentStreak, icon: Flame },
    { id: "streak-7", label: "7-Day Streak", description: "Full week!", category: "streaks", metric: "streak", threshold: 7, current: currentStreak, icon: Flame },
    { id: "streak-14", label: "14-Day Streak", description: "Two weeks strong!", category: "streaks", metric: "streak", threshold: 14, current: currentStreak, icon: Zap },
    { id: "streak-30", label: "30-Day Streak", description: "Monthly champion!", category: "streaks", metric: "streak", threshold: 30, current: currentStreak, icon: Trophy },
    { id: "task-1", label: "First Task Done", description: "Checked something off!", category: "coach", metric: "tasks", threshold: 1, current: completedTasks, icon: CheckCircle2 },
    { id: "task-10", label: "10 Tasks Completed", description: "Task master!", category: "coach", metric: "tasks", threshold: 10, current: completedTasks, icon: Target },
    { id: "win-1", label: "First Win Logged", description: "Celebrating progress!", category: "coach", metric: "wins", threshold: 1, current: totalWins, icon: Heart },
    { id: "notes-1", label: "First Job Notes", description: "Staying organized!", category: "applications", metric: "notes", threshold: 1, current: jobsWithNotes, icon: BookOpen },
  ];

  const achievedMilestones = milestones.filter((m) => m.current >= m.threshold);
  
  const upcomingByMetric = milestones
    .filter((m) => m.current < m.threshold)
    .reduce((acc, m) => {
      if (!acc[m.metric] || m.threshold < acc[m.metric].threshold) {
        acc[m.metric] = m;
      }
      return acc;
    }, {} as Record<string, Milestone>);

  const upcomingMilestones = Object.values(upcomingByMetric)
    .sort((a, b) => (b.current / b.threshold) - (a.current / a.threshold))
    .slice(0, 4);

  const categoryIcons: Record<string, typeof Trophy> = {
    applications: Briefcase,
    interviews: Star,
    projects: Code,
    certifications: GraduationCap,
    streaks: Flame,
    networking: Users,
    coach: MessageSquare,
  };

  const badgeCategoryColors: Record<string, string> = {
    applications: "bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400",
    interviews: "bg-purple-500/10 border-purple-500/20 text-purple-600 dark:text-purple-400",
    projects: "bg-green-500/10 border-green-500/20 text-green-600 dark:text-green-400",
    certifications: "bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400",
    streaks: "bg-orange-500/10 border-orange-500/20 text-orange-600 dark:text-orange-400",
    networking: "bg-pink-500/10 border-pink-500/20 text-pink-600 dark:text-pink-400",
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold" data-testid="text-page-title">
            Weekly HQ
          </h1>
          <p className="text-muted-foreground">
            Your command center for the week
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setWeekOffset((w) => w - 1)}
            data-testid="button-prev-week"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="px-3 py-1 bg-muted rounded-md min-w-[160px] text-center">
            <span className="font-medium" data-testid="text-week-range">
              {formatWeekRange(weekStartStr)}
            </span>
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setWeekOffset((w) => w + 1)}
            disabled={weekOffset >= 0}
            data-testid="button-next-week"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {isCurrentWeek && (
        <Card className="border-primary/20 bg-primary/5" data-testid="card-weekly-goal">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-xl">
              <Target className="h-5 w-5 text-primary" />
              Weekly Goal Progress
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-4">
                <span className="font-medium">Applications this week</span>
                <span className="text-sm text-muted-foreground">
                  {metrics?.applicationsThisWeek ?? 0}{goalsEnabled ? ` / ${weeklyGoal}` : ""}
                </span>
              </div>
              {goalsEnabled && <Progress value={weekProgress} className="h-3" />}
            </div>

            {goalsEnabled && metrics && metrics.applicationsThisWeek >= weeklyGoal && (
              <div className="flex items-center gap-2 p-3 rounded-md bg-green-500/10 text-green-700 dark:text-green-400">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-medium">Weekly goal reached.</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {loadingMetrics ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card data-testid="card-metric-apps">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-blue-500/10">
                  <Briefcase className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold" data-testid="text-apps-week">
                    {metrics?.applicationsThisWeek ?? 0}
                  </p>
                  <p className="text-sm text-muted-foreground">Apps this week</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-metric-interviews">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-green-500/10">
                  <Users className="h-5 w-5 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold" data-testid="text-interviews">
                    {metrics?.activeInterviews ?? 0}
                  </p>
                  <p className="text-sm text-muted-foreground">Active interviews</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-metric-projects">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-purple-500/10">
                  <Code className="h-5 w-5 text-purple-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold" data-testid="text-projects">
                    {metrics?.projectsInProgress ?? 0}
                  </p>
                  <p className="text-sm text-muted-foreground">Projects active</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-metric-wins">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-amber-500/10">
                  <Flame className="h-5 w-5 text-amber-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold" data-testid="text-wins">
                    {metrics?.winsThisWeek ?? 0}
                  </p>
                  <p className="text-sm text-muted-foreground">Wins this week</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card data-testid="card-pipeline">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Pipeline Overview
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {loadingMetrics ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 sm:gap-4">
              <div className="text-center p-2 sm:p-3 rounded-md bg-muted/50">
                <p className="text-xl sm:text-2xl font-bold" data-testid="text-to-apply">
                  {metrics?.pipelineBreakdown.toApply ?? 0}
                </p>
                <p className="text-xs text-muted-foreground">To Apply</p>
              </div>
              <div className="text-center p-2 sm:p-3 rounded-md bg-blue-500/10">
                <p className="text-xl sm:text-2xl font-bold text-blue-600 dark:text-blue-400" data-testid="text-applied">
                  {metrics?.pipelineBreakdown.applied ?? 0}
                </p>
                <p className="text-xs text-muted-foreground">Applied</p>
              </div>
              <div className="text-center p-2 sm:p-3 rounded-md bg-amber-500/10">
                <p className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400" data-testid="text-interviewing">
                  {metrics?.pipelineBreakdown.interview ?? 0}
                </p>
                <p className="text-xs text-muted-foreground">Interview</p>
              </div>
              <div className="text-center p-2 sm:p-3 rounded-md bg-green-500/10">
                <p className="text-xl sm:text-2xl font-bold text-green-600 dark:text-green-400" data-testid="text-offers">
                  {metrics?.pipelineBreakdown.offer ?? 0}
                </p>
                <p className="text-xs text-muted-foreground">Offer</p>
              </div>
              <div className="text-center p-2 sm:p-3 rounded-md bg-red-500/10">
                <p className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400" data-testid="text-rejected">
                  {metrics?.pipelineBreakdown.rejected ?? 0}
                </p>
                <p className="text-xs text-muted-foreground">Rejected</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Daily Breakdown */}
      <Card data-testid="card-daily-breakdown">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Daily Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingDailyBreakdown ? (
            <Skeleton className="h-32 w-full" />
          ) : dailyBreakdown?.dailyData?.length ? (
            <div className="space-y-4">
              <div className="grid grid-cols-5 gap-1 sm:gap-2">
                {dailyBreakdown.dailyData.map((day, i) => {
                  const maxApps = Math.max(...dailyBreakdown.dailyData.map(d => d.applications), 1);
                  const appBarHeight = Math.max((day.applications / maxApps) * 60, 4);
                  const hasActivity = day.applications > 0 || day.outreach > 0;
                  
                  return (
                    <div 
                      key={i} 
                      className="flex flex-col items-center gap-1 sm:gap-2"
                      data-testid={`day-${day.day.toLowerCase()}`}
                    >
                      <div className="text-[10px] sm:text-xs font-medium text-muted-foreground">
                        {day.day.substring(0, 3)}
                      </div>
                      <div className="h-12 sm:h-16 w-full flex items-end justify-center">
                        <div 
                          className={`w-full max-w-6 sm:max-w-8 rounded-t transition-all ${
                            hasActivity 
                              ? 'bg-primary' 
                              : 'bg-muted'
                          }`}
                          style={{ height: `${appBarHeight}px` }}
                        />
                      </div>
                      <div className="text-center">
                        <p className="text-base sm:text-lg font-bold" data-testid={`apps-${day.day.toLowerCase()}`}>
                          {day.applications}
                        </p>
                        <p className="text-[10px] sm:text-xs text-muted-foreground">apps</p>
                      </div>
                      {day.outreach > 0 && (
                        <Badge variant="secondary" className="text-[10px] sm:text-xs px-1 sm:px-2">
                          +{day.outreach}
                        </Badge>
                      )}
                    </div>
                  );
                })}
              </div>
              
              <div className="grid grid-cols-3 gap-3 pt-4 border-t">
                <div className="text-center sm:text-left">
                  <p className="text-xs sm:text-sm text-muted-foreground">Total Apps</p>
                  <p className="text-lg sm:text-xl font-bold" data-testid="text-total-apps">
                    {dailyBreakdown.totals.applications}
                  </p>
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-xs sm:text-sm text-muted-foreground">Outreach</p>
                  <p className="text-lg sm:text-xl font-bold" data-testid="text-total-outreach">
                    {dailyBreakdown.totals.outreach}
                  </p>
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-xs sm:text-sm text-muted-foreground">Days Active</p>
                  <p className="text-lg sm:text-xl font-bold" data-testid="text-days-active">
                    {dailyBreakdown.totals.daysActive}/5
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-4">
              No activity data for this week
            </p>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-weekly-planner">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              AI Weekly Planner
            </CardTitle>
            <Button
              onClick={() => generatePlanMutation.mutate()}
              disabled={generatePlanMutation.isPending}
              data-testid="button-generate-plan"
            >
              {generatePlanMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate My Plan
                </>
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {plan ? (
            <div className="space-y-6">
              <div className="p-4 rounded-md bg-primary/5 border border-primary/20">
                <p className="font-medium text-primary" data-testid="text-highlight">
                  {plan.weeklyHighlight}
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium">Focus Areas This Week</h4>
                <div className="grid gap-2">
                  {plan.focusAreas.map((area, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 p-3 rounded-md bg-muted/50"
                      data-testid={`focus-area-${i}`}
                    >
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold">
                        {i + 1}
                      </div>
                      <span>{area}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium">Daily Targets</h4>
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="p-4 rounded-md bg-blue-500/10 text-center">
                    <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {plan.dailyGoals.applications}
                    </p>
                    <p className="text-sm text-muted-foreground">Applications/day</p>
                  </div>
                  <div className="p-4 rounded-md bg-purple-500/10 text-center">
                    <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                      {plan.dailyGoals.portfolioMinutes}
                    </p>
                    <p className="text-sm text-muted-foreground">Project mins/day</p>
                  </div>
                  <div className="p-4 rounded-md bg-green-500/10 text-center">
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                      {plan.dailyGoals.networkingActions}
                    </p>
                    <p className="text-sm text-muted-foreground">Connections/day</p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-md bg-muted/50 border">
                <p className="text-muted-foreground italic" data-testid="text-motivation">
                  "{plan.motivationalNote}"
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Generate your personalized weekly plan</p>
              <p className="text-sm mt-1">
                Get AI-powered focus areas and daily targets based on your progress
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-amber-500" />
              Weekly Scorecard
            </CardTitle>
            <div className="flex items-center gap-2">
              {scorecard && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => generateScorecardMutation.mutate({ force: true })}
                  disabled={generateScorecardMutation.isPending}
                  data-testid="button-regenerate-scorecard"
                >
                  {generateScorecardMutation.isPending ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Regenerate
                    </>
                  )}
                </Button>
              )}
              {scorecard?.pdfPath && (
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  data-testid="button-download-scorecard"
                >
                  <a href={scorecard.pdfPath} download>
                    <Download className="h-4 w-4 mr-2" />
                    Download PDF
                  </a>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loadingScorecard ? (
            <Skeleton className="h-40 w-full" />
          ) : scorecard ? (
            <div className="space-y-6">
              <div className="flex items-center gap-6">
                <div
                  className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-white font-bold text-2xl ${
                    scorecard.grade.startsWith("A")
                      ? "bg-green-500"
                      : scorecard.grade.startsWith("B")
                      ? "bg-blue-500"
                      : scorecard.grade.startsWith("C")
                      ? "bg-amber-500"
                      : "bg-purple-500"
                  }`}
                  data-testid="badge-scorecard-grade"
                >
                  {scorecard.grade}
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">Effort Score</span>
                    <span className="text-sm text-muted-foreground">{scorecard.score}/100</span>
                  </div>
                  <Progress value={scorecard.score} className="h-2" />
                  <p className="text-xs text-muted-foreground">
                    {scorecard.stats.applicationsTotal} apps | {scorecard.stats.outreachTotal} outreach | {scorecard.stats.daysActive} days active
                  </p>
                </div>
              </div>

              {scorecard.highlights && scorecard.highlights.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    Wins This Week
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {scorecard.highlights.map((h, i) => (
                      <Badge key={i} variant="secondary" className="gap-1">
                        {h}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {scorecard.encouragement && (
                <div className="p-3 rounded-md bg-muted/50 border">
                  <p className="text-sm text-muted-foreground italic" data-testid="text-encouragement">
                    "{scorecard.encouragement}"
                  </p>
                </div>
              )}

              {scorecard.growthAreas && scorecard.growthAreas.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Focus Areas for Next Week</h4>
                  <div className="space-y-1">
                    {scorecard.growthAreas.map((area, i) => (
                      <div key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="text-primary">→</span>
                        <span>{area}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          ) : (
            <div className="text-center py-8 space-y-4">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground/50" />
              <div>
                <p className="text-muted-foreground">No scorecard for this week yet</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Generate your effort-based grade and see how you did
                </p>
              </div>
              <Button
                onClick={() => generateScorecardMutation.mutate({ force: false })}
                disabled={generateScorecardMutation.isPending}
                data-testid="button-generate-scorecard"
              >
                {generateScorecardMutation.isPending ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <ClipboardList className="h-4 w-4 mr-2" />
                    Generate Scorecard
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Scorecard History */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-500" />
              Scorecard History
            </CardTitle>
            <Badge variant="secondary">{allScorecards.length} weeks</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {loadingScorecards ? (
            <Skeleton className="h-40 w-full" />
          ) : allScorecards.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground/50" />
              <p className="text-muted-foreground mt-2">No scorecards generated yet</p>
              <p className="text-sm text-muted-foreground">Generate your first weekly scorecard above</p>
            </div>
          ) : (
            <div className="space-y-3">
              {allScorecards.map((sc) => (
                <div
                  key={sc.id}
                  className="flex items-center justify-between p-4 rounded-lg border bg-card hover-elevate"
                  data-testid={`history-scorecard-${sc.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white text-lg font-bold ${
                        sc.grade.startsWith("A")
                          ? "bg-green-500"
                          : sc.grade.startsWith("B")
                          ? "bg-blue-500"
                          : sc.grade.startsWith("C")
                          ? "bg-amber-500"
                          : "bg-purple-500"
                      }`}
                    >
                      {sc.grade}
                    </div>
                    <div>
                      <p className="font-medium">{formatWeekRange(sc.weekStart)}</p>
                      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <span>{sc.stats.applicationsTotal} apps</span>
                        <span className="text-muted-foreground/50">|</span>
                        <span>{sc.stats.outreachTotal} connections</span>
                        <span className="text-muted-foreground/50">|</span>
                        <span>{sc.stats.daysActive} days</span>
                        <span className="text-muted-foreground/50">|</span>
                        <span className="font-medium">Score: {sc.score}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const weekStart = new Date(sc.weekStart);
                        const current = getWeekStart(new Date());
                        const diff = Math.round((weekStart.getTime() - current.getTime()) / (7 * 24 * 60 * 60 * 1000));
                        setWeekOffset(diff);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      data-testid={`view-scorecard-${sc.id}`}
                    >
                      View
                    </Button>
                    {sc.pdfPath && (
                      <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        data-testid={`download-history-${sc.id}`}
                      >
                        <a href={sc.pdfPath} target="_blank" rel="noopener noreferrer">
                          <Download className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-wins-progress">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-500" />
            Wins & Progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 mb-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-3 p-3 rounded-md bg-gradient-to-br from-yellow-400/10 to-orange-500/10">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-yellow-400 to-orange-500">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-xl font-bold" data-testid="text-total-points">{totalPoints}</p>
                <p className="text-xs text-muted-foreground">Points (Level {level})</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-md bg-orange-500/10">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500/20">
                <Flame className="h-5 w-5 text-orange-500" />
              </div>
              <div>
                <p className="text-xl font-bold" data-testid="text-current-streak">{currentStreak}</p>
                <p className="text-xs text-muted-foreground">Day Streak</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-md bg-blue-500/10">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-500/20">
                <Award className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-xl font-bold" data-testid="text-badges-earned">{earnedBadges.length}</p>
                <p className="text-xs text-muted-foreground">Badges Earned</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-md bg-green-500/10">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-500/20">
                <Trophy className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-xl font-bold" data-testid="text-milestones-achieved">{achievedMilestones.length}</p>
                <p className="text-xs text-muted-foreground">Milestones</p>
              </div>
            </div>
          </div>

          <Tabs defaultValue="milestones" className="space-y-4">
            <TabsList>
              <TabsTrigger value="milestones" data-testid="tab-milestones">
                <Target className="h-4 w-4 mr-2" />
                Next Up
              </TabsTrigger>
              <TabsTrigger value="badges" data-testid="tab-badges">
                <Award className="h-4 w-4 mr-2" />
                Badges
              </TabsTrigger>
              <TabsTrigger value="activity" data-testid="tab-activity">
                <TrendingUp className="h-4 w-4 mr-2" />
                Activity
              </TabsTrigger>
            </TabsList>

            <TabsContent value="milestones" className="space-y-4">
              {upcomingMilestones.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground">
                  <Trophy className="h-10 w-10 mx-auto mb-3 text-yellow-500" />
                  <p className="font-medium">All milestones achieved!</p>
                  <p className="text-sm">You're a job search champion!</p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {upcomingMilestones.map((milestone) => {
                    const progress = Math.round((milestone.current / milestone.threshold) * 100);
                    const CategoryIcon = categoryIcons[milestone.category];
                    return (
                      <div key={milestone.id} className="space-y-2 p-3 rounded-md bg-muted/30">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <CategoryIcon className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm font-medium">{milestone.label}</span>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {milestone.current} / {milestone.threshold}
                          </span>
                        </div>
                        <Progress value={progress} className="h-2" />
                        <p className="text-xs text-muted-foreground">{milestone.description}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {achievedMilestones.length > 0 && (
                <div className="pt-4 border-t">
                  <p className="text-sm font-medium mb-3">Achieved ({achievedMilestones.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {achievedMilestones.slice(0, 8).map((m) => (
                      <Badge key={m.id} variant="secondary" className="gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        {m.label}
                      </Badge>
                    ))}
                    {achievedMilestones.length > 8 && (
                      <Badge variant="outline">+{achievedMilestones.length - 8} more</Badge>
                    )}
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="badges" className="space-y-4">
              {earnedBadges.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground">
                  <Award className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p className="font-medium">No badges yet</p>
                  <p className="text-sm">Complete tasks to earn your first badge!</p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {earnedBadges.slice(0, 6).map((badge) => {
                    const IconComponent = iconMap[badge.icon] || Award;
                    const colorClass = badgeCategoryColors[badge.category] || "bg-gray-500/10 text-gray-600 dark:text-gray-400";
                    return (
                      <div 
                        key={badge.id} 
                        className="flex items-center gap-3 p-3 rounded-md bg-muted/30"
                        data-testid={`badge-${badge.badgeId}`}
                      >
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${colorClass.split(' ').find(c => c.startsWith('bg-'))}`}>
                          <IconComponent className={`h-5 w-5 ${colorClass.split(' ').filter(c => c.startsWith('text-')).join(' ')}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{badge.name}</p>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">+{badge.pointsAwarded} pts</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {earnedBadges.length > 6 && (
                <p className="text-sm text-muted-foreground text-center">
                  +{earnedBadges.length - 6} more badges earned
                </p>
              )}
            </TabsContent>

            <TabsContent value="activity" className="space-y-4">
              {transactions.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground">
                  <TrendingUp className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p className="font-medium">No activity yet</p>
                  <p className="text-sm">Points will appear here as you complete tasks</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {transactions.slice(0, 8).map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-sm p-2 rounded-md bg-muted/30">
                      <div className="flex items-center gap-2 min-w-0">
                        <Sparkles className="h-3.5 w-3.5 text-yellow-500 shrink-0" />
                        <span className="truncate text-muted-foreground">{t.description}</span>
                      </div>
                      <span className="font-medium text-green-600 dark:text-green-400 shrink-0 ml-2">
                        +{t.points}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
