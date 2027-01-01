import { useEffect, useState } from 'react';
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

export default function App() {
  const [state, setState] = useState<AppPersistedState>(() => loadAppState());
  const [activePage, setActivePage] = useState<PageId>('home');
  const [guideOpen, setGuideOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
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

  const handleToggleMeeting2Unlock = (unlock: boolean) => {
    setState((prev) => ({
      ...prev,
      meeting2Unlocked: unlock,
      activeMeeting: unlock ? 2 : 1,
    }));
    showToast(
      unlock
        ? 'Pertemuan 2 (Menafsirkan Data) telah dibuka.'
        : 'Pertemuan 2 dikunci kembali. Fokus pada Pertemuan 1.'
    );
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
    setActivePage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Seluruh catatan lokal telah diatur ulang.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#EAF3FC] text-[#132338] pb-20">
      <Header
        activePage={activePage}
        onNavigate={handleNavigate}
        onOpenGuide={() => setGuideOpen(true)}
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
            showTeacherKeys={state.showTeacherKeys}
            onToggleTeacherKeys={() =>
              setState((prev) => ({
                ...prev,
                showTeacherKeys: !prev.showTeacherKeys,
              }))
            }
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
          />
        )}
      </main>

      <Footer
        onNavigate={handleNavigate}
        onResetAll={handleResetAll}
        meeting2Unlocked={state.meeting2Unlocked}
        onToggleMeeting2Unlock={handleToggleMeeting2Unlock}
      />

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
