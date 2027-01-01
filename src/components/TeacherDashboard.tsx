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
  Users,
  X,
} from 'lucide-react';
import {
  collection,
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
import { PageId } from '../types';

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
  online: boolean;
  currentPage: PageId;
  activeMeeting: number;
  lastSeenMs: number;
}

interface SubmissionRecord {
  id: string;
  studentName: string;
  groupName: string;
  groupNumber: string;
  groupMembers: string;
  activeMeeting: number;
  missionAnswers: Record<string, string>;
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

function buildQuestionLabelMap(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const m of MISSIONS) {
    if (m.parts && m.parts.length > 0) {
      for (const part of m.parts) {
        for (const step of INVESTIGATION_STEPS) {
          for (const q of part.screens[step.key].questions) {
            map[q.id] = `${m.caseCode} · ${part.label} · ${q.text}`;
          }
        }
      }
    } else if (m.screens) {
      for (const step of INVESTIGATION_STEPS) {
        for (const q of m.screens[step.key].questions) {
          map[q.id] = `${m.caseCode} · ${q.text}`;
        }
      }
    }
  }
  return map;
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

  const [searchQuery, setSearchQuery] = useState('');
  const [meetingFilter, setMeetingFilter] = useState<'all' | '1' | '2'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scoreDraft, setScoreDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  const [keySection, setKeySection] = useState<'p1' | 'p2' | 'exit' | 'warmup'>('p1');

