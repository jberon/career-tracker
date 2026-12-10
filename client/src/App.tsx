import { Button } from "@/components/ui/button";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { CoachChat } from "@/components/coach-chat";
import { EmailReminderPopup } from "@/components/email-reminder-popup";
import { UserActivityProvider } from "@/contexts/UserActivityContext";
import { ErrorBoundary } from "@/components/error-boundary";
import NotFound from "@/pages/not-found";
import GamePlan from "@/pages/game-plan";
import JobBoard from "@/pages/job-board";
import CoverLetter from "@/pages/cover-letter";
import PortfolioBacklog from "@/pages/portfolio-backlog";
import ProjectDetail from "@/pages/project-detail";
import InterviewPrep from "@/pages/interview-prep";
import Settings from "@/pages/settings";
import Certifications from "@/pages/certifications";
import WeeklyHQ from "@/pages/weekly-hq";
import Research from "@/pages/research";
import Outreach from "@/pages/outreach";
import HiringTips from "@/pages/hiring-tips";
import Followups from "@/pages/followups";
import Notifications from "@/pages/notifications";
import WinsProgress from "@/pages/wins-progress";
import ImportantFiles from "@/pages/important-files";
import AuthPage from "@/pages/auth";
import Onboarding from "@/pages/onboarding";
import { useAuth } from "@/hooks/use-auth";
import type { Settings as UserSettings } from "@shared/schema";

function WrappedRoute({ component: Component }: { component: () => JSX.Element }) {
  return (
    <ErrorBoundary>
      <Component />
    </ErrorBoundary>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/">{() => <WrappedRoute component={GamePlan} />}</Route>
      <Route path="/jobs">{() => <WrappedRoute component={JobBoard} />}</Route>
      <Route path="/cover-letter">{() => <WrappedRoute component={CoverLetter} />}</Route>
      <Route path="/portfolio">{() => <WrappedRoute component={PortfolioBacklog} />}</Route>
      <Route path="/portfolio/:id">{() => <WrappedRoute component={ProjectDetail} />}</Route>
      <Route path="/interview/:jobId">{() => <WrappedRoute component={InterviewPrep} />}</Route>
      <Route path="/certifications">{() => <WrappedRoute component={Certifications} />}</Route>
      <Route path="/research">{() => <WrappedRoute component={Research} />}</Route>
      <Route path="/outreach">{() => <WrappedRoute component={Outreach} />}</Route>
      <Route path="/hiring-tips">{() => <WrappedRoute component={HiringTips} />}</Route>
      <Route path="/followups">{() => <WrappedRoute component={Followups} />}</Route>
      <Route path="/notifications">{() => <WrappedRoute component={Notifications} />}</Route>
      <Route path="/weekly">{() => <WrappedRoute component={WeeklyHQ} />}</Route>
      <Route path="/wins">{() => <WrappedRoute component={WinsProgress} />}</Route>
      <Route path="/important-files">{() => <WrappedRoute component={ImportantFiles} />}</Route>
      <Route path="/settings">{() => <WrappedRoute component={Settings} />}</Route>
      <Route>{() => <WrappedRoute component={NotFound} />}</Route>
    </Switch>
  );
}

function AppContent() {
  const [location] = useLocation();
  const showCoachChat = location !== "/jobs";

  const style = {
    "--sidebar-width": "13rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <>
      <SidebarProvider defaultOpen={true} style={style as React.CSSProperties}>
        <div className="flex h-screen w-full">
          <AppSidebar />
          <div className="flex flex-col flex-1 overflow-hidden">
            <header className="flex items-center justify-between gap-2 px-3 py-2 border-b bg-background sticky top-0 z-50">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <ThemeToggle />
            </header>
            <main className="flex-1 overflow-y-auto">
              <Router />
            </main>
          </div>
        </div>
      </SidebarProvider>
      {showCoachChat && <CoachChat />}
      <EmailReminderPopup />
    </>
  );
}

function FullPageSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center" role="status" aria-label="Loading">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden="true" />
    </div>
  );
}

// Applies the signed-in user's comfort preferences as classes on <html>
function usePreferenceClasses(settings: Partial<UserSettings> | undefined) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("reduce-motion", !!settings?.reducedMotion);
    root.classList.toggle("high-contrast", settings?.contrastMode === "high");
    return () => root.classList.remove("reduce-motion", "high-contrast");
  }, [settings?.reducedMotion, settings?.contrastMode]);
}

function SignedInApp() {
  const { data: settings, isLoading, isError, refetch } = useQuery<Partial<UserSettings>>({ queryKey: ["/api/settings"] });
  usePreferenceClasses(settings);

  if (isLoading) return <FullPageSpinner />;
  if (isError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-muted-foreground">We could not load your settings. Your data is safe.</p>
        <Button onClick={() => refetch()} data-testid="button-retry-settings">Try again</Button>
      </div>
    );
  }
  if (!settings?.onboardingCompleted) {
    return <Onboarding settings={settings ?? {}} />;
  }
  return (
    <UserActivityProvider>
      <AppContent />
    </UserActivityProvider>
  );
}

function AuthGate() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullPageSpinner />;
  if (!user) return <AuthPage />;
  return <SignedInApp />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <AuthGate />
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
