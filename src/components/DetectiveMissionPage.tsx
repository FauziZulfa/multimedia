import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Download,
  Layers,
  ListTree,
  Lock,
  PieChart,
  ReceiptText,
  Search,
  Send,
  Thermometer,
  X,
} from 'lucide-react';
import { INVESTIGATION_STEPS, MISSIONS } from '../data/defaults';
import {
  DiagramState,
  InvestigationStepKey,
  MeetingNumber,
  MissionCaseTable,
  MissionDefinition,
  MissionPart,
  MissionProgress,
  MissionStatus,
  PageId,
} from '../types';
import { downloadMeetingPdf } from '../utils/pdfExport';
import {
  formatDiagramExportLines,
  InteractiveDiagramField,
  isDiagramFilled,
} from './DiagramBuilders';

interface DetectiveMissionPageProps {
  activeMeeting: MeetingNumber;
  meeting2Unlocked: boolean;
  onSelectMeeting: (m: MeetingNumber) => void;
  onToggleMeeting2Unlock: (unlock: boolean) => void;
  showTeacherKeys: boolean;
  onToggleTeacherKeys: () => void;
  groupName: string;
  groupNumber: string;
  groupMembers: string;
  onUpdateGroupInfo: (name: string, number: string, members: string) => void;
  missionsProgress: Record<string, MissionProgress>;
  onUpdateMission: (missionId: string, next: MissionProgress) => void;
  exitTicketAnswers: Record<string, string>;
  onUpdateExitTicket: (qId: string, val: string) => void;
  onNavigate: (page: PageId, sectionId?: string) => void;
  onNotify: (msg: string) => void;
  onSubmitToTeacher?: () => void | Promise<void>;
  isSubmitting?: boolean;
  submitError?: string;
  submissionStatus?: 'submitted' | 'graded' | null;
  teacherScore?: number | null;
  teacherNote?: string;
}

const EMPTY_CHECKLIST: Record<InvestigationStepKey, boolean> = {
  understand: false,
  plan: false,
  execute: false,
  review: false,
};

function getPartChecklist(
  progress: MissionProgress,
  partId: string
): Record<InvestigationStepKey, boolean> {
  return {
    ...EMPTY_CHECKLIST,
    ...(progress.partChecklists?.[partId] || {}),
  };
}

function getMissionQuestionIds(mission: MissionDefinition): string[] {
  const ids: string[] = [];
  if (mission.parts && mission.parts.length > 0) {
    for (const part of mission.parts) {
      for (const step of INVESTIGATION_STEPS) {
        for (const q of part.screens[step.key].questions) {
          ids.push(q.id);
        }
      }
    }
  } else if (mission.screens) {
    for (const step of INVESTIGATION_STEPS) {
      for (const q of mission.screens[step.key].questions) {
        ids.push(q.id);
      }
    }
  }
  return ids;
}

function computeMissionStatus(
  mission: MissionDefinition,
  progress: MissionProgress
): MissionStatus {
  const qa = progress.questionAnswers || {};
  const diagrams = progress.diagrams || {};
  const questionIds = getMissionQuestionIds(mission);
  const hasAnyAnswer = questionIds.some(
    (id) => (qa[id] || '').trim().length > 0 || isDiagramFilled(diagrams[id])
  );

  if (mission.parts && mission.parts.length > 0) {
    const allPartsChecked = mission.parts.every((part) => {
      const cl = getPartChecklist(progress, part.id);
      return INVESTIGATION_STEPS.every((s) => cl[s.key]);
    });
    const anyPartChecked = mission.parts.some((part) => {
      const cl = getPartChecklist(progress, part.id);
      return INVESTIGATION_STEPS.some((s) => cl[s.key]);
    });
    if (allPartsChecked) return 'completed';
    if (anyPartChecked || hasAnyAnswer) return 'in_progress';
    return 'not_started';
  }

  const allChecked = INVESTIGATION_STEPS.every((s) => progress.checklist[s.key]);
  const anyChecked = INVESTIGATION_STEPS.some((s) => progress.checklist[s.key]);
  if (allChecked) return 'completed';
  if (anyChecked || hasAnyAnswer) return 'in_progress';
  return 'not_started';
}

function getMissionDoneCount(
  mission: MissionDefinition,
  progress: MissionProgress
): { done: number; total: number; shortCounter: string } {
  if (mission.parts && mission.parts.length > 0) {
    const done = mission.parts.reduce((acc, part) => {
      const cl = getPartChecklist(progress, part.id);
      return acc + INVESTIGATION_STEPS.filter((s) => cl[s.key]).length;
    }, 0);
    const total = mission.parts.length * INVESTIGATION_STEPS.length;
    return { done, total, shortCounter: `${done}/${total}` };
  }
  const done = INVESTIGATION_STEPS.filter((s) => progress.checklist[s.key]).length;
  return { done, total: 4, shortCounter: `${done}/4` };
}

function getBadgeLabel(status: MissionStatus) {
  if (status === 'completed') return 'Selesai';
  if (status === 'in_progress') return 'Proses';
  return 'Belum';
}

function getMissionIcon(missionId: string) {
  if (missionId === 'misi-1') return ReceiptText;
  if (missionId === 'misi-2') return Thermometer;
  if (missionId === 'misi-3') return PieChart;
  return Search;
}

