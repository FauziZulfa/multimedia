import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lock,
  LockOpen,
  LogOut,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  PRESENCE_COLLECTION,
  SUBMISSIONS_COLLECTION,
} from '../firebase';
import { EXIT_TICKETS, INVESTIGATION_STEPS, MISSIONS } from '../data/defaults';
import { WARMUP_QUESTIONS } from './QuizRoomPage';
import { DiagramPreview } from './DiagramBuilders';
import { CLASS_OPTIONS } from './LoginPage';
import { DiagramState, PageId } from '../types';

interface TeacherDashboardProps {
  meeting2Unlocked: boolean;
  isUpdatingLock: boolean;
  onToggleMeeting2Unlock: (unlock: boolean) => void | Promise<void>;
  onSignOut: () => void | Promise<void>;
  onNotify: (msg: string) => void;
}

type TeacherTab = 'presence' | 'submissions' | 'keys';

interface PresenceRecord {
  id: string;
  name: string;
  className: string;
  online: boolean;
  currentPage: PageId;
  activeMeeting: number;
  lastSeenMs: number;
}

interface SubmissionRecord {
  id: string;
  studentName: string;
  className: string;
  groupName: string;
  groupNumber: string;
  groupMembers: string;
  activeMeeting: number;
  missionAnswers: Record<string, string>;
  missionDiagrams: Record<string, DiagramState>;
  exitTicketP1: Record<string, string>;
  exitTicketP2: Record<string, string>;
  reflection: {
    keyInsight: string;
    challenge: string;
    questionForTeacher: string;
  };
  warmupScore: number | null;
  warmupTotal: number;
  teacherScore: number | null;
  teacherNote: string;
  questionScores: Record<string, number>;
  status: 'submitted' | 'graded';
  submittedAtMs: number;
  gradedAtMs: number | null;
}

const PAGE_LABELS: Record<PageId, string> = {
  home: 'Home',
  learning: 'Learning Room',
  exploration: 'Data Exploration',
  mission: 'Detective Mission',
  quiz: 'Quiz Room & Refleksi',
};

