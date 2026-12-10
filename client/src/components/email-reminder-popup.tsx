import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Mail, Check, Bell } from "lucide-react";

export function EmailReminderPopup() {
  const [showPopup, setShowPopup] = useState(false);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const checkTime = () => {
      const now = new Date();
      const eastCoastHour = getEastCoastHour(now);
      const today = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
      const dismissedDate = localStorage.getItem("emailReminderDismissed");
      const popupShownToday = localStorage.getItem("emailReminderPopupShown");
      
      if (dismissedDate === today) {
        return;
      }

      if (popupShownToday === today) {
        return;
      }

      if (eastCoastHour >= 15) {
        setShowPopup(true);
        localStorage.setItem("emailReminderPopupShown", today);
      }
    };

    checkTime();

    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);

  const getEastCoastHour = (date: Date): number => {
    const timeString = date.toLocaleString("en-US", {
      timeZone: "America/New_York",
      hour: "numeric",
      hour12: false,
    });
    return parseInt(timeString, 10);
  };

  const handleDismiss = () => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    localStorage.setItem("emailReminderDismissed", today);
    setShowPopup(false);
  };

  const handleGoToEmail = () => {
    handleDismiss();
    setLocation("/");
  };

  return (
    <Dialog open={showPopup} onOpenChange={setShowPopup}>
      <DialogContent className="max-w-md" data-testid="dialog-email-reminder-popup">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 animate-pulse">
              <Bell className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl">Time to check your email</DialogTitle>
          </div>
          <DialogDescription className="text-base pt-2">
            It's past 3 PM and you haven't checked your email yet today. Recruiters and hiring managers may have responded to your applications.
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex flex-col gap-3 pt-4">
          <Button
            onClick={handleGoToEmail}
            className="w-full"
            data-testid="button-go-check-email"
          >
            <Mail className="h-4 w-4 mr-2" />
            I'll check it now
          </Button>
          <Button
            variant="outline"
            onClick={handleDismiss}
            className="w-full"
            data-testid="button-already-checked-email"
          >
            <Check className="h-4 w-4 mr-2" />
            Already checked
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
