import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Bot,
  CalendarDays,
  CreditCard,
  FileText,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import type { NavTab, UserRole } from '../types/academy';
import { ACADEMY_INFO } from '../utils/finance';
import { MonarchCrest } from './MonarchCrest';

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['Administrator', 'Accountant', 'Teacher'] },
  { id: 'students', label: 'Students', icon: Users, roles: ['Administrator', 'Accountant', 'Teacher'] },
  { id: 'classes', label: 'Classes', icon: BookOpen, roles: ['Administrator'] },
  { id: 'fee-structure', label: 'Fee Structure', icon: Layers, roles: ['Administrator', 'Accountant'] },
  { id: 'generate-vouchers', label: 'Generate Vouchers', icon: FileText, roles: ['Administrator', 'Accountant'] },
  { id: 'fee-collection', label: 'Fee Collection', icon: CreditCard, roles: ['Administrator', 'Accountant'] },
  { id: 'payment-history', label: 'Payment History', icon: History, roles: ['Administrator', 'Accountant'] },
  { id: 'defaulters', label: 'Defaulters', icon: AlertTriangle, roles: ['Administrator', 'Accountant'] },
  { id: 'reports', label: 'Reports', icon: BarChart3, roles: ['Administrator', 'Accountant'] },
  { id: 'test-scheduler', label: 'Test Scheduler', icon: CalendarDays, roles: ['Administrator', 'Accountant', 'Teacher'] },
  { id: 'ai-assistant', label: 'AI Assistant', icon: Bot, roles: ['Administrator', 'Accountant', 'Teacher'] },
  { id: 'settings', label: 'Settings', icon: Settings, roles: ['Administrator'] },
];

export function SidebarLayout({
  activeTab,
  onSelectTab,
  children,
}: {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}) {
  const {
    mode,
    staffProfile,
    settings,
    switchSandboxRole,
    logout,
    refreshData,
    loadingData,
    error,
    clearError,
  } = useAcademy();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const role = staffProfile?.role ?? 'Teacher';
  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(role));
  const activeItem = visibleNav.find((n) => n.id === activeTab) ?? visibleNav[0];
  const academyName = settings.academyName || ACADEMY_INFO.name;
  const campusName = settings.campusName || ACADEMY_INFO.campus;
  const avatarSrc =
    staffProfile?.photoUrl || '/src/assets/images/staff_admin_avatar_1796750938581.jpg';

  const handleNavClick = (tab: NavTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F8] flex">
      {/* Desktop Maroon & White Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#6D0F24] text-white border-r border-[#4E0919]">
        <div className="px-5 py-5 border-b border-white/15 flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-white p-0.5 shrink-0 border border-[#F5C542]/60 overflow-hidden flex items-center justify-center">
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={academyName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            ) : (
              <MonarchCrest className="w-full h-full" variant="maroon" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-sm tracking-wide text-white truncate">
              {academyName}
            </p>
            <p className="text-[11px] text-rose-100/90 truncate">{campusName}</p>
          </div>
        </div>

        <nav aria-label="Main Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#6D0F24] font-semibold shadow-sm'
                    : 'text-rose-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#9E1B32]' : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/15 bg-[#520819]">
          <div className="flex items-center gap-3 mb-3">
            <img
              src={avatarSrc}
              alt={staffProfile?.displayName || 'Staff profile'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-white/25 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {staffProfile?.displayName}
              </p>
              <p className="text-[11px] text-rose-200 truncate">{role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-[#6D0F24] text-white flex flex-col h-full">
            <div className="px-4 py-4 border-b border-white/15 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded bg-white p-0.5 shrink-0 overflow-hidden flex items-center justify-center">
                  {settings.logoUrl ? (
                    <img
                      src={settings.logoUrl}
                      alt={academyName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <MonarchCrest className="w-full h-full" variant="maroon" />
                  )}
                </div>
                <span className="font-display font-bold text-sm tracking-wide truncate">
                  {academyName}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-md hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Mobile Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive ? 'bg-white text-[#6D0F24] font-semibold' : 'text-rose-100 hover:bg-white/10'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#9E1B32]' : ''}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/15 bg-[#520819]">
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium bg-white/10 text-white"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 bg-white border-b border-rose-100 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-md border border-slate-200 text-[#6D0F24] hover:bg-rose-50"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="hidden sm:inline truncate">
                  {academyName} · {campusName}
                </span>
                <span aria-hidden="true" className="hidden sm:inline">/</span>
                <span className="font-semibold sm:font-medium text-sm sm:text-xs text-[#6D0F24] truncate">
                  {activeItem?.label ?? 'Dashboard'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {mode === 'sandbox' && (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs font-medium text-[#9E1B32]">
                  Sample Sandbox
                </span>
                <label htmlFor="header-role-switcher" className="sr-only">
                  Switch Demo Role
                </label>
                <select
                  id="header-role-switcher"
                  value={role}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    switchSandboxRole(nextRole);
                    onSelectTab('dashboard');
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium bg-[#FAF7F8] border border-rose-200 rounded-md text-[#6D0F24] focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
                >
                  <option value="Administrator">Role: Administrator</option>
                  <option value="Accountant">Role: Accountant</option>
                  <option value="Teacher">Role: Teacher</option>
                </select>
              </div>
            )}

            {mode === 'live' && (
              <button
                type="button"
                onClick={() => void refreshData()}
                disabled={loadingData}
                aria-label="Sync database records"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#6D0F24] bg-white border border-rose-200 rounded-md hover:bg-rose-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            )}
          </div>
        </header>

        {error && (
          <div className="no-print mx-4 sm:mx-6 lg:mx-8 mt-4 p-3.5 rounded-md bg-rose-50 border border-rose-200 flex items-center justify-between gap-4 text-sm text-[#6D0F24]">
            <span>{error}</span>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={clearError}
              className="text-xs font-semibold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
