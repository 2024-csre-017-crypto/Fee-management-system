import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { AcademySettings, FeePayment, FeeVoucher } from '../types/academy';
import { ACADEMY_INFO, formatMonthLabel, formatPKR, formatSectionLabel } from './finance';

const MAROON_DARK: [number, number, number] = [109, 15, 36]; // #6D0F24
const MAROON_RUBY: [number, number, number] = [158, 27, 50]; // #9E1B32
const GOLD_ACCENT: [number, number, number] = [212, 160, 23]; // #D4A017
const MAROON_TINT: [number, number, number] = [253, 244, 246]; // #FDF4F6

function getBrandInfo(settings?: AcademySettings) {
  return {
    name: settings?.academyName || ACADEMY_INFO.name,
    campus: settings?.campusName || ACADEMY_INFO.campus,
    address: settings?.address || ACADEMY_INFO.address,
    phones: settings?.phones ?? ACADEMY_INFO.phones,
    logoUrl: settings?.logoUrl || '',
  };
}

function drawPdfCrownBadge(doc: jsPDF, cx: number, cy: number, logoUrl?: string): void {
  if (logoUrl && logoUrl.startsWith('data:image/')) {
    try {
      const formatMatch = /^data:image\/(png|jpeg|jpg|webp)/i.exec(logoUrl);
      const format = formatMatch ? (formatMatch[1].toUpperCase() === 'JPG' ? 'JPEG' : formatMatch[1].toUpperCase()) : 'PNG';
      if (format === 'PNG' || format === 'JPEG') {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(cx - 4.2, cy - 4.2, 8.4, 8.4, 1.2, 1.2, 'F');
        doc.addImage(logoUrl, format, cx - 3.8, cy - 3.8, 7.6, 7.6);
        return;
      }
    } catch {
      // Fallback to vector crest below
    }
  }
  // Small crisp maroon & gold shield crest inside PDF header
  doc.setFillColor(...GOLD_ACCENT);
  doc.roundedRect(cx - 4.2, cy - 4.2, 8.4, 8.4, 1.5, 1.5, 'F');
  doc.setFillColor(...MAROON_DARK);
  doc.roundedRect(cx - 3.6, cy - 3.6, 7.2, 7.2, 1.2, 1.2, 'F');
  // Gold crown triangle motif
  doc.setFillColor(...GOLD_ACCENT);
  doc.triangle(cx - 2.3, cy + 1.4, cx - 2.3, cy - 1.2, cx - 0.8, cy + 0.3, 'F');
  doc.triangle(cx - 1.3, cy + 1.4, cx, cy - 2.1, cx + 1.3, cy + 1.4, 'F');
  doc.triangle(cx + 0.8, cy + 0.3, cx + 2.3, cy - 1.2, cx + 2.3, cy + 1.4, 'F');
  doc.rect(cx - 2.3, cy + 1.6, 4.6, 0.7, 'F');
}