const ONLINE_STALE_WINDOW_MS = 3 * 60 * 1000;

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function formatTimeAgo(ms: number, nowMs: number): string {
  if (!ms) return 'Baru saja';
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 45) return 'Baru saja';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} menit lalu`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
  return new Date(ms).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTimestamp(ms: number | null): string {
  if (!ms) return '-';
  return new Date(ms).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isValidDiagramObject(val: unknown): val is DiagramState {
  if (typeof val !== 'object' || val === null) return false;
  const obj = val as Record<string, unknown>;
  return obj.type === 'bar' || obj.type === 'line' || obj.type === 'pie';
}

export function TeacherDashboard({
  meeting2Unlocked,
  isUpdatingLock,
  onToggleMeeting2Unlock,
  onSignOut,
  onNotify,
}: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('presence');
  const [presenceList, setPresenceList] = useState<PresenceRecord[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [presenceError, setPresenceError] = useState('');
  const [submissionsError, setSubmissionsError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [presenceClassFilter, setPresenceClassFilter] = useState<string>('all');
  const [confirmDeletePresenceId, setConfirmDeletePresenceId] = useState<string | null>(
    null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [subClassFilter, setSubClassFilter] = useState<string>('all');
  const [meetingFilter, setMeetingFilter] = useState<'all' | '1' | '2'>('all');
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gradingMode, setGradingMode] = useState<'overall' | 'per_question'>('overall');
  const [scoreDraft, setScoreDraft] = useState('');
  const [questionScoreDrafts, setQuestionScoreDrafts] = useState<Record<string, string>>(
    {}
  );
  const [noteDraft, setNoteDraft] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  const [keySection, setKeySection] = useState<'p1' | 'p2' | 'exit' | 'warmup'>('p1');

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const q = query(collection(db, PRESENCE_COLLECTION), limit(200));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setPresenceError('');
        const items: PresenceRecord[] = snapshot.docs.map((snap) => {
          const data = snap.data();
          const page =
            data.currentPage === 'learning' ||
            data.currentPage === 'exploration' ||
            data.currentPage === 'mission' ||
            data.currentPage === 'quiz'
              ? (data.currentPage as PageId)
              : 'home';
          return {
            id: snap.id,
            name: typeof data.name === 'string' ? data.name : 'Siswa',
            className:
              typeof data.className === 'string' && data.className.trim()
                ? data.className.trim()
                : 'Tanpa Kelas',
            online: Boolean(data.online),
            currentPage: page,
            activeMeeting: data.activeMeeting === 2 ? 2 : 1,
            lastSeenMs: toMillis(data.lastSeen),
          };
        });
        items.sort((a, b) => {
          const aLive = a.online && Date.now() - a.lastSeenMs <= ONLINE_STALE_WINDOW_MS;
          const bLive = b.online && Date.now() - b.lastSeenMs <= ONLINE_STALE_WINDOW_MS;
          if (aLive !== bLive) return aLive ? -1 : 1;
          return a.name.localeCompare(b.name, 'id');
        });
        setPresenceList(items);
      },
      (error) => {
        console.error('Presence listener error:', error);
        setPresenceError(
          'Gagal memuat daftar siswa online. Pastikan akun guru terdaftar di koleksi admins Firebase.'
        );
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    const q = query(collection(db, SUBMISSIONS_COLLECTION), limit(200));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setSubmissionsError('');
        const items: SubmissionRecord[] = snapshot.docs.map((snap) => {
          const data = snap.data();
          const refObj =
            typeof data.reflection === 'object' && data.reflection !== null
              ? (data.reflection as Record<string, unknown>)
              : {};
          const rawDiag =
            typeof data.missionDiagrams === 'object' && data.missionDiagrams !== null
              ? (data.missionDiagrams as Record<string, unknown>)
              : {};
          const missionDiagrams: Record<string, DiagramState> = {};
          for (const [k, v] of Object.entries(rawDiag)) {
            if (isValidDiagramObject(v)) missionDiagrams[k] = v;
          }

          const rawQS =
            typeof data.questionScores === 'object' && data.questionScores !== null
              ? (data.questionScores as Record<string, unknown>)
              : {};
          const questionScores: Record<string, number> = {};
          for (const [k, v] of Object.entries(rawQS)) {
            if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
              questionScores[k] = v;
            }
          }

          return {
            id: snap.id,
            studentName:
              typeof data.studentName === 'string' ? data.studentName : 'Siswa',
            className:
              typeof data.className === 'string' && data.className.trim()
                ? data.className.trim()
                : 'Tanpa Kelas',
            groupName: typeof data.groupName === 'string' ? data.groupName : '',
            groupNumber:
              typeof data.groupNumber === 'string' ? data.groupNumber : '',
            groupMembers:
              typeof data.groupMembers === 'string' ? data.groupMembers : '',
            activeMeeting: data.activeMeeting === 2 ? 2 : 1,
            missionAnswers:
              typeof data.missionAnswers === 'object' && data.missionAnswers !== null
                ? (data.missionAnswers as Record<string, string>)
                : {},
            missionDiagrams,
            exitTicketP1:
              typeof data.exitTicketP1 === 'object' && data.exitTicketP1 !== null
                ? (data.exitTicketP1 as Record<string, string>)
                : {},
            exitTicketP2:
              typeof data.exitTicketP2 === 'object' && data.exitTicketP2 !== null
                ? (data.exitTicketP2 as Record<string, string>)
                : {},
            reflection: {
              keyInsight:
                typeof refObj.keyInsight === 'string' ? refObj.keyInsight : '',
              challenge:
                typeof refObj.challenge === 'string' ? refObj.challenge : '',
              questionForTeacher:
                typeof refObj.questionForTeacher === 'string'
                  ? refObj.questionForTeacher
                  : '',
            },
            warmupScore:
              typeof data.warmupScore === 'number' ? data.warmupScore : null,
            warmupTotal:
              typeof data.warmupTotal === 'number' ? data.warmupTotal : 6,
            teacherScore:
              typeof data.teacherScore === 'number' ? data.teacherScore : null,
            teacherNote:
              typeof data.teacherNote === 'string' ? data.teacherNote : '',
            questionScores,
            status: data.status === 'graded' ? 'graded' : 'submitted',
            submittedAtMs: toMillis(data.submittedAt),
            gradedAtMs: data.gradedAt ? toMillis(data.gradedAt) : null,
          };
        });
        items.sort((a, b) => b.submittedAtMs - a.submittedAtMs);
        setSubmissions(items);
      },
      (error) => {
        console.error('Submissions listener error:', error);
        setSubmissionsError(
          'Gagal memuat jawaban siswa. Periksa izin akun guru di Firebase Console.'
        );
      }
    );
    return unsubscribe;
  }, []);

  const onlineCount = useMemo(
    () =>
      presenceList.filter(
        (p) => p.online && nowMs - p.lastSeenMs <= ONLINE_STALE_WINDOW_MS
      ).length,
    [presenceList, nowMs]
  );

  const gradedCount = useMemo(
    () => submissions.filter((s) => s.status === 'graded').length,
    [submissions]
  );

  // Available classes combining presets + any existing values
  const allPresenceClasses = useMemo(() => {
    const set = new Set<string>(CLASS_OPTIONS);
    presenceList.forEach((p) => set.add(p.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [presenceList]);

  const allSubClasses = useMemo(() => {
    const set = new Set<string>(CLASS_OPTIONS);
    submissions.forEach((s) => set.add(s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [submissions]);

  // Group presence records by class
  const groupedPresence = useMemo(() => {
    const filtered =
      presenceClassFilter === 'all'
        ? presenceList
        : presenceList.filter((p) => p.className === presenceClassFilter);
    const groups = new Map<string, PresenceRecord[]>();
    for (const p of filtered) {
      const list = groups.get(p.className) || [];
      list.push(p);
      groups.set(p.className, list);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0], 'id'));
  }, [presenceList, presenceClassFilter]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      if (subClassFilter !== 'all' && s.className !== subClassFilter) return false;
      if (meetingFilter !== 'all' && String(s.activeMeeting) !== meetingFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.groupName.toLowerCase().includes(q)
      );
    });
  }, [submissions, searchQuery, subClassFilter, meetingFilter]);

  const selectedSubmission = useMemo(
    () => submissions.find((s) => s.id === selectedId) || null,
    [submissions, selectedId]
  );

  const handleOpenSubmission = (sub: SubmissionRecord) => {
    setSelectedId(sub.id);
    setScoreDraft(sub.teacherScore !== null ? String(sub.teacherScore) : '');
    const qsDraft: Record<string, string> = {};
    for (const [k, v] of Object.entries(sub.questionScores || {})) {
      qsDraft[k] = String(v);
    }
    setQuestionScoreDrafts(qsDraft);
    setGradingMode(
      Object.keys(sub.questionScores || {}).length > 0 ? 'per_question' : 'overall'
    );
    setNoteDraft(sub.teacherNote);
  };

  const handleDeletePresence = async (record: PresenceRecord) => {
    try {
      await deleteDoc(doc(db, PRESENCE_COLLECTION, record.id));
      setConfirmDeletePresenceId(null);
      onNotify(`${record.name} (${record.className}) telah dihapus & dikeluarkan.`);
    } catch (error) {
      onNotify('Gagal menghapus siswa dari daftar.');
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${PRESENCE_COLLECTION}/${record.id}`
      );
    }
  };

  const handleDeleteSubmission = async (sub: SubmissionRecord) => {
    try {
      await deleteDoc(doc(db, SUBMISSIONS_COLLECTION, sub.id));
      setConfirmDeleteSubId(null);
      if (selectedId === sub.id) setSelectedId(null);
      onNotify(`Jawaban milik ${sub.studentName} telah dihapus.`);
    } catch (error) {
      onNotify('Gagal menghapus jawaban siswa.');
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `${SUBMISSIONS_COLLECTION}/${sub.id}`
      );
    }
  };

  // Helper to build strictly ordered mission answers + diagrams (Misi 1 -> Misi 6, Tahap 1 -> Tahap 4)
  const orderedMissionBlocks = useMemo(() => {
    if (!selectedSubmission) return [];
    const blocks: {
      missionId: string;
      header: string;
      items: {
        qId: string;
        stepLabel: string;
        questionText: string;
        answerText: string;
        diagram: DiagramState | null;
      }[];
    }[] = [];

    for (const m of MISSIONS) {
      const items: {
        qId: string;
        stepLabel: string;
        questionText: string;
        answerText: string;
        diagram: DiagramState | null;
      }[] = [];

      if (m.parts && m.parts.length > 0) {
        for (const part of m.parts) {
          for (const step of INVESTIGATION_STEPS) {
            for (const q of part.screens[step.key].questions) {
              const answerText = (selectedSubmission.missionAnswers[q.id] || '').trim();
              const diagram = selectedSubmission.missionDiagrams[q.id] || null;
              if (answerText || diagram) {
                items.push({
                  qId: q.id,
                  stepLabel: `${part.label} · Tahap ${step.number}: ${step.label}`,
                  questionText: q.text,
                  answerText,
                  diagram,
                });
              }
            }
          }
        }
      } else if (m.screens) {
        for (const step of INVESTIGATION_STEPS) {
          for (const q of m.screens[step.key].questions) {
            const answerText = (selectedSubmission.missionAnswers[q.id] || '').trim();
            const diagram = selectedSubmission.missionDiagrams[q.id] || null;
            if (answerText || diagram) {
              items.push({
                qId: q.id,
                stepLabel: `Tahap ${step.number}: ${step.label}`,
                questionText: q.text,
                answerText,
                diagram,
              });
            }
          }
        }
      }

      if (items.length > 0) {
        blocks.push({
          missionId: m.id,
          header: `${m.caseCode} · ${m.title}`,
          items,
        });
      }
    }
    return blocks;
  }, [selectedSubmission]);

  const orderedQuestionIds = useMemo(
    () => orderedMissionBlocks.flatMap((b) => b.items.map((item) => item.qId)),
    [orderedMissionBlocks]
  );

  const perQuestionStats = useMemo(() => {
    let sum = 0;
    let scoredCount = 0;
    const keysToCheck =
      orderedQuestionIds.length > 0
        ? orderedQuestionIds
        : Object.keys(questionScoreDrafts);
    for (const qId of keysToCheck) {
      const raw = (questionScoreDrafts[qId] ?? '').trim();
      if (raw === '') continue;
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 0) {
        sum += num;
        scoredCount += 1;
      }
    }
    return {
      sum: Math.round(sum * 100) / 100,
      scoredCount,
      totalCount: orderedQuestionIds.length,
    };
  }, [orderedQuestionIds, questionScoreDrafts]);

  const saveGradeData = async () => {
    if (!selectedSubmission) return;

    const cleanQuestionScores: Record<string, number> = {};
    let entryCount = 0;
    for (const [qId, rawVal] of Object.entries(questionScoreDrafts)) {
      if (entryCount >= 120) break;
      const trimmed = rawVal.trim();
      if (trimmed === '') continue;
      const num = Number(trimmed);
      if (!Number.isFinite(num) || num < 0 || num > 1000) {
        onNotify('Skor per soal harus berupa angka 0 sampai 1000.');
        return;
      }
      cleanQuestionScores[qId] = Math.round(num * 100) / 100;
      entryCount += 1;
    }

    let parsedScore: number | null = null;
    if (gradingMode === 'per_question') {
      if (perQuestionStats.scoredCount > 0) {
        if (perQuestionStats.sum > 1000) {
          onNotify('Total penjumlahan nilai maksimal 1000.');
          return;
        }
        parsedScore = perQuestionStats.sum;
      }
    } else {
      const trimmedScore = scoreDraft.trim();
      if (trimmedScore !== '') {
        const num = Number(trimmedScore);
        if (!Number.isFinite(num) || num < 0 || num > 1000) {
          onNotify('Nilai harus berupa angka antara 0 sampai 1000.');
          return;
        }
        parsedScore = Math.round(num * 100) / 100;
      }
    }

    setSavingGrade(true);
    try {
      await updateDoc(doc(db, SUBMISSIONS_COLLECTION, selectedSubmission.id), {
        teacherScore: parsedScore,
        teacherNote: noteDraft.trim().slice(0, 1000),
        questionScores: cleanQuestionScores,
        status: 'graded',
        gradedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onNotify(`Nilai untuk ${selectedSubmission.studentName} berhasil disimpan.`);
    } catch (error) {
      onNotify('Gagal menyimpan nilai. Periksa koneksi dan izin guru.');
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `${SUBMISSIONS_COLLECTION}/${selectedSubmission.id}`
      );
    } finally {
      setSavingGrade(false);
    }
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveGradeData();
  };

  return (
    <div className="min-h-screen bg-[#EAF3FC] text-[#132338] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#C2D6EA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#1B5E9A] text-white shrink-0">
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold text-[#132338] leading-tight">
                SINAU PRABHA
              </p>
              <p className="text-[11px] font-semibold text-[#1B5E9A]">
                Ruang Guru
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isUpdatingLock}
              onClick={() => void onToggleMeeting2Unlock(!meeting2Unlocked)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer min-h-[38px] disabled:opacity-60 ${
                meeting2Unlocked
                  ? 'bg-[#D4E7FA] border-[#1B5E9A] text-[#1B5E9A] hover:bg-[#C2D9F0]'
                  : 'bg-[#1B5E9A] border-[#1B5E9A] text-white hover:bg-[#2A72B5]'
              }`}
            >
              {meeting2Unlocked ? (
                <>
                  <LockOpen className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">P2 Dibuka · </span>
                  <span>Kunci P2</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">P2 Terkunci · </span>
                  <span>Buka P2</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] hover:bg-[#D4E7FA] transition-colors cursor-pointer min-h-[38px]"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* KPI Summary Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#C2D6EA] rounded-2xl p-4 flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 inline-flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#455870]">Siswa Online</p>
              <p className="font-display text-2xl font-bold tabular-nums text-[#132338]">
                {onlineCount}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#C2D6EA] rounded-2xl p-4 flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-[#D4E7FA] border border-[#C2D6EA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#455870]">Jawaban Masuk</p>
              <p className="font-display text-2xl font-bold tabular-nums text-[#132338]">
                {submissions.length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#C2D6EA] rounded-2xl p-4 flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-[#DCEAF8] border border-[#C2D6EA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#455870]">Sudah Dinilai</p>
              <p className="font-display text-2xl font-bold tabular-nums text-[#132338]">
                {gradedCount}/{submissions.length}
              </p>
            </div>
          </div>
        </section>

        {/* Dashboard Tabs */}
        <nav
          className="flex flex-wrap gap-2 bg-white border border-[#C2D6EA] rounded-2xl p-1.5"
          aria-label="Menu ruang guru"
        >
          {(
            [
              { id: 'presence', label: `Siswa Online (${onlineCount})`, icon: Users },
              {
                id: 'submissions',
                label: `Jawaban & Nilai (${submissions.length})`,
                icon: ClipboardList,
              },
              { id: 'keys', label: 'Kunci Jawaban', icon: BookCheck },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[42px] ${
                  active
                    ? 'bg-[#1B5E9A] text-white'
                    : 'text-[#455870] hover:bg-[#EAF3FC] hover:text-[#132338]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Tab 1: Real-time Presence grouped by Class */}
        {activeTab === 'presence' && (
          <section className="bg-white border border-[#C2D6EA] rounded-2xl p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#132338]">
                  Siswa per Kelas
                </h2>
                <p className="text-xs text-[#455870]">
                  Menghapus siswa akan otomatis mengeluarkan mereka dari halaman belajar saat itu juga.
                </p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <select
                  value={presenceClassFilter}
                  onChange={(e) => setPresenceClassFilter(e.target.value)}
                  aria-label="Filter kelas siswa online"
                  className="rounded-lg border border-[#C2D6EA] bg-[#DCEAF8] px-3 py-2 text-xs font-semibold text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none cursor-pointer min-h-[38px]"
                >
                  <option value="all">Semua Kelas</option>
                  {allPresenceClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>{onlineCount} aktif</span>
                </span>
              </div>
            </div>

            {presenceError && (
              <p className="rounded-xl border border-[#BA1A1A]/30 bg-red-50 px-3.5 py-2.5 text-xs text-[#BA1A1A] font-medium">
                {presenceError}
              </p>
            )}

            {groupedPresence.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#C2D6EA] bg-[#EAF3FC]/60 p-8 text-center text-sm text-[#455870]">
                Belum ada siswa di kelas yang dipilih.
              </div>
            ) : (
              <div className="space-y-5">
                {groupedPresence.map(([cls, list]) => {
                  const classOnline = list.filter(
                    (p) => p.online && nowMs - p.lastSeenMs <= ONLINE_STALE_WINDOW_MS
                  ).length;
                  return (
                    <div key={cls} className="space-y-2.5">
                      <div className="flex items-center justify-between border-b border-[#C2D6EA] pb-1.5">
                        <h3 className="font-display text-sm font-bold text-[#1B5E9A]">
                          Kelas {cls}
                        </h3>
                        <span className="text-xs font-semibold text-[#455870] tabular-nums">
                          {classOnline} online / {list.length} siswa
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {list.map((p) => {
                          const isLive =
                            p.online && nowMs - p.lastSeenMs <= ONLINE_STALE_WINDOW_MS;
                          const confirming = confirmDeletePresenceId === p.id;
                          return (
                            <article
                              key={p.id}
                              className="rounded-xl border border-[#C2D6EA] bg-[#EAF3FC]/50 p-4 flex flex-col gap-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                      isLive ? 'bg-emerald-500' : 'bg-slate-400'
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <h4 className="font-semibold text-sm text-[#132338] break-words">
                                    {p.name}
                                  </h4>
                                </div>
                                <span
                                  className={`text-[11px] font-semibold shrink-0 ${
                                    isLive ? 'text-emerald-700' : 'text-[#586D85]'
                                  }`}
                                >
                                  {isLive ? 'Online' : 'Offline'}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#455870]">
                                <span>Ruang: {PAGE_LABELS[p.currentPage]}</span>
                                <span className="font-mono">P{p.activeMeeting}</span>
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#C2D6EA]/70">
                                <p className="inline-flex items-center gap-1 text-[11px] text-[#586D85]">
                                  <Clock className="w-3 h-3" aria-hidden="true" />
                                  <span>{formatTimeAgo(p.lastSeenMs, nowMs)}</span>
                                </p>
                                {confirming ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeletePresence(p)}
                                      className="px-2 py-1 rounded bg-[#BA1A1A] text-white text-[10px] font-semibold cursor-pointer"
                                    >
                                      Ya, hapus
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeletePresenceId(null)}
                                      className="px-2 py-1 rounded bg-white border border-[#C2D6EA] text-[#132338] text-[10px] font-semibold cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePresenceId(p.id)}
                                    aria-label={`Hapus dan keluarkan ${p.name}`}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#BA1A1A] hover:underline cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Keluarkan</span>
                                  </button>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Tab 2: Student Submissions & Grading */}
        {activeTab === 'submissions' && (
          <section className="space-y-4">
            <div className="bg-white border border-[#C2D6EA] rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#132338]">
                  Daftar Jawaban &amp; Nilai Siswa
                </h2>
                <p className="text-xs text-[#455870]">
                  Klik nama siswa untuk membaca jawaban berurutan dari Misi 1 beserta gambar diagramnya, lalu beri nilai atau hapus bila perlu.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#586D85] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama siswa atau kelas..."
                    className="w-full rounded-xl border border-[#C2D6EA] bg-[#DCEAF8] pl-9 pr-3.5 py-2 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none min-h-[42px]"
                  />
                </div>
                <select
                  value={subClassFilter}
                  onChange={(e) => setSubClassFilter(e.target.value)}
                  aria-label="Filter kelas jawaban siswa"
                  className="rounded-xl border border-[#C2D6EA] bg-[#DCEAF8] px-3 py-2 text-xs font-semibold text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none cursor-pointer min-h-[42px]"
                >
                  <option value="all">Semua Kelas</option>
                  {allSubClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Kelas {cls}
                    </option>
                  ))}
                </select>
                <div className="flex gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: '1', label: 'Pert. 1' },
                      { id: '2', label: 'Pert. 2' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMeetingFilter(opt.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer min-h-[42px] ${
                        meetingFilter === opt.id
                          ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                          : 'bg-[#DCEAF8] text-[#132338] border-[#C2D6EA] hover:bg-[#D4E7FA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {submissionsError && (
                <p className="rounded-xl border border-[#BA1A1A]/30 bg-red-50 px-3.5 py-2.5 text-xs text-[#BA1A1A] font-medium">
                  {submissionsError}
                </p>
              )}

              {filteredSubmissions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#C2D6EA] bg-[#EAF3FC]/60 p-8 text-center text-sm text-[#455870]">
                  Belum ada jawaban siswa yang sesuai pencarian.
                </div>
              ) : (
                <div className="divide-y divide-[#C2D6EA] border border-[#C2D6EA] rounded-xl overflow-hidden">
                  {filteredSubmissions.map((sub) => {
                    const confirming = confirmDeleteSubId === sub.id;
                    return (
                      <div
                        key={sub.id}
                        className="bg-white hover:bg-[#EAF3FC]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenSubmission(sub)}
                          className="text-left space-y-0.5 min-w-0 flex-1 cursor-pointer"
                        >
                          <p className="font-semibold text-sm text-[#132338] break-words">
                            {sub.studentName}{' '}
                            <span className="font-semibold text-[#1B5E9A] text-xs">
                              · {sub.className}
                            </span>
                          </p>
                          <p className="text-xs text-[#586D85]">
                            Pertemuan {sub.activeMeeting} · Dikirim{' '}
                            {formatTimestamp(sub.submittedAtMs)} · Pemanasan:{' '}
                            <span className="font-mono">
                              {sub.warmupScore !== null
                                ? `${sub.warmupScore}/${sub.warmupTotal}`
                                : '-'}
                            </span>
                          </p>
                        </button>
                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          {sub.status === 'graded' ? (
                            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold font-mono tabular-nums">
                              Nilai: {sub.teacherScore ?? '-'}
                            </span>
                          ) : (
                            <span className="px-3 py-1 rounded-full bg-[#DCEAF8] border border-[#C2D6EA] text-[#1B5E9A] text-xs font-semibold">
                              Perlu dinilai
                            </span>
                          )}
                          {confirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleDeleteSubmission(sub)}
                                className="px-2.5 py-1 rounded bg-[#BA1A1A] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Ya, hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSubId(null)}
                                className="px-2.5 py-1 rounded bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] text-[11px] font-semibold cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSubId(sub.id)}
                              aria-label={`Hapus jawaban ${sub.studentName}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 text-[#BA1A1A] text-[11px] font-semibold hover:bg-red-100 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Tab 3: Complete Answer Keys */}
        {activeTab === 'keys' && (
          <section className="bg-white border border-[#C2D6EA] rounded-2xl p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#132338]">
                  Kunci Jawaban Lengkap
                </h2>
                <p className="text-xs text-[#455870]">
                  Tersedia khusus di Ruang Guru untuk memudahkan koreksi Misi, Exit Ticket, dan Latihan Pemanasan.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'p1', label: 'Misi Pert. 1' },
                    { id: 'p2', label: 'Misi Pert. 2' },
                    { id: 'exit', label: 'Exit Ticket' },
                    { id: 'warmup', label: 'Pemanasan' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setKeySection(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      keySection === item.id
                        ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                        : 'bg-[#DCEAF8] text-[#132338] border-[#C2D6EA] hover:bg-[#D4E7FA]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {(keySection === 'p1' || keySection === 'p2') && (
              <div className="space-y-4">
                {MISSIONS.filter((m) => m.meeting === (keySection === 'p1' ? 1 : 2)).map(
                  (m) => (
                    <article
                      key={m.id}
                      className="rounded-xl border border-[#C2D6EA] bg-[#EAF3FC]/50 p-4 space-y-3"
                    >
                      <div>
                        <span className="text-[11px] font-mono font-semibold text-[#1B5E9A] uppercase">
                          {m.caseCode} · {m.tagLabel}
                        </span>
                        <h3 className="font-display text-base font-bold text-[#132338]">
                          {m.title}
                        </h3>
                      </div>

                      {m.parts && m.parts.length > 0 ? (
                        <div className="space-y-3">
                          {m.parts.map((part) => (
                            <div
                              key={part.id}
                              className="bg-white border border-[#C2D6EA] rounded-lg p-3.5 space-y-2"
                            >
                              <p className="text-xs font-bold text-[#1B5E9A]">
                                {part.label}: {part.title}
                              </p>
                              <ul className="space-y-1.5 text-sm text-[#132338] list-disc pl-5">
                                {part.teacherKey.map((line, i) => (
                                  <li key={i} className="leading-relaxed">
                                    {line}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <ul className="space-y-1.5 text-sm text-[#132338] list-disc pl-5 bg-white border border-[#C2D6EA] rounded-lg p-3.5">
                          {m.teacherKey.map((line, i) => (
                            <li key={i} className="leading-relaxed">
                              {line}
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  )
                )}
              </div>
            )}

            {keySection === 'exit' && (
              <div className="space-y-4">
                {([1, 2] as const).map((mNum) => (
                  <article
                    key={mNum}
                    className="rounded-xl border border-[#C2D6EA] bg-[#EAF3FC]/50 p-4 space-y-3"
                  >
                    <h3 className="font-display text-base font-bold text-[#132338]">
                      {EXIT_TICKETS[mNum].title}
                    </h3>
                    <div className="space-y-2.5">
                      {EXIT_TICKETS[mNum].questions.map((q) => (
                        <div
                          key={q.id}
                          className="bg-white border border-[#C2D6EA] rounded-lg p-3.5 space-y-1"
                        >
                          <p className="text-xs font-semibold text-[#455870]">
                            {q.label}
                          </p>
                          <p className="text-sm font-semibold text-[#132338]">
                            Kunci: {q.key}
                          </p>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {keySection === 'warmup' && (
              <div className="space-y-2.5">
                {WARMUP_QUESTIONS.map((q) => {
                  const correct = q.options.find((o) => o.value === q.answer);
                  return (
                    <article
                      key={q.id}
                      className="rounded-xl border border-[#C2D6EA] bg-[#EAF3FC]/50 p-4 space-y-1"
                    >
                      <p className="text-sm font-semibold text-[#132338]">{q.text}</p>
                      <p className="text-sm font-bold text-[#1B5E9A]">
                        Jawaban benar: {correct?.label || q.answer.toUpperCase()}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Modal Detail Jawaban & Penilaian (Urut Misi 1 -> 6 + Gambar Diagram Asli) */}
      {selectedSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail jawaban ${selectedSubmission.studentName}`}
        >
          <div
            className="fixed inset-0 bg-[#132338]/55 backdrop-blur-[1px]"
            onClick={() => setSelectedId(null)}
            aria-hidden="true"
          />
          <div className="relative bg-white border border-[#C2D6EA] rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl animate-panel-in">
            <div className="px-5 py-4 bg-[#1B5E9A] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold break-words">
                  {selectedSubmission.studentName} · Kelas {selectedSubmission.className}
                </h2>
                <p className="text-xs text-[#D4E7FA]">
                  Pertemuan {selectedSubmission.activeMeeting}
                  {selectedSubmission.groupNumber
                    ? ` · Kelompok ${selectedSubmission.groupNumber}`
                    : ''}
                  {selectedSubmission.groupMembers
                    ? ` · Anggota: ${selectedSubmission.groupMembers}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Tutup detail siswa"
                className="w-9 h-9 rounded-lg border border-white/25 flex items-center justify-center text-white hover:bg-[#2A72B5] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#EAF3FC]">
              {/* Form Nilai */}
              <form
                onSubmit={handleSaveGrade}
                className="bg-white border border-[#C2D6EA] rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#132338]">
                    Penilaian Guru
                  </h3>
                  <span className="text-xs font-mono text-[#1B5E9A] font-semibold">
                    Skor Pemanasan:{' '}
                    {selectedSubmission.warmupScore !== null
                      ? `${selectedSubmission.warmupScore}/${selectedSubmission.warmupTotal}`
                      : '-'}
                  </span>
                </div>

                {/* Pilihan Cara Menilai */}
                <div
                  role="tablist"
                  aria-label="Cara penilaian guru"
                  className="grid grid-cols-2 gap-1.5 bg-[#EAF3FC] p-1 rounded-lg border border-[#C2D6EA]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={gradingMode === 'overall'}
                    onClick={() => setGradingMode('overall')}
                    className={`px-3 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer min-h-[36px] ${
                      gradingMode === 'overall'
                        ? 'bg-[#1B5E9A] text-white'
                        : 'text-[#455870] hover:bg-white'
                    }`}
                  >
                    Nilai Keseluruhan
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={gradingMode === 'per_question'}
                    onClick={() => setGradingMode('per_question')}
                    className={`px-3 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer min-h-[36px] ${
                      gradingMode === 'per_question'
                        ? 'bg-[#1B5E9A] text-white'
                        : 'text-[#455870] hover:bg-white'
                    }`}
                  >
                    Nilai per Soal
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {gradingMode === 'overall' ? (
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#455870]">
                        Nilai
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        step="any"
                        value={scoreDraft}
                        onChange={(e) => setScoreDraft(e.target.value)}
                        className="w-full rounded-lg border border-[#C2D6EA] bg-[#DCEAF8] px-3 py-2 text-sm font-mono text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none"
                      />
                    </label>
                  ) : (
                    <div className="space-y-1">
                      <span className="block text-xs font-semibold text-[#455870]">
                        Total Otomatis
                      </span>
                      <div className="w-full rounded-lg border border-[#1B5E9A]/40 bg-[#EAF3FC] px-3 py-2 flex items-center justify-between gap-2 min-h-[38px]">
                        <span className="text-sm font-mono font-bold text-[#1B5E9A]">
                          {perQuestionStats.scoredCount > 0
                            ? perQuestionStats.sum
                            : '-'}
                        </span>
                        <span className="text-[11px] text-[#586D85] font-mono">
                          {perQuestionStats.scoredCount}/{perQuestionStats.totalCount} soal
                        </span>
                      </div>
                    </div>
                  )}

                  <label className="block sm:col-span-2 space-y-1">
                    <span className="text-xs font-semibold text-[#455870]">
                      Catatan / Umpan Balik Guru
                    </span>
                    <input
                      type="text"
                      maxLength={1000}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      className="w-full rounded-lg border border-[#C2D6EA] bg-[#DCEAF8] px-3 py-2 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none"
                    />
                  </label>
                </div>

                {gradingMode === 'per_question' && (
                  <p className="text-[11px] text-[#455870] bg-[#EAF3FC]/70 border border-[#C2D6EA] rounded-lg px-3 py-2">
                    Isi kolom skor di setiap soal di bawah. Total nilai akan terjumlahkan otomatis.
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#586D85]">
                    {selectedSubmission.gradedAtMs
                      ? `Terakhir dinilai: ${formatTimestamp(
                          selectedSubmission.gradedAtMs
                        )}`
                      : 'Belum pernah dinilai'}
                  </span>
                  <button
                    type="submit"
                    disabled={savingGrade}
                    className="px-4 py-2 rounded-lg bg-[#1B5E9A] hover:bg-[#2A72B5] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer min-h-[38px]"
                  >
                    {savingGrade ? 'Menyimpan...' : 'Simpan Nilai'}
                  </button>
                </div>
              </form>

              {/* Jawaban Misi Berurutan dari Misi 1 + Gambar Diagram Asli */}
              <div className="bg-white border border-[#C2D6EA] rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#132338]">
                    Jawaban Misi Detective (Urut dari Misi 1)
                  </h3>
                  {gradingMode === 'per_question' && (
                    <span className="text-xs font-mono font-bold text-[#1B5E9A] bg-[#EAF3FC] border border-[#C2D6EA] px-2.5 py-1 rounded-md">
                      Total: {perQuestionStats.scoredCount > 0 ? perQuestionStats.sum : 0}
                    </span>
                  )}
                </div>
                {orderedMissionBlocks.length === 0 ? (
                  <p className="text-xs text-[#586D85]">
                    Belum ada jawaban misi yang dikirimkan.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {orderedMissionBlocks.map((block) => (
                      <div
                        key={block.missionId}
                        className="rounded-xl border border-[#C2D6EA] bg-[#EAF3FC]/50 p-3.5 space-y-3"
                      >
                        <h4 className="font-display text-xs sm:text-sm font-bold text-[#1B5E9A] border-b border-[#C2D6EA] pb-1.5">
                          {block.header}
                        </h4>
                        <div className="space-y-3">
                          {block.items.map((item) => {
                            const draftVal = questionScoreDrafts[item.qId] ?? '';
                            const hasSavedScore =
                              item.qId in (selectedSubmission.questionScores || {});
                            return (
                              <div
                                key={item.qId}
                                className="bg-white border border-[#C2D6EA] rounded-lg p-3 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="space-y-1 min-w-0 flex-1">
                                    <p className="text-[11px] font-mono font-semibold text-[#586D85]">
                                      {item.stepLabel}
                                    </p>
                                    <p className="text-xs font-semibold text-[#132338]">
                                      {item.questionText}
                                    </p>
                                  </div>
                                  {gradingMode === 'per_question' ? (
                                    <label className="shrink-0 flex flex-col items-end gap-1">
                                      <span className="text-[10px] font-semibold text-[#455870]">
                                        Skor
                                      </span>
                                      <input
                                        type="number"
                                        min={0}
                                        max={1000}
                                        step="any"
                                        value={draftVal}
                                        aria-label={`Skor untuk ${item.stepLabel}`}
                                        onChange={(e) =>
                                          setQuestionScoreDrafts((prev) => ({
                                            ...prev,
                                            [item.qId]: e.target.value,
                                          }))
                                        }
                                        className="w-20 rounded-lg border border-[#C2D6EA] bg-[#DCEAF8] px-2.5 py-1.5 text-sm font-mono text-right text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none"
                                      />
                                    </label>
                                  ) : (
                                    hasSavedScore && (
                                      <span className="shrink-0 text-[11px] font-mono font-semibold text-[#1B5E9A] bg-[#EAF3FC] border border-[#C2D6EA] px-2 py-0.5 rounded-md">
                                        {selectedSubmission.questionScores[item.qId]}
                                      </span>
                                    )
                                  )}
                                </div>
                                {item.diagram && (
                                  <DiagramPreview diagram={item.diagram} />
                                )}
                                {item.answerText && (
                                  <p className="text-sm text-[#132338] whitespace-pre-wrap break-words bg-[#EAF3FC]/60 border border-[#C2D6EA] rounded-lg p-2.5">
                                    {item.answerText}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {gradingMode === 'per_question' && orderedMissionBlocks.length > 0 && (
                  <div className="pt-2 border-t border-[#C2D6EA] flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#132338]">
                      Total Nilai Otomatis:{' '}
                      <span className="font-mono font-bold text-[#1B5E9A]">
                        {perQuestionStats.scoredCount > 0 ? perQuestionStats.sum : '-'}
                      </span>{' '}
                      <span className="text-[11px] font-normal text-[#586D85]">
                        ({perQuestionStats.scoredCount}/{perQuestionStats.totalCount} soal)
                      </span>
                    </p>
                    <button
                      type="button"
                      disabled={savingGrade}
                      onClick={() => void saveGradeData()}
                      className="px-4 py-2 rounded-lg bg-[#1B5E9A] hover:bg-[#2A72B5] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer min-h-[38px]"
                    >
                      {savingGrade ? 'Menyimpan...' : 'Simpan Nilai'}
                    </button>
                  </div>
                )}
              </div>

              {/* Refleksi */}
              <div className="bg-white border border-[#C2D6EA] rounded-xl p-4 space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#132338]">
                  Catatan Refleksi
                </h3>
                <div className="space-y-2 text-sm text-[#132338]">
                  <div>
                    <p className="text-[11px] font-semibold text-[#455870]">
                      Paling dipahami
                    </p>
                    <p className="whitespace-pre-wrap break-words">
                      {selectedSubmission.reflection.keyInsight || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-[#455870]">
                      Masih menantang
                    </p>
                    <p className="whitespace-pre-wrap break-words">
                      {selectedSubmission.reflection.challenge || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-[#455870]">
                      Pertanyaan untuk guru
                    </p>
                    <p className="whitespace-pre-wrap break-words">
                      {selectedSubmission.reflection.questionForTeacher || '-'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
