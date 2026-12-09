import type {
  ClassLevel,
  CustomHoliday,
  GeneratedClassSchedule,
  ScheduleRow,
  SchedulerConfig,
  StudyGroup,
  SubjectSyllabus,
  SyllabusUnit,
  ValidationMessage,
} from '../types/scheduler';
import { isValidGroupForClass } from './punjabBoardCatalog';

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function parseISODateUTC(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function toISODateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseISODateUTC(iso);
  if (!dt) return iso;
  dt.setUTCDate(dt.getUTCDate() + days);
  return toISODateUTC(dt);
}

export function formatScheduleDate(iso: string): string {
  const dt = parseISODateUTC(iso);
  if (!dt) return iso;
  const day = String(dt.getUTCDate()).padStart(2, '0');
  const mon = MONTHS_SHORT[dt.getUTCMonth()];
  const year = dt.getUTCFullYear();
  const wk = WEEKDAYS_SHORT[dt.getUTCDay()];
  return `${day}-${mon}-${year} (${wk})`;
}

export function resolveEndDate(config: SchedulerConfig): string {
  if (config.dateMode === 'total_days') {
    const safeDays = Math.max(1, Math.min(365, Math.floor(config.totalDays || 30)));
    return addDaysISO(config.startDate, safeDays - 1);
  }
  return config.endDate;
}

export interface ComputedCalendarSlot {
  date: string;
  dayOfWeek: number; // 0 = Sun
  isSunday: boolean;
  holidayLabel: string | null;
  isTestCandidate: boolean;
}

/**
 * Generates candidate test dates across [startDate, endDate] honoring frequency,
 * Sunday holiday toggle, and custom holidays.
 */
export function computeCalendarWindow(config: SchedulerConfig): {
  resolvedEndDate: string;
  candidateDates: string[];
  allSundaysInRange: string[];
  holidayMap: Map<string, string>;
} {
  const resolvedEndDate = resolveEndDate(config);
  const start = parseISODateUTC(config.startDate);
  const end = parseISODateUTC(resolvedEndDate);
  const holidayMap = new Map<string, string>();
  for (const h of config.customHolidays) {
    if (h.date && parseISODateUTC(h.date)) {
      holidayMap.set(h.date, h.label.trim() || 'Holiday');
    }
  }

  if (!start || !end || start.getTime() > end.getTime()) {
    return {
      resolvedEndDate,
      candidateDates: [],
      allSundaysInRange: [],
      holidayMap,
    };
  }

  const allSundaysInRange: string[] = [];
  const candidateDates: string[] = [];

  const totalCalendarDays =
    Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  const maxLoopDays = Math.min(400, Math.max(1, totalCalendarDays));

  // Track non-holiday step index for daily/alternate/every_n_days
  const interval =
    config.frequencyMode === 'weekly'
      ? 7
      : config.frequencyMode === 'alternate'
        ? 2
        : config.frequencyMode === 'daily'
          ? 1
          : Math.max(1, Math.min(30, Math.floor(config.intervalDays || 1)));

  let daysSinceLastSelected = interval; // allow first eligible day immediately

  for (let offset = 0; offset < maxLoopDays; offset++) {
    const current = new Date(start.getTime());
    current.setUTCDate(start.getUTCDate() + offset);
    const iso = toISODateUTC(current);
    const dow = current.getUTCDay();
    const isSunday = dow === 0;
    if (isSunday) {
      allSundaysInRange.push(iso);
    }

    const blockedBySunday = config.sundayHoliday && isSunday;
    const blockedByHoliday = holidayMap.has(iso);

    if (blockedBySunday || blockedByHoliday) {
      daysSinceLastSelected += 1;
      continue;
    }

    if (config.frequencyMode === 'custom_weekdays') {
      const allowed = config.customWeekdays.length > 0 ? config.customWeekdays : [1, 3, 5];
      if (allowed.includes(dow)) {
        candidateDates.push(iso);
      }
      continue;
    }

    if (config.frequencyMode === 'weekly' || config.frequencyMode === 'every_n_days') {
      // Aim for every N calendar days; if target date hits Sunday/holiday, shift to next working day
      if (daysSinceLastSelected >= interval) {
        candidateDates.push(iso);
        daysSinceLastSelected = 1;
      } else {
        daysSinceLastSelected += 1;
      }
      continue;
    }

    // daily or alternate working days
    if (daysSinceLastSelected >= interval) {
      candidateDates.push(iso);
      daysSinceLastSelected = 1;
    } else {
      daysSinceLastSelected += 1;
    }
  }

  return {
    resolvedEndDate,
    candidateDates,
    allSundaysInRange,
    holidayMap,
  };
}

