import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Timer,
  GraduationCap,
  Layers,
  BarChart3,
  Settings,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  section: "Workspace" | "System";
  subtitle: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: LayoutDashboard,
    section: "Workspace",
    subtitle: "Daily academic summary, schedule & active priorities",
  },
  {
    label: "Subjects",
    href: "/subjects",
    icon: BookOpen,
    section: "Workspace",
    subtitle: "Course catalog, weekly hour targets & color tags",
  },
  {
    label: "Timetable",
    href: "/timetable",
    icon: CalendarDays,
    section: "Workspace",
    subtitle: "Weekly Monday–Sunday class & self-study schedule",
  },
  {
    label: "Homework & Tasks",
    href: "/tasks",
    icon: CheckSquare,
    section: "Workspace",
    subtitle: "Assignments, deadlines & priority tracking",
  },
  {
    label: "Focus Mode",
    href: "/focus",
    icon: Timer,
    section: "Workspace",
    subtitle: "Distraction-free Pomodoro & deep work workspace",
  },
  {
    label: "Exams",
    href: "/exams",
    icon: GraduationCap,
    section: "Workspace",
    subtitle: "Upcoming assessments, exam rooms & countdowns",
  },
  {
    label: "Study Vault",
    href: "/vault",
    icon: Layers,
    section: "Workspace",
    subtitle: "Formulas, mistake logs & active recall flashcards",
  },
  {
    label: "Progress Analytics",
    href: "/analytics",
    icon: BarChart3,
    section: "Workspace",
    subtitle: "Study hour trends, subject distribution & completion rate",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    section: "System",
    subtitle: "Student profile, appearance & notification preferences",
  },
];

export function getNavItemByPath(pathname: string): NavItem {
  return (
    NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    ) ?? NAV_ITEMS[0]
  );
}
