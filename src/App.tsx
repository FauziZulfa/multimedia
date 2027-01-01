import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  CLASS_CONTROL_COLLECTION,
  CLASS_CONTROL_DOC_ID,
  CLASS_CONTROL_PATH,
  db,
  handleFirestoreError,
  OperationType,
  PRESENCE_COLLECTION,
  SUBMISSIONS_COLLECTION,
  TEACHER_EMAIL,
} from './firebase';
import {
  AppPersistedState,
  MeetingNumber,
  MissionProgress,
  PageId,
  QuizConfig,
  ReflectionState,
  SampleDataset,
} from './types';
import { clearAppState, loadAppState, saveAppState } from './utils/storage';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { BottomNav } from './components/BottomNav';
import { FlowGuideDrawer } from './components/FlowGuideDrawer';
import { HomePage } from './components/HomePage';
import { LearningRoomPage } from './components/LearningRoomPage';
import { DataExplorationPage } from './components/DataExplorationPage';
import { DetectiveMissionPage } from './components/DetectiveMissionPage';
import { QuizRoomPage } from './components/QuizRoomPage';
import { LoginPage } from './components/LoginPage';
import { TeacherDashboard } from './components/TeacherDashboard';
import { formatDiagramExportLines, isDiagramFilled } from './components/DiagramBuilders';

const STUDENT_NAME_STORAGE_KEY = 'sinau-prabha-student-name';

function loadSavedStudentName(): string {
  try {
    return (window.localStorage.getItem(STUDENT_NAME_STORAGE_KEY) || '').slice(0, 60);
  } catch {
    return '';
  }
}

