import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Database, FilePlus2, CreditCard, Users } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { NavTab } from '../types/academy';
import { computeDashboardMetrics, formatMonthLabel, formatPKR, groupRecordsByMonth } from '../utils/finance';

export function DashboardView({ onNavigate }: { onNavigate: (tab: NavTab) => void }) {
  const {
    mode,
    staffProfile,
    students,
    classes,
    vouchers,
    payments,
    loadingData,
    loadSampleData,
  } = useAcademy();

  const role = staffProfile?.role ?? 'Teacher';
  const todayDate = new Date().toISOString().slice(0, 10);
  const currentMonth = todayDate.slice(0, 7);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(
        students,
        classes,
        vouchers,
        payments,
        currentMonth,
        todayDate
      ),
    [classes, currentMonth, payments, students, todayDate, vouchers]
  );

  const paidVsUnpaidData = useMemo(
    () => [
      { name: 'Paid', value: metrics.paidVouchersCount, color: '#16A34A' },
      { name: 'Partial', value: metrics.partialVouchersCount, color: '#D4A017' },
      { name: 'Unpaid', value: metrics.unpaidVouchersCount, color: '#9E1B32' },
    ],
    [metrics]
  );

  const monthSummaryRows = useMemo(() => {
    return groupRecordsByMonth(vouchers, (v) => v.feeMonth).map((group) => {
      const generated = group.items.reduce((s, v) => s + v.totalPayable, 0);
      const collected = group.items.reduce((s, v) => s + v.amountPaid, 0);
      const outstanding = group.items.reduce((s, v) => s + v.remainingBalance, 0);
      const paidCount = group.items.filter((v) => v.status === 'Paid').length;
      const rate = generated > 0 ? Math.round((collected / generated) * 100) : 0;
      return {
        month: group.month,
        label: group.label,
        voucherCount: group.items.length,
        paidCount,
        generated,
        collected,
        outstanding,
        rate,
      };
    });
  }, [vouchers]);

  const recentPayments = useMemo(() => payments.slice(0, 8), [payments]);

  if (loadingData && students.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-rose-100 rounded-lg animate-pulse p-5" />
          ))}
        </div>
        <div className="h-72 bg-white border border-rose-100 rounded-lg animate-pulse" />
      </div>
    );
  }

  // Teacher Scoped Dashboard
  if (role === 'Teacher') {
    const assignedClassNames = classes
      .filter((c) => staffProfile?.assignedClasses.includes(c.id))
      .map((c) => c.name);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#6D0F24]">
              Faculty Overview
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Monarch Academy · Pattoki Campus · Authorized Class Roster
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#6D0F24] text-white text-sm font-medium rounded-md hover:bg-[#861630] whitespace-nowrap cursor-pointer"
          >
            <Users className="w-4 h-4" />
            <span>View Authorized Students</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-rose-100 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500 mb-1">Authorized Active Students</p>
            <p className="text-2xl font-bold text-[#6D0F24] tabular-nums">
              {metrics.totalActiveStudents}
            </p>
          </div>
          <div className="bg-white border border-rose-100 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500 mb-1">Assigned Classes</p>
            <p className="text-base font-semibold text-[#6D0F24] mt-1">
              {assignedClassNames.length > 0 ? assignedClassNames.join(', ') : 'None assigned'}
            </p>
          </div>
          <div className="bg-white border border-rose-100 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500 mb-1">Financial Ledger Access</p>
            <p className="text-sm font-medium text-slate-700 mt-1">
              Restricted to Administration & Accounts
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#6D0F24]">
            Financial & Campus Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {formatMonthLabel(currentMonth)} · Live metrics from{' '}
            {mode === 'live' ? 'Cloud Firestore' : 'Interactive Testing Sandbox'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('generate-vouchers')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#6D0F24]/30 text-[#6D0F24] text-sm font-medium rounded-md hover:bg-rose-50 whitespace-nowrap cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Generate Vouchers</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('fee-collection')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#6D0F24] text-white text-sm font-medium rounded-md hover:bg-[#861630] whitespace-nowrap cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            <span>Collect Fee</span>
          </button>
        </div>
      </div>

      {/* Empty Database Starter Prompt (for fresh live Firestore) */}
      {classes.length === 0 && students.length === 0 && (
        <div className="bg-white border border-rose-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#6D0F24]">
              Your Cloud Firestore database is ready
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Add your academy classes and students, or load clearly labeled testing sample data
              (5 classes, 6 students, vouchers & payments) to verify workflows.
            </p>
          </div>
          {role === 'Administrator' && (
            <button
              type="button"
              onClick={() => void loadSampleData()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#6D0F24] text-white text-sm font-medium rounded-md hover:bg-[#861630] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>Load Testing Sample Data</span>
            </button>
          )}
        </div>
      )}

      {/* Primary 8 KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-rose-100 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Total Active Students</p>
          <p className="text-2xl font-bold text-[#6D0F24] mt-1.5 tabular-nums font-mono">
            {metrics.totalActiveStudents}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {metrics.totalInactiveStudents} inactive archived
          </p>
        </div>

        <div className="bg-white border border-rose-100 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Total Fees Generated</p>
          <p className="text-2xl font-bold text-[#6D0F24] mt-1.5 tabular-nums font-mono">
            {formatPKR(metrics.totalFeesGenerated)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Across {vouchers.length} issued vouchers
          </p>
        </div>

        <div className="bg-white border border-rose-100 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Total Fees Collected</p>
          <p className="text-2xl font-bold text-[#16A34A] mt-1.5 tabular-nums font-mono">
            {formatPKR(metrics.totalFeesCollected)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {metrics.totalFeesGenerated > 0
              ? `${Math.round((metrics.totalFeesCollected / metrics.totalFeesGenerated) * 100)}% recovery rate`
              : 'No vouchers issued'}
          </p>
        </div>

        <div className="bg-white border border-rose-100 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Total Outstanding Fees</p>
          <p className="text-2xl font-bold text-[#9E1B32] mt-1.5 tabular-nums font-mono">
            {formatPKR(metrics.totalOutstandingFees)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {metrics.defaulterStudentsCount} defaulter students
          </p>
        </div>

        <div className="bg-white border border-rose-100 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Today&apos;s Collection</p>
          <p className="text-xl font-bold text-[#6D0F24] mt-1.5 tabular-nums font-mono">
            {formatPKR(metrics.todayCollection)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{todayDate}</p>
        </div>

        <div className="bg-white border border-rose-100 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Current Month Collection</p>
          <p className="text-xl font-bold text-[#6D0F24] mt-1.5 tabular-nums font-mono">
            {formatPKR(metrics.currentMonthCollection)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{formatMonthLabel(currentMonth)}</p>
        </div>

        <div className="bg-white border border-rose-100 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Defaulter Students</p>
          <p className="text-xl font-bold text-[#9E1B32] mt-1.5 tabular-nums font-mono">
            {metrics.defaulterStudentsCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('defaulters')}
            className="text-xs font-medium text-[#6D0F24] hover:underline mt-1 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Inspect Defaulters</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-white border border-rose-100 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Recent Payments Count</p>
          <p className="text-xl font-bold text-[#6D0F24] mt-1.5 tabular-nums font-mono">
            {payments.length}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('payment-history')}
            className="text-xs font-medium text-[#6D0F24] hover:underline mt-1 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Open Full Ledger</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Fee Collection Chart */}
        <div className="lg:col-span-2 bg-white border border-rose-100 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#6D0F24]">
              Monthly Fee Collection Overview
            </h2>
            <p className="text-xs text-slate-500">
              Generated vs Collected amounts (PKR) by fee month
            </p>
          </div>
          <div className="h-64 w-full">
            {metrics.monthlyCollectionSeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.monthlyCollectionSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1E4E7" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    formatter={(val) => formatPKR(Number(val ?? 0))}
                    contentStyle={{ borderRadius: 6, borderColor: '#E7DDE0', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="generated" name="Fees Generated" fill="#6D0F24" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="collected" name="Fees Collected" fill="#D4A017" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No voucher records available yet.
              </div>
            )}
          </div>
        </div>

        {/* Paid vs Unpaid Students Chart */}
        <div className="bg-white border border-rose-100 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#6D0F24]">
              Paid vs Unpaid Vouchers
            </h2>
            <p className="text-xs text-slate-500">
              Voucher settlement status breakdown
            </p>
          </div>
          <div className="h-64 w-full">
            {vouchers.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paidVsUnpaidData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {paidVsUnpaidData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 6, borderColor: '#E7DDE0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No vouchers generated yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Month-Wise Fee Ledger Summary Table */}
      <div className="bg-white border border-rose-100 rounded-lg p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#6D0F24]">
              Month-Wise Fee Summary
            </h2>
            <p className="text-xs text-slate-500">
              Billing, collection, and outstanding balances organized month-wise (newest first)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('generate-vouchers')}
            className="text-xs font-semibold text-[#6D0F24] hover:underline whitespace-nowrap cursor-pointer"
          >
            Manage Vouchers
          </button>
        </div>

        {monthSummaryRows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FDF4F6] border-b border-rose-100 text-xs font-semibold text-[#6D0F24]">
                  <th className="py-2.5 px-3">Fee Month</th>
                  <th className="py-2.5 px-3">Vouchers</th>
                  <th className="py-2.5 px-3 text-right">Generated</th>
                  <th className="py-2.5 px-3 text-right">Collected</th>
                  <th className="py-2.5 px-3 text-right">Outstanding</th>
                  <th className="py-2.5 px-3 text-right">Recovery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-50">
                {monthSummaryRows.map((row) => (
                  <tr key={row.month} className="hover:bg-[#FDF4F6]/60">
                    <td className="py-2.5 px-3 font-semibold text-[#6D0F24] whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {row.paidCount}/{row.voucherCount} settled
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatPKR(row.generated)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#16A34A] whitespace-nowrap">
                      {formatPKR(row.collected)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#9E1B32] whitespace-nowrap">
                      {formatPKR(row.outstanding)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {row.rate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-sm text-slate-500">
            No monthly billing summary available yet.
          </div>
        )}
      </div>

      {/* Class-wise Collection Chart + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bg-white border border-rose-100 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#6D0F24]">
              Class-wise Collection
            </h2>
            <p className="text-xs text-slate-500">
              Collected vs Outstanding balances per class
            </p>
          </div>
          <div className="h-64 w-full">
            {metrics.classWiseSeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.classWiseSeries} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1E4E7" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis dataKey="className" type="category" width={72} tick={{ fontSize: 11, fill: '#1A1014' }} />
                  <Tooltip
                    formatter={(val) => formatPKR(Number(val ?? 0))}
                    contentStyle={{ borderRadius: 6, borderColor: '#E7DDE0', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="collected" name="Collected" stackId="a" fill="#6D0F24" />
                  <Bar dataKey="outstanding" name="Outstanding" stackId="a" fill="#D4A017" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No class collection data yet.
              </div>
            )}
          </div>
        </div>

        {/* Recent Transactions Table */}
        <div className="lg:col-span-3 bg-white border border-rose-100 rounded-lg p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#6D0F24]">
                Recent Payment Transactions
              </h2>
              <p className="text-xs text-slate-500">Latest verified receipts recorded at campus</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payment-history')}
              className="text-xs font-semibold text-[#6D0F24] hover:underline whitespace-nowrap cursor-pointer"
            >
              View All
            </button>
          </div>

          {recentPayments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-rose-100 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">Receipt</th>
                    <th className="py-2.5 px-3">Student</th>
                    <th className="py-2.5 px-3">Class</th>
                    <th className="py-2.5 px-3">Method</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 pl-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentPayments.map((pay) => (
                    <tr key={pay.id} className="hover:bg-[#FDF4F6]/60">
                      <td className="py-2.5 pr-3 font-mono text-xs text-[#6D0F24] whitespace-nowrap">
                        {pay.receiptNumber}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {pay.studentName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {pay.className}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {pay.method}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 font-mono text-xs whitespace-nowrap">
                        {pay.paymentDate}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono font-semibold text-[#16A34A] tabular-nums whitespace-nowrap">
                        {formatPKR(pay.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-slate-500">
              No fee payments have been recorded yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
