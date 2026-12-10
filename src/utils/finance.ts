import type {
  AcademyClass,
  FeePayment,
  FeeVoucher,
  PaymentMethod,
  Student,
  UserRole,
  VoucherStatus,
} from '../types/academy';

export const ACADEMY_INFO = {
  name: 'MONARCH ACADEMY',
  campus: 'PATTOKI CAMPUS',
  address: 'Street No. 5, Asif Colony, Hallah Road, Pattoki',
  phones: '0311-6459946 · 0370-4053948',
  programs: 'Juniors, Pre 9th, 9th, 10th, FSc & ICS',
  currency: 'PKR',
} as const;

export function formatPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasFraction = Math.abs(safe % 1) > 0.001;
  return `PKR ${safe.toLocaleString('en-PK', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export const CAMPUS_SECTIONS = [
  { code: 'A', label: 'Section A (Girls)', shortLabel: 'Sec A · Girls', group: 'Girls' },
  { code: 'B', label: 'Section B (Boys)', shortLabel: 'Sec B · Boys', group: 'Boys' },
] as const;

export function formatSectionLabel(section: string, compact = false): string {
  const s = (section || '').trim();
  const upper = s.toUpperCase();
  if (upper === 'A' || upper === 'SECTION A' || upper === 'GIRLS') {
    return compact ? 'Sec A (Girls)' : 'Section A (Girls)';
  }
  if (upper === 'B' || upper === 'SECTION B' || upper === 'BOYS') {
    return compact ? 'Sec B (Boys)' : 'Section B (Boys)';
  }
  return s ? `Section ${s}` : 'Unassigned';
}

export function normalizeSectionCode(section: string): string {
  const upper = (section || '').trim().toUpperCase();
  if (upper === 'A' || upper === 'GIRLS' || upper === 'SECTION A' || upper.startsWith('SECTION A')) {
    return 'A';
  }
  if (upper === 'B' || upper === 'BOYS' || upper === 'SECTION B' || upper.startsWith('SECTION B')) {
    return 'B';
  }
  return (section || 'A').trim();
}

export function toStaffInviteId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 128);
}

export function formatMonthLabel(feeMonth: string): string {
  if (!/^\d{4}-\d{2}$/.test(feeMonth)) return feeMonth;
  const [year, month] = feeMonth.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export interface MonthGroup<T> {
  month: string;
  label: string;
  items: T[];
}

export function groupRecordsByMonth<T>(
  items: T[],
  getMonth: (item: T) => string
): MonthGroup<T>[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const raw = (getMonth(item) || '').slice(0, 7);
    const monthKey = /^\d{4}-\d{2}$/.test(raw) ? raw : 'Other';
    const arr = map.get(monthKey) ?? [];
    arr.push(item);
    map.set(monthKey, arr);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => {
      if (a === 'Other') return 1;
      if (b === 'Other') return -1;
      return b.localeCompare(a);
    })
    .map(([month, groupedItems]) => ({
      month,
      label: month === 'Other' ? 'Other Dates' : formatMonthLabel(month),
      items: groupedItems,
    }));
}

export interface FeeBreakdownInput {
  monthlyFee: number;
  admissionFee?: number;
  registrationFee?: number;
  examFee?: number;
  computerFee?: number;
  miscCharges?: number;
  previousArrears?: number;
  fine?: number;
  discount?: number;
  amountPaid?: number;
}

export interface VoucherMathResult {
  otherCharges: number;
  grossPayable: number;
  totalPayable: number;
  amountPaid: number;
  remainingBalance: number;
  status: VoucherStatus;
}

export function roundMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.round(val * 100) / 100);
}

export function calculateOtherCharges(input: FeeBreakdownInput): number {
  return roundMoney(
    roundMoney(input.admissionFee ?? 0) +
      roundMoney(input.registrationFee ?? 0) +
      roundMoney(input.examFee ?? 0) +
      roundMoney(input.computerFee ?? 0) +
      roundMoney(input.miscCharges ?? 0)
  );
}

/**
 * Deterministic voucher calculation:
 * Total Payable = Monthly Fee + Other Charges + Arrears + Fine - Discount
 * Outstanding = Total Payable - Amount Paid
 */
export function calculateVoucherTotals(input: FeeBreakdownInput): VoucherMathResult {
  const monthlyFee = roundMoney(input.monthlyFee);
  const otherCharges = calculateOtherCharges(input);
  const previousArrears = roundMoney(input.previousArrears ?? 0);
  const fine = roundMoney(input.fine ?? 0);
  const discount = roundMoney(input.discount ?? 0);

  const grossPayable = roundMoney(monthlyFee + otherCharges + previousArrears + fine);
  const totalPayable = roundMoney(Math.max(0, grossPayable - discount));
  const amountPaid = Math.min(totalPayable, roundMoney(input.amountPaid ?? 0));
  const remainingBalance = roundMoney(Math.max(0, totalPayable - amountPaid));

  let status: VoucherStatus = 'Unpaid';
  if (remainingBalance === 0) {
    status = 'Paid';
  } else if (amountPaid > 0) {
    status = 'Partial';
  }

  return {
    otherCharges,
    grossPayable,
    totalPayable,
    amountPaid,
    remainingBalance,
    status,
  };
}

export function buildVoucherId(studentId: string, feeMonth: string): string {
  return `${studentId}_${feeMonth}`;
}

export function generateVoucherNumber(feeMonth: string, sequence: number): string {
  const compactMonth = feeMonth.replace('-', '');
  const seq = String(Math.max(1, sequence)).padStart(4, '0');
  return `MA-${compactMonth}-${seq}`;
}

export function generateReceiptNumber(paymentDate: string, sequence: number): string {
  const compactDate = paymentDate.replace(/-/g, '');
  const seq = String(Math.max(1, sequence)).padStart(4, '0');
  return `RCP-${compactDate}-${seq}`;
}

export interface StudentFormInput {
  studentName: string;
  fatherName: string;
  rollNumber: string;
  admissionNumber: string;
  classId: string;
  section: string;
  contactNumber: string;
  guardianContact: string;
  admissionDate: string;
  monthlyFee: number;
  defaultDiscount: number;
}

export function validateStudentInput(
  input: StudentFormInput,
  existingStudents: Student[],
  editingStudentId?: string
): string | null {
  if (input.studentName.trim().length < 2 || input.studentName.trim().length > 100) {
    return 'Student name must be between 2 and 100 characters.';
  }
  if (input.fatherName.trim().length < 2 || input.fatherName.trim().length > 100) {
    return 'Father name must be between 2 and 100 characters.';
  }
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(input.rollNumber.trim())) {
    return 'Roll number may only contain letters, numbers, hyphens, or underscores (max 32 chars).';
  }
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(input.admissionNumber.trim())) {
    return 'Admission number may only contain letters, numbers, hyphens, or underscores (max 32 chars).';
  }
  if (!input.classId) {
    return 'Please select a class.';
  }
  if (!input.section.trim()) {
    return 'Please select or enter a section.';
  }
  if (input.contactNumber.trim().length < 7) {
    return 'Please enter a valid contact number (at least 7 digits).';
  }
  if (input.guardianContact.trim().length < 7) {
    return 'Please enter a valid parent/guardian contact number.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.admissionDate)) {
    return 'Admission date must be in YYYY-MM-DD format.';
  }
  if (!Number.isFinite(input.monthlyFee) || input.monthlyFee < 0) {
    return 'Monthly fee must be 0 or greater.';
  }
  if (!Number.isFinite(input.defaultDiscount) || input.defaultDiscount < 0) {
    return 'Default discount must be 0 or greater.';
  }

  const normalizedAdm = input.admissionNumber.trim().toLowerCase();
  const normalizedRoll = input.rollNumber.trim().toLowerCase();

  const duplicateAdm = existingStudents.find(
    (s) => s.id !== editingStudentId && s.admissionNumber.trim().toLowerCase() === normalizedAdm
  );
  if (duplicateAdm) {
    return `Duplicate admission number "${input.admissionNumber}" is already assigned to ${duplicateAdm.studentName}.`;
  }

  const duplicateRoll = existingStudents.find(
    (s) =>
      s.id !== editingStudentId &&
      s.classId === input.classId &&
      s.rollNumber.trim().toLowerCase() === normalizedRoll
  );
  if (duplicateRoll) {
    return `Roll number "${input.rollNumber}" already exists in ${duplicateRoll.className} (${duplicateRoll.studentName}).`;
  }

  return null;
}

export function validateVoucherInput(params: {
  feeMonth: string;
  issueDate: string;
  dueDate: string;
  monthlyFee: number;
  admissionFee?: number;
  registrationFee?: number;
  examFee?: number;
  computerFee?: number;
  miscCharges?: number;
  previousArrears?: number;
  fine?: number;
  discount?: number;
  amountPaid?: number;
}): string | null {
  if (!/^\d{4}-\d{2}$/.test(params.feeMonth)) {
    return 'Fee month must be in YYYY-MM format.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.issueDate)) {
    return 'Issue date must be in YYYY-MM-DD format.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)) {
    return 'Due date must be in YYYY-MM-DD format.';
  }
  const fields = [
    params.monthlyFee,
    params.admissionFee ?? 0,
    params.registrationFee ?? 0,
    params.examFee ?? 0,
    params.computerFee ?? 0,
    params.miscCharges ?? 0,
    params.previousArrears ?? 0,
    params.fine ?? 0,
    params.discount ?? 0,
    params.amountPaid ?? 0,
  ];
  if (fields.some((n) => !Number.isFinite(n) || n < 0)) {
    return 'All fee components must be valid non-negative numbers.';
  }
  const math = calculateVoucherTotals(params);
  if ((params.amountPaid ?? 0) > math.totalPayable) {
    return 'Amount paid cannot exceed total payable.';
  }
  return null;
}

export function validatePaymentInput(params: {
  amount: number;
  remainingBalance: number;
  method: PaymentMethod;
  paymentDate: string;
}): string | null {
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    return 'Payment amount must be greater than PKR 0.';
  }
  if (params.amount > params.remainingBalance) {
    return `Payment amount (${formatPKR(params.amount)}) cannot exceed remaining balance (${formatPKR(params.remainingBalance)}).`;
  }
  if (!['Cash', 'Bank Transfer', 'Online Payment'].includes(params.method)) {
    return 'Invalid payment method selected.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.paymentDate)) {
    return 'Payment date must be in YYYY-MM-DD format.';
  }
  return null;
}

export function computePaymentCorrection(params: {
  voucher: FeeVoucher;
  paymentsForVoucher: FeePayment[];
  targetPaymentId: string;
  newAmount: number;
  reason: string;
}): {
  error?: string;
  newVoucherAmountPaid: number;
  newVoucherRemaining: number;
  newVoucherStatus: VoucherStatus;
} {
  if (params.reason.trim().length < 3) {
    return {
      error: 'Correction reason must be at least 3 characters for the audit trail.',
      newVoucherAmountPaid: params.voucher.amountPaid,
      newVoucherRemaining: params.voucher.remainingBalance,
      newVoucherStatus: params.voucher.status,
    };
  }
  if (!Number.isFinite(params.newAmount) || params.newAmount <= 0) {
    return {
      error: 'Corrected amount must be greater than PKR 0.',
      newVoucherAmountPaid: params.voucher.amountPaid,
      newVoucherRemaining: params.voucher.remainingBalance,
      newVoucherStatus: params.voucher.status,
    };
  }

  const otherPaymentsSum = params.paymentsForVoucher
    .filter((p) => p.id !== params.targetPaymentId)
    .reduce((sum, p) => sum + p.amount, 0);

  const totalPaid = roundMoney(otherPaymentsSum + params.newAmount);
  if (totalPaid > params.voucher.totalPayable) {
    return {
      error: `Total paid across receipts (${formatPKR(totalPaid)}) cannot exceed voucher total payable (${formatPKR(params.voucher.totalPayable)}).`,
      newVoucherAmountPaid: params.voucher.amountPaid,
      newVoucherRemaining: params.voucher.remainingBalance,
      newVoucherStatus: params.voucher.status,
    };
  }

  const remaining = roundMoney(Math.max(0, params.voucher.totalPayable - totalPaid));
  const status: VoucherStatus =
    remaining === 0 ? 'Paid' : totalPaid > 0 ? 'Partial' : 'Unpaid';

  return {
    newVoucherAmountPaid: totalPaid,
    newVoucherRemaining: remaining,
    newVoucherStatus: status,
  };
}

export function computeVoucherAfterPaymentDelete(params: {
  voucher: FeeVoucher;
  remainingPaymentsForVoucher: FeePayment[];
}): {
  newVoucherAmountPaid: number;
  newVoucherRemaining: number;
  newVoucherStatus: VoucherStatus;
} {
  const remainingSum = roundMoney(
    params.remainingPaymentsForVoucher.reduce((sum, p) => sum + p.amount, 0)
  );
  const math = calculateVoucherTotals({
    monthlyFee: params.voucher.monthlyFee,
    admissionFee: params.voucher.admissionFee,
    registrationFee: params.voucher.registrationFee,
    examFee: params.voucher.examFee,
    computerFee: params.voucher.computerFee,
    miscCharges: params.voucher.miscCharges,
    previousArrears: params.voucher.previousArrears,
    fine: params.voucher.fine,
    discount: params.voucher.discount,
    amountPaid: remainingSum,
  });

  return {
    newVoucherAmountPaid: math.amountPaid,
    newVoucherRemaining: math.remainingBalance,
    newVoucherStatus: math.status,
  };
}

export function computeStudentArrears(
  studentId: string,
  vouchers: FeeVoucher[],
  excludeMonth?: string
): number {
  return roundMoney(
    vouchers
      .filter(
        (v) =>
          v.studentId === studentId &&
          v.feeMonth !== excludeMonth &&
          v.remainingBalance > 0
      )
      .reduce((sum, v) => sum + v.remainingBalance, 0)
  );
}

export interface DefaulterSummary {
  studentId: string;
  studentName: string;
  fatherName: string;
  rollNumber: string;
  classId: string;
  className: string;
  section: string;
  contactNumber: string;
  unpaidMonths: string[];
  unpaidVoucherCount: number;
  totalOutstandingAmount: number;
  lastPaymentDate: string | null;
}

export function computeDefaulters(
  students: Student[],
  vouchers: FeeVoucher[],
  payments: FeePayment[],
  filters?: {
    classId?: string;
    month?: string;
    minOutstanding?: number;
  }
): DefaulterSummary[] {
  const lastPayByStudent = new Map<string, string>();
  for (const pay of payments) {
    const existingDate = lastPayByStudent.get(pay.studentId);
    if (!existingDate || pay.paymentDate > existingDate) {
      lastPayByStudent.set(pay.studentId, pay.paymentDate);
    }
  }

  const studentMap = new Map<string, Student>();
  for (const st of students) {
    studentMap.set(st.id, st);
  }

  const grouped = new Map<string, FeeVoucher[]>();
  for (const v of vouchers) {
    if (v.remainingBalance <= 0) continue;
    if (filters?.month && v.feeMonth !== filters.month) continue;
    const list = grouped.get(v.studentId) ?? [];
    list.push(v);
    grouped.set(v.studentId, list);
  }

  const results: DefaulterSummary[] = [];
  for (const [studentId, unpaidVouchers] of grouped.entries()) {
    const st = studentMap.get(studentId);
    const totalOutstanding = roundMoney(
      unpaidVouchers.reduce((sum, v) => sum + v.remainingBalance, 0)
    );
    const classId = st?.classId ?? unpaidVouchers[0].classId;
    if (filters?.classId && filters.classId !== 'all' && classId !== filters.classId) {
      continue;
    }
    if (filters?.minOutstanding && totalOutstanding < filters.minOutstanding) {
      continue;
    }

    const months = Array.from(new Set(unpaidVouchers.map((v) => v.feeMonth))).sort();
    results.push({
      studentId,
      studentName: st?.studentName ?? unpaidVouchers[0].studentName,
      fatherName: st?.fatherName ?? unpaidVouchers[0].fatherName,
      rollNumber: st?.rollNumber ?? unpaidVouchers[0].rollNumber,
      classId,
      className: st?.className ?? unpaidVouchers[0].className,
      section: st?.section ?? unpaidVouchers[0].section,
      contactNumber: st?.contactNumber ?? unpaidVouchers[0].contactNumber,
      unpaidMonths: months,
      unpaidVoucherCount: unpaidVouchers.length,
      totalOutstandingAmount: totalOutstanding,
      lastPaymentDate: lastPayByStudent.get(studentId) ?? null,
    });
  }

  return results.sort((a, b) => b.totalOutstandingAmount - a.totalOutstandingAmount);
}

export interface DashboardMetrics {
  totalActiveStudents: number;
  totalInactiveStudents: number;
  totalFeesGenerated: number;
  totalFeesCollected: number;
  totalOutstandingFees: number;
  todayCollection: number;
  currentMonthCollection: number;
  defaulterStudentsCount: number;
  paidVouchersCount: number;
  partialVouchersCount: number;
  unpaidVouchersCount: number;
  monthlyCollectionSeries: { month: string; label: string; generated: number; collected: number }[];
  classWiseSeries: { className: string; generated: number; collected: number; outstanding: number }[];
}

export function computeDashboardMetrics(
  students: Student[],
  classes: AcademyClass[],
  vouchers: FeeVoucher[],
  payments: FeePayment[],
  currentMonth: string,
  todayDate: string
): DashboardMetrics {
  const totalActiveStudents = students.filter((s) => s.status === 'Active').length;
  const totalInactiveStudents = students.filter((s) => s.status === 'Inactive').length;

  const totalFeesGenerated = roundMoney(vouchers.reduce((sum, v) => sum + v.totalPayable, 0));
  const totalFeesCollected = roundMoney(vouchers.reduce((sum, v) => sum + v.amountPaid, 0));
  const totalOutstandingFees = roundMoney(
    vouchers.reduce((sum, v) => sum + v.remainingBalance, 0)
  );

  const todayCollection = roundMoney(
    payments
      .filter((p) => p.paymentDate === todayDate)
      .reduce((sum, p) => sum + p.amount, 0)
  );

  const currentMonthCollection = roundMoney(
    payments
      .filter((p) => p.paymentDate.startsWith(currentMonth))
      .reduce((sum, p) => sum + p.amount, 0)
  );

  const defaulterStudentIds = new Set(
    vouchers.filter((v) => v.remainingBalance > 0).map((v) => v.studentId)
  );

  const paidVouchersCount = vouchers.filter((v) => v.status === 'Paid').length;
  const partialVouchersCount = vouchers.filter((v) => v.status === 'Partial').length;
  const unpaidVouchersCount = vouchers.filter((v) => v.status === 'Unpaid').length;

  const monthMap = new Map<string, { generated: number; collected: number }>();
  for (const v of vouchers) {
    const entry = monthMap.get(v.feeMonth) ?? { generated: 0, collected: 0 };
    entry.generated = roundMoney(entry.generated + v.totalPayable);
    entry.collected = roundMoney(entry.collected + v.amountPaid);
    monthMap.set(v.feeMonth, entry);
  }
  const monthlyCollectionSeries = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, vals]) => ({
      month,
      label: formatMonthLabel(month).replace(/ \d{4}$/, (m) => ` '${m.slice(3)}`),
      generated: vals.generated,
      collected: vals.collected,
    }));

  const classTotals = new Map<
    string,
    { className: string; sortOrder: number; generated: number; collected: number; outstanding: number }
  >();
  for (const cls of classes) {
    classTotals.set(cls.id, {
      className: cls.name,
      sortOrder: cls.sortOrder,
      generated: 0,
      collected: 0,
      outstanding: 0,
    });
  }
  for (const v of vouchers) {
    const entry = classTotals.get(v.classId) ?? {
      className: v.className,
      sortOrder: 999,
      generated: 0,
      collected: 0,
      outstanding: 0,
    };
    entry.generated = roundMoney(entry.generated + v.totalPayable);
    entry.collected = roundMoney(entry.collected + v.amountPaid);
    entry.outstanding = roundMoney(entry.outstanding + v.remainingBalance);
    classTotals.set(v.classId, entry);
  }

  const classWiseSeries = Array.from(classTotals.values())
    .filter((c) => c.generated > 0 || c.collected > 0 || c.outstanding > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ className, generated, collected, outstanding }) => ({
      className,
      generated,
      collected,
      outstanding,
    }));

  return {
    totalActiveStudents,
    totalInactiveStudents,
    totalFeesGenerated,
    totalFeesCollected,
    totalOutstandingFees,
    todayCollection,
    currentMonthCollection,
    defaulterStudentsCount: defaulterStudentIds.size,
    paidVouchersCount,
    partialVouchersCount,
    unpaidVouchersCount,
    monthlyCollectionSeries,
    classWiseSeries,
  };
}

