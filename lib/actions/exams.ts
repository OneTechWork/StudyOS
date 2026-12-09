"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface ExamMutationInput {
  title: string;
  subjectId: string | null;
  examDate: string;
  startTime: string | null;
  room: string;
  syllabusNotes: string;
  readinessPercent: number;
}

export interface ActionResult {
  success: boolean;
  error?: string;
}

const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function validateExamInput(input: ExamMutationInput): {
  valid: boolean;
  error?: string;
  sanitized?: {
    title: string;
    subject_id: string | null;
    exam_date: string;
    start_time: string | null;
    room: string | null;
    syllabus_notes: string | null;
    readiness_percent: number;
  };
} {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 140) {
    return {
      valid: false,
      error: "Exam title must be between 2 and 140 characters.",
    };
  }

  const subjectId =
    input.subjectId && input.subjectId.trim().length > 0
      ? input.subjectId.trim()
      : null;

  const examDate = input.examDate.trim();
  if (!DATE_ISO_REGEX.test(examDate)) {
    return {
      valid: false,
      error: "Please select a valid exam date.",
    };
  }

  const rawTime = input.startTime ? input.startTime.trim().slice(0, 5) : "";
  if (rawTime.length > 0 && !TIME_24H_REGEX.test(rawTime)) {
    return {
      valid: false,
      error: "Please enter a valid start time.",
    };
  }

  const room = input.room.trim();
  if (room.length > 60) {
    return {
      valid: false,
      error: "Room / exam hall cannot exceed 60 characters.",
    };
  }

  const syllabusNotes = input.syllabusNotes.trim();
  if (syllabusNotes.length > 4000) {
    return {
      valid: false,
      error: "Syllabus notes cannot exceed 4000 characters.",
    };
  }

  const parsedReadiness = Number(input.readinessPercent);
  if (
    Number.isNaN(parsedReadiness) ||
    parsedReadiness < 0 ||
    parsedReadiness > 100
  ) {
    return {
      valid: false,
      error: "Readiness percentage must be between 0% and 100%.",
    };
  }

  return {
    valid: true,
    sanitized: {
      title,
      subject_id: subjectId,
      exam_date: examDate,
      start_time: rawTime.length > 0 ? rawTime : null,
      room: room.length > 0 ? room : null,
      syllabus_notes: syllabusNotes.length > 0 ? syllabusNotes : null,
      readiness_percent: Math.round(parsedReadiness),
    },
  };
}

export async function createExamAction(
  input: ExamMutationInput,
): Promise<ActionResult> {
  const validation = validateExamInput(input);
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

  if (validation.sanitized.subject_id) {
    const { data: ownedSubject } = await supabase
      .from("subjects")
      .select("id")
      .eq("id", validation.sanitized.subject_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!ownedSubject) {
      return {
        success: false,
        error: "Selected subject was not found in your account.",
      };
    }
  }

  const { error } = await supabase.from("exams").insert({
    user_id: user.id,
    ...validation.sanitized,
  });

  if (error) {
    return {
      success: false,
      error: "Unable to schedule exam. Please try again.",
    };
  }

  revalidatePath("/exams");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateExamAction(
  examId: string,
  input: ExamMutationInput,
): Promise<ActionResult> {
  if (!examId) {
    return { success: false, error: "Invalid exam identifier." };
  }

  const validation = validateExamInput(input);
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

  if (validation.sanitized.subject_id) {
    const { data: ownedSubject } = await supabase
      .from("subjects")
      .select("id")
      .eq("id", validation.sanitized.subject_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!ownedSubject) {
      return {
        success: false,
        error: "Selected subject was not found in your account.",
      };
    }
  }

  // Preserve existing chapter checklist if present in current syllabus_notes
  const { data: existingExam } = await supabase
    .from("exams")
    .select("syllabus_notes")
    .eq("id", examId)
    .eq("user_id", user.id)
    .maybeSingle();

  let mergedSyllabusNotes = validation.sanitized.syllabus_notes;
  let mergedReadiness = validation.sanitized.readiness_percent;

  if (existingExam?.syllabus_notes) {
    try {
      const parsed = JSON.parse(existingExam.syllabus_notes);
      if (
        parsed &&
        typeof parsed === "object" &&
        Array.isArray(parsed.chapters)
      ) {
        const chapters = parsed.chapters as Array<{
          id: string;
          title: string;
          done: boolean;
        }>;
        mergedSyllabusNotes = JSON.stringify({
          notes: validation.sanitized.syllabus_notes ?? "",
          chapters,
        });
        if (mergedSyllabusNotes && mergedSyllabusNotes.length > 4000) {
          return {
            success: false,
            error:
              "Combined syllabus notes and chapter checklist exceed the 4000-character limit. Shorten your notes slightly.",
          };
        }
        if (chapters.length > 0) {
          const doneCount = chapters.filter((c) => c.done).length;
          mergedReadiness = Math.round((doneCount / chapters.length) * 100);
        }
      }
    } catch {
      // Plain text syllabus notes - keep sanitized value directly
    }
  }

  const { error } = await supabase
    .from("exams")
    .update({
      ...validation.sanitized,
      syllabus_notes: mergedSyllabusNotes,
      readiness_percent: mergedReadiness,
    })
    .eq("id", examId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to update exam. Please try again.",
    };
  }

  revalidatePath("/exams");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateExamReadinessAction(
  examId: string,
  readinessPercent: number,
): Promise<ActionResult> {
  if (!examId) {
    return { success: false, error: "Invalid exam identifier." };
  }

  const clamped = Math.max(
    0,
    Math.min(100, Math.round(Number(readinessPercent) || 0)),
  );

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
    .from("exams")
    .update({ readiness_percent: clamped })
    .eq("id", examId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to update readiness progress.",
    };
  }

  revalidatePath("/exams");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateExamSyllabusChecklistAction(
  examId: string,
  payload: {
    notes: string;
    chapters: Array<{ id: string; title: string; done: boolean }>;
    readinessPercent: number;
  },
): Promise<ActionResult> {
  if (!examId) {
    return { success: false, error: "Invalid exam identifier." };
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

  const cleanChapters = payload.chapters
    .map((c) => ({
      id: String(c.id),
      title: String(c.title).trim().slice(0, 120),
      done: Boolean(c.done),
    }))
    .filter((c) => c.title.length > 0);

  const cleanNotes = payload.notes.trim();
  if (cleanNotes.length > 4000) {
    return {
      success: false,
      error: "Syllabus notes cannot exceed 4000 characters.",
    };
  }
  const serializedNotes =
    cleanChapters.length > 0
      ? JSON.stringify({ notes: cleanNotes, chapters: cleanChapters })
      : cleanNotes.length > 0
        ? cleanNotes
        : null;

  if (serializedNotes && serializedNotes.length > 4000) {
    return {
      success: false,
      error: "Checklist exceeded maximum storage limit. Remove a few items.",
    };
  }

  const clampedReadiness = Math.max(
    0,
    Math.min(100, Math.round(Number(payload.readinessPercent) || 0)),
  );

  const { error } = await supabase
    .from("exams")
    .update({
      syllabus_notes: serializedNotes,
      readiness_percent: clampedReadiness,
    })
    .eq("id", examId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to save chapter checklist.",
    };
  }

  revalidatePath("/exams");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteExamAction(examId: string): Promise<ActionResult> {
  if (!examId) {
    return { success: false, error: "Invalid exam identifier." };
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
    .from("exams")
    .delete()
    .eq("id", examId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Unable to delete exam. Please try again.",
    };
  }

  revalidatePath("/exams");
  revalidatePath("/dashboard");
  return { success: true };
}
