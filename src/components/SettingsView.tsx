import React, { useState } from 'react';
import { Database, Save, Shield } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { StaffUser, UserRole } from '../types/academy';
import { ACADEMY_INFO } from '../utils/finance';
import { MonarchCrest } from './MonarchCrest';

export function SettingsView() {
  const {
    mode,
    settings,
    staffList,
    classes,
    updateSettings,
    updateStaffRole,
    loadSampleData,
  } = useAcademy();

  const [defaultDueDay, setDefaultDueDay] = useState(String(settings.defaultDueDay));
  const [lateFeeFlat, setLateFeeFlat] = useState(String(settings.lateFeeFlat));
  const [academicSession, setAcademicSession] = useState(settings.academicSession);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await updateSettings({
        ...settings,
        defaultDueDay: Math.min(28, Math.max(1, Number(defaultDueDay) || 10)),
        lateFeeFlat: Math.max(0, Number(lateFeeFlat) || 0),
        academicSession: academicSession.trim() || '2026-2027',
      });
      setMsg('Academy settings saved successfully.');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (user: StaffUser, nextRole: UserRole) => {
    await updateStaffRole(user.uid, {
      role: nextRole,
      active: user.active,
      assignedClasses: user.assignedClasses,
    });
  };

  const handleToggleActive = async (user: StaffUser) => {
    await updateStaffRole(user.uid, {
      role: user.role,
      active: !user.active,
      assignedClasses: user.assignedClasses,
    });
  };

  const handleToggleTeacherClass = async (user: StaffUser, classId: string) => {
    const exists = user.assignedClasses.includes(classId);
    const nextClasses = exists
      ? user.assignedClasses.filter((id) => id !== classId)
      : [...user.assignedClasses, classId];
    await updateStaffRole(user.uid, {
      role: user.role,
      active: user.active,
      assignedClasses: nextClasses,
    });
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#6D0F24]">
          Campus Settings & Role Access
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage fee defaults, staff roles (Administrator / Accountant / Teacher), and testing sample data
        </p>
      </div>

      {msg && (
        <div role="status" className="p-3.5 rounded-md bg-emerald-50 border border-emerald-200 text-sm text-[#166534]">
          {msg}
        </div>
      )}

      {/* Academy Brand & Signboard Card */}
      <div className="bg-white border border-rose-100 rounded-lg p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-1 bg-[#FAF7F8] border border-rose-100 rounded-lg p-2">
          <img
            src="/assets/aistudio/image_6afe8b61.png"
            alt="Monarch Academy Pattoki Campus Official Board"
            referrerPolicy="no-referrer"
            className="w-full h-auto rounded object-contain"
          />
        </div>
        <div className="md:col-span-2 flex items-start gap-4">
          <div className="w-14 h-14 rounded-lg bg-[#6D0F24] p-1 shrink-0">
            <MonarchCrest className="w-full h-full" variant="maroon" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#6D0F24]">
              {ACADEMY_INFO.name} · {ACADEMY_INFO.campus}
            </h2>
            <p className="text-sm text-slate-700">{ACADEMY_INFO.address}</p>
            <p className="text-xs font-mono font-semibold text-[#9E1B32]">
              Contact: {ACADEMY_INFO.phones}
            </p>
            <p className="text-xs text-slate-500">Programs: {ACADEMY_INFO.programs}</p>
          </div>
        </div>
      </div>

      {/* Campus & Fee Defaults */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-rose-100 rounded-lg p-6 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-[#6D0F24] border-b border-rose-100 pb-3">
          Academy & Billing Configuration
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-medium text-slate-500">Academy & Campus</p>
            <p className="font-semibold text-[#6D0F24] mt-1">
              {settings.academyName} · {settings.campusName}
            </p>
            <p className="text-xs text-slate-600">{settings.address}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Default Currency</p>
            <p className="font-mono font-semibold text-[#6D0F24] mt-1">{settings.currency} (Pakistani Rupees)</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label htmlFor="set-session" className="block text-xs font-medium text-slate-700 mb-1">
              Academic Session
            </label>
            <input
              id="set-session"
              type="text"
              value={academicSession}
              onChange={(e) => setAcademicSession(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="set-due-day" className="block text-xs font-medium text-slate-700 mb-1">
              Default Monthly Due Day (1–28)
            </label>
            <input
              id="set-due-day"
              type="number"
              min="1"
              max="28"
              value={defaultDueDay}
              onChange={(e) => setDefaultDueDay(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="set-late-fee" className="block text-xs font-medium text-slate-700 mb-1">
              Standard Late Fee (PKR)
            </label>
            <input
              id="set-late-fee"
              type="number"
              min="0"
              value={lateFeeFlat}
              onChange={(e) => setLateFeeFlat(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#6D0F24] text-white text-sm font-semibold rounded-md hover:bg-[#861630] cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Role-Based Staff Access */}
      <div className="bg-white border border-rose-100 rounded-lg p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-rose-100 pb-3">
          <Shield className="w-4 h-4 text-[#9E1B32]" />
          <h2 className="font-display text-base font-bold text-[#6D0F24]">
            Staff Role-Based Access Control (RBAC)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pr-4">Staff Member</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Assigned Classes (Teacher Scope)</th>
                <th className="py-2.5 pl-3 text-right">Account Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffList.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-slate-900">{u.displayName}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-3 px-3">
                    <select
                      aria-label={`Role for ${u.displayName}`}
                      value={u.role}
                      onChange={(e) => void handleRoleChange(u, e.target.value as UserRole)}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                    >
                      <option value="Administrator">Administrator</option>
                      <option value="Accountant">Accountant</option>
                      <option value="Teacher">Teacher</option>
                    </select>
                  </td>
                  <td className="py-3 px-3">
                    {u.role === 'Teacher' ? (
                      <div className="flex flex-wrap gap-2">
                        {classes.map((cls) => (
                          <label key={cls.id} className="inline-flex items-center gap-1 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={u.assignedClasses.includes(cls.id)}
                              onChange={() => void handleToggleTeacherClass(u, cls.id)}
                            />
                            <span>{cls.name}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">All classes authorized</span>
                    )}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(u)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded border cursor-pointer ${
                        u.active
                          ? 'border-emerald-300 text-[#16A34A] bg-emerald-50'
                          : 'border-slate-300 text-slate-600 bg-slate-100'
                      }`}
                    >
                      {u.active ? 'Active' : 'Suspended'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Testing Sample Data Utility */}
      <div className="bg-white border border-rose-100 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#6D0F24]">
            Testing Sample Dataset
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            {mode === 'live'
              ? 'Seed clearly labeled [Sample] classes, 6 students, vouchers, and receipts into Cloud Firestore for workflow testing.'
              : 'Reset the interactive sandbox workspace to the initial sample testing records.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadSampleData()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#6D0F24] text-[#6D0F24] text-xs font-semibold rounded-md hover:bg-rose-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Database className="w-4 h-4" />
          <span>{mode === 'live' ? 'Load Testing Sample Data' : 'Reset Sandbox Sample Data'}</span>
        </button>
      </div>
    </div>
  );
}
