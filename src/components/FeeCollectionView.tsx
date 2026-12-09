import React, { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Download, Printer, Search, X } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { FeePayment, FeeVoucher, PaymentMethod } from '../types/academy';
import { downloadReceiptPDF } from '../utils/exports';
import {
  ACADEMY_INFO,
  CAMPUS_SECTIONS,
  formatMonthLabel,
  formatPKR,
  formatSectionLabel,
  groupRecordsByMonth,
  normalizeSectionCode,
} from '../utils/finance';
import { MonarchCrest } from './MonarchCrest';

export function FeeCollectionView() {
  const { classes, vouchers, settings, collectPayment } = useAcademy();
  const academyName = settings.academyName || ACADEMY_INFO.name;
  const campusName = settings.campusName || ACADEMY_INFO.campus;
  const address = settings.address || ACADEMY_INFO.address;
  const phones = settings.phones || ACADEMY_INFO.phones;

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');

  const [selectedVoucher, setSelectedVoucher] = useState<FeeVoucher | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [receiptResult, setReceiptResult] = useState<{
    payment: FeePayment;
    voucher: FeeVoucher;
  } | null>(null);

  const availableMonths = useMemo(
    () =>
      Array.from(new Set(vouchers.filter((v) => v.remainingBalance > 0).map((v) => v.feeMonth))).sort(
        (a, b) => b.localeCompare(a)
      ),
    [vouchers]
  );

  const pendingVouchers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (v.remainingBalance <= 0) return false;
      if (classFilter !== 'all' && v.classId !== classFilter) return false;
      if (sectionFilter !== 'all' && normalizeSectionCode(v.section) !== sectionFilter) return false;
      if (monthFilter !== 'all' && v.feeMonth !== monthFilter) return false;
      if (!q) return true;
      return (
        v.studentName.toLowerCase().includes(q) ||
        v.voucherNumber.toLowerCase().includes(q) ||
        v.rollNumber.toLowerCase().includes(q)
      );
    });
  }, [classFilter, monthFilter, searchQuery, sectionFilter, vouchers]);

  const monthGroups = useMemo(
    () => groupRecordsByMonth(pendingVouchers, (v) => v.feeMonth),
    [pendingVouchers]
  );

  const openCollectModal = (v: FeeVoucher) => {
    setSelectedVoucher(v);
    setPayAmount(String(v.remainingBalance));
    setPayMethod('Cash');
    setReferenceNumber('');
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setRemarks('');
    setPayError(null);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVoucher) return;
    setPayError(null);
    setSubmitting(true);
    try {
      const result = await collectPayment({
        voucher: selectedVoucher,
        amount: Number(payAmount),
        method: payMethod,
        referenceNumber,
        paymentDate,
        remarks,
      });
      setSelectedVoucher(null);
      setReceiptResult({ payment: result.payment, voucher: result.updatedVoucher });
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Payment recording failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#6D0F24]">Fee Collection Counter</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Month-wise pending vouchers for full or partial fee collection via Cash, Bank Transfer, or Online Payment
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-rose-100 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <label htmlFor="collect-search" className="sr-only">
            Search pending vouchers
          </label>
          <input
            id="collect-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by voucher number, student name, or roll number..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-rose-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
          />
        </div>
        <select
          aria-label="Filter pending vouchers by month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-rose-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
        >
          <option value="all">All Fee Months</option>
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter pending vouchers by class"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-rose-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
        >
          <option value="all">All Classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter pending vouchers by section"
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-rose-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
        >
          <option value="all">All Sections (Girls & Boys)</option>
          {CAMPUS_SECTIONS.map((sec) => (
            <option key={sec.code} value={sec.code}>
              {sec.label}
            </option>
          ))}
        </select>
      </div>

      {/* Month-Wise Pending Vouchers */}
      {monthGroups.length > 0 ? (
        <div className="space-y-5">
          {monthGroups.map((group) => {
            const monthDue = group.items.reduce((s, v) => s + v.remainingBalance, 0);
            const monthPayable = group.items.reduce((s, v) => s + v.totalPayable, 0);
            return (
              <div key={group.month} className="bg-white border border-rose-100 rounded-lg overflow-hidden">
                <div className="px-4 py-3 bg-[#6D0F24] text-white flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-bold tracking-wide">
                      {group.label}
                    </h2>
                    <p className="text-[11px] text-rose-100">
                      {group.items.length} pending voucher(s)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span>
                      Billed: <strong className="font-mono">{formatPKR(monthPayable)}</strong>
                    </span>
                    <span className="text-[#FDE68A]">
                      Total Due: <strong className="font-mono">{formatPKR(monthDue)}</strong>
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FDF4F6] border-b border-rose-100 text-xs font-semibold text-[#6D0F24]">
                        <th className="py-2.5 px-4">Voucher No</th>
                        <th className="py-2.5 px-3">Student</th>
                        <th className="py-2.5 px-3">Class & Section</th>
                        <th className="py-2.5 px-3">Due Date</th>
                        <th className="py-2.5 px-3 text-right">Total Payable</th>
                        <th className="py-2.5 px-3 text-right">Paid</th>
                        <th className="py-2.5 px-3 text-right">Remaining Due</th>
                        <th className="py-2.5 px-4 text-right">Collect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rose-50 text-sm">
                      {group.items.map((v) => (
                        <tr key={v.id} className="hover:bg-[#FDF4F6]/60">
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-[#6D0F24] whitespace-nowrap">
                            {v.voucherNumber}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900">{v.studentName}</div>
                            <div className="text-xs text-slate-500">
                              {v.fatherName} · Roll {v.rollNumber}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                            {v.className} ·{' '}
                            <span className="text-xs font-medium text-[#6D0F24]">
                              {formatSectionLabel(v.section, true)}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                            {v.dueDate}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {formatPKR(v.totalPayable)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16A34A] whitespace-nowrap">
                            {formatPKR(v.amountPaid)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#9E1B32] whitespace-nowrap">
                            {formatPKR(v.remainingBalance)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              aria-label={`Collect Payment for ${v.studentName} (${v.voucherNumber})`}
                              onClick={() => openCollectModal(v)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#9E1B32] text-white text-xs font-semibold rounded-md hover:bg-[#7F1327] whitespace-nowrap cursor-pointer"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>Record Payment</span>
                            </button>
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
        <div className="bg-white border border-rose-100 rounded-lg p-12 text-center text-sm text-slate-500">
          All issued vouchers are settled or no pending vouchers match your filter.
        </div>
      )}

      {/* Record Payment Modal */}
      {selectedVoucher && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-lg w-full p-6">
            <div className="flex items-center justify-between border-b border-rose-100 pb-4 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#6D0F24]">
                  Record Fee Payment
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedVoucher.studentName} · {selectedVoucher.voucherNumber} ·{' '}
                  {formatMonthLabel(selectedVoucher.feeMonth)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close payment modal"
                onClick={() => setSelectedVoucher(null)}
                className="p-1.5 rounded hover:bg-[#FDF4F6] text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {payError && (
              <div role="alert" className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                {payError}
              </div>
            )}

            <div className="p-3.5 rounded-md bg-[#FDF4F6] border border-rose-100 mb-4 text-xs space-y-1">
              <div className="flex justify-between">
                <span>Total Voucher Payable:</span>
                <span className="font-mono font-semibold">{formatPKR(selectedVoucher.totalPayable)}</span>
              </div>
              <div className="flex justify-between">
                <span>Previously Paid:</span>
                <span className="font-mono text-[#16A34A]">{formatPKR(selectedVoucher.amountPaid)}</span>
              </div>
              <div className="flex justify-between font-bold text-[#9E1B32] border-t border-rose-200 pt-1">
                <span>Remaining Balance Due:</span>
                <span className="font-mono">{formatPKR(selectedVoucher.remainingBalance)}</span>
              </div>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-700 mb-1">
                    Amount Paying Now (PKR) *
                  </label>
                  <input
                    id="pay-amount"
                    type="number"
                    min="1"
                    max={selectedVoucher.remainingBalance}
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="pay-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Date *
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pay-method" className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Method *
                  </label>
                  <select
                    id="pay-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Online Payment">Online Payment</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pay-ref" className="block text-xs font-medium text-slate-700 mb-1">
                    Transaction / Cheque Reference
                  </label>
                  <input
                    id="pay-ref"
                    type="text"
                    placeholder="Optional for Cash"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pay-remarks" className="block text-xs font-medium text-slate-700 mb-1">
                  Remarks
                </label>
                <input
                  id="pay-remarks"
                  type="text"
                  placeholder="Optional cashier remarks"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="p-3 rounded bg-[#FDF4F6] border border-rose-100 text-xs flex justify-between items-center">
                <span>Balance After This Payment:</span>
                <strong className="font-mono text-[#6D0F24]">
                  {formatPKR(
                    Math.max(0, selectedVoucher.remainingBalance - Number(payAmount || 0))
                  )}
                </strong>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-rose-100">
                <button
                  type="button"
                  onClick={() => setSelectedVoucher(null)}
                  className="px-4 py-2 text-sm font-medium border border-rose-200 rounded-md hover:bg-[#FDF4F6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold bg-[#6D0F24] text-white rounded-md hover:bg-[#861630] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {submitting ? 'Recording...' : 'Confirm & Issue Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issued Receipt Modal */}
      {receiptResult && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="print-only-area bg-white rounded-lg border border-rose-200 max-w-md w-full p-6">
            <div className="no-print flex items-center justify-between border-b border-rose-100 pb-3 mb-4">
              <div className="flex items-center gap-2 text-[#16A34A]">
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-display font-bold text-base text-[#6D0F24]">
                  Payment Receipt Issued
                </span>
              </div>
              <button
                type="button"
                aria-label="Close receipt"
                onClick={() => setReceiptResult(null)}
                className="p-1 rounded hover:bg-[#FDF4F6] text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="border-2 border-[#6D0F24] rounded-sm overflow-hidden text-xs">
              <div className="bg-[#6D0F24] text-white p-3 border-b-2 border-[#F5C542] flex items-center gap-3">
                {settings.logoUrl ? (
                  <div className="w-11 h-11 rounded bg-white p-0.5 shrink-0 overflow-hidden flex items-center justify-center">
                    <img
                      src={settings.logoUrl}
                      alt={academyName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <MonarchCrest className="w-11 h-11 shrink-0" variant="white" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold text-sm tracking-wide">{academyName}</p>
                  <p className="text-[11px] font-semibold text-[#FDE68A]">{campusName}</p>
                  <p className="text-[10px] text-rose-100 leading-tight">{address}</p>
                  {phones && <p className="text-[10px] text-rose-100/90 mt-0.5">{phones}</p>}
                </div>
              </div>
              <div className="bg-[#9E1B32] text-white text-center py-1 font-bold tracking-wider">
                OFFICIAL FEE RECEIPT
              </div>
              <div className="p-4 space-y-2 bg-white">
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt No:</span>
                  <span className="font-mono font-bold text-[#6D0F24]">
                    {receiptResult.payment.receiptNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Voucher No:</span>
                  <span className="font-mono">{receiptResult.payment.voucherNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date:</span>
                  <span className="font-mono">{receiptResult.payment.paymentDate}</span>
                </div>
                <div className="flex justify-between border-t border-rose-100 pt-2">
                  <span className="text-slate-500">Student:</span>
                  <span className="font-semibold text-slate-900">{receiptResult.payment.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Class / Roll:</span>
                  <span>
                    {receiptResult.payment.className} · {receiptResult.payment.rollNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Method:</span>
                  <span>
                    {receiptResult.payment.method}
                    {receiptResult.payment.referenceNumber
                      ? ` (${receiptResult.payment.referenceNumber})`
                      : ''}
                  </span>
                </div>
                <div className="bg-[#FDF4F6] p-2.5 rounded border border-rose-200 mt-2 space-y-1">
                  <div className="flex justify-between font-bold text-[#16A34A]">
                    <span>Amount Paid:</span>
                    <span className="font-mono">{formatPKR(receiptResult.payment.amount)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-[#9E1B32]">
                    <span>Remaining Voucher Balance:</span>
                    <span className="font-mono">
                      {formatPKR(receiptResult.voucher.remainingBalance)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2.5 mt-4">
              <button
                type="button"
                onClick={() => downloadReceiptPDF(receiptResult.payment, receiptResult.voucher, settings)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#6D0F24] text-white rounded-md hover:bg-[#861630] whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#9E1B32] text-white rounded-md hover:bg-[#7F1327] whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
