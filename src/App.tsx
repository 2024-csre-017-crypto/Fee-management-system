import React, { useState } from 'react';
import { AcademyProvider, useAcademy } from './context/AcademyContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { SidebarLayout } from './components/SidebarLayout';
import { DashboardView } from './components/DashboardView';
import { StudentsView } from './components/StudentsView';
import { ClassesAndFeesView } from './components/ClassesAndFeesView';
import { VouchersView } from './components/VouchersView';
import { FeeCollectionView } from './components/FeeCollectionView';
import { PaymentHistoryView } from './components/PaymentHistoryView';
import { DefaultersView } from './components/DefaultersView';
import { ReportsView } from './components/ReportsView';
import { TestSchedulerView } from './components/TestSchedulerView';
import { AIAssistantView } from './components/AIAssistantView';
import { SettingsView } from './components/SettingsView';
import type { NavTab } from './types/academy';

function AcademyAppShell() {
  const { mode, authReady, staffProfile } = useAcademy();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');

  if (!authReady && mode === 'unauthenticated') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F8] text-sm text-[#6D0F24] font-medium">
        Initializing Monarch Academy Fee Management System...
      </div>
    );
  }

  if (mode === 'unauthenticated' || !staffProfile) {
    return <LoginScreen />;
  }

  const role = staffProfile.role;

  // Enforce route/role gating in UI as well as Firestore rules
  const renderView = () => {
    if (
      role === 'Teacher' &&
      !['dashboard', 'students', 'test-scheduler', 'ai-assistant'].includes(activeTab)
    ) {
      return <DashboardView onNavigate={setActiveTab} />;
    }
    if (role === 'Accountant' && ['classes', 'settings'].includes(activeTab)) {
      return <DashboardView onNavigate={setActiveTab} />;
    }

    switch (activeTab) {
      case 'dashboard':
        return <DashboardView onNavigate={setActiveTab} />;
      case 'students':
        return <StudentsView />;
      case 'classes':
        return <ClassesAndFeesView mode="classes" />;
      case 'fee-structure':
        return <ClassesAndFeesView mode="fee-structure" />;
      case 'generate-vouchers':
        return <VouchersView />;
      case 'fee-collection':
        return <FeeCollectionView />;
      case 'payment-history':
        return <PaymentHistoryView />;
      case 'defaulters':
        return <DefaultersView onGoToCollection={() => setActiveTab('fee-collection')} />;
      case 'reports':
        return <ReportsView />;
      case 'test-scheduler':
        return <TestSchedulerView />;
      case 'ai-assistant':
        return <AIAssistantView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <SidebarLayout activeTab={activeTab} onSelectTab={setActiveTab}>
      {renderView()}
    </SidebarLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AcademyProvider>
        <AcademyAppShell />
      </AcademyProvider>
    </ErrorBoundary>
  );
}
