import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVoucherId,
  calculateVoucherTotals,
  computeDashboardMetrics,
  computeDefaulters,
  computePaymentCorrection,
  computeVoucherAfterPaymentDelete,
  formatSectionLabel,
  groupRecordsByMonth,
  toStaffInviteId,
  validatePaymentInput,
  validateStudentInput,
  validateVoucherInput,
} from './finance';
import type { AcademyClass, FeePayment, FeeVoucher, Student } from '../types/academy';

test('calculateVoucherTotals computes Total Payable and Outstanding accurately', () => {
  const result = calculateVoucherTotals({
    monthlyFee: 4500,
    admissionFee: 0,
    registrationFee: 0,
    examFee: 500,
    computerFee: 400,
    miscCharges: 100,
    previousArrears: 2000,
    fine: 200,
    discount: 500,
    amountPaid: 3000,
  });

  assert.equal(result.otherCharges, 1000);
  assert.equal(result.grossPayable, 7700);
  assert.equal(result.totalPayable, 7200);
  assert.equal(result.amountPaid, 3000);
  assert.equal(result.remainingBalance, 4200);
  assert.equal(result.status, 'Partial');
});

test('calculateVoucherTotals marks Paid when remainingBalance is 0', () => {
  const result = calculateVoucherTotals({
    monthlyFee: 3000,
    discount: 300,
    amountPaid: 2700,
  });
  assert.equal(result.totalPayable, 2700);
  assert.equal(result.remainingBalance, 0);
  assert.equal(result.status, 'Paid');
});

test('buildVoucherId creates deterministic key preventing duplicate monthly vouchers', () => {
  assert.equal(buildVoucherId('stu_001', '2026-12'), 'stu_001_2026-12');
});

test('validateStudentInput prevents duplicate admission numbers and duplicate roll numbers in same class', () => {
  const existing: Student[] = [
    {
      id: 'stu_1',
      studentName: 'Hamza Tariq',
      fatherName: 'Tariq Mahmood',
      rollNumber: '101',
      admissionNumber: 'ADM-2026-001',
      classId: 'cls_9',
      className: 'Class 9',
      section: 'A',
      contactNumber: '0300-1234567',
      guardianContact: '0300-1234567',
      admissionDate: '2026-03-15',
      monthlyFee: 5500,
      defaultDiscount: 0,
      photoUrl: '',
      status: 'Active',
      isSampleData: true,
      createdBy: 'admin',
    },
  ];

  const dupAdmErr = validateStudentInput(
    {
      studentName: 'Bilal Ahmed',
      fatherName: 'Ahmed Ali',
      rollNumber: '102',
      admissionNumber: 'adm-2026-001',
      classId: 'cls_9',
      section: 'A',
      contactNumber: '0301-7654321',
      guardianContact: '0301-7654321',
      admissionDate: '2026-04-01',
      monthlyFee: 5500,
      defaultDiscount: 0,
    },
    existing
  );
  assert.match(dupAdmErr ?? '', /Duplicate admission number/);

  const dupRollErr = validateStudentInput(
    {
      studentName: 'Bilal Ahmed',
      fatherName: 'Ahmed Ali',
      rollNumber: '101',
      admissionNumber: 'ADM-2026-002',
      classId: 'cls_9',
      section: 'B',
      contactNumber: '0301-7654321',
      guardianContact: '0301-7654321',
      admissionDate: '2026-04-01',
      monthlyFee: 5500,
      defaultDiscount: 0,
    },
    existing
  );
  assert.match(dupRollErr ?? '', /Roll number "101" already exists/);

  const valid = validateStudentInput(
    {
      studentName: 'Bilal Ahmed',
      fatherName: 'Ahmed Ali',
      rollNumber: '102',
      admissionNumber: 'ADM-2026-002',
      classId: 'cls_9',
      section: 'A',
      contactNumber: '0301-7654321',
      guardianContact: '0301-7654321',
      admissionDate: '2026-04-01',
      monthlyFee: 5500,
      defaultDiscount: 0,
    },
    existing
  );
  assert.equal(valid, null);
});

