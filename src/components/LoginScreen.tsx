import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Lock, ShieldCheck } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { UserRole } from '../types/academy';
import { ACADEMY_INFO } from '../utils/finance';
import { MonarchCrest } from './MonarchCrest';

export function LoginScreen() {
  const { signInWithGoogle, enterSandboxMode, error, clearError } = useAcademy();
  const [signingIn, setSigningIn] = useState(false);
  const [sandboxOpen, setSandboxOpen] = useState(false);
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
    <div className="min-h-screen bg-[#FAF7F8] flex flex-col items-center justify-center p-4 sm:p-6 relative">
      {/* Subtle architectural maroon top accent bar */}
      <div className="fixed inset-x-0 top-0 h-1.5 bg-[#6D0F24]" />

      <div className="w-full max-w-md bg-white border border-rose-200 rounded-xl shadow-sm overflow-hidden">
        {/* Clean Maroon Header Band */}
        <div className="bg-[#6D0F24] text-white px-6 py-7 text-center border-b-2 border-[#F5C542]">
          <div className="w-16 h-16 mx-auto rounded-lg bg-white p-1.5 shadow-sm mb-3 flex items-center justify-center">
            <MonarchCrest className="w-full h-full" variant="maroon" />
          </div>
          <h1 className="font-display text-xl font-bold tracking-wide text-white">
            {ACADEMY_INFO.name}
          </h1>
          <p className="text-xs font-semibold tracking-wider text-[#FDE68A] mt-0.5">
            {ACADEMY_INFO.campus}
          </p>
          <p className="text-[11px] text-rose-100/90 mt-1.5">
            {ACADEMY_INFO.address}
          </p>
        </div>

        {/* Minimal Staff Sign-In Body */}
        <div className="p-6 sm:p-7 space-y-5">
          <div className="text-center">
            <h2 className="font-display text-lg font-bold text-[#6D0F24]">
              Fee Management Portal
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Sign in with your authorized academy Google account
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-[#6D0F24]"
            >
              <p className="font-semibold mb-0.5">Sign-in Notice</p>
              <p>{error}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={signingIn}
            className="w-full flex items-center justify-center gap-2.5 px-5 py-3 bg-[#6D0F24] text-white font-semibold text-sm rounded-lg hover:bg-[#861630] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>{signingIn ? 'Signing in with Google...' : 'Sign in with Google'}</span>
          </button>

          {/* Compact Collapsible Testing Sandbox */}
          <div className="pt-3 border-t border-rose-100">
            <button
              type="button"
              aria-expanded={sandboxOpen}
              onClick={() => setSandboxOpen((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-medium text-slate-500 hover:text-[#6D0F24] py-1 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9E1B32]" />
                <span>Testing & Evaluation Workspace</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${sandboxOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {sandboxOpen && (
              <div className="mt-3 p-3.5 rounded-lg bg-[#FAF7F8] border border-rose-100 space-y-3">
                <div>
                  <label
                    htmlFor="sandbox-role-select"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Preview Role
                  </label>
                  <select
                    id="sandbox-role-select"
                    value={sandboxRole}
                    onChange={(e) => setSandboxRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
                  >
                    <option value="Administrator">Administrator (Full Access)</option>
                    <option value="Accountant">Accountant (Vouchers & Payments)</option>
                    <option value="Teacher">Teacher (Assigned Roster)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => enterSandboxMode(sandboxRole)}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-[#6D0F24] text-[#6D0F24] text-xs font-semibold rounded-md hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <span>Open Demo Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="mt-5 text-[11px] text-slate-500 text-center">
        Currency: PKR · {ACADEMY_INFO.phones}
      </p>
    </div>
  );
}
