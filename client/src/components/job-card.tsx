import { formatDistanceToNow } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  ExternalLink,
  MapPin,
  Building2,
  Calendar,
  GripVertical,
  Sparkles,
  Clock,
  Check,
} from "lucide-react";
import { SiLinkedin, SiIndeed } from "react-icons/si";
import { JobAIHelper } from "@/components/job-ai-helper";
import { isLinkedInUrl, isIndeedUrl } from "@/lib/job-utils";
import type { Job } from "@shared/schema";

export function JobSourceIcon({ url, className }: { url: string | null | undefined; className?: string }) {
  if (isLinkedInUrl(url)) return <SiLinkedin className={className} />;
  if (isIndeedUrl(url)) return <SiIndeed className={className} />;
  return <ExternalLink className={className} />;
}

export function DraggableJobCard({ 
  job, 
  onClick,
  compact = false,
  interviewMode = false,
  onPrepClick,
}: { 
  job: Job; 
  onClick: () => void;
  compact?: boolean;
  interviewMode?: boolean;
  onPrepClick?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `job-${job.id}`,
    data: { job },
  });

  const style = transform ? {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
  } : undefined;

  if (interviewMode) {
    return (
      <Card
        ref={setNodeRef}
        style={style}
        className={`cursor-grab hover-elevate ${isDragging ? 'opacity-50' : ''}`}
        data-testid={`card-interview-${job.id}`}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div 
              className="flex items-center gap-3 flex-1 cursor-pointer min-w-0"
              onClick={onClick}
            >
              <div className="h-10 w-10 rounded-md bg-purple-500/10 flex items-center justify-center flex-shrink-0">
                <Building2 className="h-5 w-5 text-purple-600" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold truncate">{job.company}</p>
                <p className="text-sm text-muted-foreground truncate">{job.title}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {job.interviewPrepData && (
                <Badge variant="secondary" className="bg-green-500/10 text-green-700">
                  <Check className="h-3 w-3 mr-1" />
                  Prepped
                </Badge>
              )}
              <button 
                {...attributes} 
                {...listeners}
                className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary"
                aria-label={`Drag ${job.company} job card`}
                type="button"
              >
                <GripVertical className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
          </div>
          
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" />
            <span>{job.location || "Remote"}</span>
            {job.appliedDate && (
              <>
                <span className="text-muted-foreground/50">|</span>
                <Calendar className="h-3 w-3" />
                <span>Applied {formatDistanceToNow(new Date(job.appliedDate), { addSuffix: true })}</span>
              </>
            )}
          </div>
          
          <div className="flex items-center gap-2 pt-1">
            <Button 
              size="sm" 
              className="flex-1"
              onClick={(e) => {
                e.stopPropagation();
                onPrepClick?.();
              }}
              data-testid={`button-prep-${job.id}`}
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              {job.interviewPrepData ? "Review Prep" : "Prepare Now"}
            </Button>
            {job.jobUrl && (
              <Button 
                size="sm" 
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  window.open(job.jobUrl!, "_blank");
                }}
                data-testid={`button-job-link-${job.id}`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={`cursor-grab hover-elevate ${isDragging ? 'opacity-50' : ''}`}
      data-testid={`job-card-${job.id}`}
    >
      <CardContent className={compact ? "p-2 space-y-1" : "p-3 space-y-1.5"}>
        <div className="flex items-center justify-between gap-2">
          <div 
            className="flex items-center gap-2 flex-1 cursor-pointer min-w-0"
            onClick={onClick}
          >
            <div className={`${compact ? "h-6 w-6" : "h-7 w-7"} rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0`}>
              <Building2 className={compact ? "h-3 w-3 text-primary" : "h-3.5 w-3.5 text-primary"} />
            </div>
            <div className="min-w-0 flex-1">
              <p className={`font-medium truncate ${compact ? "text-xs" : "text-sm"}`}>{job.company}</p>
              {!compact && (
                <p className="text-xs text-muted-foreground truncate">
                  {job.title}
                </p>
              )}
            </div>
          </div>
          <button 
            {...attributes} 
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary flex-shrink-0"
            aria-label={`Drag ${job.company} job card`}
            type="button"
          >
            <GripVertical className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
        {compact ? (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Clock className="h-2.5 w-2.5" />
            <span>{formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}</span>
            {job.jobUrl && (
              <a
                href={job.jobUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-primary ml-auto"
                data-testid={`link-job-url-${job.id}`}
              >
                <JobSourceIcon url={job.jobUrl} className="h-3 w-3" />
              </a>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <Badge
              variant={
                job.locationType === "remote"
                  ? "default"
                  : job.locationType === "in-person"
                  ? "secondary"
                  : "outline"
              }
              className="text-xs"
            >
              {job.locationType === "remote"
                ? "Remote"
                : job.locationType === "in-person"
                ? "In-Person"
                : "Hybrid"}
            </Badge>
            <span className="text-xs text-muted-foreground truncate">
              {job.location}
            </span>
            {job.status === "applied" && job.appliedDate && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                {formatDistanceToNow(new Date(job.appliedDate), { addSuffix: true })}
              </span>
            )}
            <div className="flex items-center gap-1 ml-auto">
              <JobAIHelper 
                job={job} 
                trigger={
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6" 
                    onClick={(e) => e.stopPropagation()}
                    data-testid={`button-ask-ai-${job.id}`}
                  >
                    <Sparkles className="h-3 w-3 text-primary" />
                  </Button>
                } 
              />
              {job.jobUrl && (
                <a
                  href={job.jobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  data-testid={`link-job-url-${job.id}`}
                >
                  <JobSourceIcon url={job.jobUrl} className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
