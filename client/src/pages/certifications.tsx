import { useQuery, useMutation } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { 
  GraduationCap, 
  ExternalLink, 
  Clock, 
  Play,
  CheckCircle2,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Certification } from "@shared/schema";

export default function Certifications() {
  useDocumentTitle("Certifications");
  const { toast } = useToast();

  const { data: certifications, isLoading } = useQuery<Certification[]>({
    queryKey: ["/api/certifications"],
  });

  const startWorkingMutation = useMutation({
    mutationFn: async (certId: number) => {
      const res = await apiRequest("PATCH", `/api/certifications/${certId}`, {
        status: "in_progress",
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/certifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ 
        title: "Started certification!", 
        description: "A daily task has been added automatically to help you stay on track." 
      });
    },
    onError: () => {
      toast({ title: "Failed to start certification", variant: "destructive" });
    },
  });

  const markCompleteMutation = useMutation({
    mutationFn: async (certId: number) => {
      const res = await apiRequest("PATCH", `/api/certifications/${certId}`, {
        status: "completed",
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/certifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Congratulations on completing the certification!" });
      setTimeout(() => {
        toast({
          title: "Update Your LinkedIn!",
          description: "Add this certification to your LinkedIn profile - recruiters love to see continuous learning!",
        });
      }, 1500);
    },
  });

  const inProgressCerts = certifications?.filter(c => c.status === "in_progress") || [];
  const completedCerts = certifications?.filter(c => c.status === "completed") || [];
  const notStartedCerts = certifications?.filter(c => c.status === "not_started") || [];

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-5xl mx-auto">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8 max-w-5xl mx-auto">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <GraduationCap className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Free Certifications</h1>
        </div>
        <p className="text-muted-foreground text-lg">
          Build your skills with these free resources. Starting a certification will automatically add it to your daily tasks!
        </p>
      </div>

      {inProgressCerts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">In Progress</h2>
            <Badge variant="secondary">{inProgressCerts.length}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            These certifications are in your daily tasks. Keep going!
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {inProgressCerts.map((cert) => (
              <CertCard 
                key={cert.id} 
                cert={cert}
                onStart={() => startWorkingMutation.mutate(cert.id)}
                onComplete={() => markCompleteMutation.mutate(cert.id)}
                isLoading={startWorkingMutation.isPending || markCompleteMutation.isPending}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Recommended for You</h2>
          <Badge variant="secondary">{notStartedCerts.length}</Badge>
        </div>
        <p className="text-muted-foreground">
          These certifications will strengthen your portfolio and help you stand out to employers.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {notStartedCerts.map((cert) => (
            <CertCard 
              key={cert.id} 
              cert={cert}
              onStart={() => startWorkingMutation.mutate(cert.id)}
              onComplete={() => markCompleteMutation.mutate(cert.id)}
              isLoading={startWorkingMutation.isPending || markCompleteMutation.isPending}
            />
          ))}
        </div>
      </section>

      {completedCerts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            <h2 className="text-xl font-semibold">Completed</h2>
            <Badge variant="secondary">{completedCerts.length}</Badge>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {completedCerts.map((cert) => (
              <CertCard 
                key={cert.id} 
                cert={cert}
                onStart={() => {}}
                onComplete={() => {}}
                isLoading={false}
                isCompleted
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CertCard({ 
  cert, 
  onStart,
  onComplete,
  isLoading,
  isCompleted = false,
}: { 
  cert: Certification;
  onStart: () => void;
  onComplete: () => void;
  isLoading: boolean;
  isCompleted?: boolean;
}) {
  const isInProgress = cert.status === "in_progress";
  
  return (
    <Card className={isCompleted ? "opacity-75" : ""} data-testid={`card-cert-${cert.id}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base leading-tight">{cert.name}</CardTitle>
            <CardDescription className="flex items-center gap-2 mt-1 flex-wrap">
              <span>{cert.provider}</span>
              {cert.estimatedHours && (
                <>
                  <span className="text-muted-foreground">|</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {cert.estimatedHours}h
                  </span>
                </>
              )}
            </CardDescription>
          </div>
          {isCompleted && (
            <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
          )}
          {isInProgress && !isCompleted && (
            <Badge variant="secondary" className="shrink-0">In Progress</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {cert.description}
        </p>

        {cert.skills && cert.skills.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {cert.skills.slice(0, 4).map((skill) => (
              <Badge key={skill} variant="outline" className="text-xs">
                {skill}
              </Badge>
            ))}
            {cert.skills.length > 4 && (
              <Badge variant="outline" className="text-xs">
                +{cert.skills.length - 4} more
              </Badge>
            )}
          </div>
        )}

        {isInProgress && (
          <Progress value={25} className="h-2" />
        )}

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            asChild
            data-testid={`button-open-cert-${cert.id}`}
          >
            <a href={cert.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4 mr-1" />
              Open Course
            </a>
          </Button>

          {!isCompleted && !isInProgress && (
            <Button
              variant="default"
              size="sm"
              onClick={onStart}
              disabled={isLoading}
              data-testid={`button-start-cert-${cert.id}`}
            >
              <Play className="h-4 w-4 mr-1" />
              Start Working
            </Button>
          )}

          {isInProgress && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onComplete}
              disabled={isLoading}
              data-testid={`button-complete-cert-${cert.id}`}
            >
              <CheckCircle2 className="h-4 w-4 mr-1" />
              Mark Complete
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
