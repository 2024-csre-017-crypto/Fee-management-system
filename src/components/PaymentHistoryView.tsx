import React, { useMemo, useState } from 'react';
import { Download, Edit2, Search, ShieldAlert, Trash2, X } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { FeePayment, PaymentAuditLog, PaymentMethod } from '../types/academy';
import { downloadReceiptPDF } from '../utils/exports';
import { formatMonthLabel, formatPKR, groupRecordsByMonth } from '../utils/finance';

export function PaymentHistoryView() {
  const {
    staffProfile,
    payments,
    vouchers,
    auditLogs,
    settings,
    correctPayment,
    removePayment,
    removeAuditLog,
  } = useAcademy();
  const isAdmin = staffProfile?.role === 'Administrator';

  const [tab, setTab] = useState<'payments' | 'audit'>('payments');
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [monthFilter, setMonthFilter] = useState('all');

  const [correctTarget, setCorrectTarget] = useState<FeePayment | null>(null);
  const [newAmount, setNewAmount] = useState('');
  const [newMethod, setNewMethod] = useState<PaymentMethod>('Cash');
  const [newReference, setNewReference] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<FeePayment | null>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const [deleteAuditTarget, setDeleteAuditTarget] = useState<PaymentAuditLog | null>(null);
  const [deletingAudit, setDeletingAudit] = useState(false);

  const availableMonths = useMemo(
    () => Array.from(new Set(payments.map((p) => p.feeMonth))).sort((a, b) => b.localeCompare(a)),
    [payments]
  );

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (methodFilter !== 'all' && p.method !== methodFilter) return false;
      if (monthFilter !== 'all' && p.feeMonth !== monthFilter) return false;
      if (!q) return true;
      return (
        p.receiptNumber.toLowerCase().includes(q) ||
        p.studentName.toLowerCase().includes(q) ||
        p.voucherNumber.toLowerCase().includes(q)
      );
    });
  }, [methodFilter, monthFilter, payments, searchQuery]);

  const monthGroups = useMemo(
    () => groupRecordsByMonth(filteredPayments, (p) => p.feeMonth),
    [filteredPayments]
  );

  const openCorrection = (p: FeePayment) => {
    setCorrectTarget(p);
    setNewAmount(String(p.amount));
    setNewMethod(p.method);
    setNewReference(p.referenceNumber);
    setReason('');
    setErrMsg(null);
  };

  const handleCorrectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctTarget) return;
    setErrMsg(null);
    setSaving(true);
    try {
      await correctPayment({
        payment: correctTarget,
        newAmount: Number(newAmount),
        newMethod,
        newReference,
        reason,
      });
      setCorrectTarget(null);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to record correction.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePayment = async () => {
    if (!deleteTarget) return;
    setDeletingPayment(true);
    try {
      await removePayment(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to delete payment receipt.');
      setDeleteTarget(null);
    } finally {
      setDeletingPayment(false);
    }
  };

  const handleDeleteAudit = async () => {
    if (!deleteAuditTarget) return;
    setDeletingAudit(true);
    try {
      await removeAuditLog(deleteAuditTarget.id);
      setDeleteAuditTarget(null);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to delete audit entry.');
      setDeleteAuditTarget(null);
    } finally {
      setDeletingAudit(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#6D0F24]">
            Payment History & Audit Trail
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Month-wise fee payment receipts ledger. Deleting a receipt recalculates the parent voucher balance automatically.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#FDF4F6] border border-rose-100 rounded-md self-start">
          <button
            type="button"
            onClick={() => setTab('payments')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'payments' ? 'bg-white text-[#6D0F24] shadow-sm' : 'text-slate-600'
            }`}
          >
            Payment Receipts ({payments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'audit' ? 'bg-white text-[#6D0F24] shadow-sm' : 'text-slate-600'
            }`}
          >
            Audit Trail ({auditLogs.length})
          </button>
        </div>
      </div>

      {errMsg && !correctTarget && (
        <div role="alert" className="p-3.5 rounded-md bg-red-50 border border-red-200 text-sm text-[#991B1B]">
          {errMsg}
        </div>
      )}

      {tab === 'payments' ? (
        <>
          <div className="bg-white border border-rose-100 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <label htmlFor="history-search" className="sr-only">
                Search payment receipts
              </label>
              <input
                id="history-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by receipt no, voucher no, or student name..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-rose-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
              />
            </div>
            <select
              aria-label="Filter payment history by fee month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-rose-200 rounded-md bg-white"
            >
              <option value="all">All Fee Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by payment method"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
              className="px-3 py-2 text-sm border border-rose-200 rounded-md bg-white"
            >
              <option value="all">All Methods</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Online Payment">Online Payment</option>
            </select>
          </div>

          {monthGroups.length > 0 ? (
            <div className="space-y-5">
              {monthGroups.map((group) => {
                const monthTotal = group.items.reduce((sum, p) => sum + p.amount, 0);
                return (
                  <div key={group.month} className="bg-white border border-rose-100 rounded-lg overflow-hidden">
                    <div className="px-4 py-3 bg-[#6D0F24] text-white flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-sm font-bold tracking-wide">
                          {group.label}
                        </h2>
                        <p className="text-[11px] text-rose-100">
                          {group.items.length} payment receipt(s)
                        </p>
                      </div>
                      <div className="text-xs text-[#FDE68A]">
                        Month Collected: <strong className="font-mono">{formatPKR(monthTotal)}</strong>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#FDF4F6] border-b border-rose-100 text-xs font-semibold text-[#6D0F24]">
                            <th className="py-2.5 px-4">Receipt No</th>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Student & Class</th>
                            <th className="py-2.5 px-3">Voucher</th>
                            <th className="py-2.5 px-3">Method & Ref</th>
                            <th className="py-2.5 px-3 text-right">Amount</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rose-50 text-sm">
                          {group.items.map((p) => {
                            const matchedVoucher = vouchers.find((v) => v.id === p.voucherId);
                            return (
                              <tr key={p.id} className="hover:bg-[#FDF4F6]/60">
                                <td className="py-3 px-4 font-mono text-xs font-semibold text-[#6D0F24] whitespace-nowrap">
                                  {p.receiptNumber}
                                </td>
                                <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                                  {p.paymentDate}
                                </td>
                                <td className="py-3 px-3">
                                  <div className="font-medium text-slate-900">{p.studentName}</div>
                                  <div className="text-xs text-slate-500">
                                    {p.className} · Roll {p.rollNumber}
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-xs font-mono text-slate-600 whitespace-nowrap">
                                  {p.voucherNumber}
                                </td>
                                <td className="py-3 px-3 text-xs text-slate-700">
                                  <div>{p.method}</div>
                                  {p.referenceNumber && (
                                    <div className="font-mono text-slate-500">{p.referenceNumber}</div>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#16A34A] whitespace-nowrap">
                                  {formatPKR(p.amount)}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <span
                                    className={`text-xs font-semibold ${
                                      p.status === 'Corrected' ? 'text-[#D97706]' : 'text-[#16A34A]'
                                    }`}
                                  >
                                    {p.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      aria-label={`Download Receipt ${p.receiptNumber}`}
                                      onClick={() => downloadReceiptPDF(p, matchedVoucher, settings)}
                                      className="p-1.5 text-slate-600 hover:text-[#6D0F24] hover:bg-[#FDF4F6] rounded cursor-pointer"
                                      title="Download Receipt PDF"
                                    >
                                      <Download className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Correct Payment ${p.receiptNumber}`}
                                      onClick={() => openCorrection(p)}
                                      className="p-1.5 text-slate-600 hover:text-[#9E1B32] hover:bg-rose-50 rounded cursor-pointer"
                                      title="Correct Payment (Audit Logged)"
                                    >
                                      <Edit2 className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Delete Payment ${p.receiptNumber}`}
                                      onClick={() => setDeleteTarget(p)}
                                      className="p-1.5 text-slate-600 hover:text-[#DC2626] hover:bg-red-50 rounded cursor-pointer"
                                      title="Delete Payment Receipt"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-rose-100 rounded-lg p-12 text-center text-sm text-slate-500">
              No payment receipts found.
            </div>
          )}
        </>
      ) : (
        <div className="bg-white border border-rose-100 rounded-lg overflow-hidden">
          {auditLogs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FDF4F6] border-b border-rose-100 text-xs font-semibold text-[#6D0F24]">
                    <th className="py-3 px-4">Receipt No</th>
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3 text-right">Previous Amount</th>
                    <th className="py-3 px-3 text-right">Corrected Amount</th>
                    <th className="py-3 px-3">Method Change</th>
                    <th className="py-3 px-3">Reason</th>
                    <th className="py-3 px-3">Corrected By</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Delete</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-50 text-sm">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FDF4F6]/60">
                      <td className="py-3 px-4 font-mono text-xs text-[#6D0F24] whitespace-nowrap">
                        {log.receiptNumber}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {log.studentName}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatPKR(log.previousAmount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#9E1B32] whitespace-nowrap">
                        {formatPKR(log.correctedAmount)}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {log.previousMethod} → {log.correctedMethod}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700 max-w-xs">{log.reason}</td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {log.correctedByName}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            aria-label={`Delete Audit Log ${log.receiptNumber}`}
                            onClick={() => setDeleteAuditTarget(log)}
                            className="p-1.5 text-slate-600 hover:text-[#DC2626] hover:bg-red-50 rounded cursor-pointer"
                            title="Delete Audit Log Entry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center text-sm text-slate-500">
              No payment corrections have been logged.
            </div>
          )}
        </div>
      )}

      {/* Payment Correction Modal */}
      {correctTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between border-b border-rose-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[#9E1B32]" />
                <h2 className="font-display text-base font-bold text-[#6D0F24]">
                  Correct Payment · {correctTarget.receiptNumber}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close correction modal"
                onClick={() => setCorrectTarget(null)}
                className="p-1 rounded hover:bg-[#FDF4F6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errMsg && (
              <div role="alert" className="mb-4 p-3 rounded bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                {errMsg}
              </div>
            )}

            <form onSubmit={handleCorrectSubmit} className="space-y-4">
              <div>
                <label htmlFor="corr-amt" className="block text-xs font-medium text-slate-700 mb-1">
                  Corrected Amount (PKR) *
                </label>
                <input
                  id="corr-amt"
                  type="number"
                  min="1"
                  required
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="corr-method" className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Method
                </label>
                <select
                  id="corr-method"
                  value={newMethod}
                  onChange={(e) => setNewMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Online Payment">Online Payment</option>
                </select>
              </div>
              <div>
                <label htmlFor="corr-ref" className="block text-xs font-medium text-slate-700 mb-1">
                  Reference Number
                </label>
                <input
                  id="corr-ref"
                  type="text"
                  value={newReference}
                  onChange={(e) => setNewReference(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="corr-reason" className="block text-xs font-medium text-slate-700 mb-1">
                  Audit Reason (Mandatory) *
                </label>
                <textarea
                  id="corr-reason"
                  rows={2}
                  required
                  placeholder="Explain why this receipt is being corrected..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-rose-100">
                <button
                  type="button"
                  onClick={() => setCorrectTarget(null)}
                  className="px-4 py-2 text-sm border border-rose-200 rounded-md hover:bg-[#FDF4F6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold bg-[#9E1B32] text-white rounded-md hover:bg-[#7F1327] whitespace-nowrap cursor-pointer"
                >
                  {saving ? 'Logging Audit...' : 'Save Correction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Payment Receipt Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#6D0F24]">
              Delete Payment Receipt?
            </h2>
            <p className="text-sm text-slate-600">
              Delete receipt <strong className="font-mono text-[#6D0F24]">{deleteTarget.receiptNumber}</strong>{' '}
              for <strong>{deleteTarget.studentName}</strong> ({formatPKR(deleteTarget.amount)})?
              The parent voucher&apos;s paid total and remaining due balance will be recalculated automatically.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm border border-rose-200 rounded-md hover:bg-[#FDF4F6]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingPayment}
                onClick={handleDeletePayment}
                className="px-4 py-2 text-sm font-semibold bg-[#DC2626] text-white rounded-md hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {deletingPayment ? 'Deleting...' : 'Delete Receipt'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Audit Log Entry Confirmation Modal */}
      {deleteAuditTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#6D0F24]">
              Delete Audit Entry?
            </h2>
            <p className="text-sm text-slate-600">
              Remove audit correction record for receipt{' '}
              <strong className="font-mono text-[#6D0F24]">{deleteAuditTarget.receiptNumber}</strong>{' '}
              ({deleteAuditTarget.studentName}) from fee history?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteAuditTarget(null)}
                className="px-4 py-2 text-sm border border-rose-200 rounded-md hover:bg-[#FDF4F6]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAudit}
                onClick={handleDeleteAudit}
                className="px-4 py-2 text-sm font-semibold bg-[#DC2626] text-white rounded-md hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {deletingAudit ? 'Deleting...' : 'Delete Entry'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