  const questionLabels = useMemo(() => buildQuestionLabelMap(), []);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const q = query(collection(db, PRESENCE_COLLECTION), limit(100));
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
          return b.lastSeenMs - a.lastSeenMs;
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
    const q = query(collection(db, SUBMISSIONS_COLLECTION), limit(100));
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
          return {
            id: snap.id,
            studentName:
              typeof data.studentName === 'string' ? data.studentName : 'Siswa',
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

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      if (meetingFilter !== 'all' && String(s.activeMeeting) !== meetingFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.groupName.toLowerCase().includes(q) ||
        s.groupNumber.toLowerCase().includes(q)
      );
    });
  }, [submissions, searchQuery, meetingFilter]);

  const selectedSubmission = useMemo(
    () => submissions.find((s) => s.id === selectedId) || null,
    [submissions, selectedId]
  );

  const handleOpenSubmission = (sub: SubmissionRecord) => {
    setSelectedId(sub.id);
    setScoreDraft(sub.teacherScore !== null ? String(sub.teacherScore) : '');
    setNoteDraft(sub.teacherNote);
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubmission) return;

    const trimmedScore = scoreDraft.trim();
    let parsedScore: number | null = null;
    if (trimmedScore !== '') {
      const num = Number(trimmedScore);
      if (!Number.isFinite(num) || num < 0 || num > 100) {
        onNotify('Nilai harus berupa angka antara 0 sampai 100.');
        return;
      }
      parsedScore = Math.round(num * 100) / 100;
    }

    setSavingGrade(true);
    try {
      await updateDoc(doc(db, SUBMISSIONS_COLLECTION, selectedSubmission.id), {
        teacherScore: parsedScore,
        teacherNote: noteDraft.trim().slice(0, 1000),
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

        {/* Tab 1: Real-time Presence */}
        {activeTab === 'presence' && (
          <section className="bg-white border border-[#C2D6EA] rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#132338]">
                  Siswa yang Sedang Login
                </h2>
                <p className="text-xs text-[#455870]">
                  Diperbarui secara otomatis saat siswa berpindah ruang belajar atau keluar.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start sm:self-auto">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{onlineCount} aktif sekarang</span>
              </span>
            </div>

            {presenceError && (
              <p className="rounded-xl border border-[#BA1A1A]/30 bg-red-50 px-3.5 py-2.5 text-xs text-[#BA1A1A] font-medium">
                {presenceError}
              </p>
            )}

            {presenceList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#C2D6EA] bg-[#EAF3FC]/60 p-8 text-center text-sm text-[#455870]">
                Belum ada siswa yang masuk. Minta siswa membuka aplikasi dan mengisi nama mereka.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {presenceList.map((p) => {
                  const isLive =
                    p.online && nowMs - p.lastSeenMs <= ONLINE_STALE_WINDOW_MS;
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
                          <h3 className="font-semibold text-sm text-[#132338] break-words">
                            {p.name}
                          </h3>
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
                      <p className="inline-flex items-center gap-1 text-[11px] text-[#586D85]">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>{formatTimeAgo(p.lastSeenMs, nowMs)}</span>
                      </p>
                    </article>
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#132338]">
                    Daftar Jawaban &amp; Nilai Siswa
                  </h2>
                  <p className="text-xs text-[#455870]">
                    Klik nama siswa untuk membaca jawaban lengkap, skor pemanasan, refleksi, dan memberi nilai.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#586D85] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama siswa atau kelompok..."
                    className="w-full rounded-xl border border-[#C2D6EA] bg-[#DCEAF8] pl-9 pr-3.5 py-2 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none min-h-[42px]"
                  />
                </div>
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
                  {filteredSubmissions.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => handleOpenSubmission(sub)}
                      className="w-full text-left bg-white hover:bg-[#EAF3FC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-semibold text-sm text-[#132338] break-words">
                          {sub.studentName}
                          {(sub.groupName || sub.groupNumber) && (
                            <span className="font-normal text-[#455870]">
                              {' '}
                              · {sub.groupName || `Kelompok ${sub.groupNumber}`}
                            </span>
                          )}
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
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {sub.status === 'graded' ? (
                          <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold font-mono tabular-nums">
                            Nilai: {sub.teacherScore ?? '-'}
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full bg-[#DCEAF8] border border-[#C2D6EA] text-[#1B5E9A] text-xs font-semibold">
                            Perlu dinilai
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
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

      {/* Modal Detail Jawaban & Penilaian */}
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
                  {selectedSubmission.studentName}
                </h2>
                <p className="text-xs text-[#D4E7FA]">
                  Pertemuan {selectedSubmission.activeMeeting}
                  {selectedSubmission.groupName || selectedSubmission.groupNumber
                    ? ` · ${
                        selectedSubmission.groupName ||
                        `Kelompok ${selectedSubmission.groupNumber}`
                      }`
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#455870]">
                      Nilai (0–100)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={scoreDraft}
                      onChange={(e) => setScoreDraft(e.target.value)}
                      placeholder="Misal: 90"
                      className="w-full rounded-lg border border-[#C2D6EA] bg-[#DCEAF8] px-3 py-2 text-sm font-mono text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none"
                    />
                  </label>
                  <label className="block sm:col-span-2 space-y-1">
                    <span className="text-xs font-semibold text-[#455870]">
                      Catatan / Umpan Balik Guru
                    </span>
                    <input
                      type="text"
                      maxLength={1000}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Misal: Perhitungan sudut sudah tepat, pertahankan!"
                      className="w-full rounded-lg border border-[#C2D6EA] bg-[#DCEAF8] px-3 py-2 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none"
                    />
                  </label>
                </div>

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

              {/* Jawaban Misi */}
              <div className="bg-white border border-[#C2D6EA] rounded-xl p-4 space-y-3">
                <h3 className="font-display text-sm font-bold text-[#132338]">
                  Jawaban Misi Detective
                </h3>
                {Object.keys(selectedSubmission.missionAnswers).length === 0 ? (
                  <p className="text-xs text-[#586D85]">
                    Belum ada jawaban misi yang dikirimkan.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {Object.entries(selectedSubmission.missionAnswers).map(
                      ([qId, val]) => (
                        <div
                          key={qId}
                          className="rounded-lg border border-[#C2D6EA] bg-[#EAF3FC]/60 p-3 space-y-1"
                        >
                          <p className="text-[11px] font-semibold text-[#1B5E9A]">
                            {questionLabels[qId] || qId}
                          </p>
                          <p className="text-sm text-[#132338] whitespace-pre-wrap break-words">
                            {val}
                          </p>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Exit Ticket */}
              <div className="bg-white border border-[#C2D6EA] rounded-xl p-4 space-y-3">
                <h3 className="font-display text-sm font-bold text-[#132338]">
                  Exit Ticket
                </h3>
                {Object.keys(selectedSubmission.exitTicketP1).length === 0 &&
                Object.keys(selectedSubmission.exitTicketP2).length === 0 ? (
                  <p className="text-xs text-[#586D85]">
                    Belum ada jawaban Exit Ticket.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {Object.entries(selectedSubmission.exitTicketP1).map(
                      ([id, val]) => (
                        <div
                          key={id}
                          className="rounded-lg border border-[#C2D6EA] bg-[#EAF3FC]/60 p-3 space-y-1"
                        >
                          <p className="text-[11px] font-semibold text-[#1B5E9A]">
                            Exit Ticket P1 · {id}
                          </p>
                          <p className="text-sm text-[#132338] whitespace-pre-wrap break-words">
                            {val}
                          </p>
                        </div>
                      )
                    )}
                    {Object.entries(selectedSubmission.exitTicketP2).map(
                      ([id, val]) => (
                        <div
                          key={id}
                          className="rounded-lg border border-[#C2D6EA] bg-[#EAF3FC]/60 p-3 space-y-1"
                        >
                          <p className="text-[11px] font-semibold text-[#1B5E9A]">
                            Exit Ticket P2 · {id}
                          </p>
                          <p className="text-sm text-[#132338] whitespace-pre-wrap break-words">
                            {val}
                          </p>
                        </div>
                      )
                    )}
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
