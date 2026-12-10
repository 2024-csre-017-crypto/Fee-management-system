import React, { useMemo, useState } from 'react';
import { Calendar, Edit2, FilePlus2, Printer, Search, Trash2, X } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { FeeVoucher, VoucherStatus } from '../types/academy';
import {
  calculateVoucherTotals,
  formatMonthLabel,
  formatPKR,
  formatSectionLabel,
  groupRecordsByMonth,
  normalizeSectionCode,
} from '../utils/finance';
import { VoucherPrintModal } from './VoucherPrintModal';

export function VouchersView() {
  const {
    classes,
    students,
    vouchers,
    settings,
    generateVouchersForStudents,
    adjustVoucher,
    removeVoucher,
  } = useAcademy();

  const today = new Date().toISOString().slice(0, 10);
  const defaultMonth = today.slice(0, 7);

  const [genScope, setGenScope] = useState<'class' | 'section' | 'individual'>('class');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id ?? '');
  const [selectedSection, setSelectedSection] = useState<'A' | 'B'>('A');
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id ?? '');
  const [feeMonth, setFeeMonth] = useState(defaultMonth);
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(
    `${defaultMonth}-${String(settings.defaultDueDay || 10).padStart(2, '0')}`
  );
  const [includeOtherCharges, setIncludeOtherCharges] = useState(true);
  const [includeArrears, setIncludeArrears] = useState(true);
  const [customFine, setCustomFine] = useState('0');
  const [useCustomDiscount, setUseCustomDiscount] = useState(false);
  const [customDiscount, setCustomDiscount] = useState('0');
  const [notes, setNotes] = useState('');

  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filter existing vouchers
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState<'all' | 'A' | 'B'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VoucherStatus>('all');
  const [printVoucher, setPrintVoucher] = useState<FeeVoucher | null>(null);

  // Adjustment & Delete modals
  const [adjustTarget, setAdjustTarget] = useState<FeeVoucher | null>(null);
  const [adjFine, setAdjFine] = useState('0');
  const [adjDiscount, setAdjDiscount] = useState('0');
  const [adjNotes, setAdjNotes] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<FeeVoucher | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activeStudents = useMemo(() => students.filter((s) => s.status === 'Active'), [students]);
  const resolvedClassId = classes.some((c) => c.id === selectedClassId)
    ? selectedClassId
    : classes[0]?.id ?? '';
  const resolvedStudentId = activeStudents.some((s) => s.id === selectedStudentId)
    ? selectedStudentId
    : activeStudents[0]?.id ?? '';

  const targetStudents = useMemo(() => {
    if (genScope === 'class') {
      return activeStudents.filter((s) => s.classId === resolvedClassId);
    }
    if (genScope === 'section') {
      return activeStudents.filter(
        (s) => s.classId === resolvedClassId && normalizeSectionCode(s.section) === selectedSection
      );
    }
    return activeStudents.filter((s) => s.id === resolvedStudentId);
  }, [activeStudents, genScope, resolvedClassId, resolvedStudentId, selectedSection]);

  const availableMonths = useMemo(
    () => Array.from(new Set(vouchers.map((v) => v.feeMonth))).sort((a, b) => b.localeCompare(a)),
    [vouchers]
  );

  const filteredVouchers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (monthFilter !== 'all' && v.feeMonth !== monthFilter) return false;
      if (sectionFilter !== 'all' && normalizeSectionCode(v.section) !== sectionFilter) return false;
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.studentName.toLowerCase().includes(q) ||
        v.voucherNumber.toLowerCase().includes(q) ||
        v.rollNumber.toLowerCase().includes(q)
      );
    });
  }, [monthFilter, searchQuery, sectionFilter, statusFilter, vouchers]);

  const monthGroups = useMemo(
    () => groupRecordsByMonth(filteredVouchers, (v) => v.feeMonth),
    [filteredVouchers]
  );

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (targetStudents.length === 0) {
      setFeedback({
        type: 'err',
        text: 'No active students found for the selected class, section, or student.',
      });
      return;
    }

    setGenerating(true);
    try {
      const res = await generateVouchersForStudents({
        targetStudents,
        feeMonth,
        issueDate,
        dueDate,
        includeClassOtherCharges: includeOtherCharges,
        includeArrears,
        customFine: Number.isFinite(Number(customFine)) ? Math.max(0, Number(customFine)) : 0,
        customDiscount: useCustomDiscount
          ? Number.isFinite(Number(customDiscount))
            ? Math.max(0, Number(customDiscount))
            : 0
          : null,
        notes,
      });

      if (res.createdCount === 0) {
        setFeedback({
          type: 'err',
          text: `Duplicate monthly voucher prevented: ${res.skippedCount} voucher(s) for ${formatMonthLabel(feeMonth)} already exist.`,
        });
      } else {
        setFeedback({
          type: 'ok',
          text: `Generated ${res.createdCount} voucher(s) for ${formatMonthLabel(feeMonth)}${
            res.skippedCount > 0 ? ` (${res.skippedCount} existing duplicate skipped)` : ''
          }.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to generate fee vouchers.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const openAdjust = (v: FeeVoucher) => {
    setAdjustTarget(v);
    setAdjFine(String(v.fine));
    setAdjDiscount(String(v.discount));
    setAdjNotes(v.notes);
  };

  const handleSaveAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    try {
      await adjustVoucher(adjustTarget, {
        fine: Math.max(0, Number(adjFine || 0)),
        discount: Math.max(0, Number(adjDiscount || 0)),
        notes: adjNotes,
      });
      setAdjustTarget(null);
      setFeedback({ type: 'ok', text: `Updated adjustments for voucher ${adjustTarget.voucherNumber}.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update voucher.',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      const voucherNo = deleteTarget.voucherNumber;
      await removeVoucher(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback({
        type: 'ok',
        text: `Fee voucher ${voucherNo} has been deleted.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete fee voucher.',
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const previewAdjMath = adjustTarget
    ? calculateVoucherTotals({
        monthlyFee: adjustTarget.monthlyFee,
        admissionFee: adjustTarget.admissionFee,
        registrationFee: adjustTarget.registrationFee,
        examFee: adjustTarget.examFee,
        computerFee: adjustTarget.computerFee,
        miscCharges: adjustTarget.miscCharges,
        previousArrears: adjustTarget.previousArrears,
        fine: Number(adjFine || 0),
        discount: Number(adjDiscount || 0),
        amountPaid: adjustTarget.amountPaid,
      })
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#6D0F24]">Fee Vouchers (Month-Wise)</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Issue monthly vouchers by class, section (Girls/Boys), or individual student with automatic arrears & duplicate protection
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`p-3.5 rounded-md border text-sm ${
            feedback.type === 'err'
              ? 'bg-red-50 border-red-200 text-[#991B1B]'
              : 'bg-emerald-50 border-emerald-200 text-[#166534]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-rose-100 rounded-lg p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rose-100 pb-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FDF4F6] border border-rose-100 rounded-md">
            <button
              type="button"
              onClick={() => setGenScope('class')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                genScope === 'class' ? 'bg-white text-[#6D0F24] shadow-sm' : 'text-slate-600'
              }`}
            >
              Entire Class
            </button>
            <button
              type="button"
              onClick={() => setGenScope('section')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                genScope === 'section' ? 'bg-white text-[#6D0F24] shadow-sm' : 'text-slate-600'
              }`}
            >
              Class & Section (Girls / Boys)
            </button>
            <button
              type="button"
              onClick={() => setGenScope('individual')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                genScope === 'individual' ? 'bg-white text-[#6D0F24] shadow-sm' : 'text-slate-600'
              }`}
            >
              Individual Student
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Target Active Students: <strong className="text-[#6D0F24]">{targetStudents.length}</strong>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {genScope === 'individual' ? (
            <div>
              <label htmlFor="v-student" className="block text-xs font-medium text-slate-700 mb-1">
                Select Student *
              </label>
              <select
                id="v-student"
                value={resolvedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {activeStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.studentName} · {st.className} ({formatSectionLabel(st.section, true)})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="v-class" className="block text-xs font-medium text-slate-700 mb-1">
                  Target Class *
                </label>
                <select
                  id="v-class"
                  value={resolvedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} ({formatPKR(cls.monthlyTuitionFee)}/mo)
                    </option>
                  ))}
                </select>
              </div>
              {genScope === 'section' && (
                <div>
                  <label htmlFor="v-section" className="block text-xs font-medium text-slate-700 mb-1">
                    Target Section *
                  </label>
                  <select
                    id="v-section"
                    value={selectedSection}
                    onChange={(e) => setSelectedSection(e.target.value as 'A' | 'B')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="A">Section A (Girls)</option>
                    <option value="B">Section B (Boys)</option>
                  </select>
                </div>
              )}
            </>
          )}

          <div>
            <label htmlFor="v-month" className="block text-xs font-medium text-slate-700 mb-1">
              Fee Month *
            </label>
            <input
              id="v-month"
              type="month"
              required
              value={feeMonth}
              onChange={(e) => {
                const m = e.target.value;
                setFeeMonth(m);
                if (m) {
                  setDueDate(`${m}-${String(settings.defaultDueDay || 10).padStart(2, '0')}`);
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label htmlFor="v-issue" className="block text-xs font-medium text-slate-700 mb-1">
              Issue Date *
            </label>
            <input
              id="v-issue"
              type="date"
              required
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label htmlFor="v-due" className="block text-xs font-medium text-slate-700 mb-1">
              Due Date *
            </label>
            <input
              id="v-due"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label htmlFor="v-fine" className="block text-xs font-medium text-slate-700 mb-1">
              Late Fine (PKR)
            </label>
            <input
              id="v-fine"
              type="number"
              min="0"
              value={customFine}
              onChange={(e) => setCustomFine(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="v-discount" className="text-xs font-medium text-slate-700">
                Discount Override (PKR)
              </label>
              <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCustomDiscount}
                  onChange={(e) => setUseCustomDiscount(e.target.checked)}
                />
                <span>Override</span>
              </label>
            </div>
            <input
              id="v-discount"
              type="number"
              min="0"
              disabled={!useCustomDiscount}
              value={customDiscount}
              onChange={(e) => setCustomDiscount(e.target.value)}
              placeholder="Uses student default"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-100"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeOtherCharges}
                onChange={(e) => setIncludeOtherCharges(e.target.checked)}
              />
              <span>Include Class Exam / Computer / Misc Charges</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeArrears}
                onChange={(e) => setIncludeArrears(e.target.checked)}
              />
              <span>Auto-add Previous Unpaid Arrears</span>
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={generating || targetStudents.length === 0}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#6D0F24] text-white text-sm font-semibold rounded-md hover:bg-[#861630] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>{generating ? 'Generating...' : 'Generate Vouchers'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Month-Wise Issued Vouchers */}
      <div className="bg-white border border-rose-100 rounded-lg p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[#6D0F24]">
            Issued Fee Vouchers by Month ({filteredVouchers.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <label htmlFor="voucher-search" className="sr-only">
                Search vouchers
              </label>
              <input
                id="voucher-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student or voucher no..."
                className="pl-9 pr-3 py-1.5 text-sm border border-rose-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
              />
            </div>
            <select
              aria-label="Filter vouchers by month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-3 py-1.5 text-sm border border-rose-200 rounded-md bg-white"
            >
              <option value="all">All Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter vouchers by section"
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value as 'all' | 'A' | 'B')}
              className="px-3 py-1.5 text-sm border border-rose-200 rounded-md bg-white"
            >
              <option value="all">All Sections</option>
              <option value="A">Section A (Girls)</option>
              <option value="B">Section B (Boys)</option>
            </select>
            <select
              aria-label="Filter vouchers by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | VoucherStatus)}
              className="px-3 py-1.5 text-sm border border-rose-200 rounded-md bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Partial">Partial</option>
              <option value="Paid">Paid</option>
            </select>
          </div>
        </div>

        {monthGroups.length > 0 ? (
          <div className="space-y-6">
            {monthGroups.map((group) => {
              const groupPayable = group.items.reduce((s, v) => s + v.totalPayable, 0);
              const groupPaid = group.items.reduce((s, v) => s + v.amountPaid, 0);
              const groupBalance = group.items.reduce((s, v) => s + v.remainingBalance, 0);
              return (
                <div key={group.month} className="border border-rose-100 rounded-lg overflow-hidden">
                  <div className="bg-[#FDF4F6] border-b border-rose-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#6D0F24]" />
                      <h3 className="font-display text-sm font-bold text-[#6D0F24]">
                        {group.label}
                      </h3>
                      <span className="text-xs text-slate-600">
                        · {group.items.length} voucher{group.items.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                      <span className="text-slate-600">
                        Payable: <strong className="text-[#6D0F24]">{formatPKR(groupPayable)}</strong>
                      </span>
                      <span className="text-slate-600">
                        Collected: <strong className="text-[#16A34A]">{formatPKR(groupPaid)}</strong>
                      </span>
                      <span className="text-slate-600">
                        Balance: <strong className="text-[#9E1B32]">{formatPKR(groupBalance)}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-white border-b border-rose-100 text-xs font-semibold text-slate-600">
                          <th className="py-2.5 px-3">Voucher No</th>
                          <th className="py-2.5 px-3">Student</th>
                          <th className="py-2.5 px-3">Class & Section</th>
                          <th className="py-2.5 px-3 text-right">Total Payable</th>
                          <th className="py-2.5 px-3 text-right">Paid</th>
                          <th className="py-2.5 px-3 text-right">Balance</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-50 text-sm">
                        {group.items.map((v) => (
                          <tr key={v.id} className="hover:bg-[#FDF4F6]/60">
                            <td className="py-2.5 px-3 font-mono text-xs font-semibold text-[#6D0F24] whitespace-nowrap">
                              {v.voucherNumber}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-medium text-slate-900">{v.studentName}</div>
                              <div className="text-xs text-slate-500">Roll {v.rollNumber}</div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                              <div>{v.className}</div>
                              <div className="text-xs text-slate-500">{formatSectionLabel(v.section, true)}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatPKR(v.totalPayable)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#16A34A] whitespace-nowrap">
                              {formatPKR(v.amountPaid)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#9E1B32] whitespace-nowrap">
                              {formatPKR(v.remainingBalance)}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold ${
                                  v.status === 'Paid'
                                    ? 'text-[#16A34A]'
                                    : v.status === 'Partial'
                                    ? 'text-[#D97706]'
                                    : 'text-[#9E1B32]'
                                }`}
                              >
                                {v.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Print Voucher ${v.voucherNumber}`}
                                  onClick={() => setPrintVoucher(v)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#6D0F24] border border-rose-200 rounded hover:bg-[#FDF4F6] whitespace-nowrap cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>A4 3-Copy</span>
                                </button>
                                {v.status !== 'Paid' && (
                                  <button
                                    type="button"
                                    aria-label={`Adjust Voucher ${v.voucherNumber}`}
                                    onClick={() => openAdjust(v)}
                                    className="p-1.5 text-slate-600 hover:text-[#6D0F24] hover:bg-[#FDF4F6] rounded cursor-pointer"
                                    title="Adjust Fine / Discount"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label={`Delete Voucher ${v.voucherNumber}`}
                                  onClick={() => setDeleteTarget(v)}
                                  className="p-1.5 text-slate-600 hover:text-[#9E1B32] hover:bg-rose-50 rounded cursor-pointer"
                                  title="Delete Voucher"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-slate-500">No vouchers found.</p>
        )}
      </div>

      {printVoucher && (
        <VoucherPrintModal voucher={printVoucher} onClose={() => setPrintVoucher(null)} />
      )}

      {/* Delete Voucher Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-md w-full p-6">
            <h2 className="font-display text-lg font-bold text-[#6D0F24] mb-2">
              Delete Fee Voucher
            </h2>
            <p className="text-sm text-slate-600 mb-5">
              Are you sure you want to delete voucher <strong className="font-mono">{deleteTarget.voucherNumber}</strong>{' '}
              for <strong>{deleteTarget.studentName}</strong> ({formatMonthLabel(deleteTarget.feeMonth)})?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm border border-rose-200 rounded-md text-slate-700 hover:bg-[#FDF4F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-sm font-semibold bg-[#9E1B32] text-white rounded-md hover:bg-[#7F1327] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Voucher'}
              </button>
            </div>
          </div>
        </div>
      )}

      {adjustTarget && previewAdjMath && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-rose-100 pb-3 mb-4">
              <h2 className="font-display text-base font-bold text-[#6D0F24]">
                Adjust Fine / Discount · {adjustTarget.voucherNumber}
              </h2>
              <button
                type="button"
                aria-label="Close adjustment modal"
                onClick={() => setAdjustTarget(null)}
                className="p-1 rounded hover:bg-[#FDF4F6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAdjust} className="space-y-4">
              <div>
                <label htmlFor="adj-fine" className="block text-xs font-medium text-slate-700 mb-1">
                  Fine (PKR)
                </label>
                <input
                  id="adj-fine"
                  type="number"
                  min="0"
                  value={adjFine}
                  onChange={(e) => setAdjFine(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-rose-200 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="adj-disc" className="block text-xs font-medium text-slate-700 mb-1">
                  Discount / Scholarship (PKR)
                </label>
                <input
                  id="adj-disc"
                  type="number"
                  min="0"
                  value={adjDiscount}
                  onChange={(e) => setAdjDiscount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-rose-200 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="adj-notes" className="block text-xs font-medium text-slate-700 mb-1">
                  Adjustment Note
                </label>
                <input
                  id="adj-notes"
                  type="text"
                  value={adjNotes}
                  onChange={(e) => setAdjNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-rose-200 rounded-md"
                />
              </div>

              <div className="p-3 bg-[#FDF4F6] border border-rose-100 rounded-md text-xs space-y-1">
                <div className="flex justify-between">
                  <span>Recalculated Total Payable:</span>
                  <strong className="font-mono">{formatPKR(previewAdjMath.totalPayable)}</strong>
                </div>
                <div className="flex justify-between text-[#9E1B32]">
                  <span>Recalculated Remaining:</span>
                  <strong className="font-mono">{formatPKR(previewAdjMath.remainingBalance)}</strong>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="px-4 py-2 text-sm border border-rose-200 rounded-md hover:bg-[#FDF4F6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold bg-[#6D0F24] text-white rounded-md hover:bg-[#861630] whitespace-nowrap cursor-pointer"
                >
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