export function validateScheduleInputs(
  classLevel: ClassLevel,
  group: StudyGroup,
  config: SchedulerConfig,
  subjects: SubjectSyllabus[]
): ValidationMessage[] {
  const messages: ValidationMessage[] = [];

  if (!isValidGroupForClass(classLevel, group)) {
    messages.push({
      id: 'err_invalid_group',
      severity: 'error',
      code: 'INVALID_CLASS_GROUP',
      message: `Study group "${group}" is not applicable to Class ${classLevel}.`,
    });
  }

  const start = parseISODateUTC(config.startDate);
  const resolvedEnd = resolveEndDate(config);
  const end = parseISODateUTC(resolvedEnd);
  if (!start || !end) {
    messages.push({
      id: 'err_invalid_dates',
      severity: 'error',
      code: 'INVALID_DATE_RANGE',
      message: 'Please provide valid starting and ending dates (YYYY-MM-DD).',
    });
    return messages;
  }

  if (start.getTime() > end.getTime()) {
    messages.push({
      id: 'err_date_order',
      severity: 'error',
      code: 'END_BEFORE_START',
      message: 'Ending date cannot be earlier than starting date.',
    });
    return messages;
  }

  if (!Number.isFinite(config.totalTests) || config.totalTests < 1 || config.totalTests > 120) {
    messages.push({
      id: 'err_total_tests',
      severity: 'error',
      code: 'INVALID_TEST_COUNT',
      message: 'Total number of tests must be between 1 and 120.',
    });
  }

  const enabledSubjects = subjects.filter((s) => s.enabled);
  if (enabledSubjects.length === 0) {
    messages.push({
      id: 'err_no_subjects',
      severity: 'error',
      code: 'NO_SUBJECTS_SELECTED',
      message: 'Enable at least one subject before generating a schedule.',
    });
    return messages;
  }

  const unavailableSubjects = enabledSubjects.filter(
    (s) => s.verifiedStatus === 'unavailable' || s.units.length === 0
  );
  if (unavailableSubjects.length > 0) {
    messages.push({
      id: 'err_missing_syllabus',
      severity: 'error',
      code: 'SYLLABUS_UNAVAILABLE',
      message: `Official syllabus is missing for: ${unavailableSubjects
        .map((s) => s.subjectName)
        .join(', ')}. Fetch official syllabus, upload a PCTB/PECTAA PDF, or add chapters manually before generating.`,
    });
  }

  const { candidateDates, holidayMap } = computeCalendarWindow(config);
  const roundsPerTest = config.allowMultipleSubjectsPerDate
    ? Math.max(1, Math.ceil(enabledSubjects.length / Math.max(1, config.subjectsPerDay)))
    : enabledSubjects.length;
  const requiredDates = config.totalTests * roundsPerTest;

  if (candidateDates.length < requiredDates) {
    messages.push({
      id: 'err_date_capacity',
      severity: 'error',
      code: 'INSUFFICIENT_DATES',
      message: `Selected date window provides ${candidateDates.length} eligible test date(s), but ${config.totalTests} test(s) (${roundsPerTest} date(s)/test) require ${requiredDates} date(s). Extend the ending date, increase subjects per day, or reduce total tests.`,
    });
  }

  // Check if any holiday conflicts with a requested start date
  if (holidayMap.has(config.startDate)) {
    messages.push({
      id: 'warn_start_holiday',
      severity: 'warning',
      code: 'START_ON_HOLIDAY',
      message: `Starting date ${config.startDate} is marked as "${holidayMap.get(config.startDate)}"; the first test shifts to the next eligible date.`,
    });
  }

  const startDt = parseISODateUTC(config.startDate);
  if (startDt && config.sundayHoliday && startDt.getUTCDay() === 0) {
    messages.push({
      id: 'warn_start_sunday',
      severity: 'warning',
      code: 'START_ON_SUNDAY',
      message: `Starting date ${config.startDate} is a Sunday; Test 1 will begin on Monday.`,
    });
  }

  // Warn if heavy subject clustering occurs per date
  const heavySubjectsPerDate = config.allowMultipleSubjectsPerDate
    ? Math.min(
        enabledSubjects.filter((s) => s.difficulty === 'high').length,
        Math.max(1, config.subjectsPerDay)
      )
    : 1;
  if (heavySubjectsPerDate >= 3) {
    messages.push({
      id: 'warn_heavy_load',
      severity: 'warning',
      code: 'HEAVY_DAILY_WORKLOAD',
      message: `Up to ${heavySubjectsPerDate} high-difficulty STEM subjects fall on the same test date. Consider reducing "Subjects Per Day" to 2 or 3 for balanced student prep.`,
    });
  }

  // Warn if chapters per test is excessive
  const chapterTestCount = Math.max(
    1,
    config.totalTests -
      (config.includeFinalFullSyllabusTest && config.totalTests >= 3 ? 1 : 0) -
      (config.includeRevisionTests && config.totalTests >= 4
        ? Math.min(config.revisionTestCount, Math.floor(config.totalTests / 3))
        : 0)
  );
  const overloadedSubjects = enabledSubjects.filter(
    (s) => s.units.length > chapterTestCount * 2
  );
  if (overloadedSubjects.length > 0) {
    messages.push({
      id: 'warn_compressed_syllabus',
      severity: 'warning',
      code: 'COMPRESSED_PORTIONS',
      message: `${overloadedSubjects
        .map((s) => s.subjectName)
        .join(', ')} will bundle more than 2 chapters per test across ${chapterTestCount} chapter tests. Increasing total tests will create lighter portions.`,
    });
  }

  return messages;
}

