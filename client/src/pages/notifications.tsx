import { useQuery, useMutation } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  Bell,
  AlertCircle,
  AlertTriangle,
  Info,
  PartyPopper,
  ArrowRight,
  Mail,
  Briefcase,
  Clock,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Check,
} from "lucide-react";
import type { Job, JobFollowup } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface SmartAlert {
  id: string;
  type: "warning" | "info" | "success" | "urgent";
  title: string;
  message: string;
  action?: string;
  actionUrl?: string;
}

interface DueFollowup extends JobFollowup {
  job?: Job;
}

export default function Notifications() {
  useDocumentTitle("Notifications");
  const { toast } = useToast();

  const { data: smartAlerts = [], isLoading: loadingAlerts } = useQuery<SmartAlert[]>({
    queryKey: ["/api/smart-alerts"],
  });

  const { data: dueFollowups = [], isLoading: loadingFollowups } = useQuery<DueFollowup[]>({
    queryKey: ["/api/followups/due"],
  });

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

  const urgentAlerts = smartAlerts.filter(a => a.type === "urgent");
  const warningAlerts = smartAlerts.filter(a => a.type === "warning");
  const infoAlerts = smartAlerts.filter(a => a.type === "info" || a.type === "success");

  const totalCount = smartAlerts.length + dueFollowups.length;
  const urgentCount = urgentAlerts.length;

  const isLoading = loadingAlerts || loadingFollowups;

  const getAlertIcon = (type: string) => {
    switch (type) {
      case "urgent": return AlertCircle;
      case "warning": return AlertTriangle;
      case "success": return PartyPopper;
      default: return Info;
    }
  };

  const getAlertColor = (type: string) => {
    switch (type) {
      case "urgent": return "text-destructive";
      case "warning": return "text-yellow-600 dark:text-yellow-400";
      case "success": return "text-green-600 dark:text-green-400";
      default: return "text-blue-600 dark:text-blue-400";
    }
  };

  const getAlertBg = (type: string) => {
    switch (type) {
      case "urgent": return "border-destructive/30 bg-destructive/5";
      case "warning": return "border-yellow-500/30 bg-yellow-500/5";
      case "success": return "border-green-500/30 bg-green-500/5";
      default: return "border-blue-500/30 bg-blue-500/5";
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Bell className="h-6 w-6" />
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Notifications</h1>
          {totalCount > 0 && (
            <Badge variant={urgentCount > 0 ? "destructive" : "secondary"}>
              {totalCount}
            </Badge>
          )}
        </div>
      </div>

      {urgentCount > 0 && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="py-4">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <span className="font-semibold">
                {urgentCount} urgent {urgentCount === 1 ? "item" : "items"} need your attention
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="all" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="all" data-testid="tab-all">
            All ({totalCount})
          </TabsTrigger>
          <TabsTrigger value="followups" data-testid="tab-followups">
            Follow-ups ({dueFollowups.length})
          </TabsTrigger>
          <TabsTrigger value="alerts" data-testid="tab-alerts">
            Alerts ({smartAlerts.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4 space-y-3">
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : totalCount === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <CheckCircle2 className="h-12 w-12 mx-auto text-green-500 mb-3" />
                <p className="text-lg font-medium">All caught up!</p>
                <p className="text-muted-foreground">No notifications right now.</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {urgentAlerts.map((alert) => {
                const Icon = getAlertIcon(alert.type);
                return (
                  <Card key={alert.id} className={getAlertBg(alert.type)} data-testid={`notification-${alert.id}`}>
                    <CardContent className="py-4">
                      <div className="flex items-start gap-3">
                        <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${getAlertColor(alert.type)}`} />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="destructive" className="text-xs">Urgent</Badge>
                            </div>
                            <p className="font-semibold">{alert.title}</p>
                            <p className="text-sm text-muted-foreground">{alert.message}</p>
                          </div>
                          {alert.action && alert.actionUrl && (
                            <Link href={alert.actionUrl}>
                              <Button size="sm" data-testid={`button-action-${alert.id}`}>
                                {alert.action}
                                <ArrowRight className="h-4 w-4 ml-1" />
                              </Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}

              {dueFollowups.map((followup) => (
                <Card key={`followup-${followup.id}`} className="border-amber-500/30 bg-amber-500/5" data-testid={`notification-followup-${followup.id}`}>
                  <CardContent className="py-4">
                    <div className="flex items-start gap-3">
                      <Mail className="h-5 w-5 mt-0.5 shrink-0 text-amber-500" />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="outline" className="text-xs border-amber-500/50 text-amber-700 dark:text-amber-400">
                              <Clock className="h-3 w-3 mr-1" />
                              Follow-up
                            </Badge>
                          </div>
                          <p className="font-semibold">
                            Follow up with {followup.job?.company}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {followup.job?.title} - Follow-up #{followup.sequence}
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
                            data-testid={`button-mark-sent-${followup.id}`}
                          >
                            <Check className="h-4 w-4 mr-2" />
                            Mark Sent
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}

              {warningAlerts.map((alert) => {
                const Icon = getAlertIcon(alert.type);
                return (
                  <Card key={alert.id} className={getAlertBg(alert.type)} data-testid={`notification-${alert.id}`}>
                    <CardContent className="py-4">
                      <div className="flex items-start gap-3">
                        <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${getAlertColor(alert.type)}`} />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div>
                            <p className="font-semibold">{alert.title}</p>
                            <p className="text-sm text-muted-foreground">{alert.message}</p>
                          </div>
                          {alert.action && alert.actionUrl && (
                            <Link href={alert.actionUrl}>
                              <Button size="sm" variant="outline" data-testid={`button-action-${alert.id}`}>
                                {alert.action}
                                <ArrowRight className="h-4 w-4 ml-1" />
                              </Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}

              {infoAlerts.map((alert) => {
                const Icon = getAlertIcon(alert.type);
                return (
                  <Card key={alert.id} className={getAlertBg(alert.type)} data-testid={`notification-${alert.id}`}>
                    <CardContent className="py-4">
                      <div className="flex items-start gap-3">
                        <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${getAlertColor(alert.type)}`} />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div>
                            <p className="font-semibold">{alert.title}</p>
                            <p className="text-sm text-muted-foreground">{alert.message}</p>
                          </div>
                          {alert.action && alert.actionUrl && (
                            <Link href={alert.actionUrl}>
                              <Button size="sm" variant="ghost" data-testid={`button-action-${alert.id}`}>
                                {alert.action}
                                <ArrowRight className="h-4 w-4 ml-1" />
                              </Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </>
          )}
        </TabsContent>

        <TabsContent value="followups" className="mt-4 space-y-3">
          {loadingFollowups ? (
            <div className="space-y-3">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : dueFollowups.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Mail className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                <p className="text-lg font-medium">No follow-ups due</p>
                <p className="text-muted-foreground">Check back later!</p>
              </CardContent>
            </Card>
          ) : (
            dueFollowups.map((followup) => (
              <Card key={`followup-${followup.id}`} className="border-amber-500/30 bg-amber-500/5" data-testid={`followup-card-${followup.id}`}>
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <Mail className="h-5 w-5 mt-0.5 shrink-0 text-amber-500" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div>
                        <p className="font-semibold">
                          {followup.job?.title} at {followup.job?.company}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Follow-up #{followup.sequence} - Due {new Date(followup.scheduledDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Button
                          size="sm"
                          onClick={() => generateFollowupEmailMutation.mutate(followup.id)}
                          disabled={generateFollowupEmailMutation.isPending}
                          data-testid={`button-generate-followup-${followup.id}`}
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
                          data-testid={`button-sent-followup-${followup.id}`}
                        >
                          <Check className="h-4 w-4 mr-2" />
                          Mark Sent
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="alerts" className="mt-4 space-y-3">
          {loadingAlerts ? (
            <div className="space-y-3">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : smartAlerts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <CheckCircle2 className="h-12 w-12 mx-auto text-green-500 mb-3" />
                <p className="text-lg font-medium">No alerts</p>
                <p className="text-muted-foreground">You're all good!</p>
              </CardContent>
            </Card>
          ) : (
            smartAlerts.map((alert) => {
              const Icon = getAlertIcon(alert.type);
              return (
                <Card key={alert.id} className={getAlertBg(alert.type)} data-testid={`alert-card-${alert.id}`}>
                  <CardContent className="py-4">
                    <div className="flex items-start gap-3">
                      <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${getAlertColor(alert.type)}`} />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div>
                          {alert.type === "urgent" && (
                            <Badge variant="destructive" className="text-xs mb-1">Urgent</Badge>
                          )}
                          <p className="font-semibold">{alert.title}</p>
                          <p className="text-sm text-muted-foreground">{alert.message}</p>
                        </div>
                        {alert.action && alert.actionUrl && (
                          <Link href={alert.actionUrl}>
                            <Button 
                              size="sm" 
                              variant={alert.type === "urgent" ? "default" : "outline"}
                              data-testid={`button-alert-${alert.id}`}
                            >
                              {alert.action}
                              <ArrowRight className="h-4 w-4 ml-1" />
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
