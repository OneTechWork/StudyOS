"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import type { Subject, TaskPriority, TaskStatus } from "@/types";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type StudyTask,
} from "@/lib/constants/tasks";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";

export interface TaskFormValues {
  title: string;
  subjectId: string | null;
  description: string;
  dueDate: string | null;
  priority: TaskPriority;
  status: TaskStatus;
}

export interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  editingTask: StudyTask | null;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onSubmit: (values: TaskFormValues) => Promise<void> | void;
}

export function TaskModal({
  open,
  onClose,
  subjects,
  editingTask,
  isSubmitting = false,
  errorMessage = null,
  onSubmit,
}: TaskModalProps) {
  const [title, setTitle] = React.useState("");
  const [subjectId, setSubjectId] = React.useState<string>("");
  const [dueDate, setDueDate] = React.useState<string>("");
  const [priority, setPriority] = React.useState<TaskPriority>("medium");
  const [status, setStatus] = React.useState<TaskStatus>("pending");
  const [description, setDescription] = React.useState("");
  const [localError, setLocalError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;

    setLocalError(null);
    if (editingTask) {
      setTitle(editingTask.title);
      setSubjectId(editingTask.subjectId ?? "");
      setDueDate(editingTask.dueDate ?? "");
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setDescription(editingTask.description ?? "");
    } else {
      setTitle("");
      setSubjectId(subjects[0]?.id ?? "");
      setDueDate("");
      setPriority("medium");
      setStatus("pending");
      setDescription("");
    }
  }, [open, editingTask, subjects]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setLocalError("Please enter a task title (at least 2 characters).");
      return;
    }

    setLocalError(null);
    await onSubmit({
      title: trimmedTitle,
      subjectId: subjectId.length > 0 ? subjectId : null,
      description: description.trim(),
      dueDate: dueDate.length > 0 ? dueDate : null,
      priority,
      status,
    });
  };

  const activeError = errorMessage || localError;

  return (
    <Modal
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      title={editingTask ? "Edit Homework / Task" : "Add Homework / Task"}
      description="Track assignments, problem sets, and revision deadlines."
    >
      {activeError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200 backdrop-blur-md"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <p className="leading-relaxed">{activeError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="task-title"
            className="block text-xs font-medium text-slate-300"
          >
            Task Title <span className="text-rose-400">*</span>
          </label>
          <input
            id="task-title"
            type="text"
            required
            disabled={isSubmitting}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Complete Chapter 5 Calculus Worksheet"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="task-subject"
              className="block text-xs font-medium text-slate-300"
            >
              Subject <span className="text-slate-500">(Optional)</span>
            </label>
            <select
              id="task-subject"
              disabled={isSubmitting}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            >
              <option value="" className="bg-[#0d1324] text-white">
                General / No Subject
              </option>
              {subjects.map((subject) => (
                <option
                  key={subject.id}
                  value={subject.id}
                  className="bg-[#0d1324] text-white"
                >
                  {subject.name}
                  {subject.code ? ` (${subject.code})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-due-date"
              className="block text-xs font-medium text-slate-300"
            >
              Due Date <span className="text-slate-500">(Optional)</span>
            </label>
            <input
              id="task-due-date"
              type="date"
              disabled={isSubmitting}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div
          className={cn(
            "grid gap-4",
            editingTask ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1",
          )}
        >
          <div>
            <span className="block text-xs font-medium text-slate-300">
              Priority Level
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {TASK_PRIORITIES.map((option) => {
                const isSelected = priority === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setPriority(option.value)}
                    className={cn(
                      "h-9 rounded-xl border px-2.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-60",
                      isSelected
                        ? "border-violet-400/60 bg-gradient-to-r from-violet-500/25 to-purple-600/20 text-white shadow-[0_0_18px_rgba(139,92,246,0.35)]"
                        : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.07] hover:text-white",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {editingTask && (
            <div>
              <span className="block text-xs font-medium text-slate-300">
                Status
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {TASK_STATUSES.map((option) => {
                  const isSelected = status === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setStatus(option.value)}
                      className={cn(
                        "h-9 rounded-xl border px-2.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-60",
                        isSelected
                          ? "border-violet-400/60 bg-gradient-to-r from-violet-500/25 to-purple-600/20 text-white shadow-[0_0_18px_rgba(139,92,246,0.35)]"
                          : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.07] hover:text-white",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="task-description"
            className="block text-xs font-medium text-slate-300"
          >
            Notes / Instructions{" "}
            <span className="text-slate-500">(Optional)</span>
          </label>
          <textarea
            id="task-description"
            rows={3}
            disabled={isSubmitting}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Page numbers, syllabus topics, or submission details..."
            className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_22px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] hover:shadow-[0_0_28px_rgba(167,139,250,0.75)] disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : editingTask ? (
              "Save Changes"
            ) : (
              "Add Task"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
