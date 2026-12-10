import { useQuery } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge as BadgeUI } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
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
  MessageSquare,
  Rocket,
  Award,
  Zap,
  Heart,
  BookOpen,
  Send,
  Crown,
  Layers,
  Network,
  PartyPopper,
  Sparkles,
} from "lucide-react";
import type { Job, PortfolioBacklog, Win, Settings, Certification, DailyTask, UserPoints, Badge, PointTransaction } from "@shared/schema";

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
  Crown,
  Layers,
  Network,
  PartyPopper,
};

export default function WinsProgress() {
  useDocumentTitle("Wins & Progress");
  const { data: jobs = [], isError: jobsError } = useQuery<Job[]>({
    queryKey: ["/api/jobs"],
  });

  const { data: backlog = [] } = useQuery<PortfolioBacklog[]>({
    queryKey: ["/api/portfolio-backlog"],
  });

  const { data: wins = [], isError: winsError } = useQuery<Win[]>({
    queryKey: ["/api/wins"],
  });

  const { data: settings } = useQuery<Settings>({
    queryKey: ["/api/settings"],
  });

  const { data: certifications = [] } = useQuery<Certification[]>({
    queryKey: ["/api/certifications"],
  });

  const { data: tasks = [] } = useQuery<DailyTask[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: userPoints } = useQuery<UserPoints>({
    queryKey: ["/api/points"],
  });

  const { data: earnedBadges = [] } = useQuery<Badge[]>({
    queryKey: ["/api/badges"],
  });

  const { data: transactions = [] } = useQuery<PointTransaction[]>({
    queryKey: ["/api/points/transactions"],
  });

  if (jobsError || winsError) {
    return (
      <div className="p-6 max-w-4xl mx-auto" data-testid="error-wins-progress">
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground mb-4">Something went wrong loading your progress data.</p>
            <button onClick={() => window.location.reload()} className="text-primary underline" data-testid="button-retry">Try Again</button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentStreak = settings?.currentStreak || 0;
  const longestStreak = settings?.longestStreak || 0;

  const totalApplications = jobs.filter((j) => j.status !== "to_apply").length;
  const interviewCount = jobs.filter((j) => j.status === "interview").length;
  const offers = jobs.filter((j) => j.status === "offer").length;
  const completedProjects = backlog.filter((p) => p.status === "completed").length;
  const inProgressProjects = backlog.filter((p) => p.status === "in_progress").length;
  const completedCerts = certifications.filter((c) => c.status === "completed").length;
  const inProgressCerts = certifications.filter((c) => c.status === "in_progress").length;
  const completedTasks = tasks.filter((t) => t.completed).length;

  const nowEST = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [year, month, day] = nowEST.split("-").map(Number);
  const nowDate = new Date(year, month - 1, day);
  const dayOfWeek = nowDate.getDay();
  const weekStartDate = new Date(year, month - 1, day - dayOfWeek);
  const weekStartStr = `${weekStartDate.getFullYear()}-${String(weekStartDate.getMonth() + 1).padStart(2, "0")}-${String(weekStartDate.getDate()).padStart(2, "0")}`;

  const thisWeekApplications = jobs.filter((j) => {
    if (!j.appliedDate) return false;
    const appliedEST = new Date(j.appliedDate).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    return appliedEST >= weekStartStr;
  }).length;

  const todayApplications = jobs.filter((j) => {
    if (!j.appliedDate) return false;
    const appliedEST = new Date(j.appliedDate).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    return appliedEST === nowEST;
  }).length;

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
    { id: "app-75", label: "75 Applications", description: "Persistence champion!", category: "applications", metric: "applications", threshold: 75, current: totalApplications, icon: Award },
    { id: "app-100", label: "100 Applications", description: "Century club!", category: "applications", metric: "applications", threshold: 100, current: totalApplications, icon: Rocket },
    { id: "int-1", label: "First Interview", description: "They want to meet you!", category: "interviews", metric: "interviews", threshold: 1, current: interviewCount, icon: Star },
    { id: "int-3", label: "3 Interviews", description: "Getting noticed!", category: "interviews", metric: "interviews", threshold: 3, current: interviewCount, icon: Star },
    { id: "int-5", label: "5 Interviews", description: "Interview pro!", category: "interviews", metric: "interviews", threshold: 5, current: interviewCount, icon: Trophy },
    { id: "int-10", label: "10 Interviews", description: "In high demand!", category: "interviews", metric: "interviews", threshold: 10, current: interviewCount, icon: Zap },
    { id: "offer-1", label: "First Offer", description: "You did it!", category: "interviews", metric: "offers", threshold: 1, current: offers, icon: Trophy },
    { id: "offer-2", label: "Multiple Offers", description: "Options to choose from!", category: "interviews", metric: "offers", threshold: 2, current: offers, icon: Award },
    { id: "proj-started-1", label: "Started First Project", description: "Building begins!", category: "projects", metric: "projects-started", threshold: 1, current: inProgressProjects + completedProjects, icon: Code },
    { id: "proj-done-1", label: "First Project Complete", description: "Shipped it!", category: "projects", metric: "projects-done", threshold: 1, current: completedProjects, icon: CheckCircle2 },
    { id: "proj-done-2", label: "2 Projects Complete", description: "Portfolio growing!", category: "projects", metric: "projects-done", threshold: 2, current: completedProjects, icon: Code },
    { id: "proj-done-3", label: "3 Projects Complete", description: "Solid portfolio!", category: "projects", metric: "projects-done", threshold: 3, current: completedProjects, icon: Trophy },
    { id: "proj-done-5", label: "5 Projects Complete", description: "Portfolio superstar!", category: "projects", metric: "projects-done", threshold: 5, current: completedProjects, icon: Rocket },
    { id: "cert-started-1", label: "Started First Certification", description: "Leveling up skills!", category: "certifications", metric: "certs-started", threshold: 1, current: inProgressCerts + completedCerts, icon: BookOpen },
    { id: "cert-done-1", label: "First Certification", description: "Certified!", category: "certifications", metric: "certs-done", threshold: 1, current: completedCerts, icon: GraduationCap },
    { id: "cert-done-2", label: "2 Certifications", description: "Knowledge stacker!", category: "certifications", metric: "certs-done", threshold: 2, current: completedCerts, icon: GraduationCap },
    { id: "cert-done-3", label: "3 Certifications", description: "Triple certified!", category: "certifications", metric: "certs-done", threshold: 3, current: completedCerts, icon: Award },
    { id: "cert-done-5", label: "5 Certifications", description: "Learning machine!", category: "certifications", metric: "certs-done", threshold: 5, current: completedCerts, icon: Trophy },
    { id: "streak-3", label: "3-Day Streak", description: "Consistency starting!", category: "streaks", metric: "streak", threshold: 3, current: currentStreak, icon: Flame },
    { id: "streak-5", label: "5-Day Streak", description: "Workweek warrior!", category: "streaks", metric: "streak", threshold: 5, current: currentStreak, icon: Flame },
    { id: "streak-7", label: "7-Day Streak", description: "Full week!", category: "streaks", metric: "streak", threshold: 7, current: currentStreak, icon: Flame },
    { id: "streak-14", label: "14-Day Streak", description: "Two weeks strong!", category: "streaks", metric: "streak", threshold: 14, current: currentStreak, icon: Zap },
    { id: "streak-30", label: "30-Day Streak", description: "Monthly champion!", category: "streaks", metric: "streak", threshold: 30, current: currentStreak, icon: Trophy },
    { id: "task-1", label: "First Task Done", description: "Checked something off!", category: "coach", metric: "tasks", threshold: 1, current: completedTasks, icon: CheckCircle2 },
    { id: "task-5", label: "5 Tasks Completed", description: "Getting things done!", category: "coach", metric: "tasks", threshold: 5, current: completedTasks, icon: CheckCircle2 },
    { id: "task-10", label: "10 Tasks Completed", description: "Task master!", category: "coach", metric: "tasks", threshold: 10, current: completedTasks, icon: Target },
    { id: "task-25", label: "25 Tasks Completed", description: "Productivity pro!", category: "coach", metric: "tasks", threshold: 25, current: completedTasks, icon: Zap },
    { id: "task-50", label: "50 Tasks Completed", description: "Unstoppable!", category: "coach", metric: "tasks", threshold: 50, current: completedTasks, icon: Trophy },
    { id: "win-1", label: "First Win Logged", description: "Celebrating progress!", category: "coach", metric: "wins", threshold: 1, current: totalWins, icon: Heart },
    { id: "win-5", label: "5 Wins Logged", description: "Building confidence!", category: "coach", metric: "wins", threshold: 5, current: totalWins, icon: Heart },
    { id: "win-10", label: "10 Wins Logged", description: "Win streak!", category: "coach", metric: "wins", threshold: 10, current: totalWins, icon: Award },
    { id: "notes-1", label: "First Job Notes", description: "Staying organized!", category: "applications", metric: "notes", threshold: 1, current: jobsWithNotes, icon: BookOpen },
    { id: "notes-5", label: "5 Jobs with Notes", description: "Detail oriented!", category: "applications", metric: "notes", threshold: 5, current: jobsWithNotes, icon: BookOpen },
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

  const categoryLabels: Record<string, string> = {
    applications: "Applications",
    interviews: "Interviews & Offers",
    projects: "Portfolio Projects",
    certifications: "Certifications",
    streaks: "Consistency Streaks",
    networking: "Networking",
    coach: "Daily Tasks",
  };

  const groupedAchieved = achievedMilestones.reduce((acc, m) => {
    if (!acc[m.category]) acc[m.category] = [];
    acc[m.category].push(m);
    return acc;
  }, {} as Record<string, Milestone[]>);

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
      <div className="space-y-1">
        <h1 className="text-2xl font-bold" data-testid="text-page-title">
          Wins & Progress
        </h1>
        <p className="text-muted-foreground">Celebrate how far you've come! Every step counts.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="relative overflow-visible">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-yellow-400 to-orange-500">
                <Sparkles className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-baseline gap-2">
                  <p className="text-2xl font-bold" data-testid="text-total-points">
                    {totalPoints}
                  </p>
                  <span className="text-sm text-muted-foreground">pts</span>
                </div>
                <p className="text-sm text-muted-foreground">Level {level}</p>
              </div>
            </div>
            <div className="mt-3 space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{pointsInLevel} / 100</span>
                <span>{pointsToNextLevel} to Level {level + 1}</span>
              </div>
              <Progress value={pointsInLevel} className="h-1.5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-orange-500/10">
                <Flame className="h-6 w-6 text-orange-500" />
              </div>
              <div>
                <p className="text-2xl font-bold" data-testid="text-current-streak">
                  {currentStreak}
                </p>
                <p className="text-sm text-muted-foreground">Day Streak</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-500/10">
                <Award className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold" data-testid="text-badges-earned">
                  {earnedBadges.length}
                </p>
                <p className="text-sm text-muted-foreground">Badges Earned</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green-500/10">
                <Trophy className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold" data-testid="text-milestones-achieved">
                  {achievedMilestones.length}
                </p>
                <p className="text-sm text-muted-foreground">Milestones</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="badges" className="space-y-4">
        <TabsList>
          <TabsTrigger value="badges" data-testid="tab-badges">
            <Award className="h-4 w-4 mr-2" />
            Badges
          </TabsTrigger>
          <TabsTrigger value="milestones" data-testid="tab-milestones">
            <Trophy className="h-4 w-4 mr-2" />
            Milestones
          </TabsTrigger>
          <TabsTrigger value="activity" data-testid="tab-activity">
            <Calendar className="h-4 w-4 mr-2" />
            Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value="badges" className="space-y-4">
          {earnedBadges.length === 0 ? (
            <Card>
              <CardContent className="py-12">
                <div className="text-center space-y-4">
                  <div className="flex h-16 w-16 mx-auto items-center justify-center rounded-full bg-muted">
                    <Award className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-semibold">No Badges Yet</h3>
                    <p className="text-muted-foreground max-w-sm mx-auto">
                      Complete job search tasks to earn your first badge. Apply to jobs, schedule interviews, and complete projects!
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {earnedBadges.map((badge) => {
                const IconComponent = iconMap[badge.icon] || Award;
                const colorClass = badgeCategoryColors[badge.category] || "bg-gray-500/10 border-gray-500/20 text-gray-600 dark:text-gray-400";
                return (
                  <Card 
                    key={badge.id} 
                    className={`border ${colorClass.split(' ').find(c => c.startsWith('border-'))}`}
                    data-testid={`badge-${badge.badgeId}`}
                  >
                    <CardContent className="pt-6">
                      <div className="flex items-start gap-4">
                        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${colorClass.split(' ').find(c => c.startsWith('bg-'))}`}>
                          <IconComponent className={`h-6 w-6 ${colorClass.split(' ').filter(c => c.startsWith('text-')).join(' ')}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold truncate">{badge.name}</p>
                          <p className="text-sm text-muted-foreground truncate">{badge.description}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <BadgeUI variant="secondary" className="text-xs">
                              +{badge.pointsAwarded} pts
                            </BadgeUI>
                            {badge.earnedAt && (
                              <span className="text-xs text-muted-foreground">
                                {new Date(badge.earnedAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {transactions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="h-4 w-4" />
                  Recent Points Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {transactions.slice(0, 8).map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-sm">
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
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="milestones" className="space-y-4">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Next Milestones
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {upcomingMilestones.map((milestone) => {
                  const progress = Math.round((milestone.current / milestone.threshold) * 100);
                  const CategoryIcon = categoryIcons[milestone.category];
                  return (
                    <div key={milestone.id} className="space-y-2">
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

                {upcomingMilestones.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    You've achieved all current milestones! Amazing work!
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-yellow-500" />
                  Achievements ({achievedMilestones.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {achievedMilestones.length === 0 ? (
                  <div className="text-center py-8 space-y-2">
                    <Heart className="h-12 w-12 mx-auto text-muted-foreground/50" />
                    <p className="text-muted-foreground">
                      Start your journey to unlock achievements!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-80 overflow-y-auto">
                    {Object.entries(groupedAchieved).map(([category, milestones]) => {
                      const CategoryIcon = categoryIcons[category];
                      return (
                        <div key={category} className="space-y-2">
                          <div className="flex items-center gap-2">
                            <CategoryIcon className="h-4 w-4 text-muted-foreground" />
                            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                              {categoryLabels[category]}
                            </h4>
                          </div>
                          <div className="space-y-1">
                            {milestones.map((milestone) => (
                              <div
                                key={milestone.id}
                                className="flex items-center gap-2 p-2 rounded-md bg-green-500/10"
                                data-testid={`milestone-${milestone.id}`}
                              >
                                <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                                <span className="text-sm text-green-700 dark:text-green-400 truncate">
                                  {milestone.label}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Today</span>
                  <BadgeUI variant={todayApplications > 0 ? "default" : "secondary"}>
                    {todayApplications} applications
                  </BadgeUI>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">This Week</span>
                  <BadgeUI variant="outline">{thisWeekApplications} applications</BadgeUI>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Total Applied</span>
                  <BadgeUI variant="outline">{totalApplications}</BadgeUI>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Longest Streak</span>
                  <BadgeUI variant="outline" className="gap-1">
                    <Flame className="h-3 w-3" />
                    {longestStreak} days
                  </BadgeUI>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Progress Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Interviews</span>
                  <BadgeUI variant="outline" className="gap-1">
                    <Star className="h-3 w-3" />
                    {interviewCount}
                  </BadgeUI>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Projects Done</span>
                  <BadgeUI variant="outline" className="gap-1">
                    <Code className="h-3 w-3" />
                    {completedProjects}
                  </BadgeUI>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Certifications</span>
                  <BadgeUI variant="outline" className="gap-1">
                    <GraduationCap className="h-3 w-3" />
                    {completedCerts}
                  </BadgeUI>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Tasks Completed</span>
                  <BadgeUI variant="outline" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    {completedTasks}
                  </BadgeUI>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {offers > 0 && (
        <Card className="border-yellow-500/50 bg-yellow-500/5">
          <CardContent className="pt-6 text-center">
            <PartyPopper className="h-12 w-12 mx-auto text-yellow-500 mb-4" />
            <h3 className="text-xl font-bold mb-2">Congratulations!</h3>
            <p className="text-muted-foreground">
              You have {offers} offer{offers > 1 ? "s" : ""}! Your hard work is paying off.
            </p>
          </CardContent>
        </Card>
      )}

      <Card className="bg-muted/30">
        <CardContent className="py-6">
          <div className="text-center space-y-2">
            <p className="text-sm text-muted-foreground">Remember:</p>
            <p className="text-lg font-medium">
              "Progress, not perfection, is what we should be asking of ourselves."
            </p>
            <p className="text-xs text-muted-foreground">- Julia Cameron</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
