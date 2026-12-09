import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  correctPaymentWithAudit,
  createVouchersBatch,
  deleteAuditLogRecord,
  deleteClassRecord,
  deletePaymentAndRecalcVoucher,
  deleteStaffInvite,
  deleteStaffUserAccount,
  deleteStudentRecord,
  deleteVoucherRecord,
  ensureStaffUserProfile,
  fetchAcademySettings,
  fetchAllStaffUsers,
  fetchClasses,
  fetchPaymentAuditLogs,
  fetchPayments,
  fetchStaffInvites,
  fetchStudents,
  fetchVouchers,
  loadTestingSampleDataIntoFirestore,
  recordVoucherPayment,
  saveAcademySettings,
  saveClass,
  saveStaffInvite,
  saveStudent,
  updateOwnProfile,
  updateStaffUserRole,
  updateVoucherAdjustments,
  uploadInstituteLogo,
  uploadStaffAvatar,
  uploadStudentPhoto,
} from '../lib/firestoreService';
import type {
  AcademyClass,
  AcademySettings,
  FeePayment,
  FeeVoucher,
  PaymentAuditLog,
  PaymentMethod,
  StaffInvite,
  StaffUser,
  Student,
  UserRole,
} from '../types/academy';
import {
  buildVoucherId,
  calculateVoucherTotals,
  computePaymentCorrection,
  computeStudentArrears,
  computeVoucherAfterPaymentDelete,
  generateReceiptNumber,
  generateVoucherNumber,
  toStaffInviteId,
  validatePaymentInput,
  validateStudentInput,
} from '../utils/finance';
import { createTestingSampleDataset, DEFAULT_ACADEMY_SETTINGS } from '../utils/sampleSeed';

type AppMode = 'unauthenticated' | 'live' | 'sandbox';

interface AcademyContextValue {
  mode: AppMode;
  authReady: boolean;
  loadingData: boolean;
  error: string | null;
  clearError: () => void;
  firebaseUser: User | null;
  staffProfile: StaffUser | null;
  staffList: StaffUser[];
  staffInvites: StaffInvite[];
  settings: AcademySettings;
  classes: AcademyClass[];
  students: Student[];
  vouchers: FeeVoucher[];
  payments: FeePayment[];
  auditLogs: PaymentAuditLog[];
  signInWithGoogle: () => Promise<void>;
  enterSandboxMode: (role?: UserRole) => void;
  switchSandboxRole: (role: UserRole) => void;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  loadSampleData: () => Promise<void>;
  upsertClass: (cls: AcademyClass, isNew: boolean) => Promise<void>;
  removeClass: (classId: string) => Promise<void>;
  upsertStudent: (student: Student, isNew: boolean, photoFile?: File | null) => Promise<void>;
  removeStudent: (studentId: string) => Promise<void>;
  generateVouchersForStudents: (params: {
    targetStudents: Student[];
    feeMonth: string;
    issueDate: string;
    dueDate: string;
    includeClassOtherCharges: boolean;
    includeArrears: boolean;
    customFine: number;
    customDiscount: number | null;
    notes: string;
  }) => Promise<{ createdCount: number; skippedCount: number }>;
  adjustVoucher: (voucher: FeeVoucher, updates: { fine: number; discount: number; notes: string }) => Promise<FeeVoucher>;
  removeVoucher: (voucherId: string) => Promise<void>;
  collectPayment: (params: {
    voucher: FeeVoucher;
    amount: number;
    method: PaymentMethod;
    referenceNumber: string;
    paymentDate: string;
    remarks: string;
  }) => Promise<{ payment: FeePayment; updatedVoucher: FeeVoucher }>;
  correctPayment: (params: {
    payment: FeePayment;
    newAmount: number;
    newMethod: PaymentMethod;
    newReference: string;
    reason: string;
  }) => Promise<void>;
  removePayment: (paymentId: string) => Promise<void>;
  removeAuditLog: (logId: string) => Promise<void>;
  updateSettings: (next: AcademySettings, logoFile?: File | null) => Promise<void>;
  updateAdminProfile: (
    updates: { displayName: string; photoUrl?: string },
    avatarFile?: File | null
  ) => Promise<void>;
  updateStaffRole: (uid: string, updates: { role: UserRole; active: boolean; assignedClasses: string[] }) => Promise<void>;
  removeStaffAccount: (uid: string) => Promise<void>;
  inviteStaffByEmail: (params: { email: string; role: UserRole; assignedClasses: string[] }) => Promise<void>;
  removeStaffInvite: (inviteId: string) => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
}

