import ExcelJS from 'exceljs';
import type {
  GeneratedClassSchedule,
  ScheduleRow,
  UploadedExcelTemplate,
} from '../types/scheduler';
import { MONARCH_BRAND } from './punjabBoardCatalog';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function cloneObj<T>(val: T): T {
  if (val === undefined || val === null) return val;
  return JSON.parse(JSON.stringify(val)) as T;
}

function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
    return String(v).trim();
  }
  if (v instanceof Date) {
    return v.toISOString().slice(0, 10);
  }
  if (typeof v === 'object') {
    if ('richText' in v && Array.isArray(v.richText)) {
      return v.richText.map((r) => r.text ?? '').join('').trim();
    }
    if ('text' in v && typeof v.text === 'string') {
      return v.text.trim();
    }
    if ('result' in v && v.result !== undefined) {
      return String(v.result).trim();
    }
  }
  return '';
}

export async function inspectUploadedExcelTemplate(
  file: File
): Promise<UploadedExcelTemplate> {
  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new Error('The uploaded Excel file contains no worksheets.');
  }

  let headerRowIndex = 5;
  let srCol = 1;
  let dateCol = 2;
  let testNoCol = 3;
  let subjectCol = 4;
  let detailCol = 5;

  const maxScan = Math.min(30, sheet.rowCount || 30);
  for (let r = 1; r <= maxScan; r++) {
    const row = sheet.getRow(r);
    const matches: Record<string, number> = {};
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const txt = cellText(cell).toLowerCase().replace(/\s+/g, '');
      if (/^sr\.?#?$|^s\.?no\.?$|^serial/.test(txt)) matches.sr = colNumber;
      else if (/^date/.test(txt)) matches.date = colNumber;
      else if (/^t#?$|^test#?$|^testno/.test(txt)) matches.test = colNumber;
      else if (/^subject/.test(txt)) matches.subject = colNumber;
      else if (/^detail|^syllabus|^topic|^chapter/.test(txt)) matches.detail = colNumber;
    });

    if (matches.subject && (matches.date || matches.sr || matches.detail)) {
      headerRowIndex = r;
      srCol = matches.sr ?? 1;
      dateCol = matches.date ?? 2;
      testNoCol = matches.test ?? 3;
      subjectCol = matches.subject ?? 4;
      detailCol = matches.detail ?? 5;
      break;
    }
  }

  const dataStartRowIndex = headerRowIndex + 1;
  let sampleSundayRowIndex: number | null = null;
  for (let r = dataStartRowIndex; r <= Math.min(sheet.rowCount, dataStartRowIndex + 40); r++) {
    const row = sheet.getRow(r);
    let hasSunday = false;
    row.eachCell({ includeEmpty: false }, (cell) => {
      if (cellText(cell).toLowerCase() === 'sunday') {
        hasSunday = true;
      }
    });
    if (hasSunday) {
      sampleSundayRowIndex = r;
      break;
    }
  }

  const columnWidths: number[] = [];
  const colCount = Math.max(5, sheet.columnCount);
  for (let c = 1; c <= colCount; c++) {
    const col = sheet.getColumn(c);
    columnWidths.push(typeof col.width === 'number' ? col.width : 16);
  }

  const mergeCount = Object.keys(
    (sheet as unknown as { _merges?: Record<string, unknown> })._merges ?? {}
  ).length;

  return {
    fileName: file.name,
    sheetName: sheet.name,
    base64Data: arrayBufferToBase64(buffer),
    headerRowIndex,
    dataStartRowIndex,
    sampleSundayRowIndex,
    columns: {
      srCol,
      dateCol,
      testNoCol,
      subjectCol,
      detailCol,
    },
    columnWidths,
    mergeCount,
    hasLogoImage: sheet.getImages().length > 0,
    uploadedAt: new Date().toISOString(),
  };
}

async function fetchLogoBytes(): Promise<{ bytes: Uint8Array; aspectRatio: number } | null> {
  try {
    const res = await fetch(MONARCH_BRAND.logoPath);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    // Measure natural aspect ratio via Image element when running in browser
    let aspectRatio = 16 / 9;
    if (typeof Image !== 'undefined' && typeof URL !== 'undefined') {
      try {
        const blob = new Blob([buf], { type: 'image/png' });
        const url = URL.createObjectURL(blob);
        const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = reject;
          img.src = url;
        });
        URL.revokeObjectURL(url);
        if (dims.w > 0 && dims.h > 0) {
          aspectRatio = dims.w / dims.h;
        }
      } catch {
        aspectRatio = 16 / 9;
      }
    }
    return { bytes: new Uint8Array(buf), aspectRatio };
  } catch {
    return null;
  }
}

