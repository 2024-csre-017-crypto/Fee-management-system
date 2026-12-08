import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, Building2, Lock, Phone } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { UserRole } from '../types/academy';
import { ACADEMY_INFO } from '../utils/finance';
import { MonarchCrest } from './MonarchCrest';

export function LoginScreen() {
  const { signInWithGoogle, enterSandboxMode, error, clearError } = useAcademy();
  const [signingIn, setSigningIn] = useState(false);
  const [sandboxRole, setSandboxRole] = useState<UserRole>('Administrator');

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    clearError();
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F8] flex flex-col lg:flex-row">
      {/* Left Institutional Maroon & White Panel */}
      <div className="lg:w-[54%] bg-[#6D0F24] text-white relative overflow-hidden flex flex-col justify-between p-8 lg:p-12">
        <div className="absolute inset-0 bg-gradient-to-br from-[#520819] via-[#6D0F24] to-[#8C1530]" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-lg bg-white p-1 shrink-0 border border-[#F5C542]/60">
            <MonarchCrest className="w-full h-full" variant="maroon" />
          </div>
          <div>
            <p className="font-display font-bold text-xl tracking-wide text-white">
              {ACADEMY_INFO.name}
            </p>
            <p className="text-xs font-medium text-rose-100">
              {ACADEMY_INFO.campus} · {ACADEMY_INFO.address}
            </p>
          </div>
        </div>

        <div className="relative z-10 my-8 lg:my-0 max-w-xl space-y-6">
          {/* Official Academy Signboard Preview */}
          <div className="bg-white rounded-lg p-2 border border-[#F5C542]/70 shadow-sm">
            <img
              src="/assets/aistudio/image_6afe8b61.png"
              alt="Monarch Academy Pattoki Campus Official Board"
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-48 object-contain rounded"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-[#FDE68A] mb-2 tracking-wide">
              Smart Fee Management & Financial Ledger
            </p>
            <h1 className="font-display text-2xl lg:text-3xl font-bold leading-tight text-white mb-3 [text-wrap:balance]">
              Transparent fee collection, three-copy vouchers, and real-time campus ledger.
            </h1>
            <p className="text-sm text-rose-100/90 leading-relaxed">
              Built for administration, accounts, and faculty at Pattoki Campus ({ACADEMY_INFO.programs}).
              Every receipt, voucher balance, and audit correction is verified in Pakistani Rupees (PKR).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/15 pt-5">
            <div>
              <p className="text-xs text-rose-200 mb-1">Administrator</p>
              <p className="text-sm font-semibold text-white">Full Ledger & RBAC</p>
            </div>
            <div>
              <p className="text-xs text-rose-200 mb-1">Accountant</p>
              <p className="text-sm font-semibold text-white">Vouchers & Receipts</p>
            </div>
            <div>
              <p className="text-xs text-rose-200 mb-1">Teacher</p>
              <p className="text-sm font-semibold text-white">Assigned Class Roster</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-rose-100/85 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#FDE68A] shrink-0" />
            <span>Monarch Academy Pattoki Campus · Currency: PKR</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Phone className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" />
            <span>{ACADEMY_INFO.phones}</span>
          </span>
        </div>
      </div>

      {/* Right White Authentication Panel */}
      <div className="lg:w-[46%] flex items-center justify-center p-6 sm:p-10 lg:p-16 bg-white">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold text-[#6D0F24] mb-2">
              Staff Portal Sign In
            </h2>
            <p className="text-sm text-slate-600">
              Authenticate with your authorized academy Google account to access Cloud Firestore
              records.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-md bg-rose-50 border border-rose-200 text-sm text-[#6D0F24]"
            >
              <p className="font-semibold mb-1">Sign-in Notice</p>
              <p>{error}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={signingIn}
            className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-[#6D0F24] text-white font-semibold text-sm rounded-md hover:bg-[#861630] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>{signingIn ? 'Signing in with Google...' : 'Sign in with Google'}</span>
          </button>

          <div className="my-8 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium text-slate-500">Testing & Evaluation Sandbox</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="p-5 rounded-lg border border-rose-200/80 bg-[#FAF7F8]">
            <div className="flex items-start gap-3 mb-4">
              <ShieldCheck className="w-5 h-5 text-[#9E1B32] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[#6D0F24]">
                  Interactive Demo Workspace (Sample Data)
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Explore student enrollment, 3-copy fee vouchers, payment collection, defaulters,
                  and Gemini AI insights locally with clearly marked test records.
                </p>
              </div>
            </div>

            <div className="mb-4">
              <label
                htmlFor="sandbox-role-select"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Preview Role
              </label>
              <select
                id="sandbox-role-select"
                value={sandboxRole}
                onChange={(e) => setSandboxRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
              >
                <option value="Administrator">Administrator (Full Access)</option>
                <option value="Accountant">Accountant (Vouchers, Payments & Reports)</option>
                <option value="Teacher">Teacher (Assigned Students Only)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => enterSandboxMode(sandboxRole)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-[#6D0F24] text-[#6D0F24] text-sm font-semibold rounded-md hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <span>Open Interactive Demo Workspace</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>

          <p className="mt-6 text-xs text-slate-500 text-center">
            {ACADEMY_INFO.name} · {ACADEMY_INFO.address}
          </p>
        </div>
      </div>
    </div>
  );
}
