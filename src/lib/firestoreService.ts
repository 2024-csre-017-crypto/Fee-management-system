import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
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
import { createTestingSampleDataset, DEFAULT_ACADEMY_SETTINGS } from '../utils/sampleSeed';
import {
  calculateVoucherTotals,
  computePaymentCorrection,
  computeVoucherAfterPaymentDelete,
  toStaffInviteId,
} from '../utils/finance';

export const BOOTSTRAP_ADMIN_EMAIL = '2024-csre-017@uvas.edu.pk';

export async function ensureStaffUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
}): Promise<StaffUser> {
  const userPath = `users/${params.uid}`;
  const userRef = doc(db, 'users', params.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const existing = snap.data() as StaffUser;
    if (
      params.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
      (existing.role !== 'Administrator' || !existing.active)
    ) {
      try {
        await updateDoc(userRef, {
          role: 'Administrator',
          active: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
      return { ...existing, role: 'Administrator', active: true };
    }
    return existing;
  }

  const isBootstrap = params.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
  let invitedRole: UserRole | null = null;
  let invitedClasses: string[] = [];

  if (!isBootstrap && params.email.trim()) {
    try {
      const inviteSnap = await getDoc(doc(db, 'staff_invites', toStaffInviteId(params.email)));
      if (inviteSnap.exists()) {
        const inv = inviteSnap.data() as StaffInvite;
        invitedRole = inv.role;
        invitedClasses = Array.isArray(inv.assignedClasses) ? inv.assignedClasses : [];
      }
    } catch {
      // Fall back to default Teacher role if invite lookup fails
    }
  }

  const role: UserRole = isBootstrap ? 'Administrator' : (invitedRole ?? 'Teacher');
  const safeDisplayName =
    (params.displayName || params.email.split('@')[0] || 'Staff Member').trim().slice(0, 100) ||
    'Staff Member';
  const safePhotoUrl = (params.photoUrl || '').trim().slice(0, 1000);
  const newProfile: StaffUser = {
    uid: params.uid,
    email: params.email.trim().slice(0, 200),
    displayName: safeDisplayName,
    role,
    active: true,
    assignedClasses: role === 'Teacher' ? invitedClasses : [],
    photoUrl: safePhotoUrl,
  };
  try {
    await setDoc(userRef, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, userPath);
  }
  return newProfile;
}

export async function fetchAllStaffUsers(): Promise<StaffUser[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StaffUser);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateStaffUserRole(
  uid: string,
  updates: { role: UserRole; active: boolean; assignedClasses: string[] }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      role: updates.role,
      active: updates.active,
      assignedClasses: updates.assignedClasses,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function deleteStaffUserAccount(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

export async function fetchStaffInvites(): Promise<StaffInvite[]> {
  try {
    const q = query(collection(db, 'staff_invites'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StaffInvite);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'staff_invites');
  }
}

export async function saveStaffInvite(invite: StaffInvite, isNew: boolean): Promise<void> {
  const path = `staff_invites/${invite.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'staff_invites', invite.id), {
        ...invite,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'staff_invites', invite.id), {
        role: invite.role,
        assignedClasses: invite.assignedClasses,
        invitedBy: invite.invitedBy,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteStaffInvite(inviteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'staff_invites', inviteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `staff_invites/${inviteId}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: { displayName: string; photoUrl: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, 100),
      photoUrl: updates.photoUrl.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchAcademySettings(): Promise<AcademySettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'academy'));
    if (snap.exists()) {
      return {
        ...DEFAULT_ACADEMY_SETTINGS,
        ...(snap.data() as Partial<AcademySettings>),
      };
    }
    return DEFAULT_ACADEMY_SETTINGS;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/academy');
  }
}

export async function saveAcademySettings(settings: AcademySettings): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'academy'), {
      academyName: settings.academyName.trim().slice(0, 100),
      campusName: settings.campusName.trim().slice(0, 100),
      address: settings.address.trim().slice(0, 200),
      phones: (settings.phones ?? DEFAULT_ACADEMY_SETTINGS.phones ?? '').trim().slice(0, 100),
      programs: (settings.programs ?? DEFAULT_ACADEMY_SETTINGS.programs ?? '').trim().slice(0, 200),
      logoUrl: (settings.logoUrl ?? '').trim().slice(0, 1000),
      currency: settings.currency.trim().slice(0, 10),
      defaultDueDay: settings.defaultDueDay,
      lateFeeFlat: settings.lateFeeFlat,
      academicSession: settings.academicSession.trim().slice(0, 30),
      sampleDataLoaded: settings.sampleDataLoaded,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/academy');
  }
}