interface AllocatedPortion {
  detail: string;
  rowType: 'test' | 'revision' | 'full_syllabus';
}

function formatUnitSummary(unit: SyllabusUnit): string {
  const topicPreview =
    unit.topics.length > 0
      ? ` (${unit.topics.slice(0, 3).join(', ')}${unit.topics.length > 3 ? ', ...' : ''})`
      : '';
  const practicalNote =
    unit.practicals && unit.practicals.length > 0
      ? ` · Practical: ${unit.practicals[0]}`
      : '';
  return `${unit.unitNumber}: ${unit.title}${topicPreview}${practicalNote}`;
}

/**
 * Splits or merges a subject's units evenly across `chapterTestCount` slots without
 * skipping any unit and preserving strict chapter progression.
 */
export function buildSubjectPortionPlan(
  subject: SubjectSyllabus,
  chapterTestCount: number,
  revisionCount: number,
  includeFullSyllabus: boolean
): AllocatedPortion[] {
  const units = subject.units;
  const plans: AllocatedPortion[] = [];

  if (units.length === 0 || chapterTestCount <= 0) {
    return plans;
  }

  // Case A: Enough or more units than slots -> bundle consecutive units cleanly
  if (units.length >= chapterTestCount) {
    const baseSize = Math.floor(units.length / chapterTestCount);
    const remainder = units.length % chapterTestCount;
    let cursor = 0;

    for (let slot = 0; slot < chapterTestCount; slot++) {
      const take = baseSize + (slot < remainder ? 1 : 0);
      const slice = units.slice(cursor, cursor + take);
      cursor += take;

      const detail =
        slice.length === 1
          ? formatUnitSummary(slice[0])
          : slice.map((u) => `${u.unitNumber}: ${u.title}`).join(' + ');

      plans.push({ detail, rowType: 'test' });
    }
  } else {
    // Case B: More test slots than units -> split heavy/topic-rich chapters sequentially into Parts
    interface SplitSegment {
      unit: SyllabusUnit;
      partIndex: number;
      totalParts: number;
      topicSlice: string[];
    }

    const segments: SplitSegment[] = units.map((u) => ({
      unit: u,
      partIndex: 1,
      totalParts: 1,
      topicSlice: u.topics,
    }));

    // Iteratively split the highest-weight segment until we reach chapterTestCount
    // (or cap at 3 parts per chapter before using consolidation review)
    while (segments.length < chapterTestCount) {
      let bestIdx = -1;
      let bestScore = -1;
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const canSplitTopics = seg.topicSlice.length >= 2;
        const canSplitWeight = seg.unit.estimatedWeight >= 2 && seg.totalParts < 3;
        if ((canSplitTopics || canSplitWeight) && seg.totalParts < 3) {
          const score =
            seg.unit.estimatedWeight * 10 + seg.topicSlice.length - seg.totalParts * 5;
          if (score > bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }
      }
      if (bestIdx === -1) break;

      const target = segments[bestIdx];
      // Find all segments belonging to this unit to re-split cleanly
      const firstIdx = segments.findIndex((s) => s.unit.id === target.unit.id);
      const existingCount = segments.filter((s) => s.unit.id === target.unit.id).length;
      const nextTotalParts = existingCount + 1;
      const allTopics = target.unit.topics;
      const replacement: SplitSegment[] = [];

      for (let p = 0; p < nextTotalParts; p++) {
        const startT = Math.floor((p * allTopics.length) / nextTotalParts);
        const endT = Math.floor(((p + 1) * allTopics.length) / nextTotalParts);
        replacement.push({
          unit: target.unit,
          partIndex: p + 1,
          totalParts: nextTotalParts,
          topicSlice: allTopics.slice(startT, endT),
        });
      }
      segments.splice(firstIdx, existingCount, ...replacement);
    }

    for (let i = 0; i < chapterTestCount; i++) {
      if (i < segments.length) {
        const seg = segments[i];
        if (seg.totalParts === 1) {
          plans.push({ detail: formatUnitSummary(seg.unit), rowType: 'test' });
        } else {
          const topicsNote =
            seg.topicSlice.length > 0
              ? ` — ${seg.topicSlice.join(', ')}`
              : ` — Half ${seg.partIndex} of ${seg.totalParts}`;
          plans.push({
            detail: `${seg.unit.unitNumber}: ${seg.unit.title} (Part ${seg.partIndex}/${seg.totalParts}${topicsNote})`,
            rowType: 'test',
          });
        }
      } else {
        // Remaining slot after splitting: cumulative review up to latest chapter
        const halfMark = Math.ceil(units.length / 2);
        const rangeLabel =
          i === chapterTestCount - 1
            ? `${units[0].unitNumber} to ${units[units.length - 1].unitNumber}`
            : `${units[0].unitNumber} to ${units[Math.min(halfMark, units.length) - 1].unitNumber}`;
        plans.push({
          detail: `Comprehensive Exercise & Numerical Review (${rangeLabel})`,
          rowType: 'test',
        });
      }
    }
  }

  // Append Revision Tests (First Half / Second Half)
  if (revisionCount > 0) {
    const mid = Math.ceil(units.length / 2);
    for (let r = 0; r < revisionCount; r++) {
      if (revisionCount === 1) {
        plans.push({
          detail: `Revision Test: Complete Syllabus (${units[0].unitNumber} – ${units[units.length - 1].unitNumber})`,
          rowType: 'revision',
        });
      } else {
        const startIdx = Math.floor((r * units.length) / revisionCount);
        const endIdx = Math.max(
          startIdx,
          Math.floor(((r + 1) * units.length) / revisionCount) - 1
        );
        const label = r === 0 && revisionCount === 2 ? '1st Half' : r === 1 && revisionCount === 2 ? '2nd Half' : `Phase ${r + 1}`;
        plans.push({
          detail: `Revision (${label}): ${units[startIdx].unitNumber} to ${units[Math.min(endIdx, mid >= 0 ? units.length - 1 : 0)].unitNumber}`,
          rowType: 'revision',
        });
      }
    }
  }

  if (includeFullSyllabus) {
    const excludedNote = subject.excludedSummary
      ? ` [Excl: ${subject.excludedSummary}]`
      : '';
    plans.push({
      detail: `Final Full-Book Grand Test (${units[0].unitNumber} – ${units[units.length - 1].unitNumber})${excludedNote}`,
      rowType: 'full_syllabus',
    });
  }

  return plans;
}