const AcademyContext = createContext<AcademyContextValue | null>(null);

export function useAcademy() {
  const ctx = useContext(AcademyContext);
  if (!ctx) throw new Error('useAcademy must be used inside AcademyProvider');
  return ctx;
}

export function AcademyProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AppMode>('unauthenticated');
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffUser | null>(null);
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [settings, setSettings] = useState<AcademySettings>(DEFAULT_ACADEMY_SETTINGS);
  const [classes, setClasses] = useState<AcademyClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [vouchers, setVouchers] = useState<FeeVoucher[]>([]);
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [auditLogs, setAuditLogs] = useState<PaymentAuditLog[]>([]);

  const clearError = useCallback(() => setError(null), []);
  const loadingUserRef = useRef<{ uid: string; promise: Promise<void> } | null>(null);

  const loadLiveData = useCallback(async (user: User, options?: { force?: boolean }) => {
    if (!options?.force && loadingUserRef.current?.uid === user.uid) {
      return loadingUserRef.current.promise;
    }

    const run = (async () => {
      setLoadingData(true);
      setError(null);
      try {
        const profile = await ensureStaffUserProfile({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || 'Academy Staff',
          photoUrl: user.photoURL || '',
        });
        setStaffProfile(profile);

        if (!profile.active) {
          setError('Your staff account is currently deactivated. Please contact the Administrator.');
          setLoadingData(false);
          return;
        }

        const [loadedSettings, loadedClasses, loadedStudents] = await Promise.all([
          fetchAcademySettings(),
          fetchClasses(),
          fetchStudents(profile.role, profile.assignedClasses),
        ]);

        setSettings(loadedSettings);
        setClasses(loadedClasses);
        setStudents(loadedStudents);

        if (profile.role === 'Administrator' || profile.role === 'Accountant') {
          const [loadedVouchers, loadedPayments, loadedAuditLogs] = await Promise.all([
            fetchVouchers(),
            fetchPayments(),
            fetchPaymentAuditLogs(),
          ]);
          setVouchers(loadedVouchers);
          setPayments(loadedPayments);
          setAuditLogs(loadedAuditLogs);
        } else {
          setVouchers([]);
          setPayments([]);
          setAuditLogs([]);
        }

        if (profile.role === 'Administrator') {
          const [staff, invites] = await Promise.all([fetchAllStaffUsers(), fetchStaffInvites()]);
          setStaffList(staff);
          setStaffInvites(invites);
        } else {
          setStaffList([profile]);
          setStaffInvites([]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load academy database.');
      } finally {
        setLoadingData(false);
      }
    })();

    loadingUserRef.current = { uid: user.uid, promise: run };
    try {
      await run;
    } finally {
      if (loadingUserRef.current?.promise === run) {
        loadingUserRef.current = null;
      }
    }
  }, []);

  const enterSandboxMode = useCallback((role: UserRole = 'Administrator') => {
    const sample = createTestingSampleDataset('sandbox_admin', 'Muhammad Tariq (Sandbox)');
    const firstClassIds = sample.classes.slice(0, 2).map((c) => c.id);
    const sandboxUser: StaffUser = {
      uid: 'sandbox_admin',
      email: 'admin@monarchacademy.edu.pk',
      displayName: 'Muhammad Tariq (Principal)',
      role,
      active: true,
      assignedClasses: role === 'Teacher' ? firstClassIds : [],
    };
    setMode('sandbox');
    setStaffProfile(sandboxUser);
    setStaffList([
      sandboxUser,
      {
        uid: 'sandbox_accountant',
        email: 'accounts@monarchacademy.edu.pk',
        displayName: 'Bilal Aslam (Accountant)',
        role: 'Accountant',
        active: true,
        assignedClasses: [],
      },
      {
        uid: 'sandbox_teacher',
        email: 'faculty@monarchacademy.edu.pk',
        displayName: 'Sadia Noreen (Senior Teacher)',
        role: 'Teacher',
        active: true,
        assignedClasses: firstClassIds,
      },
    ]);
    setStaffInvites([]);
    setSettings({ ...DEFAULT_ACADEMY_SETTINGS, sampleDataLoaded: true });
    setClasses(sample.classes);
    setStudents(sample.students);
    setVouchers(sample.vouchers);
    setPayments(sample.payments);
    setAuditLogs(sample.auditLogs);
    setError(null);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setMode('live');
        void loadLiveData(user);
      } else if (autostart) {
        enterSandboxMode('Administrator');
      }
    });
    return unsub;
  }, [enterSandboxMode, loadLiveData]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        setMode('live');
        await loadLiveData(cred.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  }, [loadLiveData]);

  const switchSandboxRole = useCallback(
    (role: UserRole) => {
      if (mode !== 'sandbox' || !staffProfile) return;
      const assigned = role === 'Teacher' ? classes.slice(0, 2).map((c) => c.id) : [];
      setStaffProfile({ ...staffProfile, role, assignedClasses: assigned });
    },
    [classes, mode, staffProfile]
  );

  const logout = useCallback(async () => {
    if (mode === 'live') {
      await signOut(auth);
    }
    setMode('unauthenticated');
    setStaffProfile(null);
    setClasses([]);
    setStudents([]);
    setVouchers([]);
    setPayments([]);
    setAuditLogs([]);
    setError(null);
  }, [mode]);

  const refreshData = useCallback(async () => {
    if (mode === 'live' && firebaseUser) {
      await loadLiveData(firebaseUser, { force: true });
    }
  }, [firebaseUser, loadLiveData, mode]);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    if (mode === 'live' && firebaseUser) {
      const token = await firebaseUser.getIdToken();
      return {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };
    }
    return {
      'Content-Type': 'application/json',
      'x-monarch-mode': 'sandbox',
    };
  }, [firebaseUser, mode]);

  /**
   * Calls optional Express financial verification endpoint when hosted with backend middleware.
   * On static deployments (e.g. Vercel SPA without Express /api/*) or non-JSON 404/405 responses,
   * deterministic client calculation + Firestore Security Rules enforce exact totals server-side.
   */
  const verifyFinanceEndpoint = useCallback(
    async (endpoint: string, payload: unknown) => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          return;
        }
        if (res.ok) {
          return;
        }
        const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 400 && errPayload.error) {
          throw new Error(errPayload.error);
        }
      } catch (err) {
        if (err instanceof Error && !/fetch|network|abort|failed/i.test(err.message)) {
          throw err;
        }
      }
    },
    [getAuthHeaders]
  );

  const loadSampleData = useCallback(async () => {
    if (mode === 'sandbox') {
      enterSandboxMode(staffProfile?.role ?? 'Administrator');
      return;
    }
    if (!firebaseUser || !staffProfile) return;
    setLoadingData(true);
    try {
      await loadTestingSampleDataIntoFirestore(firebaseUser.uid, staffProfile.displayName);
      await loadLiveData(firebaseUser, { force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sample testing data.');
    } finally {
      setLoadingData(false);
    }
  }, [enterSandboxMode, firebaseUser, loadLiveData, mode, staffProfile]);

  const upsertClass = useCallback(
    async (cls: AcademyClass, isNew: boolean) => {
      if (mode === 'live') {
        await saveClass(cls, isNew);
      }
      setClasses((prev) => {
        const next = isNew ? [...prev, cls] : prev.map((c) => (c.id === cls.id ? cls : c));
        return next.sort((a, b) => a.sortOrder - b.sortOrder);
      });
    },
    [mode]
  );

  const removeClass = useCallback(
    async (classId: string) => {
      const hasStudents = students.some((s) => s.classId === classId);
      if (hasStudents) {
        throw new Error('Cannot delete a class that still has enrolled students. Reassign or archive them first.');
      }
      if (mode === 'live') {
        await deleteClassRecord(classId);
      }
      setClasses((prev) => prev.filter((c) => c.id !== classId));
    },
    [mode, students]
  );

  const upsertStudent = useCallback(
    async (student: Student, isNew: boolean, photoFile?: File | null) => {
      const validationErr = validateStudentInput(
        {
          studentName: student.studentName,
          fatherName: student.fatherName,
          rollNumber: student.rollNumber,
          admissionNumber: student.admissionNumber,
          classId: student.classId,
          section: student.section,
          contactNumber: student.contactNumber,
          guardianContact: student.guardianContact,
          admissionDate: student.admissionDate,
          monthlyFee: student.monthlyFee,
          defaultDiscount: student.defaultDiscount,
        },
        students,
        isNew ? undefined : student.id
      );
      if (validationErr) {
        throw new Error(validationErr);
      }

      let finalPhotoUrl = student.photoUrl;
      if (photoFile) {
        if (mode === 'live') {
          finalPhotoUrl = await uploadStudentPhoto(student.id, photoFile);
        } else {
          finalPhotoUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.readAsDataURL(photoFile);
          });
        }
      }

      const finalStudent: Student = { ...student, photoUrl: finalPhotoUrl };
      if (mode === 'live') {
        await saveStudent(finalStudent, isNew);
      }
      setStudents((prev) => {
        const next = isNew ? [...prev, finalStudent] : prev.map((s) => (s.id === finalStudent.id ? finalStudent : s));
        return next.sort((a, b) => a.studentName.localeCompare(b.studentName));
      });
    },
    [mode, students]
  );

  const removeStudent = useCallback(
    async (studentId: string) => {
      if (mode === 'live') {
        await deleteStudentRecord(studentId);
      }
      setStudents((prev) => prev.filter((s) => s.id !== studentId));
    },
    [mode]
  );

  const generateVouchersForStudents = useCallback(
    async (params: {
      targetStudents: Student[];
      feeMonth: string;
      issueDate: string;
      dueDate: string;
      includeClassOtherCharges: boolean;
      includeArrears: boolean;
      customFine: number;
      customDiscount: number | null;
      notes: string;
    }) => {
      const classMap = new Map(classes.map((c) => [c.id, c]));
      const existingVoucherIds = new Set(vouchers.map((v) => v.id));
      let seqBase = vouchers.filter((v) => v.feeMonth === params.feeMonth).length;

      const toCreate: FeeVoucher[] = [];
      let skippedCount = 0;

      for (const st of params.targetStudents) {
        if (st.status !== 'Active') {
          skippedCount++;
          continue;
        }
        const deterministicId = buildVoucherId(st.id, params.feeMonth);
        if (existingVoucherIds.has(deterministicId)) {
          skippedCount++;
          continue;
        }

        const cls = classMap.get(st.classId);
        const examFee = params.includeClassOtherCharges ? cls?.examFee ?? 0 : 0;
        const computerFee = params.includeClassOtherCharges ? cls?.computerFee ?? 0 : 0;
        const miscCharges = params.includeClassOtherCharges ? cls?.miscCharges ?? 0 : 0;
        const previousArrears = params.includeArrears
          ? computeStudentArrears(st.id, vouchers, params.feeMonth)
          : 0;
        const discount = params.customDiscount !== null ? params.customDiscount : st.defaultDiscount;

        const math = calculateVoucherTotals({
          monthlyFee: st.monthlyFee,
          admissionFee: 0,
          registrationFee: 0,
          examFee,
          computerFee,
          miscCharges,
          previousArrears,
          fine: params.customFine,
          discount,
          amountPaid: 0,
        });

        seqBase++;
        const voucherNumber = generateVoucherNumber(params.feeMonth, seqBase);

        toCreate.push({
          id: deterministicId,
          voucherNumber,
          studentId: st.id,
          studentName: st.studentName,
          fatherName: st.fatherName,
          rollNumber: st.rollNumber,
          admissionNumber: st.admissionNumber,
          classId: st.classId,
          className: st.className,
          section: st.section,
          contactNumber: st.contactNumber,
          feeMonth: params.feeMonth,
          issueDate: params.issueDate,
          dueDate: params.dueDate,
          monthlyFee: st.monthlyFee,
          admissionFee: 0,
          registrationFee: 0,
          examFee,
          computerFee,
          miscCharges,
          otherCharges: math.otherCharges,
          previousArrears,
          fine: params.customFine,
          discount,
          totalPayable: math.totalPayable,
          amountPaid: 0,
          remainingBalance: math.remainingBalance,
          status: math.status,
          notes: params.notes.slice(0, 300),
          isSampleData: false,
          createdBy: staffProfile?.uid ?? 'system',
        });
      }

      if (toCreate.length > 0) {
        await verifyFinanceEndpoint('/api/finance/verify-voucher', toCreate[0]);
      }

      if (mode === 'live' && toCreate.length > 0) {
        await createVouchersBatch(toCreate);
      }

      if (toCreate.length > 0) {
        setVouchers((prev) =>
          [...toCreate, ...prev].sort(
            (a, b) => b.feeMonth.localeCompare(a.feeMonth) || a.studentName.localeCompare(b.studentName)
          )
        );
      }

      return { createdCount: toCreate.length, skippedCount };
    },
    [classes, mode, staffProfile, verifyFinanceEndpoint, vouchers]
  );

  const adjustVoucher = useCallback(
    async (voucher: FeeVoucher, updates: { fine: number; discount: number; notes: string }) => {
      const math = calculateVoucherTotals({
        monthlyFee: voucher.monthlyFee,
        admissionFee: voucher.admissionFee,
        registrationFee: voucher.registrationFee,
        examFee: voucher.examFee,
        computerFee: voucher.computerFee,
        miscCharges: voucher.miscCharges,
        previousArrears: voucher.previousArrears,
        fine: updates.fine,
        discount: updates.discount,
        amountPaid: voucher.amountPaid,
      });

      await verifyFinanceEndpoint('/api/finance/verify-voucher', {
        ...voucher,
        fine: updates.fine,
        discount: updates.discount,
      });

      const updated: FeeVoucher = {
        ...voucher,
        fine: updates.fine,
        discount: updates.discount,
        notes: updates.notes.slice(0, 300),
        totalPayable: math.totalPayable,
        amountPaid: math.amountPaid,
        remainingBalance: math.remainingBalance,
        status: math.status,
      };

      if (mode === 'live') {
        await updateVoucherAdjustments(voucher, updates);
      }

      setVouchers((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
      return updated;
    },
    [mode, verifyFinanceEndpoint]
  );

  const removeVoucher = useCallback(
    async (voucherId: string) => {
      if (mode === 'live') {
        await deleteVoucherRecord(voucherId);
      }
      setVouchers((prev) => prev.filter((v) => v.id !== voucherId));
    },
    [mode]
  );

  const collectPayment = useCallback(
    async (params: {
      voucher: FeeVoucher;
      amount: number;
      method: PaymentMethod;
      referenceNumber: string;
      paymentDate: string;
      remarks: string;
    }) => {
      const err = validatePaymentInput({
        amount: params.amount,
        remainingBalance: params.voucher.remainingBalance,
        method: params.method,
        paymentDate: params.paymentDate,
      });
      if (err) throw new Error(err);

      await verifyFinanceEndpoint('/api/finance/verify-payment', {
        amount: params.amount,
        remainingBalance: params.voucher.remainingBalance,
        method: params.method,
        paymentDate: params.paymentDate,
      });

      const seq = payments.filter((p) => p.paymentDate === params.paymentDate).length + 1;
      const payment: FeePayment = {
        id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        receiptNumber: generateReceiptNumber(params.paymentDate, seq),
        voucherId: params.voucher.id,
        voucherNumber: params.voucher.voucherNumber,
        studentId: params.voucher.studentId,
        studentName: params.voucher.studentName,
        fatherName: params.voucher.fatherName,
        rollNumber: params.voucher.rollNumber,
        classId: params.voucher.classId,
        className: params.voucher.className,
        feeMonth: params.voucher.feeMonth,
        amount: params.amount,
        method: params.method,
        referenceNumber: params.referenceNumber.trim().slice(0, 80),
        paymentDate: params.paymentDate,
        status: 'Completed',
        remarks: params.remarks.trim().slice(0, 300),
        recordedBy: staffProfile?.uid ?? 'system',
        recordedByName: staffProfile?.displayName ?? 'Staff',
        isSampleData: false,
      };

      let updatedVoucher: FeeVoucher;
      if (mode === 'live') {
        updatedVoucher = await recordVoucherPayment({ voucher: params.voucher, payment });
      } else {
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
          amountPaid: params.voucher.amountPaid + params.amount,
        });
        updatedVoucher = {
          ...params.voucher,
          amountPaid: math.amountPaid,
          remainingBalance: math.remainingBalance,
          status: math.status,
        };
      }

      setPayments((prev) => [payment, ...prev]);
      setVouchers((prev) => prev.map((v) => (v.id === updatedVoucher.id ? updatedVoucher : v)));

      return { payment, updatedVoucher };
    },
    [mode, payments, staffProfile, verifyFinanceEndpoint]
  );

  const correctPayment = useCallback(
    async (params: {
      payment: FeePayment;
      newAmount: number;
      newMethod: PaymentMethod;
      newReference: string;
      reason: string;
    }) => {
      const voucher = vouchers.find((v) => v.id === params.payment.voucherId);
      if (!voucher) throw new Error('Associated fee voucher not found.');
      const voucherPayments = payments.filter((p) => p.voucherId === voucher.id);

      if (mode === 'live') {
        const res = await correctPaymentWithAudit({
          payment: params.payment,
          voucher,
          voucherPayments,
          newAmount: params.newAmount,
          newMethod: params.newMethod,
          newReference: params.newReference,
          reason: params.reason,
          actorUid: staffProfile?.uid ?? 'system',
          actorName: staffProfile?.displayName ?? 'Staff',
        });
        setPayments((prev) =>
          prev.map((p) => (p.id === res.updatedPayment.id ? res.updatedPayment : p))
        );
        setVouchers((prev) =>
          prev.map((v) => (v.id === res.updatedVoucher.id ? res.updatedVoucher : v))
        );
        setAuditLogs((prev) => [res.auditLog, ...prev]);
      } else {
        const calc = computePaymentCorrection({
          voucher,
          paymentsForVoucher: voucherPayments,
          targetPaymentId: params.payment.id,
          newAmount: params.newAmount,
          reason: params.reason,
        });
        if (calc.error) throw new Error(calc.error);

        const auditEntry: PaymentAuditLog = {
          id: `aud_${Date.now()}`,
          paymentId: params.payment.id,
          receiptNumber: params.payment.receiptNumber,
          voucherId: voucher.id,
          studentId: params.payment.studentId,
          studentName: params.payment.studentName,
          previousAmount: params.payment.amount,
          correctedAmount: params.newAmount,
          previousMethod: params.payment.method,
          correctedMethod: params.newMethod,
          reason: params.reason.trim(),
          correctedBy: staffProfile?.uid ?? 'sandbox',
          correctedByName: staffProfile?.displayName ?? 'Sandbox Admin',
        };
        setPayments((prev) =>
          prev.map((p) =>
            p.id === params.payment.id
              ? {
                  ...p,
                  amount: params.newAmount,
                  method: params.newMethod,
                  referenceNumber: params.newReference,
                  status: 'Corrected',
                  remarks: `${p.remarks ? `${p.remarks} | ` : ''}Corrected: ${params.reason.trim()}`,
                }
              : p
          )
        );
        setVouchers((prev) =>
          prev.map((v) =>
            v.id === voucher.id
              ? {
                  ...v,
                  amountPaid: calc.newVoucherAmountPaid,
                  remainingBalance: calc.newVoucherRemaining,
                  status: calc.newVoucherStatus,
                }
              : v
          )
        );
        setAuditLogs((prev) => [auditEntry, ...prev]);
      }
    },
    [mode, payments, staffProfile, vouchers]
  );

  const removePayment = useCallback(
    async (paymentId: string) => {
      const target = payments.find((p) => p.id === paymentId);
      if (!target) return;
      const linkedVoucher = vouchers.find((v) => v.id === target.voucherId);
      const remainingPaymentsForVoucher = payments.filter(
        (p) => p.voucherId === target.voucherId && p.id !== paymentId
      );

      let updatedVoucher: FeeVoucher | null = null;
      if (mode === 'live') {
        updatedVoucher = await deletePaymentAndRecalcVoucher({
          payment: target,
          voucher: linkedVoucher,
          remainingPaymentsForVoucher,
        });
      } else if (linkedVoucher) {
        const calc = computeVoucherAfterPaymentDelete({
          voucher: linkedVoucher,
          remainingPaymentsForVoucher,
        });
        updatedVoucher = {
          ...linkedVoucher,
          amountPaid: calc.newVoucherAmountPaid,
          remainingBalance: calc.newVoucherRemaining,
          status: calc.newVoucherStatus,
        };
      }

      setPayments((prev) => prev.filter((p) => p.id !== paymentId));
      if (updatedVoucher) {
        setVouchers((prev) =>
          prev.map((v) => (v.id === updatedVoucher.id ? updatedVoucher : v))
        );
      }
    },
    [mode, payments, vouchers]
  );

  const removeAuditLog = useCallback(
    async (logId: string) => {
      if (mode === 'live') {
        await deleteAuditLogRecord(logId);
      }
      setAuditLogs((prev) => prev.filter((l) => l.id !== logId));
    },
    [mode]
  );

  const updateSettings = useCallback(
    async (next: AcademySettings, logoFile?: File | null) => {
      let finalLogoUrl = (next.logoUrl ?? '').trim();
      if (logoFile) {
        if (!logoFile.type.startsWith('image/')) {
          throw new Error('Only image files (PNG, JPG, WEBP, SVG) are allowed for the institute logo.');
        }
        if (logoFile.size > 2 * 1024 * 1024) {
          throw new Error('Institute logo must be smaller than 2 MB.');
        }
        if (mode === 'live') {
          finalLogoUrl = await uploadInstituteLogo(logoFile);
        } else {
          finalLogoUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.readAsDataURL(logoFile);
          });
        }
      }

      const finalSettings: AcademySettings = {
        ...next,
        academyName: next.academyName.trim().slice(0, 100) || DEFAULT_ACADEMY_SETTINGS.academyName,
        campusName: next.campusName.trim().slice(0, 100) || DEFAULT_ACADEMY_SETTINGS.campusName,
        address: next.address.trim().slice(0, 200) || DEFAULT_ACADEMY_SETTINGS.address,
        phones: (next.phones ?? '').trim().slice(0, 100),
        programs: (next.programs ?? '').trim().slice(0, 200),
        logoUrl: finalLogoUrl,
        academicSession: next.academicSession.trim().slice(0, 30) || DEFAULT_ACADEMY_SETTINGS.academicSession,
      };

      if (mode === 'live') {
        await saveAcademySettings(finalSettings);
      }
      setSettings(finalSettings);
    },
    [mode]
  );

  const updateAdminProfile = useCallback(
    async (updates: { displayName: string; photoUrl?: string }, avatarFile?: File | null) => {
      if (!staffProfile) throw new Error('No active staff profile loaded.');
      const cleanName = updates.displayName.trim().slice(0, 100);
      if (cleanName.length < 2) {
        throw new Error('Display name must be at least 2 characters.');
      }

      let finalPhotoUrl = (updates.photoUrl ?? staffProfile.photoUrl ?? '').trim();
      if (avatarFile) {
        if (!avatarFile.type.startsWith('image/')) {
          throw new Error('Only image files (JPG, PNG, WEBP) are allowed for profile photos.');
        }
        if (avatarFile.size > 2 * 1024 * 1024) {
          throw new Error('Profile photo must be smaller than 2 MB.');
        }
        if (mode === 'live') {
          finalPhotoUrl = await uploadStaffAvatar(staffProfile.uid, avatarFile);
        } else {
          finalPhotoUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.readAsDataURL(avatarFile);
          });
        }
      }

      if (mode === 'live') {
        await updateOwnProfile(staffProfile.uid, {
          displayName: cleanName,
          photoUrl: finalPhotoUrl,
        });
      }

      const updatedProfile: StaffUser = {
        ...staffProfile,
        displayName: cleanName,
        photoUrl: finalPhotoUrl,
      };
      setStaffProfile(updatedProfile);
      setStaffList((prev) =>
        prev.map((u) => (u.uid === updatedProfile.uid ? updatedProfile : u))
      );
    },
    [mode, staffProfile]
  );

  const updateStaffRole = useCallback(
    async (uid: string, updates: { role: UserRole; active: boolean; assignedClasses: string[] }) => {
      if (mode === 'live') {
        await updateStaffUserRole(uid, updates);
      }
      setStaffList((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, ...updates } : u))
      );
      if (staffProfile?.uid === uid) {
        setStaffProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      }
    },
    [mode, staffProfile?.uid]
  );

  const removeStaffAccount = useCallback(
    async (uid: string) => {
      if (mode === 'live') {
        await deleteStaffUserAccount(uid);
      }
      setStaffList((prev) => prev.filter((u) => u.uid !== uid));
      if (staffProfile?.uid === uid) {
        await logout();
      }
    },
    [logout, mode, staffProfile?.uid]
  );

  const inviteStaffByEmail = useCallback(
    async (params: { email: string; role: UserRole; assignedClasses: string[] }) => {
      const normalizedEmail = params.email.trim().toLowerCase();
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new Error('Please enter a valid email address.');
      }

      // If this email already has an active staff user account, update its role directly too
      const existingUser = staffList.find(
        (u) => u.email.trim().toLowerCase() === normalizedEmail
      );
      if (existingUser) {
        await updateStaffRole(existingUser.uid, {
          role: params.role,
          active: true,
          assignedClasses: params.role === 'Teacher' ? params.assignedClasses : [],
        });
        return;
      }

      const inviteId = toStaffInviteId(normalizedEmail);
      const isNew = !staffInvites.some((i) => i.id === inviteId);
      const invite: StaffInvite = {
        id: inviteId,
        email: normalizedEmail,
        role: params.role,
        assignedClasses: params.role === 'Teacher' ? params.assignedClasses : [],
        invitedBy: staffProfile?.uid ?? 'admin',
      };
      if (mode === 'live') {
        await saveStaffInvite(invite, isNew);
      }
      setStaffInvites((prev) => {
        const filtered = prev.filter((i) => i.id !== inviteId);
        return [invite, ...filtered];
      });
    },
    [mode, staffInvites, staffList, staffProfile?.uid, updateStaffRole]
  );

  const removeStaffInvite = useCallback(
    async (inviteId: string) => {
      if (mode === 'live') {
        await deleteStaffInvite(inviteId);
      }
      setStaffInvites((prev) => prev.filter((i) => i.id !== inviteId));
    },
    [mode]
  );

  const value = useMemo<AcademyContextValue>(
    () => ({
      mode,
      authReady,
      loadingData,
      error,
      clearError,
      firebaseUser,
      staffProfile,
      staffList,
      staffInvites,
      settings,
      classes,
      students,
      vouchers,
      payments,
      auditLogs,
      signInWithGoogle,
      enterSandboxMode,
      switchSandboxRole,
      logout,
      refreshData,
      loadSampleData,
      upsertClass,
      removeClass,
      upsertStudent,
      removeStudent,
      generateVouchersForStudents,
      adjustVoucher,
      removeVoucher,
      collectPayment,
      correctPayment,
      removePayment,
      removeAuditLog,
      updateSettings,
      updateAdminProfile,
      updateStaffRole,
      removeStaffAccount,
      inviteStaffByEmail,
      removeStaffInvite,
      getAuthHeaders,
    }),
    [
      adjustVoucher,
      auditLogs,
      authReady,
      classes,
      clearError,
      collectPayment,
      correctPayment,
      enterSandboxMode,
      error,
      firebaseUser,
      generateVouchersForStudents,
      getAuthHeaders,
      inviteStaffByEmail,
      loadSampleData,
      loadingData,
      logout,
      mode,
      payments,
      refreshData,
      removeAuditLog,
      removeClass,
      removePayment,
      removeStaffAccount,
      removeStaffInvite,
      removeStudent,
      removeVoucher,
      settings,
      signInWithGoogle,
      staffInvites,
      staffList,
      staffProfile,
      students,
      switchSandboxRole,
      updateAdminProfile,
      updateSettings,
      updateStaffRole,
      upsertClass,
      upsertStudent,
      vouchers,
    ]
  );

  return <AcademyContext.Provider value={value}>{children}</AcademyContext.Provider>;
}
