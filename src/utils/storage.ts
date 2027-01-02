import {
  AppPersistedState,
  DataEntry,
  MeetingNumber,
  MissionDefinition,
  MissionProgress,
} from '../types';
import {
  createInitialState,
  INVESTIGATION_STEPS,
  MISSIONS,
} from '../data/defaults';
import { formatDiagramExportLines } from '../components/DiagramBuilders';

const LEGACY_STORAGE_KEY = 'sinau_prabha_state_v4';
const STORAGE_KEY_PREFIX = 'sinau_prabha_state_v5:';

function normalizeKeyPart(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 48);
}

export function getStudentStorageKey(studentName: string, studentClass: string): string {
  const cls = normalizeKeyPart(studentClass);
  const name = normalizeKeyPart(studentName);
  if (!cls || !name) return '';
  return `${STORAGE_KEY_PREFIX}${cls}:${name}`;
}

export function clearLegacySharedState(): void {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadAppState(storageKey?: string): AppPersistedState {
  if (!storageKey) return createInitialState();
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppPersistedState>;
    const initial = createInitialState();

    const mergedMissions: Record<string, MissionProgress> = { ...initial.missions };
    if (parsed.missions) {
      for (const m of MISSIONS) {
        const saved = parsed.missions[m.id];
        if (saved) {
          mergedMissions[m.id] = {
            ...initial.missions[m.id],
            ...saved,
            checklist: {
              ...initial.missions[m.id].checklist,
              ...(saved.checklist || {}),
            },
            answers: {
              ...initial.missions[m.id].answers,
              ...(saved.answers || {}),
            },
            questionAnswers: {
              ...(saved.questionAnswers || {}),
            },
            partChecklists: {
              ...(saved.partChecklists || {}),
            },
            diagrams: {
              ...(saved.diagrams || {}),
            },
          };
        }
      }
    }

    const meeting2Unlocked = Boolean(parsed.meeting2Unlocked);
    const activeMeeting: MeetingNumber =
      parsed.activeMeeting === 2 && meeting2Unlocked ? 2 : 1;

    const validDatasetIds = new Set(initial.customDatasets.map((d) => d.id));
    const savedDatasetsValid =
      Array.isArray(parsed.customDatasets) &&
      parsed.customDatasets.length === initial.customDatasets.length &&
      parsed.customDatasets.every((d) => validDatasetIds.has(d.id));

    return {
      ...initial,
      ...parsed,
      meeting2Unlocked,
      activeMeeting,
      customDatasets: savedDatasetsValid
        ? parsed.customDatasets!
        : initial.customDatasets,
      activeDatasetIdP1:
        savedDatasetsValid && parsed.activeDatasetIdP1 && validDatasetIds.has(parsed.activeDatasetIdP1)
          ? parsed.activeDatasetIdP1
          : initial.activeDatasetIdP1,
      activeDatasetIdP2:
        savedDatasetsValid && parsed.activeDatasetIdP2 && validDatasetIds.has(parsed.activeDatasetIdP2)
          ? parsed.activeDatasetIdP2
          : initial.activeDatasetIdP2,
      missions: mergedMissions,
      exitTickets: {
        p1: { ...initial.exitTickets.p1, ...(parsed.exitTickets?.p1 || {}) },
        p2: { ...initial.exitTickets.p2, ...(parsed.exitTickets?.p2 || {}) },
      },
      reflection: {
        ...initial.reflection,
        ...(parsed.reflection || {}),
      },
      quiz: {
        ...initial.quiz,
        ...(parsed.quiz || {}),
        readinessChecks: {
          ...initial.quiz.readinessChecks,
          ...(parsed.quiz?.readinessChecks || {}),
        },
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppPersistedState, storageKey?: string): void {
  if (!storageKey) return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearAppState(storageKey?: string): AppPersistedState {
  try {
    if (storageKey) {
      window.localStorage.removeItem(storageKey);
    }
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return createInitialState();
}

export function getSafeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const url = new URL(withProtocol);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function parseYouTubeEmbedUrl(raw: string): string | null {
  const safe = getSafeExternalUrl(raw);
  if (!safe) return null;
  try {
    const url = new URL(safe);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    let videoId: string | null = null;

    if (host === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (url.pathname === '/watch') {
        videoId = url.searchParams.get('v');
      } else if (url.pathname.startsWith('/embed/')) {
        videoId = url.pathname.replace('/embed/', '').split('/')[0] || null;
      } else if (url.pathname.startsWith('/shorts/')) {
        videoId = url.pathname.replace('/shorts/', '').split('/')[0] || null;
      }
    }

    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube.com/embed/${videoId}?rel=0`;
    }
    return null;
  } catch {
    return null;
  }
}

export interface ComputedStats {
  countCategories: number;
  totalValue: number;
  mean: number;
  median: number;
  modes: DataEntry[];
  min: DataEntry | null;
  max: DataEntry | null;
  range: number;
  sortedValues: number[];
  repeatedValueModes: { value: number; count: number }[];
  // For frequency table datasets (like Kasus C)
  freqTotalData?: number;
  freqWeightedSum?: number;
  freqMean?: number;
  freqMedian?: number;
  freqModeLabels?: string[];
}

export function computeStatistics(
  entries: DataEntry[],
  rawFrequencyMode = false
): ComputedStats {
  if (entries.length === 0) {
    return {
      countCategories: 0,
      totalValue: 0,
      mean: 0,
      median: 0,
      modes: [],
      min: null,
      max: null,
      range: 0,
      sortedValues: [],
      repeatedValueModes: [],
    };
  }

  const totalValue = entries.reduce((sum, e) => sum + e.value, 0);
  const mean = totalValue / entries.length;
  const sortedByVal = [...entries].sort((a, b) => a.value - b.value);
  const sortedValues = sortedByVal.map((e) => e.value);
  const mid = Math.floor(sortedValues.length / 2);
  const median =
    sortedValues.length % 2 === 0
      ? (sortedValues[mid - 1] + sortedValues[mid]) / 2
      : sortedValues[mid];

  const maxVal = sortedByVal[sortedByVal.length - 1].value;
  const minVal = sortedByVal[0].value;
  const modes = entries.filter((e) => e.value === maxVal);

  const counts = new Map<number, number>();
  for (const v of sortedValues) {
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  const maxFreq = Math.max(...Array.from(counts.values()));
  const repeatedValueModes =
    maxFreq > 1
      ? Array.from(counts.entries())
          .filter(([, count]) => count === maxFreq)
          .map(([value, count]) => ({ value, count }))
      : [];

  if (rawFrequencyMode) {
    const expanded: number[] = [];
    let weightedSum = 0;
    for (const e of entries) {
      const x = Number(e.label);
      const f = Math.max(0, Math.round(e.value));
      if (Number.isFinite(x)) {
        weightedSum += x * f;
        for (let i = 0; i < f; i++) expanded.push(x);
      }
    }
    expanded.sort((a, b) => a - b);
    const n = expanded.length;
    const fMid = Math.floor(n / 2);
    const freqMedian =
      n === 0
        ? 0
        : n % 2 === 0
        ? (expanded[fMid - 1] + expanded[fMid]) / 2
        : expanded[fMid];
    const freqMean = n > 0 ? weightedSum / n : 0;
    const freqModeLabels = modes.map((m) => m.label);

    return {
      countCategories: entries.length,
      totalValue,
      mean,
      median,
      modes,
      min: sortedByVal[0],
      max: sortedByVal[sortedByVal.length - 1],
      range: maxVal - minVal,
      sortedValues,
      repeatedValueModes,
      freqTotalData: n,
      freqWeightedSum: weightedSum,
      freqMean,
      freqMedian,
      freqModeLabels,
    };
  }

  return {
    countCategories: entries.length,
    totalValue,
    mean,
    median,
    modes,
    min: sortedByVal[0],
    max: sortedByVal[sortedByVal.length - 1],
    range: maxVal - minVal,
    sortedValues,
    repeatedValueModes,
  };
}

export function formatNumber(n: number, maxDecimals = 2): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(n);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildMissionExportText(
  mission: MissionDefinition,
  progress: MissionProgress,
  groupName: string,
  groupMembers: string,
  groupNumber: string
): string {
  const qa = progress.questionAnswers || {};
  const lines = [
    '====================================================',
    `SINAU PRABHA — ${mission.caseCode}: ${mission.title}`,
    `Pertemuan ${mission.meeting} (${mission.meeting === 1 ? 'Menyajikan Data' : 'Menafsirkan Data'})`,
    '====================================================',
    '',
    `Kelompok         : ${groupNumber.trim() || '(Belum diisi)'}`,
    `Anggota Kelompok : ${groupMembers.trim() || '(Belum diisi)'}`,
    `Tanggal Unduh  : ${new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })}`,
  ];

  const diagrams = progress.diagrams || {};

  if (mission.parts && mission.parts.length > 0) {
    for (const part of mission.parts) {
      const partCheck = progress.partChecklists?.[part.id] || {
        understand: false,
        plan: false,
        execute: false,
        review: false,
      };
      lines.push('', `--- ${part.title.toUpperCase()} ---`);
      for (const step of INVESTIGATION_STEPS) {
        const scr = part.screens[step.key];
        const checked = partCheck[step.key] ? '[✓] Selesai' : '[ ] Belum dicentang';
        lines.push('', `${scr.title} — ${checked}`);
        for (const q of scr.questions) {
          const ans = (qa[q.id] || '').trim();
          lines.push(`  - ${q.text}`);
          if (diagrams[q.id]) {
            lines.push(...formatDiagramExportLines(diagrams[q.id]));
          }
          if (!q.hideTextInput || ans) {
            lines.push(
              ans ? `    Jawaban: ${ans.replace(/\n/g, '\n    ')}` : '    Jawaban: (Belum diisi)'
            );
          }
        }
      }
    }
  } else if (mission.screens) {
    for (const step of INVESTIGATION_STEPS) {
      const scr = mission.screens[step.key];
      const checked = progress.checklist[step.key] ? '[✓] Selesai' : '[ ] Belum dicentang';
      lines.push('', `${scr.title} — ${checked}`);
      for (const q of scr.questions) {
        const ans = (qa[q.id] || '').trim();
        lines.push(`  - ${q.text}`);
        if (diagrams[q.id]) {
          lines.push(...formatDiagramExportLines(diagrams[q.id]));
        }
        if (!q.hideTextInput || ans) {
          lines.push(
            ans ? `    Jawaban: ${ans.replace(/\n/g, '\n    ')}` : '    Jawaban: (Belum diisi)'
          );
        }
      }
    }
  }

  lines.push('', '====================================================');
  return lines.join('\n');
}

export function buildMeetingExportText(
  meeting: MeetingNumber,
  missionsProgress: Record<string, MissionProgress>,
  _exitAnswers: Record<string, string>,
  groupName: string,
  groupMembers: string,
  groupNumber: string
): string {
  const meetingMissions = MISSIONS.filter((m) => m.meeting === meeting);
  const header = [
    '####################################################',
    `SINAU PRABHA — REKAP LKPD PERTEMUAN ${meeting}`,
    meeting === 1 ? 'Materi: Menyajikan Data' : 'Materi: Menafsirkan Data',
    '####################################################',
    '',
    `Kelompok         : ${groupNumber.trim() || '(Belum diisi)'}`,
    `Anggota Kelompok : ${groupMembers.trim() || '(Belum diisi)'}`,
    '',
  ].join('\n');

  const body = meetingMissions
    .map((m) =>
      buildMissionExportText(m, missionsProgress[m.id], groupName, groupMembers, groupNumber)
    )
    .join('\n\n');

  return `${header}\n${body}\n`;
}