/**
 * Balances subjects across date buckets within a single test round when
 * subjectsPerDay < enabledSubjects.length, avoiding placing too many heavy
 * subjects on the same day.
 */
export function orderSubjectsBalanced(subjects: SubjectSyllabus[]): SubjectSyllabus[] {
  const high = subjects.filter((s) => s.difficulty === 'high');
  const rest = subjects.filter((s) => s.difficulty !== 'high');
  const ordered: SubjectSyllabus[] = [];

  const maxLen = Math.max(high.length, rest.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < high.length) ordered.push(high[i]);
    if (i < rest.length) ordered.push(rest[i]);
  }
  return ordered;
}

export function generateClassSchedule(
  classLevel: ClassLevel,
  group: StudyGroup,
  config: SchedulerConfig,
  subjects: SubjectSyllabus[]
): GeneratedClassSchedule {
  const warnings = validateScheduleInputs(classLevel, group, config, subjects);
  const { resolvedEndDate, candidateDates, allSundaysInRange, holidayMap } =
    computeCalendarWindow(config);

  const enabledSubjects = subjects.filter((s) => s.enabled);
  const orderedSubjects = config.avoidHeavySubjectClustering
    ? orderSubjectsBalanced(enabledSubjects)
    : enabledSubjects;

  const totalTests = Math.max(1, Math.floor(config.totalTests));
  const includeFull = config.includeFinalFullSyllabusTest && totalTests >= 3;
  const revCount =
    config.includeRevisionTests && totalTests >= 4
      ? Math.min(Math.max(1, config.revisionTestCount || 1), Math.floor(totalTests / 3))
      : 0;
  const chapterTests = Math.max(1, totalTests - (includeFull ? 1 : 0) - revCount);

  const subjectPlans = orderedSubjects.map((subj) => ({
    subject: subj,
    portions: buildSubjectPortionPlan(subj, chapterTests, revCount, includeFull),
  }));

  const subjectsPerDate = config.allowMultipleSubjectsPerDate
    ? Math.max(1, Math.min(orderedSubjects.length, Math.floor(config.subjectsPerDay || orderedSubjects.length)))
    : 1;

  const rawRows: ScheduleRow[] = [];
  let dateCursor = 0;

  for (let tIdx = 0; tIdx < totalTests; tIdx++) {
    const testNum = tIdx + 1;
    // Split orderedSubjects into daily buckets of size `subjectsPerDate`
    for (let offset = 0; offset < subjectPlans.length; offset += subjectsPerDate) {
      const bucket = subjectPlans.slice(offset, offset + subjectsPerDate);
      const assignedDate = candidateDates[dateCursor] ?? resolvedEndDate;
      dateCursor += 1;

      for (const item of bucket) {
        const portion = item.portions[tIdx];
        if (!portion) continue;
        rawRows.push({
          id: `row_${classLevel}_${testNum}_${item.subject.id}_${offset}`,
          srNo: null,
          date: assignedDate,
          displayDate: formatScheduleDate(assignedDate),
          rowType: portion.rowType,
          testNumber: testNum,
          subject: item.subject.subjectName,
          detail: portion.detail,
          isHeavySubject: item.subject.difficulty === 'high',
        });
      }
    }
  }

  // Determine active date span of actual scheduled rows to interleave Sunday & Holiday rows
  const scheduledDates = rawRows.map((r) => r.date).sort();
  const minScheduled = scheduledDates[0] ?? config.startDate;
  const maxScheduled = scheduledDates[scheduledDates.length - 1] ?? resolvedEndDate;

  if (config.sundayHoliday) {
    for (const sunIso of allSundaysInRange) {
      if (sunIso >= minScheduled && sunIso <= maxScheduled) {
        rawRows.push({
          id: `sunday_${sunIso}`,
          srNo: null,
          date: sunIso,
          displayDate: 'Sunday',
          rowType: 'sunday',
          testNumber: null,
          subject: '',
          detail: `Sunday Holiday (${formatScheduleDate(sunIso).replace(' (Sun)', '')})`,
          isHeavySubject: false,
        });
      }
    }
  }

  for (const [hDate, hLabel] of holidayMap.entries()) {
    if (hDate >= minScheduled && hDate <= maxScheduled) {
      rawRows.push({
        id: `holiday_${hDate}`,
        srNo: null,
        date: hDate,
        displayDate: `${hLabel} (${formatScheduleDate(hDate)})`,
        rowType: 'holiday',
        testNumber: null,
        subject: '',
        detail: `${hLabel} — Holiday`,
        isHeavySubject: false,
      });
    }
  }

  const sortedRows = sortAndRenumberScheduleRows(rawRows);

  return {
    id: `sched_${classLevel}_${group}_${Date.now()}`,
    classLevel,
    group,
    academicYear: config.academicYear,
    board: config.board,
    headingTitle: `TEST SERIES SCHEDULE — CLASS ${classLevel.toUpperCase()} (${group.toUpperCase()}) · ${config.board.toUpperCase()} · SESSION ${config.academicYear}`,
    startDate: config.startDate,
    endDate: resolvedEndDate,
    totalTests,
    rows: sortedRows,
    warnings,
    approved: false,
    generatedAt: new Date().toISOString(),
  };
}