export async function fetchClasses(): Promise<AcademyClass[]> {
  try {
    const q = query(collection(db, 'classes'), orderBy('sortOrder', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AcademyClass);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'classes');
  }
}

export async function saveClass(cls: AcademyClass, isNew: boolean): Promise<void> {
  const path = `classes/${cls.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'classes', cls.id), {
        ...cls,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'classes', cls.id), {
        name: cls.name,
        sections: cls.sections,
        monthlyTuitionFee: cls.monthlyTuitionFee,
        admissionFee: cls.admissionFee,
        registrationFee: cls.registrationFee,
        examFee: cls.examFee,
        computerFee: cls.computerFee,
        miscCharges: cls.miscCharges,
        sortOrder: cls.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteClassRecord(classId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', classId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `classes/${classId}`);
  }
}

export async function uploadStudentPhoto(studentId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPG, PNG, WEBP) are allowed for student photos.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Student photo must be smaller than 2 MB.');
  }
  const safeExt = (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6);
  const storageRef = ref(storage, `students/${studentId}/photo_${Date.now()}.${safeExt}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function uploadStaffAvatar(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPG, PNG, WEBP) are allowed for profile photos.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Profile photo must be smaller than 2 MB.');
  }
  const safeExt = (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6);
  const storageRef = ref(storage, `staff/${uid}/avatar_${Date.now()}.${safeExt}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function uploadInstituteLogo(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (PNG, JPG, WEBP, SVG) are allowed for the institute logo.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Institute logo must be smaller than 2 MB.');
  }
  const safeExt = (file.name.split('.').pop() || 'png').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6);
  const storageRef = ref(storage, `branding/logo_${Date.now()}.${safeExt}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function fetchStudents(role: UserRole, assignedClasses: string[]): Promise<Student[]> {
  try {
    if (role === 'Teacher') {
      if (!assignedClasses.length) return [];
      const chunks: Student[] = [];
      for (let i = 0; i < assignedClasses.length; i += 10) {
        const batchIds = assignedClasses.slice(i, i + 10);
        const q = query(
          collection(db, 'students'),
          where('classId', 'in', batchIds),
          limit(250)
        );
        const snap = await getDocs(q);
        chunks.push(...snap.docs.map((d) => d.data() as Student));
      }
      return chunks.sort((a, b) => a.studentName.localeCompare(b.studentName));
    }
    const q = query(collection(db, 'students'), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Student)
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'students');
  }
}