test('validatePaymentInput rejects overpayment and zero/negative amounts', () => {
  assert.match(
    validatePaymentInput({
      amount: 0,
      remainingBalance: 5000,
      method: 'Cash',
      paymentDate: '2026-12-08',
    }) ?? '',
    /greater than PKR 0/
  );
  assert.match(
    validatePaymentInput({
      amount: 6000,
      remainingBalance: 5000,
      method: 'Cash',
      paymentDate: '2026-12-08',
    }) ?? '',
    /cannot exceed remaining balance/
  );
  assert.equal(
    validatePaymentInput({
      amount: 2500,
      remainingBalance: 5000,
      method: 'Bank Transfer',
      paymentDate: '2026-12-08',
    }),
    null
  );
});

test('computePaymentCorrection recalculates voucher status and enforces reason', () => {
  const voucher: FeeVoucher = {
    id: 'stu_1_2026-12',
    voucherNumber: 'MA-202612-0001',
    studentId: 'stu_1',
    studentName: 'Hamza Tariq',
    fatherName: 'Tariq Mahmood',
    rollNumber: '101',
    admissionNumber: 'ADM-2026-001',
    classId: 'cls_9',
    className: 'Class 9',
    section: 'A',
    contactNumber: '0300-1234567',
    feeMonth: '2026-12',
    issueDate: '2026-12-01',
    dueDate: '2026-12-10',
    monthlyFee: 5000,
    admissionFee: 0,
    registrationFee: 0,
    examFee: 0,
    computerFee: 0,
    miscCharges: 0,
    otherCharges: 0,
    previousArrears: 0,
    fine: 0,
    discount: 0,
    totalPayable: 5000,
    amountPaid: 5000,
    remainingBalance: 0,
    status: 'Paid',
    notes: '',
    isSampleData: true,
    createdBy: 'admin',
  };

  const payments: FeePayment[] = [
    {
      id: 'pay_1',
      receiptNumber: 'RCP-20261205-0001',
      voucherId: 'stu_1_2026-12',
      voucherNumber: 'MA-202612-0001',
      studentId: 'stu_1',
      studentName: 'Hamza Tariq',
      fatherName: 'Tariq Mahmood',
      rollNumber: '101',
      classId: 'cls_9',
      className: 'Class 9',
      feeMonth: '2026-12',
      amount: 5000,
      method: 'Cash',
      referenceNumber: '',
      paymentDate: '2026-12-05',
      status: 'Completed',
      remarks: '',
      recordedBy: 'admin',
      recordedByName: 'Admin',
      isSampleData: true,
    },
  ];

  const res = computePaymentCorrection({
    voucher,
    paymentsForVoucher: payments,
    targetPaymentId: 'pay_1',
    newAmount: 3500,
    reason: 'Cashier entry typo corrected from 5000 to 3500',
  });

  assert.equal(res.error, undefined);
  assert.equal(res.newVoucherAmountPaid, 3500);
  assert.equal(res.newVoucherRemaining, 1500);
  assert.equal(res.newVoucherStatus, 'Partial');
});

