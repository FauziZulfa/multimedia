import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Circle,
  Clock,
  Download,
  FolderOpen,
  Layers,
  ListTree,
  Lock,
  Search,
  Square,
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
import { MeetingSwitcher } from './MeetingGate';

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

function getCheckedSummary(
  mission: MissionDefinition,
  progress: MissionProgress
): { done: number; total: number; label: string } {
  if (mission.parts && mission.parts.length > 0) {
    const partSummaries = mission.parts.map((part) => {
      const cl = getPartChecklist(progress, part.id);
      const count = INVESTIGATION_STEPS.filter((s) => cl[s.key]).length;
      const short = part.label.replace(/^Bagian\s+/i, '');
      return { count, short };
    });
    const done = partSummaries.reduce((acc, p) => acc + p.count, 0);
    const total = mission.parts.length * INVESTIGATION_STEPS.length;
    const label = partSummaries.map((p) => `${p.short}: ${p.count}/4`).join(' · ');
    return { done, total, label };
  }
  const done = INVESTIGATION_STEPS.filter((s) => progress.checklist[s.key]).length;
  return { done, total: 4, label: `Centang: ${done}/4` };
}

function getStatusMeta(status: MissionStatus) {
  if (status === 'completed') {
    return { label: 'Selesai', icon: CheckCircle2, textClass: 'text-emerald-700' };
  }
  if (status === 'in_progress') {
    return { label: 'Dikerjakan', icon: Clock, textClass: 'text-amber-700' };
  }
  return { label: 'Belum', icon: Circle, textClass: 'text-slate-500' };
}