export async function saveStudent(student: Student, isNew: boolean): Promise<void> {
  const path = `students/${student.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'students', student.id), {
        ...student,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'students', student.id), {
        studentName: student.studentName,
        fatherName: student.fatherName,
        rollNumber: student.rollNumber,
        admissionNumber: student.admissionNumber,
        classId: student.classId,
        className: student.className,
        section: student.section,
        contactNumber: student.contactNumber,
        guardianContact: student.guardianContact,
        admissionDate: student.admissionDate,
        monthlyFee: student.monthlyFee,
        defaultDiscount: student.defaultDiscount,
        photoUrl: student.photoUrl,
        status: student.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteStudentRecord(studentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `students/${studentId}`);
  }
}

export async function fetchVouchers(): Promise<FeeVoucher[]> {
  try {
    const q = query(collection(db, 'vouchers'), limit(1000));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as FeeVoucher)
      .sort((a, b) => b.feeMonth.localeCompare(a.feeMonth) || a.studentName.localeCompare(b.studentName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'vouchers');
  }
}

export async function createVouchersBatch(vouchers: FeeVoucher[]): Promise<number> {
  if (!vouchers.length) return 0;
  try {
    let created = 0;
    for (let i = 0; i < vouchers.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = vouchers.slice(i, i + 400);
      for (const v of chunk) {
        batch.set(doc(db, 'vouchers', v.id), {
          ...v,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        created++;
      }
      await batch.commit();
    }
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'vouchers');
  }
}

export async function updateVoucherAdjustments(
  voucher: FeeVoucher,
  updates: { fine: number; discount: number; notes: string }
): Promise<FeeVoucher> {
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

  const updated: FeeVoucher = {
    ...voucher,
    fine: updates.fine,
    discount: updates.discount,
    notes: updates.notes,
    totalPayable: math.totalPayable,
    amountPaid: math.amountPaid,
    remainingBalance: math.remainingBalance,
    status: math.status,
  };

  try {
    await updateDoc(doc(db, 'vouchers', voucher.id), {
      fine: updated.fine,
      discount: updated.discount,
      notes: updated.notes,
      totalPayable: updated.totalPayable,
      amountPaid: updated.amountPaid,
      remainingBalance: updated.remainingBalance,
      status: updated.status,
      updatedAt: serverTimestamp(),
    });
    return updated;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `vouchers/${voucher.id}`);
  }
}

export async function deleteVoucherRecord(voucherId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'vouchers', voucherId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `vouchers/${voucherId}`);
  }
}

export async function fetchPayments(): Promise<FeePayment[]> {
  try {
    const q = query(collection(db, 'payments'), limit(1000));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as FeePayment)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.receiptNumber.localeCompare(a.receiptNumber));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'payments');
  }
}

export async function fetchPaymentAuditLogs(): Promise<PaymentAuditLog[]> {
  try {
    const q = query(collection(db, 'payment_audit_logs'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PaymentAuditLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'payment_audit_logs');
  }
}

export async function recordVoucherPayment(params: {
  voucher: FeeVoucher;
  payment: FeePayment;
}): Promise<FeeVoucher> {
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
    amountPaid: params.voucher.amountPaid + params.payment.amount,
  });

  const batch = writeBatch(db);
  batch.set(doc(db, 'payments', params.payment.id), {
    ...params.payment,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'vouchers', params.voucher.id), {
    amountPaid: math.amountPaid,
    remainingBalance: math.remainingBalance,
    status: math.status,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      ...params.voucher,
      amountPaid: math.amountPaid,
      remainingBalance: math.remainingBalance,
      status: math.status,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payments/${params.payment.id}`);
  }
}