export function sortAndRenumberScheduleRows(rows: ScheduleRow[]): ScheduleRow[] {
  const sorted = [...rows].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const rank = (r: ScheduleRow) =>
      r.rowType === 'sunday' || r.rowType === 'holiday' ? 1 : 0;
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    const ta = a.testNumber ?? 9999;
    const tb = b.testNumber ?? 9999;
    if (ta !== tb) return ta - tb;
    return 0;
  });

  let sr = 1;
  return sorted.map((row) => {
    if (row.rowType === 'sunday' || row.rowType === 'holiday') {
      return {
        ...row,
        srNo: null,
        displayDate: row.rowType === 'sunday' ? 'Sunday' : formatScheduleDate(row.date),
      };
    }
    const nextSr = sr++;
    return {
      ...row,
      srNo: nextSr,
      displayDate: formatScheduleDate(row.date),
    };
  });
}

export function renumberExistingOrder(rows: ScheduleRow[]): ScheduleRow[] {
  let sr = 1;
  return rows.map((row) => {
    if (row.rowType === 'sunday' || row.rowType === 'holiday') {
      return { ...row, srNo: null };
    }
    return {
      ...row,
      srNo: sr++,
      displayDate: formatScheduleDate(row.date),
    };
  });
}

export function moveTestGroupToDate(
  rows: ScheduleRow[],
  testNumber: number,
  newDate: string
): ScheduleRow[] {
  if (!parseISODateUTC(newDate)) return rows;
  const updated = rows.map((r) =>
    r.testNumber === testNumber && r.rowType !== 'sunday' && r.rowType !== 'holiday'
      ? {
          ...r,
          date: newDate,
          displayDate: formatScheduleDate(newDate),
          customEdited: true,
        }
      : r
  );
  return sortAndRenumberScheduleRows(updated);
}
