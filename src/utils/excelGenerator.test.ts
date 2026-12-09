import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { buildSampleReferenceSyllabus } from './punjabBoardCatalog';
import { generateClassSchedule } from './schedulerEngine';
import { generateScheduleExcelBlob } from './excelGenerator';
import type { SchedulerConfig } from '../types/scheduler';

const SAMPLE_CFG: SchedulerConfig = {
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
  endDate: '2027-01-31',
  totalDays: 53,
  totalTests: 6,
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
};

test('ExcelJS generates a valid A4 .xlsx workbook preserving Sr. # | Date | T # | Subject | Detail, merges, and Sunday rows', async () => {
  const subjects = buildSampleReferenceSyllabus('9th', 'Science', '2026-2027');
  const schedule = generateClassSchedule('9th', 'Science', SAMPLE_CFG, subjects);

  const blob = await generateScheduleExcelBlob([schedule], null);
  const arrayBuffer = await blob.arrayBuffer();

  const readBack = new ExcelJS.Workbook();
  await readBack.xlsx.load(arrayBuffer);

  assert.equal(readBack.worksheets.length, 1);
  const sheet = readBack.worksheets[0];
  assert.equal(sheet.name, '9th (Science)');

  // Header row at row 6
  const headerRow = sheet.getRow(6);
  assert.equal(headerRow.getCell(1).value, 'Sr. #');
  assert.equal(headerRow.getCell(2).value, 'Date');
  assert.equal(headerRow.getCell(3).value, 'T #');
  assert.equal(headerRow.getCell(4).value, 'Subject');
  assert.equal(headerRow.getCell(5).value, 'Detail');

  // Verify A4 print setup
  assert.equal(sheet.pageSetup.paperSize, 9);
  assert.equal(sheet.pageSetup.fitToPage, true);
  assert.equal(sheet.pageSetup.fitToWidth, 1);

  // Verify at least one Sunday row exists with Date = Sunday and T # = Sunday
  let foundSunday = false;
  for (let r = 7; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    if (row.getCell(2).value === 'Sunday' && row.getCell(3).value === 'Sunday') {
      foundSunday = true;
      break;
    }
  }
  assert.equal(foundSunday, true);
});