export async function correctPaymentWithAudit(params: {
  payment: FeePayment;
  voucher: FeeVoucher;
  voucherPayments: FeePayment[];
  newAmount: number;
  newMethod: PaymentMethod;
  newReference: string;
  reason: string;
  actorUid: string;
  actorName: string;
}): Promise<{
  updatedPayment: FeePayment;
  updatedVoucher: FeeVoucher;
  auditLog: PaymentAuditLog;
}> {
  const calc = computePaymentCorrection({
    voucher: params.voucher,
    paymentsForVoucher: params.voucherPayments,
    targetPaymentId: params.payment.id,
    newAmount: params.newAmount,
    reason: params.reason,
  });
  if (calc.error) {
    throw new Error(calc.error);
  }

  const auditId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const auditLog: PaymentAuditLog = {
    id: auditId,
    paymentId: params.payment.id,
    receiptNumber: params.payment.receiptNumber,
    voucherId: params.voucher.id,
    studentId: params.payment.studentId,
    studentName: params.payment.studentName,
    previousAmount: params.payment.amount,
    correctedAmount: params.newAmount,
    previousMethod: params.payment.method,
    correctedMethod: params.newMethod,
    reason: params.reason.trim(),
    correctedBy: params.actorUid,
    correctedByName: params.actorName,
  };

  const batch = writeBatch(db);
  batch.update(doc(db, 'payments', params.payment.id), {
    amount: params.newAmount,
    method: params.newMethod,
    referenceNumber: params.newReference,
    status: 'Corrected',
    remarks: `${params.payment.remarks ? `${params.payment.remarks} | ` : ''}Corrected: ${params.reason.trim()}`.slice(0, 300),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'payment_audit_logs', auditId), {
    ...auditLog,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'vouchers', params.voucher.id), {
    amountPaid: calc.newVoucherAmountPaid,
    remainingBalance: calc.newVoucherRemaining,
    status: calc.newVoucherStatus,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      updatedPayment: {
        ...params.payment,
        amount: params.newAmount,
        method: params.newMethod,
        referenceNumber: params.newReference,
        status: 'Corrected',
      },
      updatedVoucher: {
        ...params.voucher,
        amountPaid: calc.newVoucherAmountPaid,
        remainingBalance: calc.newVoucherRemaining,
        status: calc.newVoucherStatus,
      },
      auditLog,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payments/${params.payment.id}`);
  }
}

export async function deletePaymentAndRecalcVoucher(params: {
  payment: FeePayment;
  voucher?: FeeVoucher;
  remainingPaymentsForVoucher: FeePayment[];
}): Promise<FeeVoucher | null> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'payments', params.payment.id));

  let updatedVoucher: FeeVoucher | null = null;
  if (params.voucher) {
    const calc = computeVoucherAfterPaymentDelete({
      voucher: params.voucher,
      remainingPaymentsForVoucher: params.remainingPaymentsForVoucher,
    });
    updatedVoucher = {
      ...params.voucher,
      amountPaid: calc.newVoucherAmountPaid,
      remainingBalance: calc.newVoucherRemaining,
      status: calc.newVoucherStatus,
    };
    batch.update(doc(db, 'vouchers', params.voucher.id), {
      amountPaid: updatedVoucher.amountPaid,
      remainingBalance: updatedVoucher.remainingBalance,
      status: updatedVoucher.status,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return updatedVoucher;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `payments/${params.payment.id}`);
  }
}

export async function deleteAuditLogRecord(logId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'payment_audit_logs', logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `payment_audit_logs/${logId}`);
  }
}

export async function loadTestingSampleDataIntoFirestore(
  actorUid: string,
  actorName: string
): Promise<void> {
  const sample = createTestingSampleDataset(actorUid, actorName);

  try {
    const classesBatch = writeBatch(db);
    for (const cls of sample.classes) {
      classesBatch.set(doc(db, 'classes', cls.id), {
        ...cls,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await classesBatch.commit();

    const studentsBatch = writeBatch(db);
    for (const st of sample.students) {
      studentsBatch.set(doc(db, 'students', st.id), {
        ...st,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await studentsBatch.commit();

    const vouchersBatch = writeBatch(db);
    for (const v of sample.vouchers) {
      vouchersBatch.set(doc(db, 'vouchers', v.id), {
        ...v,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await vouchersBatch.commit();

    const paymentsBatch = writeBatch(db);
    for (const p of sample.payments) {
      paymentsBatch.set(doc(db, 'payments', p.id), {
        ...p,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    paymentsBatch.set(doc(db, 'settings', 'academy'), {
      ...DEFAULT_ACADEMY_SETTINGS,
      sampleDataLoaded: true,
      updatedAt: serverTimestamp(),
    });
    await paymentsBatch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'sample-seed-batch');
  }
}
