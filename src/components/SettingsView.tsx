import React, { useEffect, useState } from 'react';
import {
  Building2,
  Database,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  UserCog,
  UserPlus,
} from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { StaffUser, UserRole } from '../types/academy';
import { ACADEMY_INFO } from '../utils/finance';
import { MonarchCrest } from './MonarchCrest';

const DEFAULT_AVATAR = '/src/assets/images/staff_admin_avatar_1796750938581.jpg';

export function SettingsView() {
  const {
    mode,
    staffProfile,
    settings,
    staffList,
    staffInvites,
    classes,
    updateSettings,
    updateAdminProfile,
    updateStaffRole,
    removeStaffAccount,
    inviteStaffByEmail,
    removeStaffInvite,
    loadSampleData,
  } = useAcademy();

  // Admin Profile draft state
  const [adminName, setAdminName] = useState(staffProfile?.displayName ?? '');
  const [adminPhotoUrl, setAdminPhotoUrl] = useState(staffProfile?.photoUrl ?? '');
  const [adminPhotoFile, setAdminPhotoFile] = useState<File | null>(null);
  const [adminPhotoPreview, setAdminPhotoPreview] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Institute & Billing draft state
  const [academyName, setAcademyName] = useState(settings.academyName);
  const [campusName, setCampusName] = useState(settings.campusName);
  const [address, setAddress] = useState(settings.address);
  const [phones, setPhones] = useState(settings.phones ?? ACADEMY_INFO.phones);
  const [programs, setPrograms] = useState(settings.programs ?? ACADEMY_INFO.programs);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl ?? '');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [defaultDueDay, setDefaultDueDay] = useState(String(settings.defaultDueDay));
  const [lateFeeFlat, setLateFeeFlat] = useState(String(settings.lateFeeFlat));
  const [academicSession, setAcademicSession] = useState(settings.academicSession);
  const [saving, setSaving] = useState(false);

  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Admin Invitation / Grant Role by Email state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('Administrator');
  const [inviteClasses, setInviteClasses] = useState<string[]>([]);
  const [inviting, setInviting] = useState(false);

  // Delete Staff/Admin Account Modal state
  const [deleteStaffTarget, setDeleteStaffTarget] = useState<StaffUser | null>(null);
  const [deletingStaff, setDeletingStaff] = useState(false);

  useEffect(() => {
    setAdminName(staffProfile?.displayName ?? '');
    setAdminPhotoUrl(staffProfile?.photoUrl ?? '');
    setAdminPhotoFile(null);
    setAdminPhotoPreview('');
  }, [staffProfile?.displayName, staffProfile?.photoUrl]);

  useEffect(() => {
    setAcademyName(settings.academyName);
    setCampusName(settings.campusName);
    setAddress(settings.address);
    setPhones(settings.phones ?? ACADEMY_INFO.phones);
    setPrograms(settings.programs ?? ACADEMY_INFO.programs);
    setLogoUrl(settings.logoUrl ?? '');
    setLogoFile(null);
    setLogoPreview('');
    setDefaultDueDay(String(settings.defaultDueDay));
    setLateFeeFlat(String(settings.lateFeeFlat));
    setAcademicSession(settings.academicSession);
  }, [settings]);

  const handleSelectAvatar = (file: File | null) => {
    setAdminPhotoFile(file);
    if (!file) {
      setAdminPhotoPreview('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAdminPhotoPreview(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(file);
  };

  const handleSelectLogo = (file: File | null) => {
    setLogoFile(file);
    if (!file) {
      setLogoPreview('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoPreview(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setMsg(null);
    setErrMsg(null);
    try {
      await updateAdminProfile(
        {
          displayName: adminName,
          photoUrl: adminPhotoUrl,
        },
        adminPhotoFile
      );
      setAdminPhotoFile(null);
      setAdminPhotoPreview('');
      setMsg('Admin profile updated successfully.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to update admin profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErrMsg(null);
    try {
      await updateSettings(
        {
          ...settings,
          academyName: academyName.trim() || ACADEMY_INFO.name,
          campusName: campusName.trim() || ACADEMY_INFO.campus,
          address: address.trim() || ACADEMY_INFO.address,
          phones: phones.trim(),
          programs: programs.trim(),
          logoUrl,
          defaultDueDay: Math.min(28, Math.max(1, Number(defaultDueDay) || 10)),
          lateFeeFlat: Math.max(0, Number(lateFeeFlat) || 0),
          academicSession: academicSession.trim() || '2026-2027',
        },
        logoFile
      );
      setLogoFile(null);
      setLogoPreview('');
      setMsg('Institute branding & billing settings saved successfully.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to save institute settings.');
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

  const handleMakeAdmin = async (user: StaffUser) => {
    setMsg(null);
    setErrMsg(null);
    try {
      await updateStaffRole(user.uid, {
        role: 'Administrator',
        active: true,
        assignedClasses: [],
      });
      setMsg(`${user.displayName} (${user.email}) has been granted Administrator privileges.`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to promote account to Administrator.');
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    setInviting(true);
    try {
      await inviteStaffByEmail({
        email: inviteEmail,
        role: inviteRole,
        assignedClasses: inviteRole === 'Teacher' ? inviteClasses : [],
      });
      setMsg(`Access granted for ${inviteEmail.trim().toLowerCase()} as ${inviteRole}.`);
      setInviteEmail('');
      setInviteClasses([]);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to assign staff access.');
    } finally {
      setInviting(false);
    }
  };

  const handleConfirmDeleteStaff = async () => {
    if (!deleteStaffTarget) return;
    setDeletingStaff(true);
    setMsg(null);
    setErrMsg(null);
    try {
      const deletedEmail = deleteStaffTarget.email;
      await removeStaffAccount(deleteStaffTarget.uid);
      setDeleteStaffTarget(null);
      setMsg(`Account ${deletedEmail} has been deleted.`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to delete account.');
      setDeleteStaffTarget(null);
    } finally {
      setDeletingStaff(false);
    }
  };

  const activeAvatarSrc = adminPhotoPreview || adminPhotoUrl || DEFAULT_AVATAR;
  const activeLogoSrc = logoPreview || logoUrl;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#6D0F24]">
          Admin Profile, Institute Branding & Settings
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Customize administrator profile, upload institute logo, edit campus details, and manage staff roles
        </p>
      </div>

      {msg && (
        <div role="status" className="p-3.5 rounded-md bg-emerald-50 border border-emerald-200 text-sm text-[#166534]">
          {msg}
        </div>
      )}

      {errMsg && (
        <div role="alert" className="p-3.5 rounded-md bg-red-50 border border-red-200 text-sm text-[#991B1B]">
          {errMsg}
        </div>
      )}

      {/* Admin Profile Settings */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-rose-100 rounded-lg p-6 space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-rose-100 pb-3">
          <UserCog className="w-4 h-4 text-[#9E1B32]" />
          <h2 className="font-display text-base font-bold text-[#6D0F24]">
            Admin Profile Settings
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="flex items-center gap-4">
            <img
              src={activeAvatarSrc}
              alt={adminName || 'Admin profile'}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border-2 border-[#6D0F24]/30 shrink-0"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="admin-avatar-upload"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-rose-200 rounded-md bg-[#FDF4F6] text-[#6D0F24] hover:bg-rose-100 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{adminPhotoFile ? adminPhotoFile.name : 'Upload Profile Image'}</span>
                </label>
                <input
                  id="admin-avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleSelectAvatar(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
                {(adminPhotoUrl || adminPhotoPreview) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminPhotoUrl('');
                      setAdminPhotoFile(null);
                      setAdminPhotoPreview('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Photo</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                JPG, PNG, or WEBP up to 2 MB. Shown in the sidebar & audit records.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="admin-display-name" className="block text-xs font-medium text-slate-700 mb-1">
              Admin Display Name *
            </label>
            <input
              id="admin-display-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <p className="block text-xs font-medium text-slate-700 mb-1">
              Signed-in Account & Role
            </p>
            <div className="px-3 py-2 text-sm bg-[#FAF7F8] border border-rose-100 rounded-md text-slate-700 flex items-center justify-between gap-2">
              <span className="truncate">{staffProfile?.email}</span>
              <span className="text-xs font-semibold text-[#6D0F24] shrink-0">
                {staffProfile?.role}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#9E1B32] text-white text-sm font-semibold rounded-md hover:bg-[#7F1327] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Saving Profile...' : 'Save Admin Profile'}</span>
          </button>
        </div>
      </form>

      {/* Institute Branding, Logo & Billing Configuration */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-rose-100 rounded-lg p-6 space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-rose-100 pb-3">
          <Building2 className="w-4 h-4 text-[#9E1B32]" />
          <h2 className="font-display text-base font-bold text-[#6D0F24]">
            Institute Logo, Branding & Billing Configuration
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-[#FAF7F8] border border-rose-100 rounded-lg p-4">
          <div className="w-16 h-16 rounded-lg bg-[#6D0F24] p-1 shrink-0 flex items-center justify-center overflow-hidden border border-[#F5C542]/60">
            {activeLogoSrc ? (
              <img
                src={activeLogoSrc}
                alt={academyName || 'Institute Logo'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain bg-white rounded"
              />
            ) : (
              <MonarchCrest className="w-full h-full" variant="maroon" />
            )}
          </div>
          <div className="space-y-2 flex-1 min-w-0">
            <div>
              <h3 className="font-display text-base font-bold text-[#6D0F24] truncate">
                {academyName || ACADEMY_INFO.name} · {campusName || ACADEMY_INFO.campus}
              </h3>
              <p className="text-xs text-slate-600 truncate">{address || ACADEMY_INFO.address}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="institute-logo-upload"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-rose-200 rounded-md bg-white text-[#6D0F24] hover:bg-rose-50 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{logoFile ? logoFile.name : 'Upload Institute Logo'}</span>
              </label>
              <input
                id="institute-logo-upload"
                type="file"
                accept="image/*"
                onChange={(e) => handleSelectLogo(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
              {(logoUrl || logoPreview) && (
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl('');
                    setLogoFile(null);
                    setLogoPreview('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Use Default Crest</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Displayed across the sidebar, fee vouchers, payment receipts, and exported reports.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-academy-name" className="block text-xs font-medium text-slate-700 mb-1">
              Institute Name *
            </label>
            <input
              id="set-academy-name"
              type="text"
              required
              maxLength={100}
              value={academyName}
              onChange={(e) => setAcademyName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="set-campus-name" className="block text-xs font-medium text-slate-700 mb-1">
              Campus Name *
            </label>
            <input
              id="set-campus-name"
              type="text"
              required
              maxLength={100}
              value={campusName}
              onChange={(e) => setCampusName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="set-address" className="block text-xs font-medium text-slate-700 mb-1">
              Campus Address *
            </label>
            <input
              id="set-address"
              type="text"
              required
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="set-phones" className="block text-xs font-medium text-slate-700 mb-1">
              Contact Phone Numbers
            </label>
            <input
              id="set-phones"
              type="text"
              maxLength={100}
              value={phones}
              onChange={(e) => setPhones(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="set-programs" className="block text-xs font-medium text-slate-700 mb-1">
              Academic Programs
            </label>
            <input
              id="set-programs"
              type="text"
              maxLength={200}
              value={programs}
              onChange={(e) => setPrograms(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-rose-50">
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
              Standard Late Fee ({settings.currency})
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
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#6D0F24] text-white text-sm font-semibold rounded-md hover:bg-[#861630] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Settings...' : 'Save Institute & Billing Settings'}</span>
          </button>
        </div>
      </form>

      {/* Role-Based Staff & Admin Management */}
      <div className="bg-white border border-rose-100 rounded-lg p-6 space-y-6">
        <div className="flex items-center gap-2 border-b border-rose-100 pb-3">
          <Shield className="w-4 h-4 text-[#9E1B32]" />
          <h2 className="font-display text-base font-bold text-[#6D0F24]">
            Admin & Staff Access Management (RBAC)
          </h2>
        </div>

        {/* Add / Pre-Authorize Any Email as Admin or Staff */}
        <form
          onSubmit={handleInviteSubmit}
          className="p-4 rounded-lg bg-[#FAF7F8] border border-rose-100 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6D0F24]">
            <UserPlus className="w-4 h-4 text-[#9E1B32]" />
            <span>Grant Admin or Staff Role by Email</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label htmlFor="invite-email" className="block text-xs font-medium text-slate-700 mb-1">
                Google Account Email *
              </label>
              <input
                id="invite-email"
                type="email"
                required
                placeholder="e.g. principal@monarchacademy.edu.pk"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="invite-role" className="block text-xs font-medium text-slate-700 mb-1">
                Assign Role *
              </label>
              <div className="flex gap-2">
                <select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Administrator">Administrator</option>
                  <option value="Accountant">Accountant</option>
                  <option value="Teacher">Teacher</option>
                </select>
                <button
                  type="submit"
                  disabled={inviting}
                  className="px-4 py-2 text-xs font-semibold bg-[#6D0F24] text-white rounded-md hover:bg-[#861630] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {inviting ? 'Saving...' : 'Grant Access'}
                </button>
              </div>
            </div>
          </div>

          {inviteRole === 'Teacher' && classes.length > 0 && (
            <div className="pt-1">
              <p className="text-[11px] font-medium text-slate-600 mb-1.5">
                Assign Teacher Classes:
              </p>
              <div className="flex flex-wrap gap-3">
                {classes.map((cls) => (
                  <label key={cls.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inviteClasses.includes(cls.id)}
                      onChange={() =>
                        setInviteClasses((prev) =>
                          prev.includes(cls.id) ? prev.filter((id) => id !== cls.id) : [...prev, cls.id]
                        )
                      }
                    />
                    <span>{cls.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {staffInvites.length > 0 && (
            <div className="pt-2 border-t border-rose-100 space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-600">
                Pre-Authorized Accounts Pending First Sign-In ({staffInvites.length}):
              </p>
              <div className="flex flex-wrap gap-2">
                {staffInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="inline-flex items-center gap-2 px-2.5 py-1 text-xs bg-white border border-rose-200 rounded-md"
                  >
                    <span className="font-mono text-slate-800">{inv.email}</span>
                    <span className="font-semibold text-[#6D0F24]">· {inv.role}</span>
                    <button
                      type="button"
                      aria-label={`Remove invite for ${inv.email}`}
                      onClick={() => void removeStaffInvite(inv.id)}
                      className="text-slate-400 hover:text-[#DC2626] cursor-pointer"
                      title="Revoke pre-authorized access"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pr-4">Staff Member</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Assigned Classes (Teacher Scope)</th>
                <th className="py-2.5 px-3">Account Status</th>
                <th className="py-2.5 pl-3 text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffList.map((u) => {
                const isSelf = u.uid === staffProfile?.uid;
                return (
                  <tr key={u.uid}>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-900">
                        {u.displayName}{' '}
                        {isSelf && (
                          <span className="text-[11px] font-semibold text-[#9E1B32]">(You)</span>
                        )}
                      </div>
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
                    <td className="py-3 px-3">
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
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {u.role !== 'Administrator' && (
                          <button
                            type="button"
                            onClick={() => void handleMakeAdmin(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-[#6D0F24]/30 text-[#6D0F24] bg-[#FDF4F6] rounded hover:bg-rose-100 cursor-pointer"
                            title="Promote to Administrator"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Make Admin</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Delete account ${u.email}`}
                          onClick={() => setDeleteStaffTarget(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-red-200 text-[#DC2626] bg-red-50/70 rounded hover:bg-red-100 cursor-pointer"
                          title={isSelf ? 'Delete your admin account' : 'Delete staff/admin account'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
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

      {/* Delete Staff / Admin Account Confirmation Modal */}
      {deleteStaffTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="bg-white rounded-lg border border-rose-200 max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#6D0F24]">
              {deleteStaffTarget.uid === staffProfile?.uid
                ? 'Delete Your Admin Account?'
                : 'Delete Staff / Admin Account?'}
            </h2>
            <p className="text-sm text-slate-600">
              Permanently remove <strong>{deleteStaffTarget.displayName}</strong> (
              <span className="font-mono text-xs">{deleteStaffTarget.email}</span> ·{' '}
              <strong>{deleteStaffTarget.role}</strong>) from Monarch Academy staff access?
              {deleteStaffTarget.uid === staffProfile?.uid && (
                <span className="block mt-2 text-xs font-semibold text-[#9E1B32]">
                  Warning: Deleting your currently signed-in Admin account will immediately sign you out.
                </span>
              )}
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteStaffTarget(null)}
                className="px-4 py-2 text-sm border border-rose-200 rounded-md hover:bg-[#FDF4F6]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingStaff}
                onClick={() => void handleConfirmDeleteStaff()}
                className="px-4 py-2 text-sm font-semibold bg-[#DC2626] text-white rounded-md hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {deletingStaff ? 'Deleting...' : 'Delete Account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
