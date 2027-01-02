import { useCallback, useEffect, useRef, useState } from 'react';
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
import { createInitialState, INVESTIGATION_STEPS, MISSIONS } from './data/defaults';
import {
  AppPersistedState,
  DiagramState,
  MeetingNumber,
  MissionProgress,
  PageId,
  QuizConfig,
  ReflectionState,
  SampleDataset,
} from './types';
import {
  clearAppState,
  clearLegacySharedState,
  getStudentStorageKey,
  loadAppState,
  saveAppState,
} from './utils/storage';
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
import { isDiagramFilled } from './components/DiagramBuilders';

const STUDENT_NAME_STORAGE_KEY = 'sinau-prabha-student-name';
const STUDENT_CLASS_STORAGE_KEY = 'sinau-prabha-student-class';

function loadSavedValue(key: string, maxLen: number): string {
  try {
    return (window.localStorage.getItem(key) || '').slice(0, maxLen);
  } catch {
    return '';
  }
}

function saveValue(key: string, val: string, maxLen: number) {
  try {
    const cleaned = val.trim().slice(0, maxLen);
    if (cleaned) {
      window.localStorage.setItem(key, cleaned);
    } else {
      window.localStorage.removeItem(key);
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

function cloneDiagramForFirestore(diagram: DiagramState): DiagramState {
  // Strip any undefined properties cleanly so Firestore accepts the native object
  return JSON.parse(JSON.stringify(diagram)) as DiagramState;
}

function validateBeforeSubmit(
  state: AppPersistedState
): { valid: true } | { valid: false; message: string } {
  const accessibleMeetings: MeetingNumber[] = state.meeting2Unlocked ? [1, 2] : [1];
  const missingMissions: string[] = [];

  for (const m of MISSIONS) {
    if (!accessibleMeetings.includes(m.meeting)) continue;
    const prog = state.missions[m.id];
    const qa = prog?.questionAnswers || {};
    const diagrams = prog?.diagrams || {};
    let missingCount = 0;

    if (m.parts && m.parts.length > 0) {
      for (const part of m.parts) {
        for (const step of INVESTIGATION_STEPS) {
          for (const q of part.screens[step.key].questions) {
            const filled = q.diagramType
              ? isDiagramFilled(diagrams[q.id])
              : (qa[q.id] || '').trim().length > 0;
            if (!filled) missingCount += 1;
          }
        }
      }
    } else if (m.screens) {
      for (const step of INVESTIGATION_STEPS) {
        for (const q of m.screens[step.key].questions) {
          const filled = q.diagramType
            ? isDiagramFilled(diagrams[q.id])
            : (qa[q.id] || '').trim().length > 0;
          if (!filled) missingCount += 1;
        }
      }
    }

    if (missingCount > 0) {
      missingMissions.push(`${m.caseCode} (${missingCount} butir)`);
    }
  }

  const missingReflection: string[] = [];
  if (!state.reflection.keyInsight.trim()) missingReflection.push('Paling dipahami');
  if (!state.reflection.challenge.trim()) missingReflection.push('Masih menantang');
  if (!state.reflection.questionForTeacher.trim()) {
    missingReflection.push('Pertanyaan');
  }

  if (missingMissions.length === 0 && missingReflection.length === 0) {
    return { valid: true };
  }

  const parts: string[] = [];
  if (missingMissions.length > 0) {
    parts.push(`LKPD belum lengkap: ${missingMissions.join(', ')}`);
  }
  if (missingReflection.length > 0) {
    parts.push(`Refleksi belum diisi: ${missingReflection.join(', ')}`);
  }
  return {
    valid: false,
    message: `Belum bisa mengirim jawaban. Lengkapi dulu semua bagian! ${parts.join(' · ')}.`,
  };
}

export default function App() {
  const [studentName, setStudentName] = useState<string>(() =>
    loadSavedValue(STUDENT_NAME_STORAGE_KEY, 60)
  );
  const [studentClass, setStudentClass] = useState<string>(() =>
    loadSavedValue(STUDENT_CLASS_STORAGE_KEY, 20)
  );
  const [state, setState] = useState<AppPersistedState>(() => {
    clearLegacySharedState();
    const savedName = loadSavedValue(STUDENT_NAME_STORAGE_KEY, 60);
    const savedClass = loadSavedValue(STUDENT_CLASS_STORAGE_KEY, 20);
    const key = getStudentStorageKey(savedName, savedClass);
    return key ? loadAppState(key) : createInitialState();
  });
  const [activePage, setActivePage] = useState<PageId>('home');
  const [quizSubTab, setQuizSubTab] = useState<'kuis' | 'refleksi'>('kuis');
  const [guideOpen, setGuideOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isTeacher, setIsTeacher] = useState(false);
  const [isUpdatingLock, setIsUpdatingLock] = useState(false);

  const [warmupScore, setWarmupScore] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submissionStatus, setSubmissionStatus] = useState<'submitted' | 'graded' | null>(
    null
  );
  const [teacherScore, setTeacherScore] = useState<number | null>(null);
  const [teacherNote, setTeacherNote] = useState('');

  const presenceCreatedRef = useRef(false);
  const loggingOutRef = useRef(false);
  const remoteMeeting2UnlockedRef = useRef(false);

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
      if (
        user.emailVerified &&
        user.email?.toLowerCase() === TEACHER_EMAIL.toLowerCase()
      ) {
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
        remoteMeeting2UnlockedRef.current = remoteUnlocked;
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

  const studentStorageKey = getStudentStorageKey(studentName, studentClass);
  const isStudentSession = Boolean(authUser && !isTeacher && studentStorageKey);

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
      const cls = studentClass.trim().slice(0, 20);
      if (!user || isTeacher || !name || !cls) return;
      try {
        await setDoc(doc(db, PRESENCE_COLLECTION, user.uid), {
          name,
          className: cls,
          online,
          currentPage: pageOverride ?? activePage,
          activeMeeting: meetingOverride ?? state.activeMeeting,
          role: 'student',
          lastSeen: serverTimestamp(),
        });
        if (online) {
          presenceCreatedRef.current = true;
        }
      } catch (error) {
        console.error('Presence update failed:', error);
      }
    },
    [studentName, studentClass, isTeacher, activePage, state.activeMeeting]
  );

  useEffect(() => {
    if (!isStudentSession) {
      presenceCreatedRef.current = false;
      return;
    }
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

  // Force-logout student immediately if teacher deletes their presence doc
  useEffect(() => {
    if (!isStudentSession || !authUser) return;
    const presRef = doc(db, PRESENCE_COLLECTION, authUser.uid);
    const unsubscribe = onSnapshot(
      presRef,
      (snap) => {
        if (snap.exists()) {
          presenceCreatedRef.current = true;
          return;
        }
        if (presenceCreatedRef.current && !loggingOutRef.current) {
          loggingOutRef.current = true;
          presenceCreatedRef.current = false;
          void signOut(auth).finally(() => {
            clearLegacySharedState();
            const fresh = createInitialState();
            const unlocked = remoteMeeting2UnlockedRef.current;
            setState({ ...fresh, meeting2Unlocked: unlocked, activeMeeting: 1 });
            setStudentName('');
            setStudentClass('');
            saveValue(STUDENT_NAME_STORAGE_KEY, '', 60);
            saveValue(STUDENT_CLASS_STORAGE_KEY, '', 20);
            setWarmupScore(null);
            setSubmitError('');
            setSubmissionStatus(null);
            setTeacherScore(null);
            setTeacherNote('');
            setQuizSubTab('kuis');
            setActivePage('home');
            setToast('Sesi kamu telah dikeluarkan oleh guru.');
            loggingOutRef.current = false;
          });
        }
      },
      (error) => {
        console.error('Presence watch error:', error);
      }
    );
    return unsubscribe;
  }, [isStudentSession, authUser]);

  useEffect(() => {
    if (!isStudentSession || !studentStorageKey) return;
    saveAppState(state, studentStorageKey);
  }, [state, isStudentSession, studentStorageKey]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const handleNavigate = (page: PageId, sectionId?: string) => {
    setActivePage(page);
    if (page === 'quiz') {
      setQuizSubTab(sectionId === 'refleksi' ? 'refleksi' : 'kuis');
    }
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

  const handleStudentLoginSuccess = (name: string, className: string) => {
    const cleanedName = name.trim().slice(0, 60);
    const cleanedClass = className.trim().slice(0, 20);
    const nextKey = getStudentStorageKey(cleanedName, cleanedClass);
    const nextState = loadAppState(nextKey);
    const unlocked = remoteMeeting2UnlockedRef.current;

    clearLegacySharedState();
    presenceCreatedRef.current = false;
    setState({
      ...nextState,
      meeting2Unlocked: unlocked,
      activeMeeting: !unlocked && nextState.activeMeeting === 2 ? 1 : nextState.activeMeeting,
    });
    setWarmupScore(null);
    setSubmitError('');
    setSubmissionStatus(null);
    setTeacherScore(null);
    setTeacherNote('');
    setQuizSubTab('kuis');
    setStudentName(cleanedName);
    setStudentClass(cleanedClass);
    saveValue(STUDENT_NAME_STORAGE_KEY, cleanedName, 60);
    saveValue(STUDENT_CLASS_STORAGE_KEY, cleanedClass, 20);
    setActivePage('home');
    showToast(`Selamat datang, ${cleanedName} (${cleanedClass})!`);
  };

  const handleTeacherLoginSuccess = () => {
    setIsTeacher(true);
    showToast('Berhasil masuk ke Ruang Guru.');
  };

  const handleLogout = async () => {
    loggingOutRef.current = true;
    if (isStudentSession) {
      await writePresence(false);
    }
    try {
      await signOut(auth);
      clearLegacySharedState();
      const fresh = createInitialState();
      const unlocked = remoteMeeting2UnlockedRef.current;
      setState({ ...fresh, meeting2Unlocked: unlocked, activeMeeting: 1 });
      setIsTeacher(false);
      presenceCreatedRef.current = false;
      setStudentName('');
      setStudentClass('');
      saveValue(STUDENT_NAME_STORAGE_KEY, '', 60);
      saveValue(STUDENT_CLASS_STORAGE_KEY, '', 20);
      setWarmupScore(null);
      setSubmitError('');
      setSubmissionStatus(null);
      setTeacherScore(null);
      setTeacherNote('');
      setQuizSubTab('kuis');
      setActivePage('home');
      showToast('Berhasil keluar.');
    } catch (error) {
      console.error('Sign-out failed:', error);
    } finally {
      loggingOutRef.current = false;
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
      remoteMeeting2UnlockedRef.current = Boolean(unlock);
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
    const cleanedClass = studentClass.trim().slice(0, 20);
    if (!user || isTeacher || !cleanedName || !cleanedClass) {
      showToast('Silakan masuk sebagai siswa terlebih dahulu.');
      return;
    }

    // Strict check: ALL accessible LKPD questions and ALL 3 reflection items must be filled
    const check = validateBeforeSubmit(state);
    if (!check.valid) {
      setSubmitError(check.message);
      showToast('Belum bisa dikirim! Ada bagian LKPD atau refleksi yang belum terisi.');
      return;
    }
    setSubmitError('');

    const rawMissionAnswers: Record<string, string> = {};
    const missionDiagrams: Record<string, DiagramState> = {};
    let diagCount = 0;

    for (const progress of Object.values(state.missions)) {
      const qa = progress.questionAnswers || {};
      const diagrams = progress.diagrams || {};
      for (const [qId, text] of Object.entries(qa)) {
        const trimmed = (text || '').trim();
        if (trimmed) rawMissionAnswers[qId] = trimmed;
      }
      for (const [qId, diag] of Object.entries(diagrams)) {
        if (diagCount >= 20) break;
        if (diag && isDiagramFilled(diag)) {
          missionDiagrams[qId] = cloneDiagramForFirestore(diag);
          diagCount += 1;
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
      className: cleanedClass,
      groupName: (state.groupName || '').slice(0, 80),
      groupNumber: (state.groupNumber || '').slice(0, 30),
      groupMembers: (state.groupMembers || '').slice(0, 300),
      activeMeeting: state.activeMeeting,
      missionAnswers,
      missionDiagrams,
      exitTicketP1,
      exitTicketP2,
      reflection,
      warmupScore:
        warmupScore !== null
          ? Math.min(6, Math.max(0, Math.round(warmupScore)))
          : null,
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
      showToast('Jawaban dan diagram berhasil dikirim ke guru!');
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
    if (submitError) setSubmitError('');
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
    if (submitError) setSubmitError('');
    setState((prev) => ({ ...prev, reflection: next }));
  };

  const handleUpdateQuiz = (next: QuizConfig) => {
    setState((prev) => ({ ...prev, quiz: next }));
  };

  const handleResetAll = () => {
    const fresh = clearAppState(studentStorageKey);
    const unlocked = remoteMeeting2UnlockedRef.current;
    setState({ ...fresh, meeting2Unlocked: unlocked, activeMeeting: 1 });
    setWarmupScore(null);
    setSubmitError('');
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

  if (!authUser || (!isTeacher && (!studentName.trim() || !studentClass.trim()))) {
    return (
      <LoginPage
        initialStudentName={studentName}
        initialStudentClass={studentClass}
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
        studentName={`${studentName} · ${studentClass}`}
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
            submitError={submitError}
            submissionStatus={submissionStatus}
            teacherScore={teacherScore}
            teacherNote={teacherNote}
          />
        )}

        {activePage === 'quiz' && (
          <QuizRoomPage
            initialSubTab={quizSubTab}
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
            submitError={submitError}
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
