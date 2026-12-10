import { useLocation, Link } from "wouter";
import {
  Briefcase,
  Layers,
  Settings,
  FileText,
  GraduationCap,
  Calendar,
  Newspaper,
  Users,
  Lightbulb,
  Target,
  Bell,
  Trophy,
  Compass,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";

const mainItems = [
  { title: "Today's Game Plan", url: "/", icon: Target },
  { title: "Job Pipeline", url: "/jobs", icon: Briefcase },
  { title: "Outreach", url: "/outreach", icon: Users },
  { title: "Cover Letter", url: "/cover-letter", icon: FileText },
  { title: "Project Backlog", url: "/portfolio", icon: Layers },
  { title: "Certifications", url: "/certifications", icon: GraduationCap },
  { title: "Job Intel", url: "/research", icon: Newspaper },
  { title: "Hiring Tips", url: "/hiring-tips", icon: Lightbulb },
  { title: "Weekly HQ", url: "/weekly", icon: Calendar },
  { title: "Wins & Progress", url: "/wins", icon: Trophy },
  { title: "Notifications", url: "/notifications", icon: Bell },
];

const settingsItems = [
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className={isCollapsed ? "p-2" : "p-4"}>
        <div className="flex items-center gap-3">
          <div
            className={`rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 ${isCollapsed ? "h-8 w-8" : "h-10 w-10"}`}
            aria-hidden="true"
          >
            <Compass className="h-5 w-5" />
          </div>
          {!isCollapsed && (
            <div>
              <h1 className="text-lg font-semibold">Career Tracker</h1>
              <p className="text-xs text-muted-foreground">Your job search guide</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    data-testid={`nav-${item.title.toLowerCase().replace(/['\s]/g, "-")}`}
                  >
                    <Link href={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-2">
        <SidebarMenu>
          {settingsItems.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                asChild
                isActive={location === item.url}
                data-testid={`nav-${item.title.toLowerCase()}`}
              >
                <Link href={item.url}>
                  <item.icon className="h-4 w-4" />
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
