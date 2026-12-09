import React, { useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { AcademyClass } from '../types/academy';
import { formatPKR, formatSectionLabel, normalizeSectionCode } from '../utils/finance';

export function ClassesAndFeesView({ mode }: { mode: 'classes' | 'fee-structure' }) {
  const { staffProfile, classes, students, upsertClass, removeClass } = useAcademy();
  const isAdmin = staffProfile?.role === 'Administrator';

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AcademyClass | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [hasSectionA, setHasSectionA] = useState(true);
  const [hasSectionB, setHasSectionB] = useState(true);
  const [sortOrder, setSortOrder] = useState('1');
  const [monthlyTuitionFee, setMonthlyTuitionFee] = useState('3500');
  const [admissionFee, setAdmissionFee] = useState('4000');
  const [registrationFee, setRegistrationFee] = useState('1000');
  const [examFee, setExamFee] = useState('700');
  const [computerFee, setComputerFee] = useState('400');
  const [miscCharges, setMiscCharges] = useState('250');

  const openAdd = () => {
    setEditing(null);
    setName('');
    setHasSectionA(true);
    setHasSectionB(true);
    setSortOrder(String(classes.length + 1));
    setMonthlyTuitionFee('3500');
    setAdmissionFee('4000');
    setRegistrationFee('1000');
    setExamFee('700');
    setComputerFee('400');
    setMiscCharges('250');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (cls: AcademyClass) => {
    setEditing(cls);
    setName(cls.name);
    const normalized = cls.sections.map((s) => normalizeSectionCode(s));
    setHasSectionA(normalized.includes('A') || cls.sections.length === 0);
    setHasSectionB(normalized.includes('B'));
    setSortOrder(String(cls.sortOrder));
    setMonthlyTuitionFee(String(cls.monthlyTuitionFee));
    setAdmissionFee(String(cls.admissionFee));
    setRegistrationFee(String(cls.registrationFee));
    setExamFee(String(cls.examFee));
    setComputerFee(String(cls.computerFee));
    setMiscCharges(String(cls.miscCharges));
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Class name is required.');
      return;
    }
    const sections: string[] = [];
    if (hasSectionA) sections.push('A');
    if (hasSectionB) sections.push('B');
    if (sections.length === 0) {
      setError('Please select at least one section (Section A — Girls or Section B — Boys).');
      return;
    }

    const nums = [
      monthlyTuitionFee,
      admissionFee,
      registrationFee,
      examFee,
      computerFee,
      miscCharges,
    ].map(Number);
    if (nums.some((n) => !Number.isFinite(n) || n < 0)) {
      setError('All fee values must be valid non-negative numbers.');
      return;
    }

    setSaving(true);
    try {
      const id =
        editing?.id ??
        `cls_${trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36)}`;
      await upsertClass(
        {
          id,
          name: trimmedName,
          sections,
          monthlyTuitionFee: nums[0],
          admissionFee: nums[1],
          registrationFee: nums[2],
          examFee: nums[3],
          computerFee: nums[4],
          miscCharges: nums[5],
          sortOrder: Math.min(1000, Math.max(0, Math.round(Number(sortOrder) || 0))),
          isSampleData: editing?.isSampleData ?? false,
        },
        !editing
      );
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save class.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cls: AcademyClass) => {
    setError(null);
    try {
      await removeClass(cls.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete class.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#6D0F24]">
            {mode === 'classes' ? 'Classes & Sections (Girls / Boys)' : 'Class-wise Fee Structure (PKR)'}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Section A is designated for Girls and Section B is designated for Boys across campus classes
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#6D0F24] text-white text-sm font-medium rounded-md hover:bg-[#861630] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Class</span>
          </button>
        )}
      </div>

      {error && !modalOpen && (
        <div role="alert" className="p-3.5 rounded-md bg-red-50 border border-red-200 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      <div className="bg-white border border-rose-100 rounded-lg overflow-hidden">
        {classes.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FDF4F6] border-b border-rose-100 text-xs font-semibold text-[#6D0F24]">
                  <th className="py-3 px-4">Class Name</th>
                  <th className="py-3 px-3">Sections (A Girls / B Boys)</th>
                  <th className="py-3 px-3 text-right">Sec A (Girls)</th>
                  <th className="py-3 px-3 text-right">Sec B (Boys)</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-right">Monthly Tuition</th>
                  <th className="py-3 px-3 text-right">Admission</th>
                  <th className="py-3 px-3 text-right">Exam / Comp / Misc</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-50 text-sm">
                {classes.map((cls) => {
                  const classActive = students.filter((s) => s.classId === cls.id && s.status === 'Active');
                  const girlsCount = classActive.filter((s) => normalizeSectionCode(s.section) === 'A').length;
                  const boysCount = classActive.filter((s) => normalizeSectionCode(s.section) === 'B').length;
                  const totalExtras = cls.examFee + cls.computerFee + cls.miscCharges;
                  return (
                    <tr key={cls.id} className="hover:bg-[#FDF4F6]/60">
                      <td className="py-3 px-4 font-semibold text-[#6D0F24] whitespace-nowrap">
                        {cls.name}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                        {cls.sections.map((s) => formatSectionLabel(s, true)).join(' · ')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#6D0F24] font-medium">
                        {girlsCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 font-medium">
                        {boysCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                        {classActive.length}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#6D0F24] whitespace-nowrap">
                        {formatPKR(cls.monthlyTuitionFee)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatPKR(cls.admissionFee)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatPKR(totalExtras)}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Edit ${cls.name}`}
                              onClick={() => openEdit(cls)}
                              className="p-1.5 text-slate-600 hover:text-[#6D0F24] hover:bg-[#FDF4F6] rounded cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${cls.name}`}
                              onClick={() => void handleDelete(cls)}
                              className="p-1.5 text-slate-600 hover:text-[#9E1B32] hover:bg-rose-50 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-sm text-slate-500">
            No classes configured yet. Click &ldquo;Add Class&rdquo; to create your fee structure.
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-xl w-full p-6 my-8">
            <div className="flex items-center justify-between border-b border-rose-100 pb-4 mb-5">
              <h2 className="font-display text-lg font-bold text-[#6D0F24]">
                {editing ? `Edit ${editing.name} Fee Structure` : 'Add Class & Fee Structure'}
              </h2>
              <button
                type="button"
                aria-label="Close class modal"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-md text-slate-500 hover:bg-[#FDF4F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div role="alert" className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="cls-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Class Name *
                  </label>
                  <input
                    id="cls-name"
                    type="text"
                    required
                    placeholder="e.g. Class 9"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="cls-order" className="block text-xs font-medium text-slate-700 mb-1">
                    Display Order
                  </label>
                  <input
                    id="cls-order"
                    type="number"
                    min="0"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <p className="block text-xs font-medium text-slate-700 mb-2">
                  Campus Sections *
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center gap-2.5 p-3 rounded-md border border-rose-200 bg-[#FAF7F8] text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasSectionA}
                      onChange={(e) => setHasSectionA(e.target.checked)}
                    />
                    <span className="font-medium text-[#6D0F24]">Section A (Girls)</span>
                  </label>
                  <label className="flex items-center gap-2.5 p-3 rounded-md border border-rose-200 bg-[#FAF7F8] text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasSectionB}
                      onChange={(e) => setHasSectionB(e.target.checked)}
                    />
                    <span className="font-medium text-slate-800">Section B (Boys)</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label htmlFor="cls-tuition" className="block text-xs font-medium text-slate-700 mb-1">
                    Monthly Tuition (PKR)
                  </label>
                  <input
                    id="cls-tuition"
                    type="number"
                    min="0"
                    required
                    value={monthlyTuitionFee}
                    onChange={(e) => setMonthlyTuitionFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="cls-adm" className="block text-xs font-medium text-slate-700 mb-1">
                    Admission Fee (PKR)
                  </label>
                  <input
                    id="cls-adm"
                    type="number"
                    min="0"
                    required
                    value={admissionFee}
                    onChange={(e) => setAdmissionFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="cls-reg" className="block text-xs font-medium text-slate-700 mb-1">
                    Registration Fee (PKR)
                  </label>
                  <input
                    id="cls-reg"
                    type="number"
                    min="0"
                    required
                    value={registrationFee}
                    onChange={(e) => setRegistrationFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="cls-exam" className="block text-xs font-medium text-slate-700 mb-1">
                    Examination Fee (PKR)
                  </label>
                  <input
                    id="cls-exam"
                    type="number"
                    min="0"
                    required
                    value={examFee}
                    onChange={(e) => setExamFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="cls-comp" className="block text-xs font-medium text-slate-700 mb-1">
                    Computer Fee (PKR)
                  </label>
                  <input
                    id="cls-comp"
                    type="number"
                    min="0"
                    required
                    value={computerFee}
                    onChange={(e) => setComputerFee(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="cls-misc" className="block text-xs font-medium text-slate-700 mb-1">
                    Misc Charges (PKR)
                  </label>
                  <input
                    id="cls-misc"
                    type="number"
                    min="0"
                    required
                    value={miscCharges}
                    onChange={(e) => setMiscCharges(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-rose-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-rose-200 rounded-md text-slate-700 hover:bg-[#FDF4F6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold bg-[#6D0F24] text-white rounded-md hover:bg-[#861630] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Class Structure'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