function saveStudentName(name: string) {
  try {
    if (name.trim()) {
      window.localStorage.setItem(STUDENT_NAME_STORAGE_KEY, name.trim().slice(0, 60));
    } else {
      window.localStorage.removeItem(STUDENT_NAME_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

function sanitizeMap(
  input: Record<string, string>,
  maxKeys: number,
  maxValLen: number
): Record<string, string> {
  const out: Record<string, string> = {};
  let count = 0;
  for (const [k, raw] of Object.entries(input)) {
    if (count >= maxKeys) break;
    const key = k.trim().slice(0, 64);
    const val = (raw || '').trim().slice(0, maxValLen);
    if (!key || !val) continue;
    out[key] = val;
    count += 1;
  }
  return out;
}

export default function App() {
  const [state, setState] = useState<AppPersistedState>(() => loadAppState());
  const [activePage, setActivePage] = useState<PageId>('home');
  const [guideOpen, setGuideOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isTeacher, setIsTeacher] = useState(false);
  const [studentName, setStudentName] = useState<string>(() => loadSavedStudentName());
  const [isUpdatingLock, setIsUpdatingLock] = useState(false);

  const [warmupScore, setWarmupScore] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<'submitted' | 'graded' | null>(
    null
  );
  const [teacherScore, setTeacherScore] = useState<number | null>(null);
  const [teacherNote, setTeacherNote] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      if (!user) {
        setIsTeacher(false);
        setAuthReady(true);
        return;
      }
      if (user.isAnonymous) {
        setIsTeacher(false);
        setAuthReady(true);
        return;
      }
      if (user.emailVerified && user.email?.toLowerCase() === TEACHER_EMAIL.toLowerCase()) {
        setIsTeacher(true);
        setAuthReady(true);
        return;
      }
      void (async () => {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          setIsTeacher(adminSnap.exists());
        } catch {
          setIsTeacher(false);
        } finally {
          setAuthReady(true);
        }
      })();
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const ref = doc(db, CLASS_CONTROL_COLLECTION, CLASS_CONTROL_DOC_ID);
    const unsubscribe = onSnapshot(
      ref,
      (snapshot) => {
        if (!snapshot.exists()) return;
        const data = snapshot.data();
        if (typeof data.meeting2Unlocked !== 'boolean') return;
        const remoteUnlocked = data.meeting2Unlocked;
        setState((prev) => {
          if (
            prev.meeting2Unlocked === remoteUnlocked &&
            (remoteUnlocked || prev.activeMeeting !== 2)
          ) {
            return prev;
          }
          return {
            ...prev,
            meeting2Unlocked: remoteUnlocked,
            activeMeeting:
              !remoteUnlocked && prev.activeMeeting === 2 ? 1 : prev.activeMeeting,
          };
        });
      },
      (error) => {
        console.error('Firestore classControl listener error:', error);
      }
    );
    return unsubscribe;
  }, []);

  const isStudentSession = Boolean(authUser && !isTeacher && studentName.trim());

  // Listen to student's own submission document for teacher grades and feedback
  useEffect(() => {
    if (!isStudentSession || !authUser) {
      setSubmissionStatus(null);
      setTeacherScore(null);
      setTeacherNote('');
      return;
    }
    const subRef = doc(db, SUBMISSIONS_COLLECTION, authUser.uid);
    const unsubscribe = onSnapshot(
      subRef,
      (snap) => {
        if (!snap.exists()) {
          setSubmissionStatus(null);
          setTeacherScore(null);
          setTeacherNote('');
          return;
        }
        const data = snap.data();
        setSubmissionStatus(data.status === 'graded' ? 'graded' : 'submitted');
        setTeacherScore(typeof data.teacherScore === 'number' ? data.teacherScore : null);
        setTeacherNote(typeof data.teacherNote === 'string' ? data.teacherNote : '');
        if (typeof data.warmupScore === 'number') {
          setWarmupScore((prev) => (prev === null ? data.warmupScore : prev));
        }
      },
      (error) => {
        console.error('Student submission listener error:', error);
      }
    );
    return unsubscribe;
  }, [isStudentSession, authUser]);

  // Real-time presence heartbeat for active student session
  const writePresence = useCallback(
    async (online: boolean, pageOverride?: PageId, meetingOverride?: MeetingNumber) => {
      const user = auth.currentUser;
      const name = studentName.trim().slice(0, 60);
      if (!user || isTeacher || !name) return;
      try {
        await setDoc(doc(db, PRESENCE_COLLECTION, user.uid), {
          name,
          online,
          currentPage: pageOverride ?? activePage,
          activeMeeting: meetingOverride ?? state.activeMeeting,
          role: 'student',
          lastSeen: serverTimestamp(),
        });
      } catch (error) {
        console.error('Presence update failed:', error);
      }
    },
    [studentName, isTeacher, activePage, state.activeMeeting]
  );

  useEffect(() => {
    if (!isStudentSession) return;
    void writePresence(true);
    const heartbeat = window.setInterval(() => {
      void writePresence(true);
    }, 120000);
    const handleBeforeUnload = () => {
      void writePresence(false);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.clearInterval(heartbeat);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isStudentSession, writePresence]);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const handleNavigate = (page: PageId, sectionId?: string) => {
    setActivePage(page);
    if (sectionId) {
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }, 60);
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectMeeting = (meeting: MeetingNumber) => {
    if (meeting === 2 && !state.meeting2Unlocked) {
      showToast('Pertemuan 2 masih terkunci. Tunggu instruksi guru.');
      return;
    }
    setState((prev) => ({ ...prev, activeMeeting: meeting }));
  };

  const handleStudentLoginSuccess = (name: string) => {
    const cleanedName = name.trim().slice(0, 60);
    setStudentName(cleanedName);
    saveStudentName(cleanedName);
    setActivePage('home');
    showToast(`Selamat datang, ${cleanedName}!`);
  };

  const handleTeacherLoginSuccess = () => {
    setIsTeacher(true);
    showToast('Berhasil masuk ke Ruang Guru.');
  };

  const handleLogout = async () => {
    if (isStudentSession) {
      await writePresence(false);
    }
    try {
      await signOut(auth);
      setIsTeacher(false);
      setStudentName('');
      saveStudentName('');
      setActivePage('home');
      showToast('Berhasil keluar.');
    } catch (error) {
      console.error('Sign-out failed:', error);
    }
  };

  const handleToggleMeeting2Unlock = async (unlock: boolean) => {
    const user = auth.currentUser;
    if (!user || !isTeacher) {
      showToast('Hanya akun guru yang dapat mengubah akses Pertemuan 2.');
      return;
    }
    const uid = user.uid.trim();
    if (!uid || uid.length > 128 || !/^[a-zA-Z0-9_\-]+$/.test(uid)) {
      showToast('ID akun guru tidak valid.');
      return;
    }
    setIsUpdatingLock(true);
    try {
      await setDoc(doc(db, CLASS_CONTROL_COLLECTION, CLASS_CONTROL_DOC_ID), {
        meeting2Unlocked: Boolean(unlock),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      setState((prev) => ({
        ...prev,
        meeting2Unlocked: Boolean(unlock),
        activeMeeting: unlock ? 2 : 1,
      }));
      showToast(
        unlock
          ? 'Pertemuan 2 dibuka untuk semua perangkat.'
          : 'Pertemuan 2 dikunci kembali untuk semua perangkat.'
      );
    } catch (error) {
      showToast('Gagal menyimpan status ke Firebase. Periksa izin akun guru.');
      handleFirestoreError(error, OperationType.WRITE, CLASS_CONTROL_PATH);
    } finally {
      setIsUpdatingLock(false);
    }
  };

  const handleSubmitToTeacher = async () => {
    const user = auth.currentUser;
    const cleanedName = studentName.trim().slice(0, 60);
    if (!user || isTeacher || !cleanedName) {
      showToast('Silakan masuk sebagai siswa terlebih dahulu.');
      return;
    }

    const rawMissionAnswers: Record<string, string> = {};
    for (const progress of Object.values(state.missions)) {
      const qa = progress.questionAnswers || {};
      const diagrams = progress.diagrams || {};
      const allIds = new Set([...Object.keys(qa), ...Object.keys(diagrams)]);
      for (const qId of allIds) {
        const textPart = (qa[qId] || '').trim();
        const diag = diagrams[qId];
        const diagPart =
          diag && isDiagramFilled(diag)
            ? `[Diagram]\n${formatDiagramExportLines(diag)
                .map((l) => l.trimStart())
                .join('\n')}`
            : '';
        const combined = [textPart, diagPart].filter(Boolean).join('\n');
        if (combined) {
          rawMissionAnswers[qId] = combined;
        }
      }
    }

    const missionAnswers = sanitizeMap(rawMissionAnswers, 120, 2500);
    const exitTicketP1 = sanitizeMap(state.exitTickets.p1, 20, 1500);
    const exitTicketP2 = sanitizeMap(state.exitTickets.p2, 20, 1500);
    const reflection = {
      keyInsight: (state.reflection.keyInsight || '').slice(0, 1500),
      challenge: (state.reflection.challenge || '').slice(0, 1500),
      questionForTeacher: (state.reflection.questionForTeacher || '').slice(0, 1500),
    };

    const studentPayload = {
      studentName: cleanedName,
      groupName: (state.groupName || '').slice(0, 80),
      groupNumber: (state.groupNumber || '').slice(0, 30),
      groupMembers: (state.groupMembers || '').slice(0, 300),
      activeMeeting: state.activeMeeting,
      missionAnswers,
      exitTicketP1,
      exitTicketP2,
      reflection,
      warmupScore: warmupScore !== null ? Math.min(6, Math.max(0, Math.round(warmupScore))) : null,
      warmupTotal: 6,
      status: 'submitted' as const,
      submittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    setIsSubmitting(true);
    try {
      const subRef = doc(db, SUBMISSIONS_COLLECTION, user.uid);
      const existingSnap = await getDoc(subRef);
      if (existingSnap.exists()) {
        await updateDoc(subRef, studentPayload);
      } else {
        await setDoc(subRef, {
          ...studentPayload,
          teacherScore: null,
          teacherNote: '',
          gradedAt: null,
        });
      }
      setSubmissionStatus('submitted');
      showToast('Jawaban berhasil dikirim ke guru!');
    } catch (error) {
      showToast('Gagal mengirim jawaban. Periksa koneksi internetmu.');
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `${SUBMISSIONS_COLLECTION}/${user.uid}`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleChapter = (meeting: MeetingNumber, chapterId: string) => {
    setState((prev) => {
      const key = meeting === 1 ? 'completedChaptersP1' : 'completedChaptersP2';
      const list = prev[key];
      const exists = list.includes(chapterId);
      return {
        ...prev,
        [key]: exists ? list.filter((id) => id !== chapterId) : [...list, chapterId],
      };
    });
  };

  const handleUpdateDataset = (updated: SampleDataset) => {
    setState((prev) => ({
      ...prev,
      customDatasets: prev.customDatasets.map((d) =>
        d.id === updated.id ? updated : d
      ),
    }));
  };

  const handleUpdateMission = (missionId: string, next: MissionProgress) => {
    setState((prev) => ({
      ...prev,
      missions: {
        ...prev.missions,
        [missionId]: next,
      },
    }));
  };

  const handleUpdateExitTicket = (
    meeting: MeetingNumber,
    questionId: string,
    value: string
  ) => {
    const key = meeting === 1 ? 'p1' : 'p2';
    setState((prev) => ({
      ...prev,
      exitTickets: {
        ...prev.exitTickets,
        [key]: {
          ...prev.exitTickets[key],
          [questionId]: value,
        },
      },
    }));
  };

  const handleUpdateReflection = (next: ReflectionState) => {
    setState((prev) => ({ ...prev, reflection: next }));
  };

  const handleUpdateQuiz = (next: QuizConfig) => {
    setState((prev) => ({ ...prev, quiz: next }));
  };

  const handleResetAll = () => {
    const fresh = clearAppState();
    setState(fresh);
    setWarmupScore(null);
    setActivePage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Seluruh catatan lokal telah diatur ulang.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#EAF3FC] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#1B5E9A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-[#455870]">
            Menyiapkan SINAU PRABHA...
          </p>
        </div>
      </div>
    );
  }

  if (!authUser || (!isTeacher && !studentName.trim())) {
    return (
      <LoginPage
        initialStudentName={studentName}
        onStudentLoginSuccess={handleStudentLoginSuccess}
        onTeacherLoginSuccess={handleTeacherLoginSuccess}
      />
    );
  }

  if (isTeacher) {
    return (
      <>
        <TeacherDashboard
          meeting2Unlocked={state.meeting2Unlocked}
          isUpdatingLock={isUpdatingLock}
          onToggleMeeting2Unlock={handleToggleMeeting2Unlock}
          onSignOut={handleLogout}
          onNotify={showToast}
        />
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="no-print fixed bottom-5 right-5 z-50 max-w-sm bg-[#132338] text-white text-xs font-semibold px-4 py-3 rounded-lg border border-[#2A72B5] shadow-lg animate-panel-in"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#EAF3FC] text-[#132338] pb-20">
      <Header
        activePage={activePage}
        onNavigate={handleNavigate}
        onOpenGuide={() => setGuideOpen(true)}
        studentName={studentName}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {activePage === 'home' && (
          <HomePage
            activeMeeting={state.activeMeeting}
            meeting2Unlocked={state.meeting2Unlocked}
            onSelectMeeting={handleSelectMeeting}
            onToggleMeeting2Unlock={handleToggleMeeting2Unlock}
            onNavigate={handleNavigate}
            reflection={state.reflection}
            onUpdateReflection={handleUpdateReflection}
            onNotify={showToast}
          />
        )}

        {activePage === 'learning' && (
          <LearningRoomPage
            activeMeeting={state.activeMeeting}
            meeting2Unlocked={state.meeting2Unlocked}
            onSelectMeeting={handleSelectMeeting}
            onToggleMeeting2Unlock={handleToggleMeeting2Unlock}
            videoUrl={
              state.activeMeeting === 1
                ? state.learningVideoUrlP1
                : state.learningVideoUrlP2
            }
            completedChapters={
              state.activeMeeting === 1
                ? state.completedChaptersP1
                : state.completedChaptersP2
            }
            onToggleChapter={(chapterId) =>
              handleToggleChapter(state.activeMeeting, chapterId)
            }
            learningDone={
              state.activeMeeting === 1 ? state.learningDoneP1 : state.learningDoneP2
            }
            onToggleLearningDone={() =>
              setState((prev) => {
                const isP1 = prev.activeMeeting === 1;
                const next = !(isP1 ? prev.learningDoneP1 : prev.learningDoneP2);
                showToast(
                  next
                    ? `Learning Room Pertemuan ${prev.activeMeeting} ditandai selesai.`
                    : `Tanda selesai Learning Room Pertemuan ${prev.activeMeeting} dibatalkan.`
                );
                return isP1
                  ? { ...prev, learningDoneP1: next }
                  : { ...prev, learningDoneP2: next };
              })
            }
            onNavigate={handleNavigate}
          />
        )}

        {activePage === 'exploration' && (
          <DataExplorationPage
            activeMeeting={state.activeMeeting}
            meeting2Unlocked={state.meeting2Unlocked}
            onSelectMeeting={handleSelectMeeting}
            onToggleMeeting2Unlock={handleToggleMeeting2Unlock}
            datasets={state.customDatasets}
            activeDatasetId={
              state.activeMeeting === 1
                ? state.activeDatasetIdP1
                : state.activeDatasetIdP2
            }
            onSelectDataset={(id) =>
              setState((prev) =>
                prev.activeMeeting === 1
                  ? { ...prev, activeDatasetIdP1: id }
                  : { ...prev, activeDatasetIdP2: id }
              )
            }
            onUpdateDataset={handleUpdateDataset}
            onNavigate={handleNavigate}
          />
        )}

        {activePage === 'mission' && (
          <DetectiveMissionPage
            activeMeeting={state.activeMeeting}
            meeting2Unlocked={state.meeting2Unlocked}
            onSelectMeeting={handleSelectMeeting}
            onToggleMeeting2Unlock={handleToggleMeeting2Unlock}
            showTeacherKeys={false}
            onToggleTeacherKeys={() => {}}
            groupName={state.groupName}
            groupNumber={state.groupNumber}
            groupMembers={state.groupMembers}
            onUpdateGroupInfo={(groupName, groupNumber, groupMembers) =>
              setState((prev) => ({
                ...prev,
                groupName,
                groupNumber,
                groupMembers,
              }))
            }
            missionsProgress={state.missions}
            onUpdateMission={handleUpdateMission}
            exitTicketAnswers={
              state.activeMeeting === 1 ? state.exitTickets.p1 : state.exitTickets.p2
            }
            onUpdateExitTicket={(qId, val) =>
              handleUpdateExitTicket(state.activeMeeting, qId, val)
            }
            onNavigate={handleNavigate}
            onNotify={showToast}
            onSubmitToTeacher={handleSubmitToTeacher}
            isSubmitting={isSubmitting}
            submissionStatus={submissionStatus}
            teacherScore={teacherScore}
            teacherNote={teacherNote}
          />
        )}

        {activePage === 'quiz' && (
          <QuizRoomPage
            meeting2Unlocked={state.meeting2Unlocked}
            onToggleMeeting2Unlock={handleToggleMeeting2Unlock}
            onBackToP1={() => {
              setState((prev) => ({ ...prev, activeMeeting: 1 }));
              handleNavigate('mission');
            }}
            quiz={state.quiz}
            onUpdateQuiz={handleUpdateQuiz}
            reflection={state.reflection}
            onUpdateReflection={handleUpdateReflection}
            onNavigate={handleNavigate}
            onNotify={showToast}
            onSaveWarmupScore={(score) => setWarmupScore(score)}
            onSubmitToTeacher={handleSubmitToTeacher}
            isSubmitting={isSubmitting}
            submissionStatus={submissionStatus}
            teacherScore={teacherScore}
            teacherNote={teacherNote}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} onResetAll={handleResetAll} />

      <FlowGuideDrawer
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onNavigate={handleNavigate}
      />

      <BottomNav activePage={activePage} onNavigate={handleNavigate} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 right-5 z-50 max-w-sm bg-[#132338] text-white text-xs font-semibold px-4 py-3 rounded-lg border border-[#2A72B5] shadow-lg animate-panel-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
