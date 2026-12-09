import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { GeneratedClassSchedule } from '../types/scheduler';
import { MONARCH_BRAND } from './punjabBoardCatalog';

const NAVY: [number, number, number] = [10, 34, 89]; // #0A2259
const RED: [number, number, number] = [200, 16, 46]; // #C8102E
const BLACK: [number, number, number] = [15, 23, 42]; // #0F172A

async function loadLogoDataUrl(): Promise<{ dataUrl: string; aspectRatio: number } | null> {
  try {
    const res = await fetch(MONARCH_BRAND.logoPath);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const aspectRatio = await new Promise<number>((resolve) => {
      const img = new Image();
      img.onload = () =>
        resolve(img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 16 / 9);
      img.onerror = () => resolve(16 / 9);
      img.src = dataUrl;
    });
    return { dataUrl, aspectRatio };
  } catch {
    return null;
  }
}

export async function downloadSchedulePDF(schedules: GeneratedClassSchedule[]): Promise<string> {
  if (schedules.length === 0) {
    throw new Error('Generate at least one schedule before exporting PDF.');
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const logo = await loadLogoDataUrl();

  schedules.forEach((sched, sIdx) => {
    if (sIdx > 0) doc.addPage();

    // Top Institutional Header with Original Logo
    const headerY = 10;
    const logoH = 22;
    const logoW = logo ? Math.min(48, logoH * logo.aspectRatio) : 0;

    if (logo) {
      doc.addImage(logo.dataUrl, 'PNG', 12, headerY, logoW, logoH);
    }

    const textX = logo ? 12 + logoW + 6 : pageWidth / 2;
    const alignMode = logo ? 'left' : 'center';

    doc.setFillColor(...NAVY);
    doc.rect(textX, headerY, pageWidth - 12 - textX, 9, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(
      `${MONARCH_BRAND.name} — ${MONARCH_BRAND.campus}`,
      logo ? textX + 3 : pageWidth / 2,
      headerY + 6.2,
      { align: alignMode }
    );

    doc.setTextColor(...BLACK);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `${MONARCH_BRAND.address} · Contact: ${MONARCH_BRAND.phones}`,
      logo ? textX + 1 : pageWidth / 2,
      headerY + 13.5,
      { align: alignMode }
    );

    doc.setTextColor(...RED);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(
      `Board: ${sched.board} · Session: ${sched.academicYear} · Total Tests: ${sched.totalTests}`,
      logo ? textX + 1 : pageWidth / 2,
      headerY + 18.5,
      { align: alignMode }
    );

    // Crimson Class Banner
    doc.setFillColor(...RED);
    doc.rect(12, headerY + 24, pageWidth - 24, 7.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(sched.headingTitle, pageWidth / 2, headerY + 29.2, { align: 'center' });

    const bodyRows = sched.rows.map((r) => {
      if (r.rowType === 'sunday') {
        return ['', 'Sunday', 'Sunday', '', r.detail];
      }
      if (r.rowType === 'holiday') {
        return ['', r.displayDate, 'Holiday', '', r.detail];
      }
      return [
        r.srNo !== null ? String(r.srNo) : '',
        r.displayDate,
        r.testNumber !== null ? String(r.testNumber) : '',
        r.subject,
        r.detail,
      ];
    });

    autoTable(doc, {
      startY: headerY + 34,
      margin: { left: 12, right: 12, bottom: 16 },
      head: [['Sr. #', 'Date', 'T #', 'Subject', 'Detail']],
      body: bodyRows,
      theme: 'grid',
      headStyles: {
        fillColor: NAVY,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        halign: 'center',
      },
      styles: {
        fontSize: 8,
        textColor: BLACK,
        cellPadding: 2,
        lineColor: [203, 213, 225],
        lineWidth: 0.25,
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        1: { cellWidth: 32, halign: 'center' },
        2: { cellWidth: 13, halign: 'center', fontStyle: 'bold', textColor: NAVY },
        3: { cellWidth: 34, fontStyle: 'bold' },
        4: { cellWidth: 'auto' },
      },
      didParseCell: (data) => {
        if (data.section === 'body') {
          const row = sched.rows[data.row.index];
          if (row?.rowType === 'sunday') {
            data.cell.styles.fillColor = [254, 226, 226];
            data.cell.styles.textColor = [153, 27, 27];
            data.cell.styles.fontStyle = 'bold';
          } else if (row?.rowType === 'holiday') {
            data.cell.styles.fillColor = [254, 243, 199];
            data.cell.styles.textColor = [146, 64, 14];
            data.cell.styles.fontStyle = 'bold';
          } else if (row?.rowType === 'full_syllabus') {
            data.cell.styles.fillColor = [239, 246, 255];
          }
        }
      },
    });
  });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Monarch Academy – Pattoki Campus · Smart Test Series Scheduler · Page ${p} of ${totalPages}`,
      pageWidth / 2,
      290,
      { align: 'center' }
    );
  }

  const label =
    schedules.length === 1
      ? `Monarch_Academy_${schedules[0].classLevel}_${schedules[0].group}_${schedules[0].academicYear}`
      : `Monarch_Academy_Test_Series_${schedules[0].academicYear}`;
  const filename = `${label.replace(/[^A-Za-z0-9_-]+/g, '_')}.pdf`;
  doc.save(filename);
  return filename;
}
