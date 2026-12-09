import React, { useMemo, useState } from 'react';
import { Archive, Edit2, Eye, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { Student, StudentStatus } from '../types/academy';
import {
  CAMPUS_SECTIONS,
  formatMonthLabel,
  formatPKR,
  formatSectionLabel,
  normalizeSectionCode,
} from '../utils/finance';

export function StudentsView() {
  const {
    staffProfile,
    settings,
    classes,
    students,
    vouchers,
    payments,
    upsertStudent,
    removeStudent,
  } = useAcademy();

  const role = staffProfile?.role ?? 'Teacher';
  const canWrite = role === 'Administrator' || role === 'Accountant';
  const canDelete = role === 'Administrator';

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState<'all' | 'A' | 'B'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [historyStudent, setHistoryStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Form states
  const [studentName, setStudentName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [classId, setClassId] = useState('');
  const [section, setSection] = useState('A');
  const [contactNumber, setContactNumber] = useState('');
  const [guardianContact, setGuardianContact] = useState('');
  const [admissionDate, setAdmissionDate] = useState(new Date().toISOString().slice(0, 10));
  const [monthlyFee, setMonthlyFee] = useState('0');
  const [defaultDiscount, setDefaultDiscount] = useState('0');
  const [status, setStatus] = useState<StudentStatus>('Active');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((st) => {
      if (classFilter !== 'all' && st.classId !== classFilter) return false;
      if (sectionFilter !== 'all' && normalizeSectionCode(st.section) !== sectionFilter) return false;
      if (statusFilter !== 'all' && st.status !== statusFilter) return false;
      if (!q) return true;
      return (
        st.studentName.toLowerCase().includes(q) ||
        st.rollNumber.toLowerCase().includes(q) ||
        st.admissionNumber.toLowerCase().includes(q) ||
        st.fatherName.toLowerCase().includes(q)
      );
    });
  }, [classFilter, searchQuery, sectionFilter, statusFilter, students]);

  const openAddModal = () => {
    const defaultClass = classes[0];
    setEditingStudent(null);
    setStudentName('');
    setFatherName('');
    setRollNumber('');
    setAdmissionNumber(`MA-PK-${new Date().getFullYear()}-${String(students.length + 1).padStart(2, '0')}`);
    setClassId(defaultClass?.id ?? '');
    setSection(defaultClass?.sections[0] ?? 'A');
    setContactNumber('');
    setGuardianContact('');
    setAdmissionDate(new Date().toISOString().slice(0, 10));
    setMonthlyFee(String(defaultClass?.monthlyTuitionFee ?? 0));
    setDefaultDiscount('0');
    setStatus('Active');
    setPhotoUrl('');
    setPhotoFile(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (st: Student) => {
    setEditingStudent(st);
    setStudentName(st.studentName);
    setFatherName(st.fatherName);
    setRollNumber(st.rollNumber);
    setAdmissionNumber(st.admissionNumber);
    setClassId(st.classId);
    setSection(st.section);
    setContactNumber(st.contactNumber);
    setGuardianContact(st.guardianContact);
    setAdmissionDate(st.admissionDate);
    setMonthlyFee(String(st.monthlyFee));
    setDefaultDiscount(String(st.defaultDiscount));
    setStatus(st.status);
    setPhotoUrl(st.photoUrl);
    setPhotoFile(null);
    setFormError(null);
    setModalOpen(true);
  };

  const handleClassChange = (nextClassId: string) => {
    setClassId(nextClassId);
    const cls = classes.find((c) => c.id === nextClassId);
    if (cls) {
      setSection(cls.sections[0] ?? 'A');
      if (!editingStudent) {
        setMonthlyFee(String(cls.monthlyTuitionFee));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const selectedClass = classes.find((c) => c.id === classId);
    if (!selectedClass) {
      setFormError('Please select a valid class. Create a class first if none exist.');
      return;
    }

    setSaving(true);
    try {
      const payload: Student = {
        id: editingStudent?.id ?? `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        studentName: studentName.trim(),
        fatherName: fatherName.trim(),
        rollNumber: rollNumber.trim(),
        admissionNumber: admissionNumber.trim(),
        classId: selectedClass.id,
        className: selectedClass.name,
        section: section.trim(),
        contactNumber: contactNumber.trim(),
        guardianContact: guardianContact.trim(),
        admissionDate,
        monthlyFee: Number(monthlyFee),
        defaultDiscount: Number(defaultDiscount || 0),
        photoUrl,
        status,
        isSampleData: editingStudent?.isSampleData ?? false,
        createdBy: editingStudent?.createdBy ?? staffProfile?.uid ?? 'system',
      };
      await upsertStudent(payload, !editingStudent, photoFile);
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save student.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (st: Student) => {
    const nextStatus: StudentStatus = st.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await upsertStudent({ ...st, status: nextStatus }, false, null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setFormError(null);
    setStatusMsg(null);
    setDeleting(true);
    try {
      const deletedName = deleteTarget.studentName;
      await removeStudent(deleteTarget.id);
      setDeleteTarget(null);
      setStatusMsg(`Student "${deletedName}" has been deleted from the student directory.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not delete student.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const studentHistoryVouchers = useMemo(
    () => (historyStudent ? vouchers.filter((v) => v.studentId === historyStudent.id) : []),
    [historyStudent, vouchers]
  );
  const studentHistoryPayments = useMemo(
    () => (historyStudent ? payments.filter((p) => p.studentId === historyStudent.id) : []),
    [historyStudent, payments]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#6D0F24]">Student Directory</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {filteredStudents.length} of {students.length} students displayed · {settings.campusName || 'Pattoki Campus'}
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#6D0F24] text-white text-sm font-medium rounded-md hover:bg-[#861630] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Student</span>
          </button>
        )}
      </div>

      {statusMsg && (
        <div role="status" className="p-3.5 rounded-md bg-emerald-50 border border-emerald-200 text-sm text-[#166534]">
          {statusMsg}
        </div>
      )}

      {formError && !modalOpen && (
        <div role="alert" className="p-3.5 rounded-md bg-red-50 border border-red-200 text-sm text-[#991B1B]">
          {formError}
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-rose-100 rounded-lg p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <label htmlFor="student-search" className="sr-only">
            Search students
          </label>
          <input
            id="student-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student name, father name, roll no, or admission no..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-rose-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
          />
        </div>

        <label htmlFor="student-class-filter" className="sr-only">
          Filter by class
        </label>
        <select
          id="student-class-filter"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-rose-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
        >
          <option value="all">All Classes</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name}
            </option>
          ))}
        </select>

        <label htmlFor="student-section-filter" className="sr-only">
          Filter by section
        </label>
        <select
          id="student-section-filter"
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value as 'all' | 'A' | 'B')}
          className="px-3 py-2 text-sm border border-rose-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
        >
          <option value="all">All Sections (Girls & Boys)</option>
          <option value="A">Section A (Girls)</option>
          <option value="B">Section B (Boys)</option>
        </select>

        <label htmlFor="student-status-filter" className="sr-only">
          Filter by status
        </label>
        <select
          id="student-status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | StudentStatus)}
          className="px-3 py-2 text-sm border border-rose-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
        >
          <option value="all">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {/* Students Table */}
      <div className="bg-white border border-rose-100 rounded-lg overflow-hidden">
        {filteredStudents.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FDF4F6] border-b border-rose-100 text-xs font-semibold text-[#6D0F24]">
                  <th className="py-3 px-4">Student & Father Name</th>
                  <th className="py-3 px-3">Roll / Adm No</th>
                  <th className="py-3 px-3">Class</th>
                  <th className="py-3 px-3">Contacts</th>
                  {role !== 'Teacher' && <th className="py-3 px-3 text-right">Monthly Fee</th>}
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-50 text-sm">
                {filteredStudents.map((st) => (
                  <tr key={st.id} className="hover:bg-[#FDF4F6]/60">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {st.photoUrl ? (
                          <img
                            src={st.photoUrl}
                            alt={st.studentName}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-rose-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#6D0F24] text-white flex items-center justify-center text-xs font-bold shrink-0">
                            {st.studentName
                              .split(' ')
                              .map((w) => w[0])
                              .slice(0, 2)
                              .join('')
                              .toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900">
                            {st.studentName}
                            {st.isSampleData && (
                              <span className="ml-2 text-[11px] font-normal text-slate-400">
                                [Sample]
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500">S/D of {st.fatherName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      <div>Roll: {st.rollNumber}</div>
                      <div className="text-slate-500">{st.admissionNumber}</div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-slate-700">
                      <span className="font-medium">{st.className}</span>
                      <span className="text-xs text-slate-500 block">
                        {formatSectionLabel(st.section)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      <div>{st.contactNumber}</div>
                      <div className="text-slate-400">Guardian: {st.guardianContact}</div>
                    </td>
                    {role !== 'Teacher' && (
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-[#6D0F24]">{formatPKR(st.monthlyFee)}</div>
                        {st.defaultDiscount > 0 && (
                          <div className="text-xs text-slate-500">
                            Disc: {formatPKR(st.defaultDiscount)}
                          </div>
                        )}
                      </td>
                    )}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          st.status === 'Active' ? 'text-[#16A34A]' : 'text-slate-500'
                        }`}
                      >
                        {st.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {role !== 'Teacher' && (
                          <button
                            type="button"
                            aria-label={`View Fee History for ${st.studentName}`}
                            onClick={() => setHistoryStudent(st)}
                            className="p-1.5 text-slate-600 hover:text-[#6D0F24] hover:bg-[#FDF4F6] rounded cursor-pointer"
                            title="View Fee History"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                        {canWrite && (
                          <>
                            <button
                              type="button"
                              aria-label={`Edit ${st.studentName}`}
                              onClick={() => openEditModal(st)}
                              className="p-1.5 text-slate-600 hover:text-[#6D0F24] hover:bg-[#FDF4F6] rounded cursor-pointer"
                              title="Edit Student"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`${st.status === 'Active' ? 'Archive' : 'Activate'} ${st.studentName}`}
                              onClick={() => void handleArchiveToggle(st)}
                              className="p-1.5 text-slate-600 hover:text-[#D97706] hover:bg-amber-50 rounded cursor-pointer"
                              title={st.status === 'Active' ? 'Archive Student' : 'Reactivate Student'}
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            aria-label={`Delete ${st.studentName}`}
                            onClick={() => setDeleteTarget(st)}
                            className="p-1.5 text-slate-600 hover:text-[#9E1B32] hover:bg-rose-50 rounded cursor-pointer"
                            title="Delete Student"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-700">No students match your criteria.</p>
            <p className="text-xs text-slate-500 mt-1">
              Adjust your search filters or enroll a new student.
            </p>
          </div>
        )}
      </div>

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-modal-title"
            className="bg-white rounded-lg border border-rose-200 max-w-2xl w-full p-6 my-8"
          >
            <div className="flex items-center justify-between border-b border-rose-100 pb-4 mb-5">
              <h2 id="student-modal-title" className="font-display text-lg font-bold text-[#6D0F24]">
                {editingStudent ? `Edit Student · ${editingStudent.studentName}` : 'Enroll New Student'}
              </h2>
              <button
                type="button"
                aria-label="Close student modal"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-md text-slate-500 hover:bg-[#FDF4F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="stu-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Student Name *
                  </label>
                  <input
                    id="stu-name"
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="stu-father" className="block text-xs font-medium text-slate-700 mb-1">
                    Father Name *
                  </label>
                  <input
                    id="stu-father"
                    type="text"
                    required
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="stu-roll" className="block text-xs font-medium text-slate-700 mb-1">
                    Roll Number *
                  </label>
                  <input
                    id="stu-roll"
                    type="text"
                    required
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="stu-adm" className="block text-xs font-medium text-slate-700 mb-1">
                    Admission Number *
                  </label>
                  <input
                    id="stu-adm"
                    type="text"
                    required
                    value={admissionNumber}
                    onChange={(e) => setAdmissionNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="stu-class" className="block text-xs font-medium text-slate-700 mb-1">
                    Class *
                  </label>
                  <select
                    id="stu-class"
                    required
                    value={classId}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="">Select Class</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="stu-section" className="block text-xs font-medium text-slate-700 mb-1">
                    Section (Girls / Boys) *
                  </label>
                  <select
                    id="stu-section"
                    required
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {CAMPUS_SECTIONS.map((sec) => (
                      <option key={sec.code} value={sec.code}>
                        {sec.label}
                      </option>
                    ))}
                    {section && !CAMPUS_SECTIONS.some((s) => s.code === section) && (
                      <option value={section}>{formatSectionLabel(section)}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label htmlFor="stu-contact" className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Number *
                  </label>
                  <input
                    id="stu-contact"
                    type="text"
                    required
                    placeholder="0300-1234567"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="stu-guardian" className="block text-xs font-medium text-slate-700 mb-1">
                    Parent / Guardian Contact *
                  </label>
                  <input
                    id="stu-guardian"
                    type="text"
                    required
                    placeholder="0300-1234567"
                    value={guardianContact}
                    onChange={(e) => setGuardianContact(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="stu-adm-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Admission Date *
                  </label>
                  <input
                    id="stu-adm-date"
                    type="date"
                    required
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="stu-status" className="block text-xs font-medium text-slate-700 mb-1">
                    Student Status
                  </label>
                  <select
                    id="stu-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StudentStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="stu-fee" className="block text-xs font-medium text-slate-700 mb-1">
                    Monthly Tuition Fee (PKR) *
                  </label>
                  <input
                    id="stu-fee"
                    type="number"
                    min="0"
                    required
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="stu-discount" className="block text-xs font-medium text-slate-700 mb-1">
                    Monthly Discount / Scholarship (PKR)
                  </label>
                  <input
                    id="stu-discount"
                    type="number"
                    min="0"
                    value={defaultDiscount}
                    onChange={(e) => setDefaultDiscount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="stu-photo" className="block text-xs font-medium text-slate-700 mb-1">
                  Student Photo (optional, uploaded to Firebase Storage)
                </label>
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="stu-photo"
                    className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-slate-50 hover:bg-slate-100 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{photoFile ? photoFile.name : 'Choose Image File'}</span>
                  </label>
                  <input
                    id="stu-photo"
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                  {photoUrl && !photoFile && (
                    <span className="text-xs text-slate-500">Existing photo attached</span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-rose-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-rose-200 rounded-md hover:bg-[#FDF4F6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#6D0F24] rounded-md hover:bg-[#861630] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {saving ? 'Saving...' : editingStudent ? 'Save Changes' : 'Enroll Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-md w-full p-6">
            <h2 className="font-display text-lg font-bold text-[#6D0F24] mb-2">
              Confirm Student Deletion
            </h2>
            <p className="text-sm text-slate-600 mb-5">
              Are you sure you want to permanently delete <strong>{deleteTarget.studentName}</strong> (Adm No:{' '}
              {deleteTarget.admissionNumber})? Their student directory record will be removed, while
              any historical fee vouchers and payment receipts remain archived in the ledger.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm font-medium border border-rose-200 rounded-md text-slate-700 hover:bg-[#FDF4F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-sm font-semibold bg-[#9E1B32] text-white rounded-md hover:bg-[#7F1327] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Student'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Fee History Modal */}
      {historyStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-3xl w-full p-6 my-8">
            <div className="flex items-center justify-between border-b border-rose-100 pb-4 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#6D0F24]">
                  Student Fee History · {historyStudent.studentName}
                </h2>
                <p className="text-xs text-slate-500">
                  {historyStudent.className} · {formatSectionLabel(historyStudent.section)} · Roll{' '}
                  {historyStudent.rollNumber} · Adm {historyStudent.admissionNumber}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close fee history"
                onClick={() => setHistoryStudent(null)}
                className="p-1.5 rounded-md text-slate-500 hover:bg-[#FDF4F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-[#6D0F24] mb-2">Issued Fee Vouchers</h3>
                {studentHistoryVouchers.length > 0 ? (
                  <div className="overflow-x-auto border border-rose-100 rounded-md">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FDF4F6] border-b border-rose-100 text-[#6D0F24]">
                        <tr>
                          <th className="py-2 px-3">Voucher No</th>
                          <th className="py-2 px-3">Month</th>
                          <th className="py-2 px-3 text-right">Total Payable</th>
                          <th className="py-2 px-3 text-right">Paid</th>
                          <th className="py-2 px-3 text-right">Remaining</th>
                          <th className="py-2 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-50">
                        {studentHistoryVouchers.map((v) => (
                          <tr key={v.id}>
                            <td className="py-2 px-3 font-mono">{v.voucherNumber}</td>
                            <td className="py-2 px-3">{formatMonthLabel(v.feeMonth)}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">{formatPKR(v.totalPayable)}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-[#16A34A]">{formatPKR(v.amountPaid)}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-[#9E1B32]">{formatPKR(v.remainingBalance)}</td>
                            <td className="py-2 px-3 font-semibold">{v.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No vouchers generated for this student yet.</p>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#6D0F24] mb-2">Payment Receipts</h3>
                {studentHistoryPayments.length > 0 ? (
                  <div className="overflow-x-auto border border-rose-100 rounded-md">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FDF4F6] border-b border-rose-100 text-[#6D0F24]">
                        <tr>
                          <th className="py-2 px-3">Receipt No</th>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Month</th>
                          <th className="py-2 px-3">Method</th>
                          <th className="py-2 px-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-50">
                        {studentHistoryPayments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2 px-3 font-mono">{p.receiptNumber}</td>
                            <td className="py-2 px-3 font-mono">{p.paymentDate}</td>
                            <td className="py-2 px-3">{formatMonthLabel(p.feeMonth)}</td>
                            <td className="py-2 px-3">{p.method}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[#16A34A]">{formatPKR(p.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No payments recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
