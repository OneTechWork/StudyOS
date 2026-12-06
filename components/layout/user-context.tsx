"use client";

import * as React from "react";
import type { SubjectColor } from "@/types";

export interface GlobalSearchItem {
  id: string;
  title: string;
  subtitle: string;
  type: "Subject" | "Task" | "Exam";
  href: string;
}

export interface WorkspaceNotificationItem {
  id: string;
  title: string;
  body: string;
  category: string;
  url: string;
  isRead: boolean;
  createdAt: string;
}

export interface WorkspaceUser {
  id: string;
  fullName: string;
  email: string;
  className: string | null;
  avatarColor: SubjectColor;
}

const WorkspaceUserContext = React.createContext<WorkspaceUser | null>(null);

export function WorkspaceUserProvider({
  user,
  children,
}: {
  user: WorkspaceUser;
  children: React.ReactNode;
}) {
  return (
    <WorkspaceUserContext.Provider value={user}>
      {children}
    </WorkspaceUserContext.Provider>
  );
}

export function useWorkspaceUser(): WorkspaceUser {
  const context = React.useContext(WorkspaceUserContext);
  if (!context) {
    throw new Error(
      "useWorkspaceUser must be used within a WorkspaceUserProvider",
    );
  }
  return context;
}