function EvidenceTables({ tables }: { tables: MissionCaseTable[] }) {
  return (
    <>
      {tables.map((table, tIdx) => {
        const isWide = table.headers.length > 4;
        return (
          <div key={tIdx} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 border-b border-slate-200">
              <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900">
                {table.title}
              </h3>
              {table.caption && <p className="text-xs text-slate-500 mt-0.5">{table.caption}</p>}
            </div>

            {isWide ? (
              <>
                {/* Mobile view: compact grid cards — zero horizontal scrolling */}
                <div className="sm:hidden p-3 space-y-3">
                  {table.rows.length === 1 && table.headers.length === 10 ? (
                    <div className="grid grid-cols-5 gap-1.5">
                      {table.headers.map((h, idx) => (
                        <div
                          key={idx}
                          className="border border-slate-200 rounded-lg bg-slate-50 px-1.5 py-2 text-center"
                        >
                          <span className="block text-[10px] font-mono text-slate-500 leading-none">
                            {h}
                          </span>
                          <span className="block text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                            {table.rows[0][idx]}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : table.rows.length === 1 ? (
                    <div className="space-y-2">
                      <p className="text-[11px] font-medium text-slate-600">
                        {table.headers[0]} · <span className="text-slate-900 font-semibold">{table.rows[0][0]}</span>
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {table.headers.slice(1).map((h, idx) => (
                          <div
                            key={idx}
                            className="border border-slate-200 rounded-lg bg-slate-50 px-1.5 py-2 text-center"
                          >
                            <span className="block text-[10px] font-mono text-slate-500 leading-tight">
                              {h}
                            </span>
                            <span className="block text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                              {table.rows[0][idx + 1]}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    table.rows.map((row, rIdx) => (
                      <div key={rIdx} className="border border-slate-200 rounded-lg overflow-hidden">
                        <div className="bg-slate-50 px-3 py-1.5 border-b border-slate-200 text-xs font-semibold text-slate-800">
                          {row[0]}
                        </div>
                        <div className="grid grid-cols-5 gap-1 p-2">
                          {table.headers.slice(1).map((h, idx) => (
                            <div
                              key={idx}
                              className="rounded bg-slate-50 border border-slate-100 px-1 py-1.5 text-center"
                            >
                              <span className="block text-[10px] font-mono text-slate-500 leading-none">
                                {h}
                              </span>
                              <span className="block text-xs font-semibold text-slate-900 mt-1 tabular-nums">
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
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                        {table.headers.map((h, hIdx) => (
                          <th key={hIdx} className="py-2.5 px-3.5 font-semibold whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {table.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className={
                            row[0].toLowerCase() === 'total' ? 'bg-amber-50 font-semibold' : ''
                          }
                        >
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="py-2.5 px-3.5 text-slate-800">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="w-full">
                <table className="w-full text-left border-collapse text-xs sm:text-sm table-fixed">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                      {table.headers.map((h, hIdx) => (
                        <th
                          key={hIdx}
                          className={`py-2 px-3 sm:px-4 font-semibold break-words ${
                            hIdx === 0 && table.headers.length === 2 ? 'w-[38%] sm:w-[28%]' : ''
                          }`}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {table.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={
                          row[0].toLowerCase() === 'total' ? 'bg-amber-50 font-semibold' : ''
                        }
                      >
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="py-2 px-3 sm:px-4 text-slate-800 break-words">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

export function DetectiveMissionPage({
  activeMeeting,
  meeting2Unlocked,
  onSelectMeeting,
  onToggleMeeting2Unlock,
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
}: DetectiveMissionPageProps) {
  const isP1 = activeMeeting === 1;
  const visibleMissions = MISSIONS.filter((m) => m.meeting === activeMeeting);

  const [selectedMissionId, setSelectedMissionId] = useState<string>(visibleMissions[0].id);
  const [selectedPartId, setSelectedPartId] = useState<string>('part-a');
  const [activeStepKey, setActiveStepKey] = useState<InvestigationStepKey>('understand');
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);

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

  const switchPart = (partId: string, stepKey: InvestigationStepKey = 'understand', shouldScroll = false) => {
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

  const currentPartIdx =
    hasParts && mission.parts && activePart
      ? mission.parts.findIndex((p) => p.id === activePart.id)
      : -1;
  const hasNextPart =
    hasParts && mission.parts ? currentPartIdx < mission.parts.length - 1 : false;
  const hasPrevPart = hasParts && currentPartIdx > 0;
  const hasNextMission = currentMissionIdx < visibleMissions.length - 1;
  const activeStepMeta = INVESTIGATION_STEPS[currentStepIdx];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-4 space-y-4 sm:space-y-5 animate-panel-in print-only-full">
      {/* Sticky quick-jump location bar — stays reachable while scrolling */}
      <div className="no-print sticky top-16 z-30 -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 py-2 bg-white/95 backdrop-blur-sm border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 text-[11px] sm:text-xs font-mono text-slate-600 min-w-0">
            <span className="font-bold text-slate-900">P{activeMeeting}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-bold text-amber-800">{mission.caseCode}</span>
            {activePart && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-semibold text-slate-800">
                  {activePart.label.replace(/^Bagian\s+/i, 'Bag. ')}
                </span>
              </>
            )}
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-700 font-semibold">
              Tahap {activeStepMeta.number}/4
            </span>
          </div>

          <button
            type="button"
            onClick={() => setNavDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer shrink-0 min-h-[34px]"
          >
            <ListTree className="w-3.5 h-3.5 text-amber-400" />
            <span>Peta Misi</span>
          </button>
        </div>
      </div>

      {/* UNIFIED LEVEL 1: Pertemuan Frame */}
      <div className="space-y-0">
        {/* Level 1 Tabs: Pertemuan 1 / Pertemuan 2 (at the very top of the workspace) */}
        <div className="no-print">
          <MeetingSwitcher
            activeMeeting={activeMeeting}
            meeting2Unlocked={meeting2Unlocked}
            onSelectMeeting={(m) => {
              onSelectMeeting(m);
              const firstOfM = MISSIONS.find((x) => x.meeting === m);
              if (firstOfM) {
                setSelectedMissionId(firstOfM.id);
                if (firstOfM.parts && firstOfM.parts.length > 0) {
                  setSelectedPartId(firstOfM.parts[0].id);
                }
              }
              setActiveStepKey('understand');
            }}
            onToggleUnlock={onToggleMeeting2Unlock}
          />
        </div>

        {/* Outer Pertemuan Container wrapping everything that belongs to this meeting */}
        <div className="mt-3 rounded-2xl border-2 border-slate-300 bg-slate-100/80 p-3 sm:p-5 lg:p-6 space-y-5">
          {/* Pertemuan Header + Progress Summary */}
          <div className="no-print flex flex-col md:flex-row md:items-end md:justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-700">
                Pertemuan {activeMeeting} · {isP1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-0.5">
                Detective Mission
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
                {isP1
                  ? 'Satu kesatuan tugas Pertemuan 1 berisi Misi 1, Misi 2, dan Misi 3 (masing-masing 4 tahap).'
                  : 'Satu kesatuan tugas Pertemuan 2 berisi Misi 4, Misi 5, dan Misi 6 (Bagian A & B, masing-masing 4 tahap).'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono font-semibold text-slate-800 tabular-nums">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>Selesai: {completedCount}/{visibleMissions.length} misi</span>
              </span>
            </div>
          </div>

          {/* Group Identity Strip (Kelompok & Anggota Kelompok only) */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
              <label className="sm:col-span-3 block">
                <span className="text-xs font-semibold text-slate-700">Kelompok</span>
                <input
                  type="text"
                  value={groupNumber}
                  onChange={(e) => onUpdateGroupInfo('', e.target.value, groupMembers)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
                />
              </label>
              <label className="sm:col-span-9 block">
                <span className="text-xs font-semibold text-slate-700">Anggota Kelompok</span>
                <input
                  type="text"
                  value={groupMembers}
                  onChange={(e) => onUpdateGroupInfo('', groupNumber, e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
                />
              </label>
            </div>
          </div>

          {/* UNIFIED LEVEL 2: Misi Tabs fused directly to the Active Mission Sheet */}
          <div ref={missionTopRef} className="scroll-mt-32">
            <p className="no-print text-[11px] font-mono font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500" />
              <span>Pilih Misi dalam Pertemuan {activeMeeting}</span>
            </p>

            {/* Attached 3 Mission Folder Tabs */}
            <div className="no-print grid grid-cols-3 gap-1.5 sm:gap-2">
              {visibleMissions.map((m) => {
                const isActive = m.id === mission.id;
                const mProg = missionsProgress[m.id];
                const computedStatus = computeMissionStatus(m, mProg);
                const statusMeta = getStatusMeta(computedStatus);
                const StatusIcon = statusMeta.icon;
                const summary = getCheckedSummary(m, mProg);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => switchMission(m.id)}
                    className={`relative text-left p-2 sm:p-3.5 rounded-t-xl border transition-all cursor-pointer flex flex-col justify-between min-h-[76px] min-w-0 ${
                      isActive
                        ? 'bg-slate-900 text-white border-slate-900 border-b-0 z-10 shadow-sm'
                        : 'bg-white text-slate-900 border-slate-300 border-b-slate-300 hover:bg-slate-50 mb-0'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-1 rounded-t-xl bg-amber-400"
                      />
                    )}
                    <div className="min-w-0 pt-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`font-mono text-[10px] sm:text-[11px] font-bold tracking-wide ${isActive ? 'text-amber-400' : 'text-slate-600'}`}>
                          {m.caseCode}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-medium shrink-0 ${
                            isActive
                              ? computedStatus === 'completed'
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                              : statusMeta.textClass
                          }`}
                        >
                          <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                          <span className="hidden sm:inline">{statusMeta.label}</span>
                        </span>
                      </div>
                      <h2 className="font-display text-[11px] sm:text-sm font-semibold mt-1 leading-snug break-words">
                        {m.title}
                      </h2>
                    </div>
                    <p className={`text-[10px] sm:text-[11px] mt-1.5 font-mono tabular-nums break-words leading-snug ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                      {summary.label}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Mission Sheet — visually fused directly beneath the mission tab bar */}
            <section className="bg-white border border-slate-900/20 rounded-b-2xl overflow-hidden shadow-sm">
              {/* Compact Navy Case File Header */}
              <div className="relative bg-slate-900 text-white detective-grid border-l-4 border-l-amber-400 overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full border border-amber-400/15"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-4 -top-4 w-28 h-28 rounded-full border border-amber-400/20"
                />
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute right-5 bottom-5 w-16 h-16 sm:w-20 sm:h-20 text-amber-400/10"
                />

                <div className="relative p-4 sm:p-7 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-400/15 border border-amber-400/30 text-[11px] font-mono font-semibold text-amber-300">
                      <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>{mission.caseCode}</span>
                    </span>
                    <span className="text-xs font-mono text-slate-300">
                      {mission.tagLabel}
                    </span>
                  </div>
                  <h2 className="font-display text-xl sm:text-3xl font-bold tracking-tight leading-tight max-w-3xl">
                    {mission.title}
                  </h2>
                  <div className="mt-1 space-y-2 text-sm text-slate-200 leading-relaxed max-w-4xl">
                    {mission.narrative.map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                </div>
              </div>

              {/* LEVEL 3 (Optional Misi 6): Bagian A / Bagian B fused inside this mission */}
              {hasParts && mission.parts && (
                <div className="no-print p-3 sm:px-6 sm:pt-4 sm:pb-0 bg-slate-200/75 border-t border-slate-300">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wide text-slate-700 mb-2">
                    <Layers className="w-3.5 h-3.5 text-amber-700" />
                    <span>Cabang Bagian pada {mission.caseCode}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                    {mission.parts.map((part) => {
                      const isPartActive = activePart?.id === part.id;
                      const pCl = getPartChecklist(progress, part.id);
                      const pDone = INVESTIGATION_STEPS.filter((s) => pCl[s.key]).length;
                      return (
                        <button
                          key={part.id}
                          type="button"
                          onClick={() => switchPart(part.id)}
                          className={`text-left px-3 sm:px-4 py-2.5 sm:py-3 rounded-t-xl border transition-all cursor-pointer flex items-center justify-between gap-2 min-h-[58px] ${
                            isPartActive
                              ? 'bg-slate-50 text-slate-900 border-slate-300 border-b-0 border-t-[3px] border-t-amber-500 font-semibold'
                              : 'bg-white/70 text-slate-600 border-slate-300/70 hover:bg-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className={`block text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider ${isPartActive ? 'text-amber-700' : 'text-slate-500'}`}>
                              {part.label}
                            </span>
                            <span className="block text-xs sm:text-sm font-semibold leading-snug mt-0.5 break-words">
                              {part.title.replace(/^Bagian\s+[A-Z]:\s*/i, '')}
                            </span>
                          </div>
                          <span className={`font-mono text-[11px] sm:text-xs tabular-nums font-semibold shrink-0 ${isPartActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {pDone}/4
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Evidence & Context Tables */}
              <div className="p-3.5 sm:p-6 bg-slate-50 border-t border-slate-200 space-y-4">
                {activePart && (
                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-2 border-l-4 border-l-amber-500">
                    <p className="text-xs font-mono font-bold text-amber-700">{activePart.label}</p>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {activePart.title}
                    </h3>
                    <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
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
                  <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 leading-relaxed">
                    {activeEvidenceNote}
                  </p>
                )}
              </div>

              {/* LEVEL 4: 4-Stage Workspace integrated inside the same Mission Sheet */}
              <div ref={workspaceTopRef} className="scroll-mt-32 border-t-2 border-slate-200 bg-white">
                <div className="p-4 sm:px-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-slate-50/70">
                  <div>
                    <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-700">
                      {activePart
                        ? `${mission.caseCode} · ${activePart.label}`
                        : `${mission.caseCode}`}
                    </p>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900">
                      Lembar Kerja · 4 Tahap
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Jawab pertanyaan di bawah ini, lalu centang tahap yang selesai. Jawaban tersimpan otomatis.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-700 font-semibold shrink-0">
                    Tahap tercentang: {checkedCount}/4
                  </span>
                </div>

                {/* Stage tabs (2x2 mobile, 4 across desktop) */}
                <div className="no-print grid grid-cols-2 lg:grid-cols-4 gap-1.5 p-2 bg-slate-200/80 border-b border-slate-300">
                  {INVESTIGATION_STEPS.map((step) => {
                    const active = activeStepKey === step.key;
                    const checked = activeChecklist[step.key];
                    const scr = activeScreens[step.key];
                    const answeredInScreen = scr.questions.filter(
                      (q) =>
                        (questionAnswers[q.id] || '').trim().length > 0 ||
                        (q.diagramType && isDiagramFilled(diagrams[q.id]))
                    ).length;
                    return (
                      <div
                        key={step.key}
                        className={`p-2.5 sm:p-3 rounded-lg border transition-all ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 border-b-[3px] border-b-amber-400 shadow-sm'
                            : 'bg-white text-slate-800 border-slate-300/80 border-b-[3px] border-b-slate-300 hover:border-slate-400'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleChecklist(step.key)}
                            aria-label={`Centang ${scr.title}`}
                            className="mt-0.5 cursor-pointer shrink-0"
                          >
                            {checked ? (
                              <CheckSquare className={`w-4 h-4 sm:w-5 sm:h-5 ${active ? 'text-emerald-400' : 'text-emerald-700'}`} />
                            ) : (
                              <Square className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveStepKey(step.key)}
                            className="text-left flex-1 min-w-0 cursor-pointer"
                          >
                            <span className={`flex items-center justify-between gap-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase ${active ? 'text-amber-400' : 'text-slate-500'}`}>
                              <span>Tahap {step.number}</span>
                              <span className={`tabular-nums ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                                {answeredInScreen}/{scr.questions.length}
                              </span>
                            </span>
                            <span
                              className={`block text-[11px] sm:text-sm font-semibold mt-0.5 leading-snug break-words ${
                                active ? 'text-white' : 'text-slate-800'
                              }`}
                            >
                              {step.label}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Active stage questions */}
                <div className="no-print p-4 sm:p-6 space-y-6">
                  <div className="border-b border-slate-100 pb-3">
                    <h4 className="font-display text-base sm:text-lg font-semibold text-slate-900">
                      {activeScreen.title}
                    </h4>
                  </div>

                  <div className="space-y-6">
                    {activeScreen.questions.map((q, qIdx) => (
                      <div key={q.id} className="space-y-3">
                        <label
                          htmlFor={q.id}
                          className="block text-sm font-semibold text-slate-900 leading-relaxed"
                        >
                          {activeScreen.questions.length > 1 ? `${qIdx + 1}. ${q.text}` : q.text}
                        </label>

                        {q.diagramType && (
                          <InteractiveDiagramField
                            type={q.diagramType}
                            value={diagrams[q.id]}
                            onChange={(next) => handleDiagramChange(q.id, next)}
                          />
                        )}

                        <textarea
                          id={q.id}
                          rows={q.diagramType ? 2 : 4}
                          value={questionAnswers[q.id] || ''}
                          onChange={(e) => handleQuestionAnswerChange(q.id, e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 sm:px-4 py-3 text-sm text-slate-900 focus:bg-white focus:border-amber-600 outline-none resize-y leading-relaxed"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Checklist button & smart auto-advancing navigation */}
                  <div className="pt-3 flex flex-col gap-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleToggleChecklist(activeStepKey)}
                      className={`w-full sm:w-auto sm:self-end inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer min-h-[42px] transition-colors ${
                        activeChecklist[activeStepKey]
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {activeChecklist[activeStepKey] ? (
                        <CheckSquare className="w-4 h-4 text-emerald-700" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-500" />
                      )}
                      <span>
                        {activeChecklist[activeStepKey] ? 'Tahap sudah dicentang' : 'Tandai tahap selesai'}
                      </span>
                    </button>

                    <div className="flex items-center justify-between gap-2 sm:gap-3">
                      {currentStepIdx > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveStepKey(INVESTIGATION_STEPS[currentStepIdx - 1].key);
                            scrollToRef(workspaceTopRef);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer min-h-[40px]"
                        >
                          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                          <span>Tahap sebelumnya</span>
                        </button>
                      ) : hasPrevPart && mission.parts ? (
                        <button
                          type="button"
                          onClick={() => switchPart(mission.parts![currentPartIdx - 1].id, 'review', true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer min-h-[40px]"
                        >
                          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                          <span>Ke {mission.parts[currentPartIdx - 1].label}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-400 border border-slate-200 rounded-lg opacity-40 min-h-[40px]"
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
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-900 bg-amber-400 rounded-lg hover:bg-amber-300 cursor-pointer min-h-[40px]"
                        >
                          <span>Tahap berikutnya</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      ) : hasNextPart && mission.parts ? (
                        <button
                          type="button"
                          onClick={() => switchPart(mission.parts![currentPartIdx + 1].id, 'understand', true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 cursor-pointer min-h-[40px]"
                        >
                          <span>Lanjut ke {mission.parts[currentPartIdx + 1].label}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      ) : hasNextMission ? (
                        <button
                          type="button"
                          onClick={() => switchMission(visibleMissions[currentMissionIdx + 1].id, true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 cursor-pointer min-h-[40px]"
                        >
                          <span>Lanjut ke {visibleMissions[currentMissionIdx + 1].caseCode}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      ) : isP1 ? (
                        <button
                          type="button"
                          onClick={() => onNavigate('home', 'refleksi')}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 cursor-pointer min-h-[40px]"
                        >
                          <span>Catatan Refleksi</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate('quiz')}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 cursor-pointer min-h-[40px]"
                        >
                          <span>Ke Quiz Room</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Print-only full view of all 4 stages (and both parts for Misi 6) */}
                <div className="hidden print:block p-6 space-y-6">
                  {(hasParts && mission.parts ? mission.parts : [null]).map((part, pIdx) => {
                    const screens = part ? part.screens : mission.screens!;
                    const checklist = part ? getPartChecklist(progress, part.id) : progress.checklist;
                    return (
                      <div key={part?.id || `single-${pIdx}`} className="space-y-4">
                        {part && (
                          <h4 className="font-display text-base font-bold text-slate-900 border-b border-slate-300 pb-1">
                            {part.title}
                          </h4>
                        )}
                        {INVESTIGATION_STEPS.map((step) => {
                          const scr = screens[step.key];
                          return (
                            <div key={step.key} className="space-y-2 border-b border-slate-200 pb-4">
                              <p className="text-sm font-semibold text-slate-900">
                                {scr.title} {checklist[step.key] ? '[Selesai]' : '[Belum dicentang]'}
                              </p>
                              {scr.questions.map((q) => (
                                <div key={q.id} className="pl-3 space-y-1">
                                  <p className="text-xs font-medium text-slate-800">- {q.text}</p>
                                  {q.diagramType && diagrams[q.id] && (
                                    <pre className="text-[11px] font-mono text-slate-700 whitespace-pre-wrap bg-slate-50 border border-slate-200 rounded p-2">
                                      {formatDiagramExportLines(diagrams[q.id]).map((l) => l.trimStart()).join('\n')}
                                    </pre>
                                  )}
                                  <p className="text-xs text-slate-700 whitespace-pre-wrap border border-slate-200 rounded p-2">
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
              </div>
            </section>
          </div>

          {/* Single PDF Download Bar at the bottom of the Pertemuan container */}
          <div className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-slate-600">
              Unduh seluruh jawaban Pertemuan {activeMeeting} (semua misi dan gambar diagram) dalam satu berkas PDF.
            </p>
            <button
              type="button"
              onClick={handleDownloadMeeting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>Download Rekap LKPD Pertemuan {activeMeeting} (PDF)</span>
            </button>
          </div>
        </div>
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
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setNavDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[85vh] flex flex-col overflow-hidden animate-panel-in border border-slate-200 shadow-2xl">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                  Peta Navigasi LKPD
                </p>
                <h2 className="font-display text-base font-bold mt-0.5">
                  Pindah Pertemuan, Misi, atau Tahap
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setNavDrawerOpen(false)}
                aria-label="Tutup peta misi"
                className="w-9 h-9 rounded-lg border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
              {([1, 2] as MeetingNumber[]).map((mNum) => {
                const locked = mNum === 2 && !meeting2Unlocked;
                const list = MISSIONS.filter((x) => x.meeting === mNum);
                return (
                  <div
                    key={mNum}
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      activeMeeting === mNum
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-amber-700">
                          {locked && <Lock className="w-3 h-3" />}
                          <span>Pertemuan {mNum}</span>
                        </span>
                        <h3 className="font-display text-sm font-bold text-slate-900">
                          {mNum === 1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
                        </h3>
                      </div>
                      {locked && (
                        <span className="text-[11px] font-medium text-slate-500">
                          Terkunci
                        </span>
                      )}
                    </div>

                    {!locked && (
                      <div className="border-l-2 border-slate-300 pl-3 space-y-3">
                        {list.map((m) => {
                          const prog = missionsProgress[m.id];
                          const status = computeMissionStatus(m, prog);
                          const isCurrentMission = m.id === mission.id;
                          return (
                            <div key={m.id} className="space-y-2">
                              <button
                                type="button"
                                onClick={() => jumpToTarget(mNum, m.id, m.parts?.[0]?.id, 'understand')}
                                className={`w-full text-left flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 border cursor-pointer transition-colors ${
                                  isCurrentMission
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                <div className="min-w-0">
                                  <span className={`font-mono text-[10px] font-bold ${isCurrentMission ? 'text-amber-400' : 'text-amber-700'}`}>
                                    {m.caseCode}
                                  </span>
                                  <p className="text-xs font-semibold leading-snug break-words">
                                    {m.title}
                                  </p>
                                </div>
                                {status === 'completed' ? (
                                  <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isCurrentMission ? 'text-emerald-400' : 'text-emerald-700'}`} />
                                ) : (
                                  <span className={`font-mono text-[10px] shrink-0 mt-0.5 ${isCurrentMission ? 'text-slate-300' : 'text-slate-500'}`}>
                                    {getCheckedSummary(m, prog).label}
                                  </span>
                                )}
                              </button>

                              {m.parts && m.parts.length > 0 ? (
                                <div className="pl-2 space-y-2">
                                  {m.parts.map((part) => {
                                    const pCl = getPartChecklist(prog, part.id);
                                    return (
                                      <div key={part.id} className="space-y-1">
                                        <p className="text-[11px] font-semibold text-slate-600">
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
                                                onClick={() => jumpToTarget(mNum, m.id, part.id, st.key)}
                                                className={`px-2 py-1.5 rounded-md text-[11px] font-mono font-semibold border cursor-pointer flex items-center justify-center gap-1 ${
                                                  activeNow
                                                    ? 'bg-amber-400 text-slate-950 border-amber-500'
                                                    : pCl[st.key]
                                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                                }`}
                                              >
                                                <span>T{st.number}</span>
                                                {pCl[st.key] && <CheckCircle2 className="w-3 h-3 shrink-0" />}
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
                                    const activeNow = isCurrentMission && activeStepKey === st.key;
                                    const checked = prog.checklist[st.key];
                                    return (
                                      <button
                                        key={st.key}
                                        type="button"
                                        onClick={() => jumpToTarget(mNum, m.id, undefined, st.key)}
                                        className={`px-2 py-1.5 rounded-md text-[11px] font-mono font-semibold border cursor-pointer flex items-center justify-center gap-1 ${
                                          activeNow
                                            ? 'bg-amber-400 text-slate-950 border-amber-500'
                                            : checked
                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                        }`}
                                      >
                                        <span>T{st.number}</span>
                                        {checked && <CheckCircle2 className="w-3 h-3 shrink-0" />}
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