export function buildAuthorizedAIContext(params: {
  role: UserRole;
  assignedClasses: string[];
  students: Student[];
  classes: AcademyClass[];
  vouchers: FeeVoucher[];
  payments: FeePayment[];
  currentMonth: string;
  todayDate: string;
}) {
  if (params.role === 'Teacher') {
    const authorizedStudents = params.students.filter((s) =>
      params.assignedClasses.includes(s.classId)
    );
    return {
      scope: 'Teacher (Authorized Student Directory Only — Financial Ledger Restricted)',
      academy: ACADEMY_INFO,
      currentMonth: params.currentMonth,
      todayDate: params.todayDate,
      assignedClassIds: params.assignedClasses,
      totalAuthorizedStudents: authorizedStudents.length,
      students: authorizedStudents.map((s) => ({
        studentName: s.studentName,
        fatherName: s.fatherName,
        rollNumber: s.rollNumber,
        className: s.className,
        section: s.section,
        status: s.status,
      })),
    };
  }

  const metrics = computeDashboardMetrics(
    params.students,
    params.classes,
    params.vouchers,
    params.payments,
    params.currentMonth,
    params.todayDate
  );
  const defaulters = computeDefaulters(params.students, params.vouchers, params.payments);

  return {
    scope: `${params.role} (Full Financial & Student Access)`,
    academy: ACADEMY_INFO,
    currentMonth: params.currentMonth,
    todayDate: params.todayDate,
    summaryMetricsPKR: {
      totalActiveStudents: metrics.totalActiveStudents,
      totalInactiveStudents: metrics.totalInactiveStudents,
      totalFeesGenerated: metrics.totalFeesGenerated,
      totalFeesCollected: metrics.totalFeesCollected,
      totalOutstandingFees: metrics.totalOutstandingFees,
      todayCollection: metrics.todayCollection,
      currentMonthCollection: metrics.currentMonthCollection,
      defaulterStudentsCount: metrics.defaulterStudentsCount,
      paidVouchersCount: metrics.paidVouchersCount,
      partialVouchersCount: metrics.partialVouchersCount,
      unpaidVouchersCount: metrics.unpaidVouchersCount,
    },
    monthlyTrends: metrics.monthlyCollectionSeries,
    classWiseSummary: metrics.classWiseSeries,
    defaulters: defaulters.map((d) => ({
      studentName: d.studentName,
      fatherName: d.fatherName,
      rollNumber: d.rollNumber,
      className: d.className,
      unpaidMonthsCount: d.unpaidMonths.length,
      unpaidMonths: d.unpaidMonths,
      totalOutstandingPKR: d.totalOutstandingAmount,
      lastPaymentDate: d.lastPaymentDate,
    })),
    recentPayments: params.payments.slice(0, 25).map((p) => ({
      receiptNumber: p.receiptNumber,
      studentName: p.studentName,
      className: p.className,
      feeMonth: p.feeMonth,
      amountPKR: p.amount,
      method: p.method,
      paymentDate: p.paymentDate,
      status: p.status,
    })),
    totalDiscountsGrantedPKR: roundMoney(
      params.vouchers.reduce((sum, v) => sum + v.discount, 0)
    ),
  };
}
