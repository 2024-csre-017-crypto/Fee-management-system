import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import { exportReportExcel, exportReportPDF } from '../utils/exports';
import {
  computeDashboardMetrics,
  computeDefaulters,
  formatMonthLabel,
  formatPKR,
  formatSectionLabel,
} from '../utils/finance';

type ReportType =
  | 'daily'
  | 'monthly'
  | 'annual'
  | 'class-wise'
  | 'student-ledger'
  | 'outstanding'
  | 'defaulters'
  | 'discounts'
  | 'payment-history';

const REPORT_OPTIONS: { id: ReportType; label: string }[] = [
  { id: 'daily', label: 'Daily Collection Report' },
  { id: 'monthly', label: 'Monthly Collection Report' },
  { id: 'annual', label: 'Annual Collection Report' },
  { id: 'class-wise', label: 'Class-wise Collection Report' },
  { id: 'student-ledger', label: 'Student-wise Fee Ledger' },
  { id: 'outstanding', label: 'Outstanding Fee Report' },
  { id: 'defaulters', label: 'Defaulter Report' },
  { id: 'discounts', label: 'Discount Report' },
  { id: 'payment-history', label: 'Payment History Report' },
];

export function ReportsView() {
  const { classes, students, vouchers, payments, settings } = useAcademy();
  const today = new Date().toISOString().slice(0, 10);

  const [reportType, setReportType] = useState<ReportType>('monthly');
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(today.slice(0, 4));
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id ?? '');
  const resolvedStudentId = students.some((s) => s.id === selectedStudentId)
    ? selectedStudentId
    : students[0]?.id ?? '';

  const reportData = useMemo((): {
    title: string;
    subtitle: string;
    columns: string[];
    rows: (string | number)[][];
  } => {
    switch (reportType) {
      case 'daily': {
        const list = payments.filter((p) => p.paymentDate === selectedDate);
        const total = list.reduce((s, p) => s + p.amount, 0);
        return {
          title: `Daily Collection Report (${selectedDate})`,
          subtitle: `Transactions: ${list.length} · Total Collected: ${formatPKR(total)}`,
          columns: ['Receipt No', 'Student Name', 'Class', 'Fee Month', 'Method', 'Amount (PKR)'],
          rows: list.map((p) => [
            p.receiptNumber,
            p.studentName,
            p.className,
            formatMonthLabel(p.feeMonth),
            p.method,
            p.amount,
          ]),
        };
      }
      case 'monthly': {
        const list = payments.filter(
          (p) => p.feeMonth === selectedMonth || p.paymentDate.startsWith(selectedMonth)
        );
        const total = list.reduce((s, p) => s + p.amount, 0);
        return {
          title: `Monthly Collection Report (${formatMonthLabel(selectedMonth)})`,
          subtitle: `Receipts: ${list.length} · Total Collected: ${formatPKR(total)}`,
          columns: ['Date', 'Receipt No', 'Student', 'Class', 'Method', 'Amount (PKR)'],
          rows: list.map((p) => [
            p.paymentDate,
            p.receiptNumber,
            p.studentName,
            p.className,
            p.method,
            p.amount,
          ]),
        };
      }
      case 'annual': {
        const monthMap = new Map<string, { generated: number; collected: number; outstanding: number }>();
        for (const v of vouchers) {
          if (!v.feeMonth.startsWith(selectedYear)) continue;
          const cur = monthMap.get(v.feeMonth) ?? { generated: 0, collected: 0, outstanding: 0 };
          cur.generated += v.totalPayable;
          cur.collected += v.amountPaid;
          cur.outstanding += v.remainingBalance;
          monthMap.set(v.feeMonth, cur);
        }
        const entries = Array.from(monthMap.entries()).sort(([a], [b]) => b.localeCompare(a));
        const totalCol = entries.reduce((s, [, v]) => s + v.collected, 0);
        return {
          title: `Annual Collection Report (${selectedYear})`,
          subtitle: `Months: ${entries.length} · Annual Collected: ${formatPKR(totalCol)}`,
          columns: ['Fee Month', 'Total Generated (PKR)', 'Total Collected (PKR)', 'Outstanding (PKR)'],
          rows: entries.map(([m, vals]) => [
            formatMonthLabel(m),
            vals.generated,
            vals.collected,
            vals.outstanding,
          ]),
        };
      }
      case 'class-wise': {
        const metrics = computeDashboardMetrics(
          students,
          classes,
          vouchers,
          payments,
          selectedMonth,
          selectedDate
        );
        return {
          title: 'Class-wise Collection Report',
          subtitle: `All Issued Vouchers Grouped by Class`,
          columns: ['Class Name', 'Total Generated (PKR)', 'Collected (PKR)', 'Outstanding (PKR)'],
          rows: metrics.classWiseSeries.map((c) => [
            c.className,
            c.generated,
            c.collected,
            c.outstanding,
          ]),
        };
      }
      case 'student-ledger': {
        const st = students.find((s) => s.id === resolvedStudentId) ?? students[0];
        const stVouchers = st
          ? vouchers
              .filter((v) => v.studentId === st.id)
              .sort((a, b) => b.feeMonth.localeCompare(a.feeMonth))
          : [];
        const totalOut = stVouchers.reduce((s, v) => s + v.remainingBalance, 0);
        return {
          title: `Student-wise Fee Ledger${st ? ` · ${st.studentName}` : ''}`,
          subtitle: st
            ? `${st.className} (${formatSectionLabel(st.section, true)}) · Roll ${st.rollNumber} · Outstanding: ${formatPKR(totalOut)}`
            : 'No student selected',
          columns: ['Voucher No', 'Fee Month', 'Monthly', 'Other + Arrears + Fine', 'Discount', 'Payable', 'Paid', 'Balance', 'Status'],
          rows: stVouchers.map((v) => [
            v.voucherNumber,
            formatMonthLabel(v.feeMonth),
            v.monthlyFee,
            v.otherCharges + v.previousArrears + v.fine,
            v.discount,
            v.totalPayable,
            v.amountPaid,
            v.remainingBalance,
            v.status,
          ]),
        };
      }
      case 'outstanding': {
        const list = vouchers
          .filter((v) => v.remainingBalance > 0)
          .sort((a, b) => b.feeMonth.localeCompare(a.feeMonth) || a.studentName.localeCompare(b.studentName));
        const total = list.reduce((s, v) => s + v.remainingBalance, 0);
        return {
          title: 'Outstanding Fee Report (Month-Wise)',
          subtitle: `Pending Vouchers: ${list.length} · Total Outstanding: ${formatPKR(total)}`,
          columns: ['Fee Month', 'Voucher No', 'Student', 'Class & Section', 'Payable (PKR)', 'Paid (PKR)', 'Balance (PKR)'],
          rows: list.map((v) => [
            formatMonthLabel(v.feeMonth),
            v.voucherNumber,
            v.studentName,
            `${v.className} (${formatSectionLabel(v.section, true)})`,
            v.totalPayable,
            v.amountPaid,
            v.remainingBalance,
          ]),
        };
      }
      case 'defaulters': {
        const defs = computeDefaulters(students, vouchers, payments);
        const total = defs.reduce((s, d) => s + d.totalOutstandingAmount, 0);
        return {
          title: 'Defaulter Report',
          subtitle: `Defaulter Students: ${defs.length} · Total Overdue: ${formatPKR(total)}`,
          columns: ['Student Name', 'Father Name', 'Class & Section', 'Contact', 'Unpaid Months', 'Total Outstanding (PKR)'],
          rows: defs.map((d) => [
            d.studentName,
            d.fatherName,
            `${d.className} (${formatSectionLabel(d.section, true)})`,
            d.contactNumber,
            d.unpaidMonths.map(formatMonthLabel).join(', '),
            d.totalOutstandingAmount,
          ]),
        };
      }
      case 'discounts': {
        const list = vouchers
          .filter((v) => v.discount > 0)
          .sort((a, b) => b.feeMonth.localeCompare(a.feeMonth));
        const total = list.reduce((s, v) => s + v.discount, 0);
        return {
          title: 'Discount / Scholarship Report (Month-Wise)',
          subtitle: `Discounted Vouchers: ${list.length} · Total Discount Granted: ${formatPKR(total)}`,
          columns: ['Fee Month', 'Voucher No', 'Student', 'Class & Section', 'Gross Fee (PKR)', 'Discount (PKR)', 'Net Payable (PKR)'],
          rows: list.map((v) => [
            formatMonthLabel(v.feeMonth),
            v.voucherNumber,
            v.studentName,
            `${v.className} (${formatSectionLabel(v.section, true)})`,
            v.totalPayable + v.discount,
            v.discount,
            v.totalPayable,
          ]),
        };
      }
      case 'payment-history': {
        const sorted = [...payments].sort(
          (a, b) => b.feeMonth.localeCompare(a.feeMonth) || b.paymentDate.localeCompare(a.paymentDate)
        );
        const total = sorted.reduce((s, p) => s + p.amount, 0);
        return {
          title: 'Complete Payment History Report (Month-Wise)',
          subtitle: `Total Receipts: ${sorted.length} · Total Collected: ${formatPKR(total)}`,
          columns: ['Fee Month', 'Receipt No', 'Date', 'Student', 'Class', 'Method', 'Status', 'Amount (PKR)'],
          rows: sorted.map((p) => [
            formatMonthLabel(p.feeMonth),
            p.receiptNumber,
            p.paymentDate,
            p.studentName,
            p.className,
            p.method,
            p.status,
            p.amount,
          ]),
        };
      }
    }
  }, [classes, payments, reportType, resolvedStudentId, selectedDate, selectedMonth, selectedYear, students, vouchers]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#6D0F24]">Financial Reports & Exports</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Generate official campus reports and export directly to PDF or Excel (.xlsx)
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              exportReportPDF({
                ...reportData,
                filename: `Monarch_${reportType}_${today}.pdf`,
                settings,
              })
            }
            disabled={reportData.rows.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#6D0F24] text-white rounded-md hover:bg-[#861630] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportReportExcel({
                sheetName: reportType,
                columns: reportData.columns,
                rows: reportData.rows,
                filename: `Monarch_${reportType}_${today}.xlsx`,
                settings,
              })
            }
            disabled={reportData.rows.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white border border-rose-200 text-[#6D0F24] rounded-md hover:bg-[#FDF4F6] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Report Selector & Dynamic Parameter */}
      <div className="bg-white border border-rose-100 rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="rep-type" className="block text-xs font-medium text-slate-700 mb-1">
            Select Report Type
          </label>
          <select
            id="rep-type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            {REPORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {reportType === 'daily' && (
          <div>
            <label htmlFor="rep-date" className="block text-xs font-medium text-slate-700 mb-1">
              Collection Date
            </label>
            <input
              id="rep-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        )}

        {reportType === 'monthly' && (
          <div>
            <label htmlFor="rep-month" className="block text-xs font-medium text-slate-700 mb-1">
              Collection Month
            </label>
            <input
              id="rep-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        )}

        {reportType === 'annual' && (
          <div>
            <label htmlFor="rep-year" className="block text-xs font-medium text-slate-700 mb-1">
              Calendar Year
            </label>
            <input
              id="rep-year"
              type="number"
              min="2020"
              max="2099"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>
        )}

        {reportType === 'student-ledger' && (
          <div>
            <label htmlFor="rep-student" className="block text-xs font-medium text-slate-700 mb-1">
              Select Student
            </label>
            <select
              id="rep-student"
              value={resolvedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.studentName} · {st.className} (Roll {st.rollNumber})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Report Preview Table */}
      <div className="bg-white border border-rose-100 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-rose-100 bg-[#FDF4F6]">
          <h2 className="font-display text-base font-bold text-[#6D0F24]">{reportData.title}</h2>
          <p className="text-xs text-slate-600 mt-0.5">{reportData.subtitle}</p>
        </div>

        {reportData.rows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-rose-100 text-xs font-semibold text-[#6D0F24]">
                  {reportData.columns.map((col) => (
                    <th key={col} className="py-3 px-4 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-50 text-sm">
                {reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#FDF4F6]/60">
                    {row.map((cell, cIdx) => {
                      const isNumeric = typeof cell === 'number';
                      return (
                        <td
                          key={cIdx}
                          className={`py-2.5 px-4 whitespace-nowrap ${
                            isNumeric ? 'font-mono tabular-nums font-medium text-[#6D0F24]' : 'text-slate-700'
                          }`}
                        >
                          {isNumeric ? formatPKR(cell) : cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-sm text-slate-500">
            No records match the selected report parameters.
          </div>
        )}
      </div>
    </div>
  );
}
