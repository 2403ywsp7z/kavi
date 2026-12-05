import React from 'react';
import { KaviProvider, useKavi } from './context/KaviContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { HelpSupportModal } from './components/layout/HelpSupportModal';
import { ToastContainer } from './components/ui/Primitives';
import { OverviewPage } from './pages/OverviewPage';
import { VoiceAssistantPage } from './pages/VoiceAssistantPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { MeetingIntelligencePage } from './pages/MeetingIntelligencePage';
import { DailyPlannerPage } from './pages/DailyPlannerPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

function KaviShell() {
  const { activePage, toasts, dismissToast } = useKavi();

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewPage />;
      case 'voice':
        return <VoiceAssistantPage />;
      case 'appointments':
        return <AppointmentsPage />;
      case 'meetings':
        return <MeetingIntelligencePage />;
      case 'planner':
        return <DailyPlannerPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <OverviewPage />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#0A0A0A] text-[#F2F2F2]">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopNav />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          {renderPage()}
        </main>
      </div>
      <HelpSupportModal />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <KaviProvider>
      <KaviShell />
    </KaviProvider>
  );
}
