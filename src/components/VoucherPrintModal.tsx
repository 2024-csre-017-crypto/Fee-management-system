import React from 'react';
import { Download, Printer, X } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { FeeVoucher } from '../types/academy';
import { downloadVoucherPDF } from '../utils/exports';
import { ACADEMY_INFO, formatMonthLabel, formatPKR, formatSectionLabel } from '../utils/finance';
import { MonarchCrest } from './MonarchCrest';

const COPY_LABELS = ['1. Student Copy', '2. Office Copy', '3. Bank / Payment Copy'];

export function VoucherPrintModal({
  voucher,
  onClose,
}: {
  voucher: FeeVoucher;
  onClose: () => void;
}) {
  const { settings } = useAcademy();
  const academyName = settings.academyName || ACADEMY_INFO.name;
  const campusName = settings.campusName || ACADEMY_INFO.campus;
  const address = settings.address || ACADEMY_INFO.address;
  const phones = settings.phones || ACADEMY_INFO.phones;
  const sectionText = formatSectionLabel(voucher.section, true);

  return (
    <div className="print-modal-backdrop fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Printable Fee Voucher ${voucher.voucherNumber}`}
        className="print-only-area bg-white rounded-lg border border-rose-200 max-w-6xl w-full p-5 print:p-0 my-6 print:my-0"
      >
        <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-rose-100 pb-4 mb-5">
          <div>
            <h2 className="font-display text-lg font-bold text-[#6D0F24]">
              A4 3-Copy Printable Fee Voucher · {voucher.voucherNumber}
            </h2>
            <p className="text-xs text-slate-600">
              {voucher.studentName} · {voucher.className} ({sectionText}) ·{' '}
              {formatMonthLabel(voucher.feeMonth)} · Sized for 1 A4 Landscape Sheet
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => downloadVoucherPDF(voucher, settings)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#6D0F24] text-white rounded-md hover:bg-[#861630] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download A4 PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-[#6D0F24] text-[#6D0F24] rounded-md hover:bg-rose-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print A4 Sheet</span>
            </button>
            <button
              type="button"
              aria-label="Close voucher preview"
              onClick={onClose}
              className="p-2 rounded-md border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3-Column A4 Landscape Maroon & White Printable Slip */}
        <div className="voucher-sheet-grid grid grid-cols-1 lg:grid-cols-3 gap-4 print:grid-cols-3 print:gap-2">
          {COPY_LABELS.map((copyLabel) => (
            <div
              key={copyLabel}
              className="voucher-copy-card border-2 border-[#6D0F24] rounded-sm bg-white flex flex-col justify-between text-xs print:text-[10px] leading-snug"
            >
              <div>
                {/* Maroon Academy Header */}
                <div className="bg-[#6D0F24] text-white px-3 py-2 print:py-1.5 text-center border-b-2 border-[#F5C542]">
                  <div className="flex items-center justify-center gap-2 mb-0.5">
                    <div className="w-8 h-8 print:w-7 print:h-7 rounded bg-white p-0.5 shrink-0 overflow-hidden flex items-center justify-center">
                      {settings.logoUrl ? (
                        <img
                          src={settings.logoUrl}
                          alt={academyName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <MonarchCrest className="w-full h-full" variant="maroon" />
                      )}
                    </div>
                    <div className="text-left">
                      <span className="block font-display font-bold text-sm print:text-xs tracking-wide leading-tight">
                        {academyName}
                      </span>
                      <span className="block text-[10px] print:text-[9px] font-semibold tracking-wide text-[#FDE68A]">
                        {campusName}
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] print:text-[8.5px] text-rose-100 mt-0.5 leading-tight">{address}</p>
                  {phones && <p className="text-[10px] print:text-[8.5px] font-mono text-white/95">Ph: {phones}</p>}
                </div>

                {/* Ruby Maroon Copy Banner */}
                <div className="bg-[#9E1B32] text-white text-center py-1 font-bold text-[11px] print:text-[9.5px] tracking-wide uppercase">
                  {copyLabel}
                </div>

                {/* Student & Voucher Meta */}
                <div className="p-2.5 print:p-2 space-y-1 border-b border-rose-100">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Voucher No:</span>
                    <span className="font-mono font-bold text-[#6D0F24]">{voucher.voucherNumber}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Fee Month:</span>
                    <span className="font-semibold text-slate-900">
                      {formatMonthLabel(voucher.feeMonth)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Issue / Due:</span>
                    <span className="font-mono text-slate-700">
                      {voucher.issueDate} / <strong className="text-[#9E1B32]">{voucher.dueDate}</strong>
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 pt-1 border-t border-rose-50">
                    <span className="text-slate-500">Student Name:</span>
                    <span className="font-semibold text-slate-900 text-right">{voucher.studentName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Father Name:</span>
                    <span className="text-slate-800 text-right">{voucher.fatherName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Roll / Adm No:</span>
                    <span className="font-mono text-slate-800">
                      {voucher.rollNumber} / {voucher.admissionNumber}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Class & Section:</span>
                    <span className="text-slate-800 font-medium">
                      {voucher.className} · {sectionText}
                    </span>
                  </div>
                </div>

                {/* Fee Breakdown */}
                <div className="p-2.5 print:p-2 space-y-1">
                  <div className="flex justify-between font-semibold text-[#6D0F24] bg-[#FDF4F6] px-2 py-1 rounded-sm border border-rose-100">
                    <span>Fee Particulars</span>
                    <span>Amount (PKR)</span>
                  </div>
                  <div className="flex justify-between px-1">
                    <span className="text-slate-600">Monthly Fee</span>
                    <span className="font-mono tabular-nums">{formatPKR(voucher.monthlyFee)}</span>
                  </div>
                  <div className="flex justify-between px-1">
                    <span className="text-slate-600">Other Charges</span>
                    <span className="font-mono tabular-nums">{formatPKR(voucher.otherCharges)}</span>
                  </div>
                  <div className="flex justify-between px-1">
                    <span className="text-slate-600">Previous Arrears</span>
                    <span className="font-mono tabular-nums">{formatPKR(voucher.previousArrears)}</span>
                  </div>
                  <div className="flex justify-between px-1">
                    <span className="text-slate-600">Fine</span>
                    <span className="font-mono tabular-nums">{formatPKR(voucher.fine)}</span>
                  </div>
                  <div className="flex justify-between px-1">
                    <span className="text-slate-600">Discount (-)</span>
                    <span className="font-mono tabular-nums text-[#16A34A]">
                      {voucher.discount > 0 ? `-${formatPKR(voucher.discount)}` : formatPKR(0)}
                    </span>
                  </div>

                  <div className="mt-1.5 pt-1.5 border border-[#6D0F24]/25 bg-[#FDF4F6] p-2 rounded-sm space-y-0.5">
                    <div className="flex justify-between font-bold text-[#6D0F24]">
                      <span>Total Payable</span>
                      <span className="font-mono tabular-nums">{formatPKR(voucher.totalPayable)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-[#16A34A]">
                      <span>Amount Received</span>
                      <span className="font-mono tabular-nums">{formatPKR(voucher.amountPaid)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-[#9E1B32] border-t border-rose-200 pt-0.5">
                      <span>Remaining Balance</span>
                      <span className="font-mono tabular-nums">{formatPKR(voucher.remainingBalance)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-2.5 pb-2.5 pt-3 print:pt-2 flex items-end justify-between text-[10px] print:text-[8.5px] text-slate-600">
                <div className="border-t border-[#6D0F24]/40 pt-1 w-24 text-center">Accounts Officer</div>
                <div className="border-t border-[#6D0F24]/40 pt-1 w-24 text-center">Bank / Stamp</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
