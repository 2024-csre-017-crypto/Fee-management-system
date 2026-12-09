export type UserRole = 'Administrator' | 'Accountant' | 'Teacher';

export interface StaffUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  active: boolean;
  assignedClasses: string[];
  photoUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffInvite {
  id: string;
  email: string;
  role: UserRole;
  assignedClasses: string[];
  invitedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AcademyClass {
  id: string;
  name: string;
  sections: string[];
  monthlyTuitionFee: number;
  admissionFee: number;
  registrationFee: number;
  examFee: number;
  computerFee: number;
  miscCharges: number;
  sortOrder: number;
  isSampleData: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StudentStatus = 'Active' | 'Inactive';

export interface Student {
  id: string;
  studentName: string;
  fatherName: string;
  rollNumber: string;
  admissionNumber: string;
  classId: string;
  className: string;
  section: string;
  contactNumber: string;
  guardianContact: string;
  admissionDate: string;
  monthlyFee: number;
  defaultDiscount: number;
  photoUrl: string;
  status: StudentStatus;
  isSampleData: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type VoucherStatus = 'Unpaid' | 'Partial' | 'Paid';

export interface FeeVoucher {
  id: string;
  voucherNumber: string;
  studentId: string;
  studentName: string;
  fatherName: string;
  rollNumber: string;
  admissionNumber: string;
  classId: string;
  className: string;
  section: string;
  contactNumber: string;
  feeMonth: string; // YYYY-MM
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  monthlyFee: number;
  admissionFee: number;
  registrationFee: number;
  examFee: number;
  computerFee: number;
  miscCharges: number;
  otherCharges: number;
  previousArrears: number;
  fine: number;
  discount: number;
  totalPayable: number;
  amountPaid: number;
  remainingBalance: number;
  status: VoucherStatus;
  notes: string;
  isSampleData: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'Online Payment';
export type PaymentStatus = 'Completed' | 'Corrected';

export interface FeePayment {
  id: string;
  receiptNumber: string;
  voucherId: string;
  voucherNumber: string;
  studentId: string;
  studentName: string;
  fatherName: string;
  rollNumber: string;
  classId: string;
  className: string;
  feeMonth: string;
  amount: number;
  method: PaymentMethod;
  referenceNumber: string;
  paymentDate: string; // YYYY-MM-DD
  status: PaymentStatus;
  remarks: string;
  recordedBy: string;
  recordedByName: string;
  isSampleData: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentAuditLog {
  id: string;
  paymentId: string;
  receiptNumber: string;
  voucherId: string;
  studentId: string;
  studentName: string;
  previousAmount: number;
  correctedAmount: number;
  previousMethod: string;
  correctedMethod: string;
  reason: string;
  correctedBy: string;
  correctedByName: string;
  createdAt?: unknown;
}

export interface AcademySettings {
  academyName: string;
  campusName: string;
  address: string;
  phones?: string;
  programs?: string;
  logoUrl?: string;
  currency: string;
  defaultDueDay: number;
  lateFeeFlat: number;
  academicSession: string;
  sampleDataLoaded: boolean;
  updatedAt?: unknown;
}

export type NavTab =
  | 'dashboard'
  | 'students'
  | 'classes'
  | 'fee-structure'
  | 'generate-vouchers'
  | 'fee-collection'
  | 'payment-history'
  | 'defaulters'
  | 'reports'
  | 'test-scheduler'
  | 'ai-assistant'
  | 'settings';