test('computeDefaulters and computeDashboardMetrics aggregate accurately', () => {
  const classes: AcademyClass[] = [
    {
      id: 'cls_9',
      name: 'Class 9',
      sections: ['A'],
      monthlyTuitionFee: 5000,
      admissionFee: 0,
      registrationFee: 0,
      examFee: 0,
      computerFee: 0,
      miscCharges: 0,
      sortOrder: 9,
      isSampleData: true,
    },
  ];
  const students: Student[] = [
    {
      id: 'stu_1',
      studentName: 'Hamza Tariq',
      fatherName: 'Tariq Mahmood',
      rollNumber: '101',
      admissionNumber: 'ADM-1',
      classId: 'cls_9',
      className: 'Class 9',
      section: 'A',
      contactNumber: '0300-1111111',
      guardianContact: '0300-1111111',
      admissionDate: '2026-01-10',
      monthlyFee: 5000,
      defaultDiscount: 0,
      photoUrl: '',
      status: 'Active',
      isSampleData: true,
      createdBy: 'admin',
    },
  ];
  const vouchers: FeeVoucher[] = [
    {
      id: 'stu_1_2026-11',
      voucherNumber: 'MA-202611-0001',
      studentId: 'stu_1',
      studentName: 'Hamza Tariq',
      fatherName: 'Tariq Mahmood',
      rollNumber: '101',
      admissionNumber: 'ADM-1',
      classId: 'cls_9',
      className: 'Class 9',
      section: 'A',
      contactNumber: '0300-1111111',
      feeMonth: '2026-11',
      issueDate: '2026-11-01',
      dueDate: '2026-11-10',
      monthlyFee: 5000,
      admissionFee: 0,
      registrationFee: 0,
      examFee: 0,
      computerFee: 0,
      miscCharges: 0,
      otherCharges: 0,
      previousArrears: 0,
      fine: 0,
      discount: 0,
      totalPayable: 5000,
      amountPaid: 2000,
      remainingBalance: 3000,
      status: 'Partial',
      notes: '',
      isSampleData: true,
      createdBy: 'admin',
    },
    {
      id: 'stu_1_2026-12',
      voucherNumber: 'MA-202612-0001',
      studentId: 'stu_1',
      studentName: 'Hamza Tariq',
      fatherName: 'Tariq Mahmood',
      rollNumber: '101',
      admissionNumber: 'ADM-1',
      classId: 'cls_9',
      className: 'Class 9',
      section: 'A',
      contactNumber: '0300-1111111',
      feeMonth: '2026-12',
      issueDate: '2026-12-01',
      dueDate: '2026-12-10',
      monthlyFee: 5000,
      admissionFee: 0,
      registrationFee: 0,
      examFee: 0,
      computerFee: 0,
      miscCharges: 0,
      otherCharges: 0,
      previousArrears: 0,
      fine: 0,
      discount: 0,
      totalPayable: 5000,
      amountPaid: 0,
      remainingBalance: 5000,
      status: 'Unpaid',
      notes: '',
      isSampleData: true,
      createdBy: 'admin',
    },
  ];
  const payments: FeePayment[] = [
    {
      id: 'pay_1',
      receiptNumber: 'RCP-20261110-0001',
      voucherId: 'stu_1_2026-11',
      voucherNumber: 'MA-202611-0001',
      studentId: 'stu_1',
      studentName: 'Hamza Tariq',
      fatherName: 'Tariq Mahmood',
      rollNumber: '101',
      classId: 'cls_9',
      className: 'Class 9',
      feeMonth: '2026-11',
      amount: 2000,
      method: 'Cash',
      referenceNumber: '',
      paymentDate: '2026-12-08',
      status: 'Completed',
      remarks: '',
      recordedBy: 'admin',
      recordedByName: 'Admin',
      isSampleData: true,
    },
  ];

  const defaulters = computeDefaulters(students, vouchers, payments);
  assert.equal(defaulters.length, 1);
  assert.equal(defaulters[0].totalOutstandingAmount, 8000);
  assert.deepEqual(defaulters[0].unpaidMonths, ['2026-11', '2026-12']);
  assert.equal(defaulters[0].lastPaymentDate, '2026-12-08');

  const metrics = computeDashboardMetrics(students, classes, vouchers, payments, '2026-12', '2026-12-08');
  assert.equal(metrics.totalActiveStudents, 1);
  assert.equal(metrics.totalFeesGenerated, 10000);
  assert.equal(metrics.totalFeesCollected, 2000);
  assert.equal(metrics.totalOutstandingFees, 8000);
  assert.equal(metrics.todayCollection, 2000);
  assert.equal(metrics.currentMonthCollection, 2000);

  // After student deletion, historical vouchers/payments remain accurate via denormalized voucher snapshots
  const defaultersAfterDelete = computeDefaulters([], vouchers, payments);
  assert.equal(defaultersAfterDelete.length, 1);
  assert.equal(defaultersAfterDelete[0].studentName, 'Hamza Tariq');
  assert.equal(defaultersAfterDelete[0].totalOutstandingAmount, 8000);

  const metricsAfterDelete = computeDashboardMetrics([], classes, vouchers, payments, '2026-12', '2026-12-08');
  assert.equal(metricsAfterDelete.totalActiveStudents, 0);
  assert.equal(metricsAfterDelete.totalFeesGenerated, 10000);
  assert.equal(metricsAfterDelete.totalFeesCollected, 2000);
});

