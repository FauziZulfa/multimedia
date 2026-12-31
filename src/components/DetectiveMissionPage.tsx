import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Layers,
  Printer,
  Square,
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
import {
  buildMeetingExportText,
  buildMissionExportText,
  downloadTextFile,
} from '../utils/storage';
import {
  formatDiagramExportLines,
  InteractiveDiagramField,
  isDiagramFilled,
} from './DiagramBuilders';
import { SafeImage } from './SafeImage';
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
      {tables.map((table, tIdx) => (
        <div key={tIdx} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900">
              {table.title}
            </h3>
            {table.caption && <p className="text-xs text-slate-500 mt-0.5">{table.caption}</p>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[420px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  {table.headers.map((h, hIdx) => (
                    <th key={hIdx} className="py-2.5 px-4 font-semibold whitespace-nowrap">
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
                      <td key={cIdx} className="py-2.5 px-4 text-slate-800">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </>
  );
}

export function DetectiveMissionPage({
  activeMeeting,
  meeting2Unlocked,
  onSelectMeeting,
  onToggleMeeting2Unlock,
  showTeacherKeys,
  onToggleTeacherKeys,
  groupName,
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
  const activeTeacherKey = activePart ? activePart.teacherKey : mission.teacherKey;
  const questionAnswers = progress.questionAnswers || {};
  const diagrams = progress.diagrams || {};

  const switchMission = (id: string) => {
    setSelectedMissionId(id);
    const nextMission = visibleMissions.find((m) => m.id === id);
    if (nextMission?.parts && nextMission.parts.length > 0) {
      setSelectedPartId(nextMission.parts[0].id);
    }
    setActiveStepKey('understand');
  };

  const switchPart = (partId: string) => {
    setSelectedPartId(partId);
    setActiveStepKey('understand');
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

  const handleDownloadCurrent = () => {
    const txt = buildMissionExportText(mission, progress, groupName, groupMembers, groupNumber);
    downloadTextFile(`jawaban-${mission.id}.txt`, txt);
    onNotify(`Jawaban ${mission.caseCode} berhasil diunduh.`);
  };

  const handleDownloadMeeting = () => {
    const txt = buildMeetingExportText(
      activeMeeting,
      missionsProgress,
      {},
      groupName,
      groupMembers,
      groupNumber
    );
    const slug = groupName.trim()
      ? groupName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
      : 'kelompok';
    downloadTextFile(`lkpd-pertemuan-${activeMeeting}-${slug}.txt`, txt);
    onNotify(`Rekap LKPD Pertemuan ${activeMeeting} berhasil diunduh.`);
  };

  const currentMissionIdx = visibleMissions.findIndex((m) => m.id === mission.id);
  const currentStepIdx = INVESTIGATION_STEPS.findIndex((s) => s.key === activeStepKey);
  const activeScreen = activeScreens[activeStepKey];
  const checkedCount = INVESTIGATION_STEPS.filter((s) => activeChecklist[s.key]).length;
  const completedCount = visibleMissions.filter(
    (m) => computeMissionStatus(m, missionsProgress[m.id]) === 'completed'
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8 animate-panel-in print-only-full">
      {/* Header */}
      <div className="no-print flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-amber-700">
            Pertemuan {activeMeeting} · {isP1 ? 'Menyajikan Data' : 'Menafsirkan Data'} · LKPD Kelompok
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1">
            Detective Mission
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
            {isP1
              ? 'Kerjakan Misi 1 (tabel frekuensi dan diagram batang), Misi 2 (diagram garis), dan Misi 3 (diagram lingkaran dan memilih diagram) secara berurutan melalui 4 layar kerja.'
              : 'Kerjakan Misi 4 (mean, median, modus data tunggal), Misi 5 (memilih ukuran pemusatan), dan Misi 6 (Bagian A grafik menyesatkan dan Bagian B data pribadi bocor) melalui 4 layar kerja.'}
          </p>
        </div>

        <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
          <p className="text-xs font-mono tabular-nums text-slate-700 font-semibold">
            Selesai P{activeMeeting}: {completedCount}/{visibleMissions.length} misi
          </p>
          <button
            type="button"
            onClick={onToggleTeacherKeys}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-amber-700 cursor-pointer"
          >
            {showTeacherKeys ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showTeacherKeys ? 'Sembunyikan Kunci Guru' : 'Tampilkan Kunci Guru'}</span>
          </button>
        </div>
      </div>

      {/* Meeting switcher with P2 lock */}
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

      {/* Group identity strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <label className="md:col-span-4 block">
            <span className="text-xs font-semibold text-slate-700">Nama Kelompok</span>
            <input
              type="text"
              value={groupName}
              onChange={(e) => onUpdateGroupInfo(e.target.value, groupNumber, groupMembers)}
              placeholder="Contoh: Tim Detektif Solo"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-amber-600 outline-none"
            />
          </label>
          <label className="md:col-span-2 block">
            <span className="text-xs font-semibold text-slate-700">No. Kelompok</span>
            <input
              type="text"
              value={groupNumber}
              onChange={(e) => onUpdateGroupInfo(groupName, e.target.value, groupMembers)}
              placeholder="Contoh: 1"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-amber-600 outline-none"
            />
          </label>
          <label className="md:col-span-6 block">
            <span className="text-xs font-semibold text-slate-700">Anggota Kelompok</span>
            <input
              type="text"
              value={groupMembers}
              onChange={(e) => onUpdateGroupInfo(groupName, groupNumber, e.target.value)}
              placeholder="Pisahkan dengan koma, contoh: Raka, Nadia, Bima, Citra"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-amber-600 outline-none"
            />
          </label>
        </div>
      </div>

      {/* Mission Case Tabs (3 missions per meeting) */}
      <div className="no-print grid grid-cols-1 md:grid-cols-3 gap-4">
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
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`font-mono text-[11px] ${isActive ? 'text-amber-400' : 'text-slate-500'}`}>
                  {m.caseCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                    isActive
                      ? computedStatus === 'completed'
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                      : statusMeta.textClass
                  }`}
                >
                  <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{statusMeta.label}</span>
                </span>
              </div>
              <h2 className="font-display text-base font-semibold mt-1.5 leading-snug">
                {m.title}
              </h2>
              <p className={`text-[11px] mt-1 font-mono tabular-nums ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                {summary.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Case File */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch bg-slate-900 text-white">
          <div className="lg:col-span-4 bg-slate-800 border-b lg:border-b-0 lg:border-r border-slate-700">
            <SafeImage
              src={mission.artwork}
              alt={mission.title}
              fallbackLabel={mission.caseCode}
              className="w-full h-full min-h-[200px] max-h-[300px] lg:max-h-none object-cover"
            />
          </div>

          <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div>
              <p className="text-xs font-mono text-amber-400 flex items-center gap-2">
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span>{mission.caseCode} · {mission.tagLabel}</span>
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-2">
                {mission.title}
              </h2>
              <div className="mt-3 space-y-2 text-sm text-slate-200 leading-relaxed">
                {mission.narrative.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </div>

            <div className="no-print pt-4 border-t border-slate-800 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadCurrent}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 cursor-pointer min-h-[38px]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Jawaban {mission.caseCode}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 cursor-pointer min-h-[38px]"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bagian A / Bagian B Switcher (Misi 6 only) */}
        {hasParts && mission.parts && (
          <div className="no-print p-4 sm:px-6 bg-slate-100 border-t border-slate-200">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 mb-2.5">
              <Layers className="w-3.5 h-3.5 text-amber-700" />
              <span>Pilih bagian pada {mission.caseCode}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {mission.parts.map((part) => {
                const isPartActive = activePart?.id === part.id;
                const pCl = getPartChecklist(progress, part.id);
                const pDone = INVESTIGATION_STEPS.filter((s) => pCl[s.key]).length;
                return (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() => switchPart(part.id)}
                    className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isPartActive
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className={`block text-[11px] font-mono ${isPartActive ? 'text-amber-400' : 'text-slate-500'}`}>
                        {part.label}
                      </span>
                      <span className="block text-sm font-semibold truncate">
                        {part.title.replace(/^Bagian\s+[A-Z]:\s*/i, '')}
                      </span>
                    </div>
                    <span className={`font-mono text-xs tabular-nums shrink-0 ${isPartActive ? 'text-emerald-300' : 'text-slate-500'}`}>
                      {pDone}/4
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active context & evidence tables */}
        <div className="p-6 sm:p-8 bg-slate-50 border-t border-slate-200 space-y-5">
          {activePart && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <p className="text-xs font-mono text-amber-700">{activePart.label}</p>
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

          {showTeacherKeys && activeTeacherKey.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5">
              <h3 className="text-xs font-semibold text-emerald-900 mb-2">
                Kunci Jawaban {activePart ? activePart.label : mission.caseCode} (Mode Guru)
              </h3>
              <ul className="space-y-1.5 text-sm text-emerald-950 list-disc list-inside leading-relaxed">
                {activeTeacherKey.map((k, i) => (
                  <li key={i}>{k}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* 4-Screen Workspace */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 sm:px-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              {activePart
                ? `Lembar Kerja ${activePart.label} · 4 Layar`
                : `Lembar Kerja ${mission.caseCode} · 4 Layar`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Jawab setiap pertanyaan pada kotak isian di bawahnya, lalu centang layar yang sudah selesai. Jawaban tersimpan otomatis di perangkat ini.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-700 font-semibold shrink-0">
            Layar tercentang: {checkedCount}/4
          </span>
        </div>

        {/* Screen tabs */}
        <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-b border-slate-200 bg-slate-50 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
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
                className={`p-3.5 transition-colors ${
                  active ? 'bg-white border-b-2 border-b-amber-500' : 'hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleToggleChecklist(step.key)}
                    aria-label={`Centang ${scr.title}`}
                    className="mt-0.5 cursor-pointer shrink-0"
                  >
                    {checked ? (
                      <CheckSquare className="w-5 h-5 text-emerald-700" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStepKey(step.key)}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <span className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-500">
                      <span>Layar {step.number}</span>
                      <span className="tabular-nums">
                        {answeredInScreen}/{scr.questions.length}
                      </span>
                    </span>
                    <span
                      className={`block text-xs sm:text-sm font-semibold mt-0.5 truncate ${
                        active ? 'text-slate-950' : 'text-slate-700'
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

        {/* Active screen questions — each with its own answer box */}
        <div className="no-print p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
            <h4 className="font-display text-base sm:text-lg font-semibold text-slate-900">
              {activeScreen.title}
            </h4>
            <button
              type="button"
              onClick={() => handleToggleChecklist(activeStepKey)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                activeChecklist[activeStepKey]
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {activeChecklist[activeStepKey] ? (
                <CheckSquare className="w-4 h-4 text-emerald-700" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              <span>
                {activeChecklist[activeStepKey] ? 'Layar sudah dicentang' : 'Tandai layar selesai'}
              </span>
            </button>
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
                  placeholder={q.placeholder || 'Tuliskan jawaban kelompokmu di sini...'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-amber-600 outline-none resize-y leading-relaxed"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={currentStepIdx === 0}
              onClick={() => setActiveStepKey(INVESTIGATION_STEPS[currentStepIdx - 1].key)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer min-h-[38px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Layar sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={currentStepIdx === INVESTIGATION_STEPS.length - 1}
              onClick={() => setActiveStepKey(INVESTIGATION_STEPS[currentStepIdx + 1].key)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer min-h-[38px]"
            >
              <span>Layar berikutnya</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Print-only full view of all 4 screens (and both parts for Misi 6) */}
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
      </section>

      {/* Bottom Action Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <button
          type="button"
          onClick={handleDownloadMeeting}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
        >
          <Download className="w-4 h-4 text-amber-400" />
          <span>Download Rekap LKPD Pertemuan {activeMeeting}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentMissionIdx < visibleMissions.length - 1 ? (
            <button
              type="button"
              onClick={() => switchMission(visibleMissions[currentMissionIdx + 1].id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              <span>Lanjut ke {visibleMissions[currentMissionIdx + 1].caseCode}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : isP1 ? (
            <button
              type="button"
              onClick={() => onNavigate('home', 'refleksi')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              <span>Selesai P1 · Catatan Refleksi</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('quiz')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              <span>Lanjut ke Quiz Room</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
