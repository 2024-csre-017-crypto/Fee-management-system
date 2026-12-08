# Monarch Academy Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Verified Identity Gate**: Every authenticated operation requires `request.auth != null && request.auth.token.email_verified == true`.
2. **RBAC Enforcement**: Only `Administrator` can modify staff roles (`/users`), classes (`/classes`), or campus settings (`/settings`). `Accountant` (and `Administrator`) can manage students, vouchers, payments, and correction audit logs. `Teacher` can only read students belonging to their `assignedClasses` and cannot access financial vouchers, payments, or audit logs.
3. **No Self-Privilege Escalation**: On `/users/{userId}`, a non-admin user creating their own profile must strictly set `role == 'Teacher'` and `assignedClasses == []` and cannot change `role` or `active` on update.
4. **Voucher Financial Integrity**: A voucher cannot exist without an existing `studentId` and `classId`, must satisfy `totalPayable == monthlyFee + otherCharges + previousArrears + fine - discount` (with `totalPayable >= 0`), `amountPaid >= 0`, `remainingBalance == totalPayable - amountPaid`, and deterministic ID `studentId + '_' + feeMonth` to block duplicate monthly vouchers.
5. **Immutable Financial Ledger**: Payments can never be deleted (`allow delete: if false`). Payment corrections can only update `amount`, `method`, `referenceNumber`, `status`, `remarks`, `updatedAt` while atomically writing an append-only `payment_audit_logs` record (`existsAfter` check).
6. **Strict Schema & Bounds**: Every string field enforces `.size() <= maxLength`, every document ID enforces `isValidId()`, and every `create`/`update` enforces exact `hasAll` + `hasOnly` / `affectedKeys().hasOnly()` checks plus server timestamp validation (`request.time`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Admin Spoof**: `auth = { uid: 'u1', token: { email: '2024-csre-017@uvas.edu.pk', email_verified: false } }` reading `/students` -> MUST FAIL.
2. **Self-Role Escalation on Registration**: User `u2` creates `/users/u2` with `role: 'Administrator'` -> MUST FAIL.
3. **Shadow Field Injection on Student Create**: Accountant creates `/students/stu_1` with extra field `isVerified: true` -> MUST FAIL.
4. **1MB Junk ID Poisoning**: Creating `/students/${'a'.repeat(500)}` -> MUST FAIL.
5. **Orphan Voucher Without Student**: Accountant creates `/vouchers/ghost_2026-12` where `studentId: 'nonexistent'` -> MUST FAIL.
6. **Tampered Voucher Math**: Accountant creates voucher where `totalPayable` does not equal `monthlyFee + otherCharges + previousArrears + fine - discount` -> MUST FAIL.
7. **Duplicate / Non-Deterministic Voucher ID**: Creating `/vouchers/random_id_123` instead of `${studentId}_${feeMonth}` -> MUST FAIL.
8. **Teacher Reading Financial Ledger**: Teacher queries `/payments` or `/vouchers` -> MUST FAIL.
9. **Teacher Reading Unassigned Class Student**: Teacher assigned to `['cls_1']` reads student in `cls_2` -> MUST FAIL.
10. **Silent Payment Deletion**: Admin attempts `deleteDoc('/payments/pay_1')` -> MUST FAIL.
11. **Payment Correction Without Audit Log**: Accountant updates `/payments/pay_1` amount without atomically creating a `/payment_audit_logs` entry -> MUST FAIL.
12. **Client-Spoofed Timestamp**: Creating a payment with `createdAt` set to a past client timestamp instead of `serverTimestamp()` -> MUST FAIL.
