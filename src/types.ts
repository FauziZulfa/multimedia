export type PageId =
  | 'home'
  | 'learning'
  | 'exploration'
  | 'mission'
  | 'quiz';

export type MeetingNumber = 1 | 2;

export type ChartViewMode =
  | 'compare'
  | 'table'
  | 'bar'
  | 'line'
  | 'pie'
  | 'stats';

export type InvestigationStepKey =
  | 'understand'
  | 'plan'
  | 'execute'
  | 'review';

export type MissionStatus = 'not_started' | 'in_progress' | 'completed';

export interface DataEntry {
  id: string;
  label: string;
  value: number;
}

export interface SampleDataset {
  id: string;
  meeting: MeetingNumber;
  title: string;
  subtitle: string;
  xLabel: string;
  yLabel: string;
  unit: string;
  contextNote: string;
  isNumericCategory: boolean;
  isPieIdeal?: boolean;
  rawFrequencyMode?: boolean;
  entries: DataEntry[];
}

export interface LearningObjective {
  no: string;
  objective: string;
  achievedVia: string;
}

export interface LearningFlowStage {
  id: string;
  order: string;
  stage: string;
  meeting: '1' | '2' | '1–2';
  activity: string;
  targetPage?: PageId;
  targetSection?: string;
}

export interface VideoChapter {
  id: string;
  index: string;
  title: string;
  durationSlot: string;
  description: string;
}

export interface InfographicCard {
  id: string;
  title: string;
  subtitle: string;
  keyPoints: string[];
  formula?: string;
}

export interface MissionCaseTable {
  title: string;
  caption?: string;
  headers: string[];
  rows: string[][];
}

export type DiagramBuilderType = 'bar' | 'line' | 'pie';

export interface BarDiagramItem {
  id: string;
  label: string;
  value: number;
}

export interface BarDiagramData {
  type: 'bar';
  title: string;
  xAxisName: string;
  yAxisName: string;
  yMin: string;
  yMax: string;
  yStep: string;
  bars: BarDiagramItem[];
}

export interface LineDiagramPoint {
  id: string;
  label: string;
  value: number | null;
}

export interface LineDiagramData {
  type: 'line';
  title: string;
  xAxisName: string;
  yAxisName: string;
  yMin: string;
  yMax: string;
  yStep: string;
  connected: boolean;
  points: LineDiagramPoint[];
}

export interface PieDiagramData {
  type: 'pie';
  title: string;
  /** Movable divider angles in degrees strictly inside (0, 360), clockwise from fixed 0° hand. */
  dividers: number[];
  /** Sector labels, always length === dividers.length + 1. */
  labels: string[];
}

export type DiagramState = BarDiagramData | LineDiagramData | PieDiagramData;

export interface MissionScreenQuestion {
  id: string;
  text: string;
  placeholder?: string;
  diagramType?: DiagramBuilderType;
  hideTextInput?: boolean;
}

export interface MissionPart {
  id: string;
  label: string;
  title: string;
  narrative: string[];
  caseTables?: MissionCaseTable[];
  evidenceNote?: string;
  screens: Record<InvestigationStepKey, { title: string; questions: MissionScreenQuestion[] }>;
  teacherKey: string[];
}

export interface MissionDefinition {
  id: string;
  meeting: MeetingNumber;
  number: string;
  caseCode: string;
  title: string;
  tagLabel: string;
  durationLabel: string;
  focus: string;
  artwork: string;
  narrative: string[];
  caseTables?: MissionCaseTable[];
  evidenceNote?: string;
  tasks: string[];
  teacherKey: string[];
  parts?: MissionPart[];
  screens?: Record<InvestigationStepKey, { title: string; questions: MissionScreenQuestion[] }>;
  stepPrompts: Record<
    InvestigationStepKey,
    { title: string; guide: string; placeholder: string }
  >;
}

export interface ExitTicketDefinition {
  meeting: MeetingNumber;
  title: string;
  questions: { id: string; label: string; placeholder: string; key: string }[];
}

export interface MissionProgress {
  status: MissionStatus;
  checklist: Record<InvestigationStepKey, boolean>;
  answers: Record<InvestigationStepKey, string>;
  questionAnswers?: Record<string, string>;
  partChecklists?: Record<string, Record<InvestigationStepKey, boolean>>;
  diagrams?: Record<string, DiagramState>;
}

export interface ReflectionState {
  keyInsight: string;
  challenge: string;
  questionForTeacher: string;
}

export interface QuizConfig {
  url: string;
  code: string;
  readinessChecks: {
    watchedVideo: boolean;
    exploredData: boolean;
    completedMissions: boolean;
  };
}

export interface AppPersistedState {
  activeMeeting: MeetingNumber;
  meeting2Unlocked: boolean;
  showTeacherKeys: boolean;
  learningVideoUrlP1: string;
  learningVideoUrlP2: string;
  completedChaptersP1: string[];
  completedChaptersP2: string[];
  learningDoneP1: boolean;
  learningDoneP2: boolean;
  customDatasets: SampleDataset[];
  activeDatasetIdP1: string;
  activeDatasetIdP2: string;
  groupName: string;
  groupMembers: string;
  groupNumber: string;
  missions: Record<string, MissionProgress>;
  exitTickets: {
    p1: Record<string, string>;
    p2: Record<string, string>;
  };
  reflection: ReflectionState;
  quiz: QuizConfig;
}
