export type BoardName = 'BISE Lahore';

export type ClassLevel = '9th' | '10th' | '11th' | '12th';

export type StudyGroup =
  | 'Science'
  | 'Arts'
  | 'Pre-Medical'
  | 'Pre-Engineering'
  | 'ICS';

export type FrequencyMode =
  | 'daily'
  | 'alternate'
  | 'weekly'
  | 'every_n_days'
  | 'custom_weekdays';

export type SubjectDifficulty = 'high' | 'medium' | 'standard';

export type SyllabusVerificationStatus =
  | 'grounded'
  | 'pdf_extracted'
  | 'manual'
  | 'sample_reference'
  | 'unavailable';

export interface SyllabusSourceLink {
  title: string;
  url: string;
}

export interface SyllabusUnit {
  id: string;
  unitNumber: string;
  title: string;
  topics: string[];
  subtopics?: string[];
  practicals?: string[];
  excludedPortions?: string[];
  difficulty: SubjectDifficulty;
  estimatedWeight: number; // 1 = standard single test unit, 2+ = long chapter suited for splitting
}

export interface SubjectSyllabus {
  id: string;
  subjectName: string;
  enabled: boolean;
  difficulty: SubjectDifficulty;
  units: SyllabusUnit[];
  sourceLabel: string;
  sourceUrls: SyllabusSourceLink[];
  academicYear: string;
  editionNote: string;
  smartSyllabusApplied: boolean;
  excludedSummary: string;
  verifiedStatus: SyllabusVerificationStatus;
  unavailableReason?: string;
}

export interface CustomHoliday {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
}

export interface SchedulerConfig {
  selectedClasses: ClassLevel[];
  activeClass: ClassLevel;
  groupByClass: Record<ClassLevel, StudyGroup>;
  academicYear: string;
  board: BoardName;
  dateMode: 'end_date' | 'total_days';
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  totalDays: number;
  totalTests: number;
  frequencyMode: FrequencyMode;
  intervalDays: number;
  customWeekdays: number[]; // 0=Sun ... 6=Sat
  sundayHoliday: boolean;
  customHolidays: CustomHoliday[];
  subjectsPerDay: number;
  allowMultipleSubjectsPerDate: boolean;
  includeRevisionTests: boolean;
  revisionTestCount: number;
  includeFinalFullSyllabusTest: boolean;
  avoidHeavySubjectClustering: boolean;
}

export type ScheduleRowType =
  | 'test'
  | 'revision'
  | 'full_syllabus'
  | 'sunday'
  | 'holiday';

export interface ScheduleRow {
  id: string;
  srNo: number | null;
  date: string; // YYYY-MM-DD
  displayDate: string;
  rowType: ScheduleRowType;
  testNumber: number | null;
  subject: string;
  detail: string;
  isHeavySubject: boolean;
  customEdited?: boolean;
}

export type ValidationSeverity = 'error' | 'warning';

export interface ValidationMessage {
  id: string;
  severity: ValidationSeverity;
  code: string;
  message: string;
}

export interface GeneratedClassSchedule {
  id: string;
  classLevel: ClassLevel;
  group: StudyGroup;
  academicYear: string;
  board: BoardName;
  headingTitle: string;
  startDate: string;
  endDate: string;
  totalTests: number;
  rows: ScheduleRow[];
  warnings: ValidationMessage[];
  approved: boolean;
  generatedAt: string;
}

export interface UploadedExcelTemplate {
  fileName: string;
  sheetName: string;
  base64Data: string;
  headerRowIndex: number;
  dataStartRowIndex: number;
  sampleSundayRowIndex: number | null;
  columns: {
    srCol: number;
    dateCol: number;
    testNoCol: number;
    subjectCol: number;
    detailCol: number;
  };
  columnWidths: number[];
  mergeCount: number;
  hasLogoImage: boolean;
  uploadedAt: string;
}

export interface SavedScheduleBatch {
  id: string;
  title: string;
  academicYear: string;
  createdAt: string;
  schedules: GeneratedClassSchedule[];
}