test('computeVoucherAfterPaymentDelete restores remaining voucher balance accurately', () => {
  const voucher: FeeVoucher = {
    id: 'stu_1_2026-12',
    voucherNumber: 'MA-202612-0001',
    studentId: 'stu_1',
    studentName: 'Ayesha Siddiqui',
    fatherName: 'Muhammad Imran',
    rollNumber: '101',
    admissionNumber: 'ADM-1',
    classId: 'cls_9',
    className: 'Class 9',
    section: 'A',
    contactNumber: '0300-1111111',
    feeMonth: '2026-12',
    issueDate: '2026-12-01',
    dueDate: '2026-12-10',
    monthlyFee: 5000,
    admissionFee: 0,
    registrationFee: 0,
    examFee: 0,
    computerFee: 0,
    miscCharges: 0,
    otherCharges: 0,
    previousArrears: 0,
    fine: 0,
    discount: 0,
    totalPayable: 5000,
    amountPaid: 5000,
    remainingBalance: 0,
    status: 'Paid',
    notes: '',
    isSampleData: false,
    createdBy: 'admin',
  };

  const partialRemain = computeVoucherAfterPaymentDelete({
    voucher,
    remainingPaymentsForVoucher: [
      {
        id: 'pay_keep',
        receiptNumber: 'RCP-20261202-0001',
        voucherId: 'stu_1_2026-12',
        voucherNumber: 'MA-202612-0001',
        studentId: 'stu_1',
        studentName: 'Ayesha Siddiqui',
        fatherName: 'Muhammad Imran',
        rollNumber: '101',
        classId: 'cls_9',
        className: 'Class 9',
        feeMonth: '2026-12',
        amount: 2000,
        method: 'Cash',
        referenceNumber: '',
        paymentDate: '2026-12-02',
        status: 'Completed',
        remarks: '',
        recordedBy: 'admin',
        recordedByName: 'Admin',
        isSampleData: false,
      },
    ],
  });

  assert.equal(partialRemain.newVoucherAmountPaid, 2000);
  assert.equal(partialRemain.newVoucherRemaining, 3000);
  assert.equal(partialRemain.newVoucherStatus, 'Partial');

  const fullyRemoved = computeVoucherAfterPaymentDelete({
    voucher,
    remainingPaymentsForVoucher: [],
  });

  assert.equal(fullyRemoved.newVoucherAmountPaid, 0);
  assert.equal(fullyRemoved.newVoucherRemaining, 5000);
  assert.equal(fullyRemoved.newVoucherStatus, 'Unpaid');
});

test('groupRecordsByMonth and section helpers format month-wise and girls/boys sections cleanly', () => {
  assert.equal(formatSectionLabel('A'), 'Section A (Girls)');
  assert.equal(formatSectionLabel('B'), 'Section B (Boys)');
  assert.equal(toStaffInviteId('Admin.User@Gmail.com'), 'admin_user_gmail_com');

  const grouped = groupRecordsByMonth(
    [
      { id: '1', m: '2026-10' },
      { id: '2', m: '2026-12' },
      { id: '3', m: '2026-11' },
      { id: '4', m: '2026-12' },
    ],
    (x) => x.m
  );

  assert.deepEqual(
    grouped.map((g) => [g.month, g.items.length]),
    [
      ['2026-12', 2],
      ['2026-11', 1],
      ['2026-10', 1],
    ]
  );
});

test('validateVoucherInput enforces valid dates, non-negative numbers, and balance constraints', () => {
  assert.equal(
    validateVoucherInput({
      feeMonth: '2026-12',
      issueDate: '2026-12-01',
      dueDate: '2026-12-10',
      monthlyFee: 5000,
      examFee: 500,
      fine: 100,
      discount: 200,
      amountPaid: 0,
    }),
    null
  );

  assert.match(
    validateVoucherInput({
      feeMonth: '2026-12',
      issueDate: '2026-12-01',
      dueDate: '2026-12-10',
      monthlyFee: -100,
    }) ?? '',
    /non-negative numbers/
  );

  assert.match(
    validateVoucherInput({
      feeMonth: '2026-12',
      issueDate: '2026-12-01',
      dueDate: '2026-12-10',
      monthlyFee: 1000,
      amountPaid: 1500,
    }) ?? '',
    /cannot exceed total payable/
  );
});



