export interface StudyExam {
  id: string;
  subjectId: string | null;
  title: string;
  examDate: string; // YYYY-MM-DD
  startTime: string | null; // HH:MM
  room: string;
  syllabusNotes: string;
  readinessPercent: number; // 0 to 100
  createdAt: string;
}
