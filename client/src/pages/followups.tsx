import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { ArrowLeft } from "lucide-react";
import { FollowupsPanel } from "@/components/followups-panel";

export default function FollowupsPage() {
  useDocumentTitle("Follow-ups");
  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Follow-up Center</h1>
          <p className="text-muted-foreground">
            Send follow-up emails to stay top of mind with hiring managers
          </p>
        </div>
      </div>

      <FollowupsPanel showHeader={false} />
    </div>
  );
}