function EvidenceTables({ tables }: { tables: MissionCaseTable[] }) {
  return (
    <div className="space-y-4">
      {tables.map((table, tIdx) => {
        const isWide = table.headers.length > 4;
        return (
          <div key={tIdx} className="space-y-2">
            <div>
              <h3 className="text-sm font-semibold text-[#132338]">
                {table.title}
              </h3>
              {table.caption && (
                <p className="text-xs text-[#455870] mt-0.5">{table.caption}</p>
              )}
            </div>

            {isWide ? (
              <>
                {/* Mobile view: compact grid cards — zero horizontal scrolling */}
                <div className="sm:hidden p-2.5 bg-[#DCEAF8] border border-[#C2D6EA] rounded-lg space-y-2.5">
                  {table.rows.length === 1 && table.headers.length === 10 ? (
                    <div className="grid grid-cols-5 gap-1.5">
                      {table.headers.map((h, idx) => (
                        <div
                          key={idx}
                          className="border border-[#C2D6EA] rounded bg-white px-1.5 py-2 text-center"
                        >
                          <span className="block text-[10px] font-dm-mono text-[#455870] leading-none">
                            {h}
                          </span>
                          <span className="block text-sm font-semibold text-[#132338] mt-1 tabular-nums font-dm-mono">
                            {table.rows[0][idx]}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : table.rows.length === 1 ? (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-[#455870]">
                        {table.headers[0]} ·{' '}
                        <span className="text-[#132338]">{table.rows[0][0]}</span>
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {table.headers.slice(1).map((h, idx) => (
                          <div
                            key={idx}
                            className="border border-[#C2D6EA] rounded bg-white px-1.5 py-2 text-center"
                          >
                            <span className="block text-[10px] font-dm-mono text-[#455870] leading-tight">
                              {h}
                            </span>
                            <span className="block text-sm font-semibold text-[#132338] mt-1 tabular-nums font-dm-mono">
                              {table.rows[0][idx + 1]}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    table.rows.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="border border-[#C2D6EA] rounded-md overflow-hidden bg-white"
                      >
                        <div className="bg-[#CFE2F5] px-3 py-1.5 border-b border-[#C2D6EA] text-xs font-semibold text-[#132338]">
                          {row[0]}
                        </div>
                        <div className="grid grid-cols-5 gap-1 p-2">
                          {table.headers.slice(1).map((h, idx) => (
                            <div
                              key={idx}
                              className="rounded bg-[#EAF3FC] border border-[#C2D6EA] px-1 py-1.5 text-center"
                            >
                              <span className="block text-[10px] font-dm-mono text-[#455870] leading-none">
                                {h}
                              </span>
                              <span className="block text-xs font-semibold text-[#132338] mt-1 tabular-nums font-dm-mono">
                                {row[idx + 1]}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop/tablet view: standard horizontal table */}
                <div className="hidden sm:block overflow-x-auto bg-[#DCEAF8] border border-[#C2D6EA] rounded-lg">
                  <table className="w-full text-left border-collapse text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-[#C2D6EA] text-xs font-semibold text-[#455870]">
                        {table.headers.map((h, hIdx) => (
                          <th key={hIdx} className="py-2.5 px-3.5 whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#C2D6EA]">
                      {table.rows.map((row, rIdx) => {
                        const isTotal = row[0].toLowerCase() === 'total';
                        return (
                          <tr
                            key={rIdx}
                            className={isTotal ? 'bg-[#CFE2F5] font-bold' : ''}
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`py-2 px-3.5 text-[#132338] ${
                                  cIdx === 0 && !isTotal ? 'font-dm-mono text-[13px]' : ''
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="w-full bg-[#DCEAF8] border border-[#C2D6EA] rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-xs sm:text-sm tabular-nums table-fixed">
                  <thead>
                    <tr className="border-b border-[#C2D6EA] text-xs font-semibold text-[#455870]">
                      {table.headers.map((h, hIdx) => (
                        <th
                          key={hIdx}
                          className={`py-2 px-3 break-words ${
                            hIdx === 0 && table.headers.length === 2
                              ? 'w-[28%] sm:w-[22%]'
                              : ''
                          } ${hIdx === table.headers.length - 1 && table.headers.length === 2 ? 'text-left' : ''}`}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#C2D6EA]">
                    {table.rows.map((row, rIdx) => {
                      const isTotal = row[0].toLowerCase() === 'total';
                      return (
                        <tr
                          key={rIdx}
                          className={isTotal ? 'bg-[#CFE2F5] font-bold' : ''}
                        >
                          {row.map((cell, cIdx) => {
                            const isNumericOnly = /^\d+([.,]\d+)?(%|°C)?$/.test(
                              cell.trim()
                            );
                            return (
                              <td
                                key={cIdx}
                                className={`py-1.5 px-3 text-[#132338] break-words ${
                                  isNumericOnly ? 'font-dm-mono text-[13px]' : ''
                                }`}
                              >
                                {cell}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function DetectiveMissionPage({
  activeMeeting,
  meeting2Unlocked,
  onSelectMeeting,
  showTeacherKeys: _showTeacherKeys,
  onToggleTeacherKeys: _onToggleTeacherKeys,
  groupName: _groupName,
  groupNumber,
  groupMembers,
  onUpdateGroupInfo,
  missionsProgress,
  onUpdateMission,
  exitTicketAnswers: _exitTicketAnswers,
  onUpdateExitTicket: _onUpdateExitTicket,
  onNavigate,
  onNotify,
  onSubmitToTeacher,
  isSubmitting = false,
  submitError = '',
  submissionStatus = null,
  teacherScore = null,
  teacherNote = '',
}: DetectiveMissionPageProps) {
  const isP1 = activeMeeting === 1;
  const visibleMissions = MISSIONS.filter((m) => m.meeting === activeMeeting);

  const [selectedMissionId, setSelectedMissionId] = useState<string>(visibleMissions[0].id);
  const [selectedPartId, setSelectedPartId] = useState<string>('part-a');
  const [activeStepKey, setActiveStepKey] = useState<InvestigationStepKey>('understand');
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  const missionTopRef = useRef<HTMLDivElement | null>(null);
  const workspaceTopRef = useRef<HTMLDivElement | null>(null);

  const scrollToRef = (ref: React.RefObject<HTMLDivElement | null>) => {
    window.requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const mission =
    visibleMissions.find((m) => m.id === selectedMissionId) || visibleMissions[0];
  const progress = missionsProgress[mission.id];

  const hasParts = Boolean(mission.parts && mission.parts.length > 0);
  const activePart: MissionPart | null = hasParts
    ? mission.parts!.find((p) => p.id === selectedPartId) || mission.parts![0]
    : null;

  const activeScreens = activePart ? activePart.screens : mission.screens!;
  const activeChecklist = activePart
    ? getPartChecklist(progress, activePart.id)
    : progress.checklist;
  const activeNarrative = activePart ? activePart.narrative : mission.narrative;
  const activeTables = activePart ? activePart.caseTables : mission.caseTables;
  const activeEvidenceNote = activePart ? activePart.evidenceNote : mission.evidenceNote;
  const questionAnswers = progress.questionAnswers || {};
  const diagrams = progress.diagrams || {};

  const switchMission = (id: string, shouldScroll = false) => {
    setSelectedMissionId(id);
    const nextMission = visibleMissions.find((m) => m.id === id);
    if (nextMission?.parts && nextMission.parts.length > 0) {
      setSelectedPartId(nextMission.parts[0].id);
    }
    setActiveStepKey('understand');
    if (shouldScroll) scrollToRef(missionTopRef);
  };

  const switchPart = (
    partId: string,
    stepKey: InvestigationStepKey = 'understand',
    shouldScroll = false
  ) => {
    setSelectedPartId(partId);
    setActiveStepKey(stepKey);
    if (shouldScroll) scrollToRef(missionTopRef);
  };

  const jumpToTarget = (
    targetMeeting: MeetingNumber,
    targetMissionId: string,
    targetPartId?: string,
    targetStep: InvestigationStepKey = 'understand'
  ) => {
    if (targetMeeting === 2 && !meeting2Unlocked) {
      onSelectMeeting(2);
      setNavDrawerOpen(false);
      return;
    }
    if (targetMeeting !== activeMeeting) {
      onSelectMeeting(targetMeeting);
    }
    setSelectedMissionId(targetMissionId);
    const targetMissionObj = MISSIONS.find((m) => m.id === targetMissionId);
    if (targetMissionObj?.parts && targetMissionObj.parts.length > 0) {
      setSelectedPartId(targetPartId || targetMissionObj.parts[0].id);
    }
    setActiveStepKey(targetStep);
    setNavDrawerOpen(false);
    scrollToRef(targetStep === 'understand' ? missionTopRef : workspaceTopRef);
  };

  const handleToggleChecklist = (step: InvestigationStepKey) => {
    let nextProgress: MissionProgress;
    if (activePart) {
      const currentPartCheck = getPartChecklist(progress, activePart.id);
      const nextPartCheck = {
        ...currentPartCheck,
        [step]: !currentPartCheck[step],
      };
      nextProgress = {
        ...progress,
        partChecklists: {
          ...(progress.partChecklists || {}),
          [activePart.id]: nextPartCheck,
        },
      };
    } else {
      nextProgress = {
        ...progress,
        checklist: {
          ...progress.checklist,
          [step]: !progress.checklist[step],
        },
      };
    }
    nextProgress.status = computeMissionStatus(mission, nextProgress);
    onUpdateMission(mission.id, nextProgress);
  };

  const handleQuestionAnswerChange = (questionId: string, value: string) => {
    const nextProgress: MissionProgress = {
      ...progress,
      questionAnswers: {
        ...(progress.questionAnswers || {}),
        [questionId]: value,
      },
    };
    nextProgress.status = computeMissionStatus(mission, nextProgress);
    onUpdateMission(mission.id, nextProgress);
  };

  const handleDiagramChange = (questionId: string, value: DiagramState) => {
    const nextProgress: MissionProgress = {
      ...progress,
      diagrams: {
        ...(progress.diagrams || {}),
        [questionId]: value,
      },
    };
    nextProgress.status = computeMissionStatus(mission, nextProgress);
    onUpdateMission(mission.id, nextProgress);
  };

  const handleDownloadMeeting = () => {
    downloadMeetingPdf(
      activeMeeting,
      missionsProgress,
      '',
      groupMembers,
      groupNumber
    );
    onNotify(`Rekap PDF LKPD Pertemuan ${activeMeeting} berhasil diunduh.`);
  };

  const currentMissionIdx = visibleMissions.findIndex((m) => m.id === mission.id);
  const currentStepIdx = INVESTIGATION_STEPS.findIndex((s) => s.key === activeStepKey);
  const activeScreen = activeScreens[activeStepKey];
  const checkedCount = INVESTIGATION_STEPS.filter((s) => activeChecklist[s.key]).length;
  const completedCount = visibleMissions.filter(
    (m) => computeMissionStatus(m, missionsProgress[m.id]) === 'completed'
  ).length;

  const totalAnsweredMeeting = visibleMissions.reduce((acc, m) => {
    const prog = missionsProgress[m.id];
    const qa = prog?.questionAnswers || {};
    const dgs = prog?.diagrams || {};
    const qIds = getMissionQuestionIds(m);
    return (
      acc +
      qIds.filter(
        (id) => (qa[id] || '').trim().length > 0 || isDiagramFilled(dgs[id])
      ).length
    );
  }, 0);

  const totalQuestionsMeeting = visibleMissions.reduce(
    (acc, m) => acc + getMissionQuestionIds(m).length,
    0
  );

  const currentPartIdx =
    hasParts && mission.parts && activePart
      ? mission.parts.findIndex((p) => p.id === activePart.id)
      : -1;
  const hasNextPart =
    hasParts && mission.parts ? currentPartIdx < mission.parts.length - 1 : false;
  const hasPrevPart = hasParts && currentPartIdx > 0;
  const hasNextMission = currentMissionIdx < visibleMissions.length - 1;
  const activeStepMeta = INVESTIGATION_STEPS[currentStepIdx];
  const ActiveMissionIcon = getMissionIcon(mission.id);
  const isCurrentStageDone = activeChecklist[activeStepKey];

  return (
    <div className="min-h-full bg-[#EAF3FC] text-[#132338] font-dm-body -mb-16 pb-20 animate-panel-in print-only-full">
      {/* Compact Sticky Sub-Header matching prototype */}
      <div className="no-print sticky top-16 z-30 bg-white border-b border-[#C2D6EA]">
        <div className="max-w-4xl mx-auto px-4 h-12 sm:h-14 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 text-[11px] sm:text-xs font-dm-mono text-[#455870] min-w-0">
            <span className="font-semibold text-[#132338]">P{activeMeeting}</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#586D85] shrink-0" />
            <span className="font-semibold text-[#1B5E9A]">{mission.caseCode}</span>
            {activePart && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[#586D85] shrink-0" />
                <span className="font-semibold text-[#132338]">
                  {activePart.label.replace(/^Bagian\s+/i, 'Bag. ')}
                </span>
              </>
            )}
            <ChevronRight className="w-3.5 h-3.5 text-[#586D85] shrink-0" />
            <span className="font-medium text-[#132338]">
              Tahap {activeStepMeta.number}/4
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full bg-[#DCEAF8] text-[#132338] font-dm-mono text-xs tabular-nums border border-[#C2D6EA]">
              {completedCount}/{visibleMissions.length} Misi
            </span>
            <button
              type="button"
              onClick={() => setNavDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1B5E9A] rounded-lg hover:bg-[#2A72B5] transition-colors cursor-pointer min-h-[34px]"
            >
              <ListTree className="w-3.5 h-3.5 shrink-0" />
              <span>Peta Misi</span>
            </button>
          </div>
        </div>
      </div>

      {/* Zona 1: Header Misi, Pemilih Pertemuan & Identitas Kelompok (.bg-math-dots) */}
      <section className="bg-math-dots border-b border-[#C2D6EA] py-6 sm:py-8 px-4">
        <div className="max-w-4xl mx-auto flex flex-col gap-3">
          {/* Pertemuan Switcher */}
          <div className="no-print grid grid-cols-2 gap-2 max-w-md" role="tablist" aria-label="Pilih pertemuan">
            <button
              type="button"
              role="tab"
              aria-selected={activeMeeting === 1}
              onClick={() => {
                onSelectMeeting(1);
                const firstOf1 = MISSIONS.find((x) => x.meeting === 1);
                if (firstOf1) {
                  setSelectedMissionId(firstOf1.id);
                  setActiveStepKey('understand');
                }
              }}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left ${
                activeMeeting === 1
                  ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                  : 'bg-white text-[#132338] border-[#C2D6EA] hover:bg-[#DCEAF8]'
              }`}
            >
              <span className="block font-dm-mono text-[10px] uppercase opacity-90">
                Pertemuan 1
              </span>
              <span className="block leading-tight mt-0.5">Menyajikan Data</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeMeeting === 2}
              onClick={() => {
                onSelectMeeting(2);
                if (meeting2Unlocked) {
                  const firstOf2 = MISSIONS.find((x) => x.meeting === 2);
                  if (firstOf2) {
                    setSelectedMissionId(firstOf2.id);
                    if (firstOf2.parts && firstOf2.parts.length > 0) {
                      setSelectedPartId(firstOf2.parts[0].id);
                    }
                    setActiveStepKey('understand');
                  }
                }
              }}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left ${
                activeMeeting === 2
                  ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                  : 'bg-white text-[#455870] border-[#C2D6EA] hover:bg-[#DCEAF8]'
              }`}
            >
              <span className="inline-flex items-center gap-1 font-dm-mono text-[10px] uppercase opacity-90">
                {!meeting2Unlocked && <Lock className="w-3 h-3 shrink-0" />}
                <span>Pertemuan 2</span>
              </span>
              <span className="block leading-tight mt-0.5">Menafsirkan Data</span>
            </button>
          </div>

          {/* Pills row */}
          <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
            <span className="px-3 py-1 rounded-full bg-white text-[#132338] font-semibold text-xs border border-[#C2D6EA] uppercase tracking-wide">
              Pertemuan {activeMeeting} · {isP1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#D4E7FA] text-[#132338] font-dm-mono text-xs tabular-nums font-medium">
              Selesai: {completedCount}/{visibleMissions.length} misi
            </span>
          </div>

          <h1 className="font-dm-display text-[30px] sm:text-[40px] font-bold leading-[1.15] tracking-[-0.5px] text-[#132338]">
            Detective Mission
          </h1>
          <p className="text-sm sm:text-base text-[#455870] max-w-2xl leading-relaxed">
            {isP1
              ? 'Satu kesatuan tugas Pertemuan 1 berisi Misi 1, Misi 2, dan Misi 3 (masing-masing 4 tahap).'
              : 'Satu kesatuan tugas Pertemuan 2 berisi Misi 4, Misi 5, dan Misi 6 (Bagian A & B, masing-masing 4 tahap).'}
          </p>

          {/* Identitas Kelompok (tanpa Nama Kelompok & tanpa placeholder) */}
          <div className="bg-white border border-[#C2D6EA] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 mt-1">
            <label className="sm:col-span-4 flex flex-col gap-1">
              <span className="text-xs font-semibold text-[#455870]">Kelompok</span>
              <input
                type="text"
                value={groupNumber}
                onChange={(e) => onUpdateGroupInfo('', e.target.value, groupMembers)}
                className="w-full rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] px-3 py-2 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none"
              />
            </label>
            <label className="sm:col-span-8 flex flex-col gap-1">
              <span className="text-xs font-semibold text-[#455870]">
                Anggota Kelompok
              </span>
              <input
                type="text"
                value={groupMembers}
                onChange={(e) => onUpdateGroupInfo('', groupNumber, e.target.value)}
                className="w-full rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] px-3 py-2 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none"
              />
            </label>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-4xl mx-auto px-4 py-6 flex flex-col gap-5">
        {/* Zona 2: Pilih Misi dalam Pertemuan X */}
        <section ref={missionTopRef} className="no-print scroll-mt-28 flex flex-col gap-2.5">
          <span className="text-xs font-semibold text-[#455870] tracking-wide uppercase">
            Pilih Misi dalam Pertemuan {activeMeeting}
          </span>
          <div
            className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch"
            role="tablist"
            aria-label="Pilih Misi"
          >
            {visibleMissions.map((m) => {
              const isActive = m.id === mission.id;
              const mProg = missionsProgress[m.id];
              const status = computeMissionStatus(m, mProg);
              const counter = getMissionDoneCount(m, mProg);
              const badgeLabel = getBadgeLabel(status);
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => switchMission(m.id)}
                  className={`text-left bg-white rounded-xl p-2.5 sm:p-4 flex flex-col justify-between gap-2 transition-colors cursor-pointer min-w-0 ${
                    isActive
                      ? 'border-2 border-[#1B5E9A]'
                      : 'border border-[#C2D6EA] hover:border-[#2A72B5]'
                  }`}
                >
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1 flex-wrap">
                      <span
                        className={`text-[11px] sm:text-xs font-semibold ${
                          isActive ? 'text-[#1B5E9A]' : 'text-[#455870]'
                        }`}
                      >
                        {m.caseCode}
                      </span>
                      <span
                        className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold leading-none ${
                          status === 'completed'
                            ? 'bg-[#1B5E9A] text-white'
                            : status === 'in_progress'
                            ? 'bg-[#D4E7FA] text-[#1B5E9A] border border-[#1B5E9A]/30'
                            : 'bg-[#DCEAF8] text-[#455870] border border-[#C2D6EA]'
                        }`}
                      >
                        {badgeLabel}
                      </span>
                    </div>
                    <span className="font-dm-display text-xs sm:text-sm font-bold leading-snug text-[#132338] break-words">
                      {m.title}
                    </span>
                  </div>
                  <span className="font-dm-mono text-[11px] sm:text-xs text-[#455870] tabular-nums">
                    {counter.shortCounter}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Zona 3: Konteks & Tabel Data Misi Aktif */}
        <article className="bg-white border border-[#C2D6EA] rounded-xl p-4 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full bg-[#D4E7FA] text-[#132338] text-xs font-semibold">
              {mission.caseCode} · Pertemuan {activeMeeting}
            </span>
            <ActiveMissionIcon className="w-5 h-5 text-[#1B5E9A] shrink-0" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h2 className="font-dm-display text-xl sm:text-2xl font-bold text-[#132338] leading-snug">
              {mission.title}
            </h2>
            <div className="space-y-2 text-sm text-[#455870] leading-relaxed">
              {mission.narrative.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          </div>

          {/* Cabang Bagian A / Bagian B (Khusus Misi 6) */}
          {hasParts && mission.parts && (
            <div className="no-print pt-3 border-t border-[#C2D6EA] space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#455870]">
                <Layers className="w-3.5 h-3.5 text-[#1B5E9A]" />
                <span>Cabang Bagian pada {mission.caseCode}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {mission.parts.map((part) => {
                  const isPartActive = activePart?.id === part.id;
                  const pCl = getPartChecklist(progress, part.id);
                  const pDone = INVESTIGATION_STEPS.filter((s) => pCl[s.key]).length;
                  return (
                    <button
                      key={part.id}
                      type="button"
                      onClick={() => switchPart(part.id)}
                      className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-2 min-h-[54px] ${
                        isPartActive
                          ? 'bg-[#D4E7FA] border-2 border-[#1B5E9A] text-[#132338]'
                          : 'bg-[#DCEAF8] border-[#C2D6EA] text-[#455870] hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block text-[11px] font-dm-mono font-semibold text-[#1B5E9A]">
                          {part.label}
                        </span>
                        <span className="block text-xs sm:text-sm font-semibold leading-snug break-words text-[#132338]">
                          {part.title.replace(/^Bagian\s+[A-Z]:\s*/i, '')}
                        </span>
                      </div>
                      <span className="font-dm-mono text-xs tabular-nums font-semibold text-[#1B5E9A] shrink-0">
                        {pDone}/4
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activePart && (
            <div className="pt-3 border-t border-[#C2D6EA] space-y-1.5">
              <p className="text-xs font-dm-mono font-semibold text-[#1B5E9A]">
                {activePart.label}
              </p>
              <h3 className="font-dm-display text-lg font-bold text-[#132338]">
                {activePart.title}
              </h3>
              <div className="space-y-1.5 text-sm text-[#455870] leading-relaxed">
                {activeNarrative.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </div>
          )}

          {activeTables && activeTables.length > 0 && (
            <EvidenceTables tables={activeTables} />
          )}

          {activeEvidenceNote && (
            <p className="text-xs text-[#132338] bg-[#D4E7FA] border border-[#C2D6EA] rounded-lg px-3.5 py-2.5 leading-relaxed">
              {activeEvidenceNote}
            </p>
          )}
        </article>

        {/* Zona 4: Lembar Kerja · 4 Tahap */}
        <article
          ref={workspaceTopRef}
          className="scroll-mt-28 bg-white border border-[#C2D6EA] rounded-xl p-4 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold text-[#1B5E9A]">
                {activePart ? `${mission.caseCode} · ${activePart.label}` : mission.caseCode}
              </span>
              <h2 className="font-dm-display text-xl sm:text-2xl font-bold text-[#132338]">
                Lembar Kerja · 4 Tahap
              </h2>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#DCEAF8] text-[#132338] font-dm-mono text-xs tabular-nums border border-[#C2D6EA] shrink-0">
              Tercentang: {checkedCount}/4
            </span>
          </div>

          <p className="text-sm text-[#455870]">
            Jawab pertanyaan di bawah ini, lalu centang tahap yang selesai. Jawaban tersimpan otomatis.
          </p>

          {/* 4 Tahap Stepper */}
          <div
            className="no-print grid grid-cols-2 lg:grid-cols-4 gap-2"
            role="tablist"
            aria-label="Tahap Lembar Kerja"
          >
            {INVESTIGATION_STEPS.map((step) => {
              const active = activeStepKey === step.key;
              const isDone = activeChecklist[step.key];
              const scr = activeScreens[step.key];
              const answeredInScreen = scr.questions.filter(
                (q) =>
                  (questionAnswers[q.id] || '').trim().length > 0 ||
                  (q.diagramType && isDiagramFilled(diagrams[q.id]))
              ).length;
              return (
                <button
                  key={step.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveStepKey(step.key)}
                  className={`text-left p-2.5 sm:p-3 rounded-lg border flex flex-col gap-0.5 transition-colors cursor-pointer min-w-0 ${
                    active
                      ? 'border-[#1B5E9A] bg-[#1B5E9A] text-white'
                      : isDone
                      ? 'border-[#1B5E9A] bg-[#D4E7FA] text-[#132338]'
                      : 'border-[#C2D6EA] bg-[#DCEAF8] text-[#132338] hover:border-[#2A72B5]'
                  }`}
                >
                  <span className="flex items-center justify-between gap-1 font-dm-mono text-[11px] font-medium uppercase">
                    <span>Tahap {step.number}</span>
                    <span className="tabular-nums opacity-90">
                      {answeredInScreen}/{scr.questions.length}
                    </span>
                  </span>
                  <span className="text-xs font-semibold leading-snug break-words mt-0.5">
                    {step.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Dynamic Questions Area */}
          <div className="no-print flex flex-col gap-4 pt-4 border-t border-[#C2D6EA]">
            <h3 className="font-dm-display text-base sm:text-lg font-bold text-[#132338]">
              {activeScreen.title}
            </h3>

            <div className="space-y-5">
              {activeScreen.questions.map((q, qIdx) => {
                const questionLabelText =
                  activeScreen.questions.length > 1
                    ? `${qIdx + 1}. ${q.text}`
                    : q.text;
                return (
                  <div key={q.id} className="flex flex-col gap-2">
                    {q.hideTextInput ? (
                      <p className="text-sm font-semibold text-[#132338] leading-relaxed">
                        {questionLabelText}
                      </p>
                    ) : (
                      <label
                        htmlFor={q.id}
                        className="text-sm font-semibold text-[#132338] leading-relaxed"
                      >
                        {questionLabelText}
                      </label>
                    )}

                    {q.diagramType && (
                      <InteractiveDiagramField
                        type={q.diagramType}
                        value={diagrams[q.id]}
                        onChange={(next) => handleDiagramChange(q.id, next)}
                      />
                    )}

                    {!q.hideTextInput && (
                      <>
                        {q.diagramType && (
                          <span className="text-xs font-semibold text-[#455870] mt-1">
                            Tuliskan perhitunganmu:
                          </span>
                        )}
                        <textarea
                          id={q.id}
                          rows={q.diagramType ? 2 : 3}
                          value={questionAnswers[q.id] || ''}
                          onChange={(e) => handleQuestionAnswerChange(q.id, e.target.value)}
                          className="w-full rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] px-3.5 py-2.5 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none resize-y leading-relaxed"
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Aksi Tahap (Tandai selesai di atas Prev/Next) */}
          <div className="no-print flex flex-col gap-2.5 pt-4 border-t border-[#C2D6EA]">
            <button
              type="button"
              onClick={() => handleToggleChecklist(activeStepKey)}
              className={`w-full py-2.5 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer min-h-[44px] ${
                isCurrentStageDone
                  ? 'bg-[#D4E7FA] text-[#132338] border border-[#1B5E9A] hover:bg-[#C2D9F0]'
                  : 'bg-[#1B5E9A] text-white hover:bg-[#2A72B5]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isCurrentStageDone
                  ? 'Tahap selesai (klik untuk batal)'
                  : 'Tandai tahap selesai'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              {currentStepIdx > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveStepKey(INVESTIGATION_STEPS[currentStepIdx - 1].key);
                    scrollToRef(workspaceTopRef);
                  }}
                  className="py-2.5 px-3 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] text-xs font-semibold hover:bg-[#D4E7FA] transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Tahap sebelumnya</span>
                </button>
              ) : hasPrevPart && mission.parts ? (
                <button
                  type="button"
                  onClick={() =>
                    switchPart(mission.parts![currentPartIdx - 1].id, 'review', true)
                  }
                  className="py-2.5 px-3 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] text-xs font-semibold hover:bg-[#D4E7FA] transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Ke {mission.parts[currentPartIdx - 1].label}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="py-2.5 px-3 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#455870] text-xs font-semibold opacity-50 flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Tahap sebelumnya</span>
                </button>
              )}

              {currentStepIdx < INVESTIGATION_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveStepKey(INVESTIGATION_STEPS[currentStepIdx + 1].key);
                    scrollToRef(workspaceTopRef);
                  }}
                  className="py-2.5 px-3 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] text-xs font-semibold hover:bg-[#D4E7FA] transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <span>Tahap berikutnya</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              ) : hasNextPart && mission.parts ? (
                <button
                  type="button"
                  onClick={() =>
                    switchPart(mission.parts![currentPartIdx + 1].id, 'understand', true)
                  }
                  className="py-2.5 px-3 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] text-xs font-semibold hover:bg-[#D4E7FA] transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <span>Lanjut ke {mission.parts[currentPartIdx + 1].label}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              ) : hasNextMission ? (
                <button
                  type="button"
                  onClick={() =>
                    switchMission(visibleMissions[currentMissionIdx + 1].id, true)
                  }
                  className="py-2.5 px-3 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] text-xs font-semibold hover:bg-[#D4E7FA] transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <span>Lanjut ke {visibleMissions[currentMissionIdx + 1].caseCode}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              ) : isP1 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('quiz', 'refleksi')}
                  className="py-2.5 px-3 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] text-xs font-semibold hover:bg-[#D4E7FA] transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <span>Catatan Refleksi</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('quiz')}
                  className="py-2.5 px-3 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] text-xs font-semibold hover:bg-[#D4E7FA] transition-colors cursor-pointer flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <span>Ke Quiz Room</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* Print-only full view */}
          <div className="hidden print:block pt-4 space-y-6">
            {(hasParts && mission.parts ? mission.parts : [null]).map((part, pIdx) => {
              const screens = part ? part.screens : mission.screens!;
              const checklist = part
                ? getPartChecklist(progress, part.id)
                : progress.checklist;
              return (
                <div key={part?.id || `single-${pIdx}`} className="space-y-4">
                  {part && (
                    <h4 className="font-dm-display text-base font-bold text-[#132338] border-b border-[#C2D6EA] pb-1">
                      {part.title}
                    </h4>
                  )}
                  {INVESTIGATION_STEPS.map((step) => {
                    const scr = screens[step.key];
                    return (
                      <div key={step.key} className="space-y-2 border-b border-[#C2D6EA] pb-4">
                        <p className="text-sm font-semibold text-[#132338]">
                          {scr.title} {checklist[step.key] ? '[Selesai]' : '[Belum dicentang]'}
                        </p>
                        {scr.questions.map((q) => (
                          <div key={q.id} className="pl-3 space-y-1">
                            <p className="text-xs font-medium text-[#132338]">- {q.text}</p>
                            {q.diagramType && diagrams[q.id] && (
                              <pre className="text-[11px] font-dm-mono text-[#455870] whitespace-pre-wrap bg-[#EAF3FC] border border-[#C2D6EA] rounded p-2">
                                {formatDiagramExportLines(diagrams[q.id])
                                  .map((l) => l.trimStart())
                                  .join('\n')}
                              </pre>
                            )}
                            <p className="text-xs text-[#455870] whitespace-pre-wrap border border-[#C2D6EA] rounded p-2">
                              {(questionAnswers[q.id] || '').trim() || '(Belum diisi)'}
                            </p>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </article>

        {/* Zona 5: Ringkasan Jawaban & Unduh PDF Pertemuan X */}
        <article className="no-print bg-white border border-[#C2D6EA] rounded-xl p-4 sm:p-6 flex flex-col gap-3">
          <h3 className="font-dm-display text-base sm:text-lg font-bold text-[#132338]">
            Rekap Jawaban Pertemuan {activeMeeting}
          </h3>
          <p className="text-sm text-[#455870]">
            Lihat ringkasan seluruh jawaban kelompokmu dari{' '}
            {isP1 ? 'Misi 1 sampai Misi 3' : 'Misi 4 sampai Misi 6'}, lalu unduh satu berkas PDF untuk dikumpulkan ke guru.
          </p>

          <button
            type="button"
            onClick={() => setShowSummary((prev) => !prev)}
            className="w-full py-2.5 px-4 rounded-lg bg-[#D4E7FA] text-[#132338] border border-[#C2D6EA] text-sm font-semibold hover:bg-[#C2D9F0] transition-colors cursor-pointer min-h-[42px]"
          >
            {showSummary ? 'Tutup Rekap Jawaban LKPD' : 'Lihat Rekap Jawaban LKPD'}
          </button>

          {showSummary && (
            <div className="bg-[#DCEAF8] border border-[#C2D6EA] rounded-lg p-3.5 text-sm text-[#132338] space-y-2 animate-panel-in">
              <p>
                <strong>Kelompok:</strong> {groupNumber.trim() || '-'}
              </p>
              <p>
                <strong>Anggota:</strong> {groupMembers.trim() || '-'}
              </p>
              <p>
                <strong>Jawaban terisi:</strong>{' '}
                <span className="font-dm-mono tabular-nums">
                  {totalAnsweredMeeting}/{totalQuestionsMeeting}
                </span>{' '}
                butir pertanyaan
              </p>
              <div className="pt-2 border-t border-[#C2D6EA] grid grid-cols-1 sm:grid-cols-3 gap-2">
                {visibleMissions.map((m) => {
                  const prog = missionsProgress[m.id];
                  const counter = getMissionDoneCount(m, prog);
                  return (
                    <div
                      key={m.id}
                      className="bg-white border border-[#C2D6EA] rounded-md px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-[#132338]">{m.caseCode}</span>
                      <span className="font-dm-mono tabular-nums text-[#1B5E9A] font-medium">
                        {counter.shortCounter} tahap
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {onSubmitToTeacher && (
            <div className="space-y-2.5 pt-1">
              {submissionStatus && (
                <div className="rounded-lg border border-[#C2D6EA] bg-[#DCEAF8] px-3.5 py-2.5 text-xs text-[#132338] space-y-1">
                  <p className="font-semibold">
                    {submissionStatus === 'graded'
                      ? 'Jawaban sudah dinilai oleh guru'
                      : 'Jawaban sudah terkirim ke guru'}
                  </p>
                  {teacherScore !== null && (
                    <p className="font-dm-mono font-semibold text-[#1B5E9A] tabular-nums">
                      Nilai Guru: {teacherScore}/100
                    </p>
                  )}
                  {teacherNote.trim() && (
                    <p className="text-[#455870] leading-relaxed">
                      Catatan: {teacherNote}
                    </p>
                  )}
                </div>
              )}
              {submitError && (
                <p
                  role="alert"
                  className="rounded-lg border border-[#BA1A1A]/30 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#BA1A1A] leading-relaxed"
                >
                  {submitError}
                </p>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onSubmitToTeacher()}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1B5E9A] text-white text-sm font-semibold hover:bg-[#2A72B5] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[44px]"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>
                  {isSubmitting ? 'Mengirim ke guru...' : 'Kirim Jawaban ke Guru'}
                </span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleDownloadMeeting}
            className="w-full py-2.5 px-4 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] text-sm font-semibold hover:bg-[#D4E7FA] transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[44px]"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Download Rekap LKPD Pertemuan {activeMeeting} (PDF)</span>
          </button>
        </article>
      </div>

      {/* Bottom Sheet / Modal: Peta Misi Quick Navigator */}
      {navDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Peta navigasi misi"
        >
          <div
            className="fixed inset-0 bg-[#132338]/55 backdrop-blur-[1px]"
            onClick={() => setNavDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[85vh] flex flex-col overflow-hidden animate-panel-in border border-[#C2D6EA] shadow-2xl">
            <div className="px-5 py-4 bg-[#1B5E9A] text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-dm-mono uppercase tracking-wider text-[#D4E7FA] font-semibold">
                  Peta Navigasi LKPD
                </p>
                <h2 className="font-dm-display text-base font-bold mt-0.5">
                  Pindah Pertemuan, Misi, atau Tahap
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setNavDrawerOpen(false)}
                aria-label="Tutup peta misi"
                className="w-9 h-9 rounded-lg border border-white/25 flex items-center justify-center text-white hover:bg-[#2A72B5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 bg-[#EAF3FC]">
              {([1, 2] as MeetingNumber[]).map((mNum) => {
                const locked = mNum === 2 && !meeting2Unlocked;
                const list = MISSIONS.filter((x) => x.meeting === mNum);
                return (
                  <div
                    key={mNum}
                    className={`rounded-xl border p-3.5 space-y-3 bg-white ${
                      activeMeeting === mNum ? 'border-2 border-[#1B5E9A]' : 'border-[#C2D6EA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-dm-mono font-semibold uppercase tracking-wider text-[#1B5E9A]">
                          {locked && <Lock className="w-3 h-3" />}
                          <span>Pertemuan {mNum}</span>
                        </span>
                        <h3 className="font-dm-display text-sm font-bold text-[#132338]">
                          {mNum === 1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
                        </h3>
                      </div>
                      {locked && (
                        <span className="text-[11px] font-medium text-[#455870]">
                          Terkunci
                        </span>
                      )}
                    </div>

                    {!locked && (
                      <div className="border-l-2 border-[#C2D6EA] pl-3 space-y-3">
                        {list.map((m) => {
                          const prog = missionsProgress[m.id];
                          const status = computeMissionStatus(m, prog);
                          const isCurrentMission = m.id === mission.id;
                          return (
                            <div key={m.id} className="space-y-2">
                              <button
                                type="button"
                                onClick={() =>
                                  jumpToTarget(mNum, m.id, m.parts?.[0]?.id, 'understand')
                                }
                                className={`w-full text-left flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 border cursor-pointer transition-colors ${
                                  isCurrentMission
                                    ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                                    : 'bg-[#EAF3FC] text-[#132338] border-[#C2D6EA] hover:bg-[#DCEAF8]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <span
                                    className={`font-dm-mono text-[10px] font-semibold ${
                                      isCurrentMission ? 'text-[#D4E7FA]' : 'text-[#1B5E9A]'
                                    }`}
                                  >
                                    {m.caseCode}
                                  </span>
                                  <p className="text-xs font-semibold leading-snug break-words">
                                    {m.title}
                                  </p>
                                </div>
                                {status === 'completed' ? (
                                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                ) : (
                                  <span
                                    className={`font-dm-mono text-[10px] shrink-0 mt-0.5 ${
                                      isCurrentMission ? 'text-[#D4E7FA]' : 'text-[#455870]'
                                    }`}
                                  >
                                    {getMissionDoneCount(m, prog).shortCounter}
                                  </span>
                                )}
                              </button>

                              {m.parts && m.parts.length > 0 ? (
                                <div className="pl-2 space-y-2">
                                  {m.parts.map((part) => {
                                    const pCl = getPartChecklist(prog, part.id);
                                    return (
                                      <div key={part.id} className="space-y-1">
                                        <p className="text-[11px] font-semibold text-[#455870]">
                                          {part.label}
                                        </p>
                                        <div className="grid grid-cols-4 gap-1.5">
                                          {INVESTIGATION_STEPS.map((st) => {
                                            const activeNow =
                                              isCurrentMission &&
                                              activePart?.id === part.id &&
                                              activeStepKey === st.key;
                                            return (
                                              <button
                                                key={st.key}
                                                type="button"
                                                onClick={() =>
                                                  jumpToTarget(mNum, m.id, part.id, st.key)
                                                }
                                                className={`px-2 py-1.5 rounded text-[11px] font-dm-mono font-semibold border cursor-pointer flex items-center justify-center gap-1 ${
                                                  activeNow
                                                    ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                                                    : pCl[st.key]
                                                    ? 'bg-[#D4E7FA] text-[#132338] border-[#1B5E9A]'
                                                    : 'bg-[#DCEAF8] text-[#132338] border-[#C2D6EA] hover:bg-white'
                                                }`}
                                              >
                                                <span>T{st.number}</span>
                                                {pCl[st.key] && (
                                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                                )}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="pl-2 grid grid-cols-4 gap-1.5">
                                  {INVESTIGATION_STEPS.map((st) => {
                                    const activeNow =
                                      isCurrentMission && activeStepKey === st.key;
                                    const checked = prog.checklist[st.key];
                                    return (
                                      <button
                                        key={st.key}
                                        type="button"
                                        onClick={() =>
                                          jumpToTarget(mNum, m.id, undefined, st.key)
                                        }
                                        className={`px-2 py-1.5 rounded text-[11px] font-dm-mono font-semibold border cursor-pointer flex items-center justify-center gap-1 ${
                                          activeNow
                                            ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                                            : checked
                                            ? 'bg-[#D4E7FA] text-[#132338] border-[#1B5E9A]'
                                            : 'bg-[#DCEAF8] text-[#132338] border-[#C2D6EA] hover:bg-white'
                                        }`}
                                      >
                                        <span>T{st.number}</span>
                                        {checked && (
                                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
