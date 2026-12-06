"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SubjectColor } from "@/types";

export interface SubjectMutationInput {
  name: string;
  code: string;
  teacher: string;
  color: SubjectColor;
  targetHoursPerWeek: number;
}

export interface ActionResult {
  success: boolean;
  error?: string;
}

const ALLOWED_COLORS: ReadonlySet<SubjectColor> = new Set([
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
]);

function validateSubjectInput(input: SubjectMutationInput): {
  valid: boolean;
  error?: string;
  sanitized?: {
    name: string;
    code: string | null;
    teacher: string | null;
    color: SubjectColor;
    target_hours_per_week: number;
  };
} {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    return {
      valid: false,
      error: "Subject name must be between 2 and 80 characters.",
    };
  }

  const code = input.code.trim().toUpperCase();
  if (code.length > 20) {
    return {
      valid: false,
      error: "Course code cannot exceed 20 characters.",
    };
  }

  const teacher = input.teacher.trim();
  if (teacher.length > 80) {
    return {
      valid: false,
      error: "Teacher name cannot exceed 80 characters.",
    };
  }

  const color: SubjectColor = ALLOWED_COLORS.has(input.color)
    ? input.color
    : "violet";

  const targetHours = Number(input.targetHoursPerWeek);
  if (Number.isNaN(targetHours) || targetHours < 0.5 || targetHours > 60) {
    return {
      valid: false,
      error: "Weekly target hours must be between 0.5 and 60.",
    };
  }

  return {
    valid: true,
    sanitized: {
      name,
      code: code.length > 0 ? code : null,
      teacher: teacher.length > 0 ? teacher : null,
      color,
      target_hours_per_week: Math.round(targetHours * 10) / 10,
    },
  };
}

export async function createSubjectAction(
  input: SubjectMutationInput,
): Promise<ActionResult> {
  const validation = validateSubjectInput(input);
  if (!validation.valid || !validation.sanitized) {
    return { success: false, error: validation.error };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await supabase.from("subjects").insert({
    user_id: user.id,
    ...validation.sanitized,
  });

  if (error) {
    return {
      success: false,
      error: "Unable to create subject. Please try again.",
    };
  }

  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateSubjectAction(
  subjectId: string,
  input: SubjectMutationInput,
): Promise<ActionResult> {
  if (!subjectId) {
    return { success: false, error: "Invalid subject identifier." };
  }

  const validation = validateSubjectInput(input);
  if (!validation.valid || !validation.sanitized) {
    return { success: false, error: validation.error };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await supabase
    .from("subjects")
    .update(validation.sanitized)
    .eq("id", subjectId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to update subject. Please try again.",
    };
  }

  revalidatePath("/subjects");
  revalidatePath("/timetable");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteSubjectAction(
  subjectId: string,
): Promise<ActionResult> {
  if (!subjectId) {
    return { success: false, error: "Invalid subject identifier." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { error } = await supabase
    .from("subjects")
    .delete()
    .eq("id", subjectId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to delete subject. Please try again.",
    };
  }

  revalidatePath("/subjects");
  revalidatePath("/timetable");
  revalidatePath("/tasks");
  revalidatePath("/exams");
  revalidatePath("/dashboard");
  return { success: true };
}