export function downloadVoucherPDF(voucher: FeeVoucher, settings?: AcademySettings): void {
  const brand = getBrandInfo(settings);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const copies = ['1. STUDENT COPY', '2. OFFICE COPY', '3. BANK / PAYMENT COPY'];
  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const marginX = 6;
  const gap = 3;
  const colWidth = (pageWidth - marginX * 2 - gap * 2) / 3; // 93mm each
  const startY = 8;
  const boxHeight = 194; // fits safely inside 210mm A4 height

  copies.forEach((copyTitle, idx) => {
    const x = marginX + idx * (colWidth + gap);
    let y = startY;

    // Outer Maroon Border Frame on crisp white
    doc.setDrawColor(...MAROON_DARK);
    doc.setLineWidth(0.5);
    doc.rect(x, y, colWidth, boxHeight);

    // Header Deep Maroon band
    doc.setFillColor(...MAROON_DARK);
    doc.rect(x, y, colWidth, 23, 'F');

    drawPdfCrownBadge(doc, x + 8.5, y + 8.5, brand.logoUrl);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(brand.name, x + colWidth / 2 + 2.5, y + 6.5, { align: 'center' });

    doc.setFontSize(7.2);
    doc.text(brand.campus, x + colWidth / 2 + 2.5, y + 11.2, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.text(brand.address, x + colWidth / 2, y + 16, { align: 'center' });
    if (brand.phones) {
      doc.text(`Ph: ${brand.phones}`, x + colWidth / 2, y + 20, { align: 'center' });
    }

    // Gold hairline accent
    doc.setFillColor(...GOLD_ACCENT);
    doc.rect(x, y + 23, colWidth, 0.9, 'F');

    y += 23.9;

    // Ruby Maroon Copy Banner
    doc.setFillColor(...MAROON_RUBY);
    doc.rect(x, y, colWidth, 6, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(copyTitle, x + colWidth / 2, y + 4.2, { align: 'center' });

    y += 10;
    doc.setTextColor(26, 16, 20);
    doc.setFontSize(7.5);

    const metaRows: [string, string][] = [
      ['Voucher No:', voucher.voucherNumber],
      ['Fee Month:', formatMonthLabel(voucher.feeMonth)],
      ['Issue Date:', voucher.issueDate],
      ['Due Date:', voucher.dueDate],
      ['Student Name:', voucher.studentName],
      ['Father Name:', voucher.fatherName],
      ['Roll / Adm No:', `${voucher.rollNumber} / ${voucher.admissionNumber}`],
      ['Class / Sec:', `${voucher.className} · ${formatSectionLabel(voucher.section, true)}`],
    ];

    metaRows.forEach(([label, val]) => {
      doc.setFont('helvetica', 'bold');
      doc.text(label, x + 3, y);
      doc.setFont('helvetica', 'normal');
      doc.text(String(val).slice(0, 32), x + 28, y);
      y += 5.1;
    });

    y += 2;
    doc.setDrawColor(225, 210, 214);
    doc.line(x + 3, y, x + colWidth - 3, y);
    y += 4.8;

    // Fee Breakdown table header
    doc.setFillColor(...MAROON_TINT);
    doc.rect(x + 2, y - 3.6, colWidth - 4, 5.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...MAROON_DARK);
    doc.text('Fee Particulars', x + 3.5, y);
    doc.text('Amount (PKR)', x + colWidth - 3.5, y, { align: 'right' });
    y += 5.5;

    doc.setTextColor(26, 16, 20);
    const feeRows: [string, number][] = [
      ['Monthly Tuition Fee', voucher.monthlyFee],
      ['Other Charges (Exam/Comp/Misc)', voucher.otherCharges],
      ['Previous Arrears', voucher.previousArrears],
      ['Late Payment Fine', voucher.fine],
      ['Discount / Scholarship (-)', voucher.discount],
    ];

    feeRows.forEach(([label, val]) => {
      doc.setFont('helvetica', 'normal');
      doc.text(label, x + 3.5, y);
      doc.text(formatPKR(val).replace('PKR ', ''), x + colWidth - 3.5, y, { align: 'right' });
      y += 5.3;
    });

    y += 2;
    doc.setFillColor(...MAROON_TINT);
    doc.setDrawColor(...MAROON_DARK);
    doc.setLineWidth(0.25);
    doc.rect(x + 2, y - 4, colWidth - 4, 21, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...MAROON_DARK);
    doc.text('Total Payable:', x + 4, y + 1);
    doc.text(formatPKR(voucher.totalPayable), x + colWidth - 4, y + 1, { align: 'right' });

    doc.setTextColor(22, 101, 52);
    doc.text('Amount Received:', x + 4, y + 7);
    doc.text(formatPKR(voucher.amountPaid), x + colWidth - 4, y + 7, { align: 'right' });

    doc.setTextColor(...MAROON_RUBY);
    doc.text('Remaining Balance:', x + 4, y + 13);
    doc.text(formatPKR(voucher.remainingBalance), x + colWidth - 4, y + 13, { align: 'right' });

    y += 24;
    doc.setTextColor(90, 70, 76);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text(`Status: ${voucher.status.toUpperCase()}`, x + 3, y);
    doc.text('Note: Pay before due date to avoid late fine.', x + 3, y + 4.5);

    // Signature lines at bottom
    const sigY = startY + boxHeight - 10;
    doc.setDrawColor(160, 140, 145);
    doc.line(x + 4, sigY, x + 36, sigY);
    doc.line(x + colWidth - 36, sigY, x + colWidth - 4, sigY);
    doc.text('Accounts Officer', x + 4, sigY + 4);
    doc.text('Bank / Cashier Stamp', x + colWidth - 36, sigY + 4);

    if (idx < 2) {
      doc.setDrawColor(180, 155, 160);
      doc.setLineDashPattern([2, 2], 0);
      doc.line(x + colWidth + gap / 2, startY, x + colWidth + gap / 2, startY + boxHeight);
      doc.setLineDashPattern([], 0);
    }
  });

  doc.save(`Voucher_${voucher.voucherNumber}_${voucher.studentName.replace(/\s+/g, '_')}.pdf`);
}

export function downloadReceiptPDF(
  payment: FeePayment,
  voucher?: FeeVoucher,
  settings?: AcademySettings
): void {
  const brand = getBrandInfo(settings);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(...MAROON_DARK);
  doc.rect(0, 0, pageWidth, 30, 'F');
  drawPdfCrownBadge(doc, 16, 14, brand.logoUrl);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(brand.name, pageWidth / 2 + 4, 10, { align: 'center' });
  doc.setFontSize(9);
  doc.text(brand.campus, pageWidth / 2 + 4, 15.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.text(brand.address, pageWidth / 2 + 4, 21, { align: 'center' });
  if (brand.phones) {
    doc.text(`Ph: ${brand.phones}`, pageWidth / 2 + 4, 25.5, { align: 'center' });
  }

  doc.setFillColor(...GOLD_ACCENT);
  doc.rect(0, 30, pageWidth, 1, 'F');

  doc.setFillColor(...MAROON_RUBY);
  doc.rect(0, 31, pageWidth, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('OFFICIAL FEE PAYMENT RECEIPT', pageWidth / 2, 36, { align: 'center' });

  let y = 48;
  doc.setTextColor(26, 16, 20);
  doc.setFontSize(9.5);

  const rows: [string, string][] = [
    ['Receipt Number:', payment.receiptNumber],
    ['Voucher Number:', payment.voucherNumber],
    ['Payment Date:', payment.paymentDate],
    ['Student Name:', payment.studentName],
    ['Father Name:', payment.fatherName],
    ['Roll Number:', payment.rollNumber],
    ['Class:', payment.className],
    ['Fee Month:', formatMonthLabel(payment.feeMonth)],
    ['Payment Method:', payment.method],
    ['Reference No:', payment.referenceNumber || 'N/A'],
    ['Status:', payment.status],
    ['Received By:', payment.recordedByName],
  ];

  rows.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(value, 60, y);
    y += 7;
  });

  y += 4;
  doc.setFillColor(...MAROON_TINT);
  doc.setDrawColor(...MAROON_DARK);
  doc.rect(12, y - 5, pageWidth - 24, voucher ? 24 : 12, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...MAROON_DARK);
  doc.text('Amount Paid:', 16, y + 1);
  doc.text(formatPKR(payment.amount), pageWidth - 16, y + 1, { align: 'right' });

  if (voucher) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(70, 52, 58);
    doc.text('Voucher Total Payable:', 16, y + 8);
    doc.text(formatPKR(voucher.totalPayable), pageWidth - 16, y + 8, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...MAROON_RUBY);
    doc.text('Remaining Balance:', 16, y + 15);
    doc.text(formatPKR(voucher.remainingBalance), pageWidth - 16, y + 15, { align: 'right' });
  }

  doc.save(`Receipt_${payment.receiptNumber}.pdf`);
}

export function exportReportPDF(params: {
  title: string;
  subtitle: string;
  columns: string[];
  rows: (string | number)[][];
  filename: string;
  settings?: AcademySettings;
}): void {
  const brand = getBrandInfo(params.settings);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(...MAROON_DARK);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`${brand.name} – ${brand.campus}`, 14, 9.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`${brand.address}${brand.phones ? ` · Ph: ${brand.phones}` : ''}`, 14, 15.5);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-PK')}`, 283, 15.5, { align: 'right' });

  doc.setTextColor(26, 16, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(params.title, 14, 31);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 70, 76);
  doc.text(params.subtitle, 14, 36.5);

  autoTable(doc, {
    startY: 41,
    head: [params.columns],
    body: params.rows.map((r) => r.map((c) => String(c))),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: MAROON_DARK, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: MAROON_TINT },
  });

  doc.save(params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`);
}

export function exportReportExcel(params: {
  sheetName: string;
  columns: string[];
  rows: (string | number)[][];
  filename: string;
  settings?: AcademySettings;
}): void {
  const brand = getBrandInfo(params.settings);
  const aoa = [
    [brand.name, brand.campus],
    [brand.address, brand.phones],
    [],
    params.columns,
    ...params.rows,
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, params.sheetName.slice(0, 31));
  XLSX.writeFile(
    wb,
    params.filename.endsWith('.xlsx') ? params.filename : `${params.filename}.xlsx`
  );
}
