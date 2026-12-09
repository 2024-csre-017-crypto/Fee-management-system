import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSampleReferenceSyllabus,
  CLASS_GROUPS,
  isValidGroupForClass,
} from './punjabBoardCatalog';
import {
  computeCalendarWindow,
  generateClassSchedule,
  moveTestGroupToDate,
  validateScheduleInputs,
} from './schedulerEngine';
import type { SchedulerConfig } from '../types/scheduler';

function makeDefaultConfig(overrides: Partial<SchedulerConfig> = {}): SchedulerConfig {
  return {
    selectedClasses: ['9th'],
    activeClass: '9th',
    groupByClass: {
      '9th': 'Science',
      '10th': 'Science',
      '11th': 'Pre-Medical',
      '12th': 'Pre-Engineering',
    },
    academicYear: '2026-2027',
    board: 'BISE Lahore',
    dateMode: 'end_date',
    startDate: '2026-12-10',
    endDate: '2027-02-28',
    totalDays: 80,
    totalTests: 10,
    frequencyMode: 'weekly',
    intervalDays: 7,
    customWeekdays: [1, 3, 5],
    sundayHoliday: true,
    customHolidays: [],
    subjectsPerDay: 6,
    allowMultipleSubjectsPerDate: true,
    includeRevisionTests: false,
    revisionTestCount: 1,
    includeFinalFullSyllabusTest: false,
    avoidHeavySubjectClustering: true,
    ...overrides,
  };
}

test('Class and group rules enforce BISE Lahore mappings', () => {
  assert.deepEqual(CLASS_GROUPS['9th'], ['Science', 'Arts']);
  assert.deepEqual(CLASS_GROUPS['11th'], ['Pre-Medical', 'Pre-Engineering', 'ICS']);
  assert.equal(isValidGroupForClass('9th', 'Science'), true);
  assert.equal(isValidGroupForClass('9th', 'Pre-Medical'), false);
  assert.equal(isValidGroupForClass('12th', 'ICS'), true);
});

test('Weekly calendar calculation skips Sundays and yields >= 10 dates from 2026-12-10 to 2027-02-28', () => {
  const cfg = makeDefaultConfig();
  const win = computeCalendarWindow(cfg);
  assert.ok(win.candidateDates.length >= 10);
  // None of the candidate dates should be Sunday (day 0)
  for (const iso of win.candidateDates) {
    const dt = new Date(`${iso}T00:00:00Z`);
    assert.notEqual(dt.getUTCDay(), 0);
  }
});

test('Generates 10 balanced tests across enabled Class 9 Science subjects with sequential Sr. # and Sunday rows', () => {
  const cfg = makeDefaultConfig();
  const subjects = buildSampleReferenceSyllabus('9th', 'Science', '2026-2027');
  const schedule = generateClassSchedule('9th', 'Science', cfg, subjects);

  assert.equal(
    schedule.warnings.some((w) => w.severity === 'error'),
    false
  );

  const testRows = schedule.rows.filter((r) => r.rowType === 'test');
  const sundayRows = schedule.rows.filter((r) => r.rowType === 'sunday');

  // 6 default enabled subjects * 10 tests = 60 test rows
  assert.equal(testRows.length, 60);
  assert.ok(sundayRows.length >= 8);

  // Sr. # must be 1..60 sequentially, and null on Sunday rows
  testRows.forEach((row, index) => {
    assert.equal(row.srNo, index + 1);
  });
  sundayRows.forEach((row) => {
    assert.equal(row.srNo, null);
    assert.equal(row.displayDate, 'Sunday');
  });
});

test('Revision tests and Final Full-Syllabus test reserve tail test slots cleanly', () => {
  const cfg = makeDefaultConfig({
    totalTests: 10,
    includeRevisionTests: true,
    revisionTestCount: 2,
    includeFinalFullSyllabusTest: true,
  });
  const subjects = buildSampleReferenceSyllabus('9th', 'Science', '2026-2027');
  const schedule = generateClassSchedule('9th', 'Science', cfg, subjects);

  const test10Rows = schedule.rows.filter((r) => r.testNumber === 10);
  const test8Rows = schedule.rows.filter((r) => r.testNumber === 8);

  assert.ok(test10Rows.every((r) => r.rowType === 'full_syllabus'));
  assert.ok(test8Rows.every((r) => r.rowType === 'revision'));
});

test('Validation blocks missing syllabus and insufficient date range', () => {
  const cfg = makeDefaultConfig({
    startDate: '2026-12-10',
    endDate: '2026-12-15',
    totalTests: 10,
    frequencyMode: 'weekly',
  });
  const emptySubjects = buildSampleReferenceSyllabus('11th', 'Pre-Medical', '2026-2027');
  const messages = validateScheduleInputs('11th', 'Pre-Medical', cfg, emptySubjects);

  assert.ok(messages.some((m) => m.code === 'SYLLABUS_UNAVAILABLE'));
  assert.ok(messages.some((m) => m.code === 'INSUFFICIENT_DATES'));
});

test('Moving a test group to a new date re-sorts chronologically and preserves sequential Sr. #', () => {
  const cfg = makeDefaultConfig({ totalTests: 4 });
  const subjects = buildSampleReferenceSyllabus('9th', 'Science', '2026-2027');
  const schedule = generateClassSchedule('9th', 'Science', cfg, subjects);

  const moved = moveTestGroupToDate(schedule.rows, 1, '2027-01-15');
  const test1 = moved.filter((r) => r.testNumber === 1);
  assert.ok(test1.every((r) => r.date === '2027-01-15'));

  const nonHoliday = moved.filter((r) => r.rowType !== 'sunday' && r.rowType !== 'holiday');
  nonHoliday.forEach((r, idx) => assert.equal(r.srNo, idx + 1));
});