function estimateRowHeight(detail: string, subject: string): number {
  const detailLines = Math.max(1, Math.ceil(detail.length / 52));
  const subjLines = Math.max(1, Math.ceil(subject.length / 20));
  const lines = Math.max(detailLines, subjLines);
  return Math.max(22, lines * 15 + 6);
}

function sanitizeSheetName(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[\\/*?:[\]]/g, '-').trim();
  return (cleaned || fallback).slice(0, 31);
}

function applyTestGroupMerges(
  sheet: ExcelJS.Worksheet,
  rows: ScheduleRow[],
  startExcelRow: number,
  dateCol: number,
  testNoCol: number
): void {
  let idx = 0;
  while (idx < rows.length) {
    const cur = rows[idx];
    if (cur.rowType === 'sunday' || cur.rowType === 'holiday') {
      idx += 1;
      continue;
    }
    let endIdx = idx;
    while (
      endIdx + 1 < rows.length &&
      rows[endIdx + 1].rowType === cur.rowType &&
      rows[endIdx + 1].date === cur.date &&
      rows[endIdx + 1].testNumber === cur.testNumber
    ) {
      endIdx += 1;
    }
    if (endIdx > idx) {
      const r1 = startExcelRow + idx;
      const r2 = startExcelRow + endIdx;
      try {
        sheet.mergeCells(r1, dateCol, r2, dateCol);
      } catch {
        // Ignore if cell already merged
      }
      if (testNoCol !== dateCol) {
        try {
          sheet.mergeCells(r1, testNoCol, r2, testNoCol);
        } catch {
          // Ignore
        }
      }
    }
    idx = endIdx + 1;
  }
}

async function populateBuiltInMonarchSheet(
  workbook: ExcelJS.Workbook,
  schedule: GeneratedClassSchedule,
  logoData: { bytes: Uint8Array; aspectRatio: number } | null
): Promise<void> {
  const sheetName = sanitizeSheetName(
    `${schedule.classLevel} (${schedule.group})`,
    schedule.classLevel
  );
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 6 }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: {
        left: 0.35,
        right: 0.35,
        top: 0.4,
        bottom: 0.4,
        header: 0.2,
        footer: 0.2,
      },
      printTitlesRow: '1:6',
    },
  });

  // Exact template column structure: Sr. # | Date | T # | Subject | Detail
  sheet.columns = [
    { key: 'sr', width: 8 },
    { key: 'date', width: 20 },
    { key: 'tno', width: 8 },
    { key: 'subject', width: 22 },
    { key: 'detail', width: 58 },
  ];

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  const navyBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'medium', color: { argb: 'FF0A2259' } },
    left: { style: 'thin', color: { argb: 'FF0A2259' } },
    bottom: { style: 'medium', color: { argb: 'FF0A2259' } },
    right: { style: 'thin', color: { argb: 'FF0A2259' } },
  };

  // Top Header Block (Rows 1-4): Logo left (A1:B3) + Institutional Banner right (C1:E3)
  sheet.getRow(1).height = 28;
  sheet.getRow(2).height = 22;
  sheet.getRow(3).height = 22;
  sheet.getRow(4).height = 26;
  sheet.getRow(5).height = 8;
  sheet.getRow(6).height = 26;

  sheet.mergeCells('A1:B3');
  sheet.mergeCells('C1:E1');
  sheet.mergeCells('C2:E2');
  sheet.mergeCells('C3:E3');
  sheet.mergeCells('A4:E4');

  const logoBgRange = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];
  for (const addr of logoBgRange) {
    const c = sheet.getCell(addr);
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
  }

  if (logoData) {
    const imageId = workbook.addImage({
      buffer: logoData.bytes.buffer as ArrayBuffer,
      extension: 'png',
    });
    const imgHeight = 86;
    const imgWidth = Math.round(imgHeight * logoData.aspectRatio);
    sheet.addImage(imageId, {
      tl: { col: 0.12, row: 0.15 },
      ext: { width: Math.min(180, imgWidth), height: Math.min(86, Math.round(Math.min(180, imgWidth) / logoData.aspectRatio)) },
      editAs: 'oneCell',
    });
  }

  const titleCell = sheet.getCell('C1');
  titleCell.value = `${MONARCH_BRAND.name} — ${MONARCH_BRAND.campus}`;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0A2259' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

  const addrCell = sheet.getCell('C2');
  addrCell.value = `${MONARCH_BRAND.address} · Contact: ${MONARCH_BRAND.phones}`;
  addrCell.font = { name: 'Calibri', size: 10, bold: false, color: { argb: 'FF0F172A' } };
  addrCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
  addrCell.alignment = { horizontal: 'center', vertical: 'middle' };

  const metaCell = sheet.getCell('C3');
  metaCell.value = `Board: ${schedule.board} | Session: ${schedule.academicYear} | Total Tests: ${schedule.totalTests}`;
  metaCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFC8102E' } };
  metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
  metaCell.alignment = { horizontal: 'center', vertical: 'middle' };

  const classBanner = sheet.getCell('A4');
  classBanner.value = schedule.headingTitle;
  classBanner.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  classBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC8102E' } };
  classBanner.alignment = { horizontal: 'center', vertical: 'middle' };

  // Row 6: Table Header Row (Sr. # | Date | T # | Subject | Detail)
  const headers = ['Sr. #', 'Date', 'T #', 'Subject', 'Detail'];
  const headerRow = sheet.getRow(6);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0A2259' } };
    cell.alignment = {
      horizontal: i <= 2 ? 'center' : 'left',
      vertical: 'middle',
    };
    cell.border = navyBorder;
  });

  const dataStartRow = 7;
  schedule.rows.forEach((r, idx) => {
    const excelRow = sheet.getRow(dataStartRow + idx);
    const isSunday = r.rowType === 'sunday';
    const isHoliday = r.rowType === 'holiday';
    const isRevision = r.rowType === 'revision';
    const isFull = r.rowType === 'full_syllabus';

    excelRow.height = isSunday || isHoliday ? 21 : estimateRowHeight(r.detail, r.subject);

    const cSr = excelRow.getCell(1);
    const cDate = excelRow.getCell(2);
    const cTest = excelRow.getCell(3);
    const cSubj = excelRow.getCell(4);
    const cDetail = excelRow.getCell(5);

    if (isSunday) {
      cSr.value = '';
      cDate.value = 'Sunday';
      cTest.value = 'Sunday';
      cSubj.value = '';
      cDetail.value = r.detail;
    } else if (isHoliday) {
      cSr.value = '';
      cDate.value = r.displayDate;
      cTest.value = 'Holiday';
      cSubj.value = '';
      cDetail.value = r.detail;
    } else {
      cSr.value = r.srNo ?? '';
      cDate.value = r.displayDate;
      cTest.value = r.testNumber ?? '';
      cSubj.value = r.subject;
      cDetail.value = r.detail;
    }

    const rowBg = isSunday
      ? 'FFFEE2E2'
      : isHoliday
        ? 'FFFEF3C7'
        : isFull
          ? 'FFEFF6FF'
          : isRevision
            ? 'FFF8FAFC'
            : idx % 2 === 0
              ? 'FFFFFFFF'
              : 'FFF8FAFC';

    const textColor = isSunday
      ? 'FF991B1B'
      : isHoliday
        ? 'FF92400E'
        : 'FF0F172A';

    [cSr, cDate, cTest, cSubj, cDetail].forEach((cell, colIdx) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
      cell.border = thinBorder;
      cell.font = {
        name: 'Calibri',
        size: 10.5,
        bold: isSunday || isHoliday || isFull || colIdx === 2 || colIdx === 3,
        color: { argb: colIdx === 2 && !isSunday && !isHoliday ? 'FF0A2259' : textColor },
      };
      cell.alignment = {
        horizontal: colIdx <= 2 ? 'center' : 'left',
        vertical: 'middle',
        wrapText: true,
      };
    });
  });

  applyTestGroupMerges(sheet, schedule.rows, dataStartRow, 2, 3);
}

interface CapturedRowStyle {
  height: number;
  cells: Record<number, { font?: Partial<ExcelJS.Font>; fill?: ExcelJS.Fill; border?: Partial<ExcelJS.Borders>; alignment?: Partial<ExcelJS.Alignment> }>;
}

function captureRowStyles(row: ExcelJS.Row, colCount: number): CapturedRowStyle {
  const cells: CapturedRowStyle['cells'] = {};
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cells[c] = {
      font: cloneObj(cell.font),
      fill: cloneObj(cell.fill),
      border: cloneObj(cell.border),
      alignment: cloneObj(cell.alignment),
    };
  }
  return {
    height: row.height || 22,
    cells,
  };
}

async function populateFromUploadedTemplate(
  template: UploadedExcelTemplate,
  schedules: GeneratedClassSchedule[],
  logoData: { bytes: Uint8Array; aspectRatio: number } | null
): Promise<ExcelJS.Workbook> {
  const templateBytes = base64ToUint8Array(template.base64Data);
  const baseWorkbook = new ExcelJS.Workbook();
  await baseWorkbook.xlsx.load(templateBytes.buffer as ArrayBuffer);

  const sourceSheet = baseWorkbook.worksheets[0];
  if (!sourceSheet) {
    throw new Error('Uploaded Excel template has no readable worksheet.');
  }

  // Capture reference row styles before stripping data rows
  const colCount = Math.max(5, sourceSheet.columnCount, template.columns.detailCol);
  const normalStyle = captureRowStyles(
    sourceSheet.getRow(template.dataStartRowIndex),
    colCount
  );
  const sundayStyle = template.sampleSundayRowIndex
    ? captureRowStyles(sourceSheet.getRow(template.sampleSundayRowIndex), colCount)
    : null;

  // For multi-class schedules, duplicate the template sheet cleanly
  const outWorkbook = new ExcelJS.Workbook();
  await outWorkbook.xlsx.load(templateBytes.buffer as ArrayBuffer);
  const firstSheet = outWorkbook.worksheets[0];

  const writeIntoSheet = (sheet: ExcelJS.Worksheet, schedule: GeneratedClassSchedule, sheetIdx: number) => {
    sheet.name = sanitizeSheetName(
      schedules.length > 1 ? `${schedule.classLevel} (${schedule.group})` : template.sheetName,
      schedule.classLevel
    );

    // Update heading rows above headerRowIndex if a title cell exists
    for (let r = 1; r < template.headerRowIndex; r++) {
      const row = sheet.getRow(r);
      row.eachCell({ includeEmpty: false }, (cell) => {
        const txt = cellText(cell);
        if (/test|schedule|class|session|series|9th|10th|11th|12th/i.test(txt)) {
          cell.value = schedule.headingTitle;
        }
      });
    }

    // Embed Monarch logo if template had none
    if (!template.hasLogoImage && logoData && sheetIdx === 0) {
      const imageId = outWorkbook.addImage({
        buffer: logoData.bytes.buffer as ArrayBuffer,
        extension: 'png',
      });
      const h = 58;
      const w = Math.round(h * logoData.aspectRatio);
      sheet.addImage(imageId, {
        tl: { col: 0.05, row: 0.05 },
        ext: { width: w, height: h },
        editAs: 'oneCell',
      });
    }

    // Unmerge any existing merges in the old data region
    const existingMerges: string[] = [...(sheet.model?.merges ?? [])];
    for (const m of existingMerges) {
      const match = m.match(/^[A-Z]+(\d+):[A-Z]+(\d+)$/);
      if (match && Number(match[1]) >= template.dataStartRowIndex) {
        try {
          sheet.unMergeCells(m);
        } catch {
          // Ignore
        }
      }
    }

    // Clear old rows from dataStartRowIndex onward
    const oldLast = Math.max(sheet.rowCount, template.dataStartRowIndex + 10);
    for (let r = template.dataStartRowIndex; r <= oldLast; r++) {
      const row = sheet.getRow(r);
      for (let c = 1; c <= colCount; c++) {
        row.getCell(c).value = null;
      }
    }

    const { srCol, dateCol, testNoCol, subjectCol, detailCol } = template.columns;
    schedule.rows.forEach((schedRow, idx) => {
      const excelRowNum = template.dataStartRowIndex + idx;
      const excelRow = sheet.getRow(excelRowNum);
      const isSun = schedRow.rowType === 'sunday';
      const isHol = schedRow.rowType === 'holiday';
      const styleRef = (isSun || isHol) && sundayStyle ? sundayStyle : normalStyle;

      excelRow.height =
        isSun || isHol
          ? styleRef.height
          : Math.max(styleRef.height, estimateRowHeight(schedRow.detail, schedRow.subject));

      for (let c = 1; c <= colCount; c++) {
        const cell = excelRow.getCell(c);
        const s = styleRef.cells[c];
        if (s?.font) cell.font = cloneObj(s.font);
        if (s?.fill) cell.fill = cloneObj(s.fill);
        if (s?.border) cell.border = cloneObj(s.border);
        if (s?.alignment) {
          cell.alignment = { ...cloneObj(s.alignment), wrapText: true };
        }

        if ((isSun || isHol) && !sundayStyle) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isSun ? 'FFFEE2E2' : 'FFFEF3C7' },
          };
          cell.font = {
            ...(cell.font ?? { name: 'Calibri', size: 10.5 }),
            bold: true,
            color: { argb: isSun ? 'FF991B1B' : 'FF92400E' },
          };
        }
      }

      if (isSun) {
        excelRow.getCell(srCol).value = '';
        excelRow.getCell(dateCol).value = 'Sunday';
        excelRow.getCell(testNoCol).value = 'Sunday';
        excelRow.getCell(subjectCol).value = '';
        excelRow.getCell(detailCol).value = schedRow.detail;
      } else if (isHol) {
        excelRow.getCell(srCol).value = '';
        excelRow.getCell(dateCol).value = schedRow.displayDate;
        excelRow.getCell(testNoCol).value = 'Holiday';
        excelRow.getCell(subjectCol).value = '';
        excelRow.getCell(detailCol).value = schedRow.detail;
      } else {
        excelRow.getCell(srCol).value = schedRow.srNo ?? '';
        excelRow.getCell(dateCol).value = schedRow.displayDate;
        excelRow.getCell(testNoCol).value = schedRow.testNumber ?? '';
        excelRow.getCell(subjectCol).value = schedRow.subject;
        excelRow.getCell(detailCol).value = schedRow.detail;
      }
    });

    applyTestGroupMerges(sheet, schedule.rows, template.dataStartRowIndex, dateCol, testNoCol);

    sheet.pageSetup = {
      ...sheet.pageSetup,
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: `1:${template.headerRowIndex}`,
    };
  };

  // Populate first schedule on existing sheet 0
  writeIntoSheet(firstSheet, schedules[0], 0);

  // Clone template structure onto additional tabs if multiple classes exist
  for (let i = 1; i < schedules.length; i++) {
    const extraSheet = outWorkbook.addWorksheet(`Class_${i + 1}`);
    extraSheet.model = cloneObj(firstSheet.model);
    extraSheet.name = sanitizeSheetName(
      `${schedules[i].classLevel} (${schedules[i].group})`,
      schedules[i].classLevel
    );
    writeIntoSheet(extraSheet, schedules[i], i);
  }

  return outWorkbook;
}

export async function generateScheduleExcelBlob(
  schedules: GeneratedClassSchedule[],
  uploadedTemplate: UploadedExcelTemplate | null
): Promise<Blob> {
  if (schedules.length === 0) {
    throw new Error('Generate at least one schedule before exporting to Excel.');
  }

  const logoData = await fetchLogoBytes();
  let workbook: ExcelJS.Workbook;

  if (uploadedTemplate) {
    workbook = await populateFromUploadedTemplate(uploadedTemplate, schedules, logoData);
  } else {
    workbook = new ExcelJS.Workbook();
    workbook.creator = MONARCH_BRAND.name;
    workbook.created = new Date();
    for (const sched of schedules) {
      await populateBuiltInMonarchSheet(workbook, sched, logoData);
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function downloadScheduleExcel(
  schedules: GeneratedClassSchedule[],
  uploadedTemplate: UploadedExcelTemplate | null
): Promise<string> {
  const blob = await generateScheduleExcelBlob(schedules, uploadedTemplate);
  const label =
    schedules.length === 1
      ? `Monarch_Academy_${schedules[0].classLevel}_${schedules[0].group}_${schedules[0].academicYear}`
      : `Monarch_Academy_Test_Series_${schedules[0].academicYear}`;
  const filename = `${label.replace(/[^A-Za-z0-9_-]+/g, '_')}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
