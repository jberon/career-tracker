import { createContext, useContext, useState, useCallback, useEffect } from "react";
import { useLocation } from "wouter";

interface UserActivity {
  currentPage: string;
  pageName: string;
  recentActions: string[];
  lastActionTime: Date | null;
  sessionStartTime: Date;
}

interface UserActivityContextType {
  activity: UserActivity;
  trackAction: (action: string) => void;
  getContextSummary: () => string;
}

const pageNames: Record<string, string> = {
  "/": "Game Plan",
  "/game-plan": "Game Plan",
  "/jobs": "Job Pipeline",
  "/research": "Job Intel",
  "/portfolio": "Project Backlog",
  "/weekly": "Weekly HQ",
  "/wins": "Wins & Progress",
  "/settings": "Settings",
  "/chat": "AI Coach",
  "/files": "Important Files",
};

const pageDescriptions: Record<string, string> = {
  "/": "planning daily tasks and reviewing progress",
  "/game-plan": "planning daily tasks and reviewing progress",
  "/jobs": "managing job applications in the pipeline",
  "/research": "researching companies that are hiring before applying",
  "/portfolio": "working on portfolio projects to build skills",
  "/weekly": "reviewing weekly metrics and planning ahead",
  "/wins": "celebrating achievements and tracking milestones",
  "/settings": "configuring profile and preferences",
  "/chat": "chatting with the AI coach for guidance",
  "/files": "managing important documents and links",
};

const UserActivityContext = createContext<UserActivityContextType | null>(null);

export function UserActivityProvider({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [activity, setActivity] = useState<UserActivity>({
    currentPage: location,
    pageName: pageNames[location] || "Unknown",
    recentActions: [],
    lastActionTime: null,
    sessionStartTime: new Date(),
  });

  useEffect(() => {
    setActivity((prev) => ({
      ...prev,
      currentPage: location,
      pageName: pageNames[location] || "Unknown",
    }));
  }, [location]);

  const trackAction = useCallback((action: string) => {
    setActivity((prev) => ({
      ...prev,
      recentActions: [action, ...prev.recentActions].slice(0, 10),
      lastActionTime: new Date(),
    }));
  }, []);

  const getContextSummary = useCallback(() => {
    const pageName = pageNames[activity.currentPage] || "the app";
    const pageDesc = pageDescriptions[activity.currentPage] || "using the app";
    const recentActionsText = activity.recentActions.length > 0
      ? `Recent actions: ${activity.recentActions.slice(0, 3).join(", ")}.`
      : "";
    
    return `The user is currently on the "${pageName}" page, ${pageDesc}. ${recentActionsText}`;
  }, [activity]);

  return (
    <UserActivityContext.Provider value={{ activity, trackAction, getContextSummary }}>
      {children}
    </UserActivityContext.Provider>
  );
}

export function useUserActivity() {
  const context = useContext(UserActivityContext);
  if (!context) {
    throw new Error("useUserActivity must be used within UserActivityProvider");
  }
  return context;
}
