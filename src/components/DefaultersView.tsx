import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Phone } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import { exportReportExcel, exportReportPDF } from '../utils/exports';
import {
  CAMPUS_SECTIONS,
  computeDefaulters,
  formatMonthLabel,
  formatPKR,
  formatSectionLabel,
  normalizeSectionCode,
} from '../utils/finance';

export function DefaultersView({ onGoToCollection }: { onGoToCollection: () => void }) {
  const { classes, students, vouchers, payments, settings } = useAcademy();

  const [classFilter, setClassFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [minOutstanding, setMinOutstanding] = useState('0');

  const availableMonths = useMemo(
    () => Array.from(new Set(vouchers.map((v) => v.feeMonth))).sort((a, b) => b.localeCompare(a)),
    [vouchers]
  );

  const defaulters = useMemo(() => {
    const base = computeDefaulters(students, vouchers, payments, {
      classId: classFilter,
      month: monthFilter === 'all' ? undefined : monthFilter,
      minOutstanding: Number(minOutstanding || 0),
    });
    if (sectionFilter === 'all') return base;
    return base.filter((d) => normalizeSectionCode(d.section) === sectionFilter);
  }, [classFilter, minOutstanding, monthFilter, payments, sectionFilter, students, vouchers]);

  const totalOutstanding = useMemo(
    () => defaulters.reduce((sum, d) => sum + d.totalOutstandingAmount, 0),
    [defaulters]
  );

  const handleExportPDF = () => {
    exportReportPDF({
      title: 'Defaulter Students Report',
      subtitle: `Total Defaulters: ${defaulters.length} · Total Outstanding: ${formatPKR(totalOutstanding)}`,
      columns: ['Student Name', 'Father Name', 'Class & Section', 'Contact', 'Unpaid Months', 'Outstanding (PKR)', 'Last Payment'],
      rows: defaulters.map((d) => [
        d.studentName,
        d.fatherName,
        `${d.className} (${formatSectionLabel(d.section, true)})`,
        d.contactNumber,
        d.unpaidMonths.map(formatMonthLabel).join(', '),
        d.totalOutstandingAmount,
        d.lastPaymentDate || 'Never',
      ]),
      filename: `Monarch_Defaulters_${new Date().toISOString().slice(0, 10)}.pdf`,
      settings,
    });
  };

  const handleExportExcel = () => {
    exportReportExcel({
      sheetName: 'Defaulters',
      columns: ['Student Name', 'Father Name', 'Roll No', 'Class & Section', 'Contact', 'Unpaid Months', 'Outstanding (PKR)', 'Last Payment'],
      rows: defaulters.map((d) => [
        d.studentName,
        d.fatherName,
        d.rollNumber,
        `${d.className} (${formatSectionLabel(d.section, true)})`,
        d.contactNumber,
        d.unpaidMonths.join(', '),
        d.totalOutstandingAmount,
        d.lastPaymentDate || 'Never',
      ]),
      filename: `Monarch_Defaulters_${new Date().toISOString().slice(0, 10)}.xlsx`,
      settings,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#6D0F24]">Defaulter Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {defaulters.length} student(s) with overdue balances totaling{' '}
            <strong className="text-[#9E1B32] font-mono">{formatPKR(totalOutstanding)}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={defaulters.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#6D0F24] text-white rounded-md hover:bg-[#861630] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={defaulters.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-rose-200 text-[#6D0F24] rounded-md hover:bg-[#FDF4F6] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-rose-100 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label htmlFor="def-class" className="block text-xs font-medium text-slate-700 mb-1">
            Filter by Class
          </label>
          <select
            id="def-class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="def-section" className="block text-xs font-medium text-slate-700 mb-1">
            Filter by Section
          </label>
          <select
            id="def-section"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="all">All Sections (Girls & Boys)</option>
            {CAMPUS_SECTIONS.map((sec) => (
              <option key={sec.code} value={sec.code}>
                {sec.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="def-month" className="block text-xs font-medium text-slate-700 mb-1">
            Filter by Fee Month
          </label>
          <select
            id="def-month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="all">All Unpaid Months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="def-min" className="block text-xs font-medium text-slate-700 mb-1">
            Minimum Outstanding (PKR)
          </label>
          <input
            id="def-min"
            type="number"
            min="0"
            value={minOutstanding}
            onChange={(e) => setMinOutstanding(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
          />
        </div>
      </div>

      {/* Defaulters Table */}
      <div className="bg-white border border-rose-100 rounded-lg overflow-hidden">
        {defaulters.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FDF4F6] border-b border-rose-100 text-xs font-semibold text-[#6D0F24]">
                  <th className="py-3 px-4">Student & Father Name</th>
                  <th className="py-3 px-3">Class & Section</th>
                  <th className="py-3 px-3">Contact Number</th>
                  <th className="py-3 px-3">Unpaid Months</th>
                  <th className="py-3 px-3">Last Payment Date</th>
                  <th className="py-3 px-3 text-right">Total Outstanding</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-50 text-sm">
                {defaulters.map((d) => (
                  <tr key={d.studentId} className="hover:bg-[#FDF4F6]/60">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{d.studentName}</div>
                      <div className="text-xs text-slate-500">
                        S/D of {d.fatherName} · Roll {d.rollNumber}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {d.className} ·{' '}
                      <span className="text-xs font-medium text-[#6D0F24]">
                        {formatSectionLabel(d.section, true)}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {d.contactNumber}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">
                      <span className="font-semibold text-[#9E1B32]">
                        {d.unpaidMonths.length} mo
                      </span>{' '}
                      · {d.unpaidMonths.map(formatMonthLabel).join(', ')}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {d.lastPaymentDate || 'No payment recorded'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#9E1B32] whitespace-nowrap">
                      {formatPKR(d.totalOutstandingAmount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={onGoToCollection}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#6D0F24] text-white rounded hover:bg-[#861630] whitespace-nowrap cursor-pointer"
                      >
                        Collect Fee
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-sm text-slate-500">
            No defaulter students match your current filter.
          </div>
        )}
      </div>
    </div>
  );
}
