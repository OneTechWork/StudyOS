"use client";

import * as React from "react";
import {
  Plus,
  Layers,
  Sparkles,
  Search,
  BookOpen,
  AlertTriangle,
  Sigma,
  RotateCw,
  CheckCircle2,
  Trash2,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Play,
  X,
  Download,
} from "lucide-react";
import type { Subject, SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";

export type VaultCardCategory = "formula" | "concept" | "mistake";
export type VaultMasteryStatus = "practice" | "mastered";

export interface VaultItem {
  id: string;
  subjectId: string | null;
  category: VaultCardCategory;
  front: string; // Question / Formula Name / Mistake Prompt
  back: string; // Answer / Derivation / Correct Solution
  status: VaultMasteryStatus;
  createdAt: string;
}

export interface StudyVaultManagerProps {
  subjects: Subject[];
  userId: string;
}

const DOT_GLOW: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

const CATEGORY_META: Record<
  VaultCardCategory,
  {
    label: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  formula: {
    label: "Formula",
    badge: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
    icon: Sigma,
  },
  concept: {
    label: "Concept / Note",
    badge: "border-violet-400/35 bg-violet-500/15 text-violet-200",
    icon: BookOpen,
  },
  mistake: {
    label: "Mistake Log",
    badge: "border-rose-400/35 bg-rose-500/15 text-rose-200",
    icon: AlertTriangle,
  },
};

export function StudyVaultManager({
  subjects,
  userId,
}: StudyVaultManagerProps) {
  const { showToast } = useToast();
  const storageKey = React.useMemo(
    () => `studyos_vault_v1_${userId || "default"}`,
    [userId],
  );

  const [items, setItems] = React.useState<VaultItem[]>([]);
  const [hydrated, setHydrated] = React.useState(false);

  // Filters
  const [subjectFilter, setSubjectFilter] = React.useState<string>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<
    "all" | VaultCardCategory
  >("all");
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | VaultMasteryStatus
  >("all");
  const [searchQuery, setSearchQuery] = React.useState("");

  // Add / Edit Modal State
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editorMode, setEditorMode] = React.useState<"single" | "bulk">(
    "single",
  );
  const [editingItem, setEditingItem] = React.useState<VaultItem | null>(null);

  const [formSubjectId, setFormSubjectId] = React.useState<string>("");
  const [formCategory, setFormCategory] =
    React.useState<VaultCardCategory>("concept");
  const [formFront, setFormFront] = React.useState("");
  const [formBack, setFormBack] = React.useState("");
  const [bulkInput, setBulkInput] = React.useState("");

  // Active Recall Flashcard Study Mode State (uses snapshotted IDs so marking mastered never skips next card)
  const [flashcardOpen, setFlashcardOpen] = React.useState(false);
  const [deckIds, setDeckIds] = React.useState<string[]>([]);
  const [cardIndex, setCardIndex] = React.useState(0);
  const [isFlipped, setIsFlipped] = React.useState(false);

  // Hydrate from localStorage
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  const persistItems = React.useCallback(
    (next: VaultItem[]) => {
      setItems(next);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        showToast("Storage limit reached in browser.", "error");
      }
    },
    [storageKey, showToast],
  );

  const subjectById = React.useMemo(() => {
    const map = new Map<string, Subject>();
    for (const s of subjects) {
      map.set(s.id, s);
    }
    return map;
  }, [subjects]);

  const filteredItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (subjectFilter === "general" && item.subjectId !== null) return false;
      if (
        subjectFilter !== "all" &&
        subjectFilter !== "general" &&
        item.subjectId !== subjectFilter
      ) {
        return false;
      }
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (q) {
        const inFront = item.front.toLowerCase().includes(q);
        const inBack = item.back.toLowerCase().includes(q);
        if (!inFront && !inBack) return false;
      }
      return true;
    });
  }, [items, subjectFilter, categoryFilter, statusFilter, searchQuery]);

  const flashcardDeck = React.useMemo(() => {
    if (deckIds.length === 0) return [];
    const byId = new Map(items.map((item) => [item.id, item]));
    return deckIds
      .map((id) => byId.get(id))
      .filter((item): item is VaultItem => Boolean(item));
  }, [items, deckIds]);

  const practiceCount = React.useMemo(
    () => items.filter((i) => i.status === "practice").length,
    [items],
  );
  const masteredCount = React.useMemo(
    () => items.filter((i) => i.status === "mastered").length,
    [items],
  );
  const mistakeCount = React.useMemo(
    () => items.filter((i) => i.category === "mistake").length,
    [items],
  );

  const handleOpenNew = (defaultCategory: VaultCardCategory = "concept") => {
    setEditingItem(null);
    setEditorMode("single");
    setFormSubjectId(subjects[0]?.id ?? "");
    setFormCategory(defaultCategory);
    setFormFront("");
    setFormBack("");
    setBulkInput("");
    setEditorOpen(true);
  };

  const handleOpenEdit = (item: VaultItem) => {
    setEditingItem(item);
    setEditorMode("single");
    setFormSubjectId(item.subjectId ?? "");
    setFormCategory(item.category);
    setFormFront(item.front);
    setFormBack(item.back);
    setEditorOpen(true);
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();

    if (editorMode === "bulk" && !editingItem) {
      const lines = bulkInput
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

      const created: VaultItem[] = [];
      for (let i = 0; i < lines.length; i += 1) {
        const parts = lines[i].split("::");
        if (parts.length < 2) continue;
        const front = parts[0].trim();
        const back = parts.slice(1).join("::").trim();
        if (!front || !back) continue;

        created.push({
          id: `v-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          subjectId: formSubjectId || null,
          category: formCategory,
          front,
          back,
          status: "practice",
          createdAt: new Date().toISOString(),
        });
      }

      if (created.length === 0) {
        showToast(
          'Use "Question :: Answer" format on each line to bulk add.',
          "error",
        );
        return;
      }

      persistItems([...created, ...items]);
      setEditorOpen(false);
      showToast(
        `Added ${created.length} cards to your Study Vault!`,
        "success",
      );
      return;
    }

    const frontClean = formFront.trim();
    const backClean = formBack.trim();
    if (!frontClean || !backClean) {
      showToast("Both front prompt and back answer are required.", "error");
      return;
    }

    if (editingItem) {
      const updated = items.map((item) =>
        item.id === editingItem.id
          ? {
              ...item,
              subjectId: formSubjectId || null,
              category: formCategory,
              front: frontClean,
              back: backClean,
            }
          : item,
      );
      persistItems(updated);
      showToast("Vault card updated.", "success");
    } else {
      const newItem: VaultItem = {
        id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        subjectId: formSubjectId || null,
        category: formCategory,
        front: frontClean,
        back: backClean,
        status: "practice",
        createdAt: new Date().toISOString(),
      };
      persistItems([newItem, ...items]);
      showToast("Saved to Study Vault!", "success");
    }

    setEditorOpen(false);
    setEditingItem(null);
  };

  const handleToggleMastery = (id: string) => {
    const next = items.map((item) =>
      item.id === id
        ? {
            ...item,
            status:
              item.status === "mastered"
                ? ("practice" as const)
                : ("mastered" as const),
          }
        : item,
    );
    persistItems(next);
  };

  const handleDeleteItem = (id: string) => {
    const next = items.filter((item) => item.id !== id);
    persistItems(next);
    showToast("Card removed from vault.", "success");
  };

  const handleStartFlashcards = () => {
    if (filteredItems.length === 0) {
      showToast("Add at least 1 card to start flashcard practice.", "error");
      return;
    }
    setDeckIds(filteredItems.map((item) => item.id));
    setCardIndex(0);
    setIsFlipped(false);
    setFlashcardOpen(true);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(items, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `studyos-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Study Vault backup exported!", "success");
  };

  const activeFlashcard = flashcardDeck[cardIndex] ?? null;

  return (
    <div className="relative space-y-6">
      {/* Ambient Glowing Light Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute left-[8%] top-4 h-56 w-56 rounded-full bg-violet-500/20 blur-[95px]" />
        <div className="absolute right-[10%] top-12 h-60 w-60 rounded-full bg-cyan-500/15 blur-[100px]" />
        <div className="absolute left-[36%] top-[46%] h-64 w-72 rounded-full bg-purple-600/20 blur-[110px]" />
      </div>

      {/* Hero Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Study{" "}
              <span className="bg-gradient-to-r from-white via-violet-200 to-purple-300 bg-clip-text text-transparent">
                Vault &amp; Flashcards
              </span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-300">
              Active Recall
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Save key formulas, concept notes, and mock test mistakes — then
            practice with 3D flip flashcards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {items.length > 0 && (
            <button
              type="button"
              onClick={handleExportJson}
              title="Download JSON backup"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl border border-white/[0.12] bg-white/[0.05] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-slate-300" />
              <span className="hidden sm:inline">Backup</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleStartFlashcards}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-cyan-300/45 bg-cyan-500/15 px-4 text-xs font-semibold text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.28)] transition-all hover:border-cyan-300/80 hover:bg-cyan-500/25 hover:text-white cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Practice Flashcards ({filteredItems.length})</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenNew("concept")}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.58),inset_0_1px_1px_rgba(255,255,255,0.35)] transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Card</span>
          </button>
        </div>
      </div>

      {/* Top 4 Frosted KPI Cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Total Cards
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums sm:text-3xl">
                {items.length}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/45 bg-violet-500/25 text-violet-300">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-violet-300">
            Formulas, notes &amp; error logs
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Need Practice
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums sm:text-3xl">
                {practiceCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-amber-500/20 text-amber-300">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-amber-300">
            Queued for active recall
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Mastered
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-300 tabular-nums sm:text-3xl">
                {masteredCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-300/40 bg-emerald-500/20 text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-emerald-300">
            {items.length > 0
              ? `${Math.round((masteredCount / items.length) * 100)}% mastery rate`
              : "Start revising cards"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300/90">
                Mistake Vault
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-rose-300 tabular-nums sm:text-3xl">
                {mistakeCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-300/40 bg-rose-500/20 text-rose-300">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-rose-300">
            Logged test &amp; DPP errors
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="glass-card flex flex-col gap-3 rounded-2xl p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "All Types" },
              { id: "formula", label: "Formulas" },
              { id: "concept", label: "Concepts" },
              { id: "mistake", label: "Mistakes" },
            ] as const
          ).map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  active
                    ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_16px_rgba(139,92,246,0.45)]"
                    : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-violet-400/35 hover:text-white",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search formulas or notes..."
              className="h-8 w-full rounded-xl border border-white/[0.1] bg-white/[0.05] pl-8 pr-7 text-xs text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="h-8 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-xs text-white focus:border-violet-400/60 focus:outline-none"
          >
            <option value="all" className="bg-[#0d1324] text-white">
              All Subjects
            </option>
            <option value="general" className="bg-[#0d1324] text-white">
              General
            </option>
            {subjects.map((s) => (
              <option
                key={s.id}
                value={s.id}
                className="bg-[#0d1324] text-white"
              >
                {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by mastery status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | VaultMasteryStatus)
            }
            className="h-8 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 text-xs text-white focus:border-violet-400/60 focus:outline-none"
          >
            <option value="all" className="bg-[#0d1324] text-white">
              All Status
            </option>
            <option value="practice" className="bg-[#0d1324] text-white">
              Need Practice
            </option>
            <option value="mastered" className="bg-[#0d1324] text-white">
              Mastered
            </option>
          </select>
        </div>
      </div>

      {/* Vault Cards Grid */}
      {!hydrated ? (
        <div className="glass-card rounded-2xl p-12 text-center text-xs text-slate-400">
          Loading your Study Vault...
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-200 shadow-[0_0_24px_rgba(139,92,246,0.5)]">
            <Layers className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-white">
            Your Study Vault is empty
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            Save important formulas, short revision notes, and mock test
            mistakes — then quiz yourself anytime with 3D flip flashcards.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => handleOpenNew("formula")}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-cyan-300/45 bg-cyan-500/15 px-4 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
            >
              <Sigma className="h-4 w-4" />
              <span>Add First Formula</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenNew("mistake")}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55)] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create Flashcard</span>
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="glass-card rounded-2xl px-6 py-12 text-center">
          <p className="text-sm font-bold text-white">
            No vault cards match your current filters
          </p>
          <button
            type="button"
            onClick={() => {
              setSubjectFilter("all");
              setCategoryFilter("all");
              setStatusFilter("all");
              setSearchQuery("");
            }}
            className="mt-3 inline-flex h-9 items-center rounded-xl border border-violet-400/40 bg-violet-500/15 px-4 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => {
            const subj = item.subjectId
              ? subjectById.get(item.subjectId)
              : undefined;
            const catMeta = CATEGORY_META[item.category];
            const CatIcon = catMeta.icon;
            const isMastered = item.status === "mastered";

            return (
              <article
                key={item.id}
                className={cn(
                  "glass-card flex flex-col justify-between rounded-2xl p-5 transition-all",
                  isMastered && "border-emerald-400/30",
                )}
              >
                <div>
                  {/* Top Badges + Actions */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {subj ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full",
                              DOT_GLOW[subj.color],
                            )}
                          />
                          <span>{subj.name}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-medium text-slate-300">
                          General
                        </span>
                      )}

                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          catMeta.badge,
                        )}
                      >
                        <CatIcon className="h-3 w-3" />
                        <span>{catMeta.label}</span>
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        aria-label="Edit card"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-violet-400/50 hover:text-white cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        aria-label="Delete card"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-rose-400/50 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Front Prompt */}
                  <h3 className="mt-3.5 text-sm font-bold leading-snug text-white">
                    {item.front}
                  </h3>

                  {/* Back Answer / Solution */}
                  <div className="glass-subcard mt-3 rounded-xl px-3.5 py-2.5 text-xs leading-relaxed text-slate-300 whitespace-pre-line">
                    {item.back}
                  </div>
                </div>

                {/* Bottom Mastery Toggle */}
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3">
                  <span
                    className={cn(
                      "text-[11px] font-semibold",
                      isMastered ? "text-emerald-300" : "text-amber-300",
                    )}
                  >
                    {isMastered ? "Mastered" : "Needs Revision"}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleToggleMastery(item.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer",
                      isMastered
                        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                        : "border-white/[0.12] bg-white/[0.05] text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200",
                    )}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isMastered ? "Mastered" : "Mark Mastered"}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Vault Card Modal (Single + Bulk Mode) */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingItem ? "Edit Vault Card" : "Add to Study Vault"}
        description="Store formulas, revision notes, or mock test mistakes for instant active recall."
      >
        <form onSubmit={handleSaveCard} className="space-y-4">
          {!editingItem && (
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => setEditorMode("single")}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  editorMode === "single"
                    ? "bg-violet-600 text-white shadow"
                    : "text-slate-400 hover:text-white",
                )}
              >
                Single Card
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("bulk")}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  editorMode === "bulk"
                    ? "bg-violet-600 text-white shadow"
                    : "text-slate-400 hover:text-white",
                )}
              >
                Bulk Paste (Question :: Answer)
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Subject
              </label>
              <select
                value={formSubjectId}
                onChange={(e) => setFormSubjectId(e.target.value)}
                className="h-9 w-full rounded-xl border border-white/[0.12] bg-white/[0.05] px-3 text-xs text-white focus:border-violet-400/60 focus:outline-none"
              >
                <option value="" className="bg-[#0d1324] text-white">
                  General
                </option>
                {subjects.map((s) => (
                  <option
                    key={s.id}
                    value={s.id}
                    className="bg-[#0d1324] text-white"
                  >
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Card Type
              </label>
              <select
                value={formCategory}
                onChange={(e) =>
                  setFormCategory(e.target.value as VaultCardCategory)
                }
                className="h-9 w-full rounded-xl border border-white/[0.12] bg-white/[0.05] px-3 text-xs text-white focus:border-violet-400/60 focus:outline-none"
              >
                <option value="formula" className="bg-[#0d1324] text-white">
                  Formula
                </option>
                <option value="concept" className="bg-[#0d1324] text-white">
                  Concept / Note
                </option>
                <option value="mistake" className="bg-[#0d1324] text-white">
                  Mock Test Mistake
                </option>
              </select>
            </div>
          </div>

          {editorMode === "bulk" && !editingItem ? (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Paste Multiple Cards (One per line using{" "}
                <span className="font-mono text-cyan-300">::</span>)
              </label>
              <textarea
                rows={5}
                value={bulkInput}
                onChange={(e) => setBulkInput(e.target.value)}
                placeholder={`Kinetic Energy Formula :: KE = 1/2 m v²\nOhm's Law :: V = I × R\nSnell's Law :: n₁ sin(θ₁) = n₂ sin(θ₂)`}
                className="w-full rounded-xl border border-white/[0.12] bg-white/[0.05] p-3 text-xs text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {formCategory === "mistake"
                    ? "Question / Where I Made a Mistake"
                    : formCategory === "formula"
                      ? "Formula Name / Prompt"
                      : "Front (Question or Concept Title)"}
                </label>
                <input
                  type="text"
                  required
                  value={formFront}
                  onChange={(e) => setFormFront(e.target.value)}
                  placeholder={
                    formCategory === "mistake"
                      ? "e.g. Forgot to convert cm to meters in lens formula"
                      : formCategory === "formula"
                        ? "e.g. Quadratic Formula"
                        : "e.g. What is Heisenberg's Uncertainty Principle?"
                  }
                  className="h-9 w-full rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 text-xs text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {formCategory === "mistake"
                    ? "Correct Solution & Key Takeaway"
                    : "Back (Answer, Equation, or Explanation)"}
                </label>
                <textarea
                  rows={4}
                  required
                  value={formBack}
                  onChange={(e) => setFormBack(e.target.value)}
                  placeholder="Write the complete answer, formula, or steps..."
                  className="w-full rounded-xl border border-white/[0.12] bg-white/[0.05] p-3.5 text-xs text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-3.5">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="inline-flex h-9 items-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-9 items-center justify-center rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.5)] cursor-pointer"
            >
              {editingItem ? "Save Changes" : "Save to Vault"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Interactive Active Recall Flashcards Modal */}
      <Modal
        open={flashcardOpen}
        onClose={() => setFlashcardOpen(false)}
        title="Active Recall Flashcards"
        description={
          flashcardDeck.length > 0
            ? `Card ${cardIndex + 1} of ${flashcardDeck.length} • Click card to flip`
            : "Flashcard Practice"
        }
      >
        {activeFlashcard && (
          <div className="space-y-4">
            {/* Interactive Flip Card */}
            <button
              type="button"
              onClick={() => setIsFlipped((f) => !f)}
              className={cn(
                "flex min-h-[220px] w-full flex-col items-center justify-center rounded-2xl border p-6 text-center transition-all cursor-pointer",
                isFlipped
                  ? "border-cyan-400/45 bg-gradient-to-br from-cyan-500/15 via-violet-500/15 to-purple-600/20 shadow-[0_0_30px_rgba(34,211,238,0.2)]"
                  : "border-violet-400/40 bg-gradient-to-br from-violet-600/20 via-purple-600/15 to-white/[0.04] shadow-[0_0_30px_rgba(139,92,246,0.25)]",
              )}
            >
              <span className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                {isFlipped ? "Answer / Solution" : "Prompt / Question"}
              </span>

              <p className="mt-4 max-w-md text-base font-bold leading-relaxed text-white whitespace-pre-line">
                {isFlipped ? activeFlashcard.back : activeFlashcard.front}
              </p>

              <span className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-violet-300">
                <RotateCw className="h-3.5 w-3.5" />
                <span>Tap card to flip</span>
              </span>
            </button>

            {/* Navigation + Mastery Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={cardIndex === 0}
                  onClick={() => {
                    setCardIndex((i) => Math.max(0, i - 1));
                    setIsFlipped(false);
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={cardIndex >= flashcardDeck.length - 1}
                  onClick={() => {
                    setCardIndex((i) =>
                      Math.min(flashcardDeck.length - 1, i + 1),
                    );
                    setIsFlipped(false);
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeFlashcard.status === "mastered") {
                      handleToggleMastery(activeFlashcard.id);
                    }
                    if (cardIndex < flashcardDeck.length - 1) {
                      setCardIndex((i) => i + 1);
                      setIsFlipped(false);
                    }
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                >
                  <span>Practice Again</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeFlashcard.status !== "mastered") {
                      handleToggleMastery(activeFlashcard.id);
                    }
                    if (cardIndex < flashcardDeck.length - 1) {
                      setCardIndex((i) => i + 1);
                      setIsFlipped(false);
                    } else {
                      setFlashcardOpen(false);
                      showToast("Flashcard deck session complete!", "success");
                    }
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Got It (Mastered)</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
