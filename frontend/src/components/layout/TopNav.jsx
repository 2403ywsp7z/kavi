import React, { useEffect, useState } from 'react';
import { Calendar, ChevronRight, HelpCircle, Menu, Settings, User } from 'lucide-react';
import { NAV_ITEMS, useKavi } from '../../context/KaviContext';
import { Dropdown, Tooltip } from '../ui/Primitives';

const PAGE_TITLES = {
  ...Object.fromEntries(NAV_ITEMS.map((item) => [item.id, item.label])),
  settings: 'Settings',
};

export function TopNav() {
  const { activePage, navigate, setMobileMenuOpen, setHelpOpen, language, assistantMode } = useKavi();

  const currentTitle = PAGE_TITLES[activePage] || 'Overview';
  const [backendConnected, setBackendConnected] = useState(false);
  const hasWorkspaceAccess = Boolean(localStorage.getItem('kavi-workspace-token'));
  useEffect(() => {
    const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
    let mounted = true;
    const check = async () => {
      try {
        const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(3000) });
        if (mounted) setBackendConnected(response.ok);
      } catch {
        if (mounted) setBackendConnected(false);
      }
    };
    check();
    const timer = setInterval(check, 15000);
    return () => { mounted = false; clearInterval(timer); };
  }, []);
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#262626] bg-[#0A0A0A]/90 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
      {/* Left: Mobile menu + Breadcrumbs + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          className="rounded-xl border border-[#262626] bg-[#121212] p-2 text-[#9A9A9A] hover:text-[#F2F2F2] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#9A9A9A]">
            <button
              type="button"
              onClick={() => navigate('overview')}
              className="hover:text-[#F2F2F2] transition-colors"
            >
              Kavi
            </button>
            <ChevronRight className="h-3 w-3 text-[#666666]" />
            <span className="text-[#F2F2F2] truncate">{currentTitle}</span>
          </div>
          <h1 className="text-sm sm:text-base font-medium text-[#F2F2F2] truncate">
            {currentTitle}
          </h1>
        </div>
      </div>

      {/* Right: Connection status, Date, Settings shortcut, Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {!hasWorkspaceAccess ? <Tooltip text="Public preview. Private workspace data and actions stay protected." side="bottom">
          <div className="flex items-center gap-2 rounded-full border border-[#262626] bg-[#121212] px-2.5 sm:px-3 py-1 text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8602C]" />
            <span className="text-[#9A9A9A]">Preview</span>
          </div>
        </Tooltip> : backendConnected && <Tooltip text="Kavi services are live." side="bottom">
          <div className="flex items-center gap-2 rounded-full border border-[#262626] bg-[#121212] px-2.5 sm:px-3 py-1 text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="text-[#9A9A9A] hidden md:inline">Live</span>
          </div>
        </Tooltip>}

        <div className="hidden xl:flex items-center gap-1.5 rounded-full border border-[#262626] bg-[#121212] px-3 py-1 text-xs text-[#9A9A9A]">
          <Calendar className="h-3.5 w-3.5 text-[#9A9A9A]" />
          <span>{formattedDate}</span>
        </div>

        <Tooltip text="Settings" side="bottom">
          <button
            type="button"
            onClick={() => navigate('settings')}
            aria-label="Open settings"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#262626] bg-[#121212] text-[#9A9A9A] hover:border-[#363636] hover:text-[#F2F2F2] transition-colors"
          >
            <Settings className="h-4 w-4" />
          </button>
        </Tooltip>

        <Dropdown
          align="right"
          trigger={
            <button
              type="button"
              aria-label="Open profile menu"
              className="flex items-center gap-2 rounded-xl border border-[#262626] bg-[#121212] px-2.5 py-1.5 hover:border-[#363636] transition-colors"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E8602C]/20 border border-[#E8602C]/40 text-[11px] font-semibold text-[#FF7A2E]">
                K
              </div>
              <span className="hidden sm:inline text-xs font-medium text-[#F2F2F2]">Workspace</span>
            </button>
          }
          items={[
            {
              id: 'lang-info',
              label: `Language: ${language === 'hi-en' ? 'Hinglish' : 'English'}`,
              hint: 'Active',
              icon: User,
              onClick: () => navigate('settings'),
            },
            {
              id: 'mode-info',
              label: `Mode: ${assistantMode === 'meeting' ? 'Meeting' : 'Assistant'}`,
              icon: Settings,
              onClick: () => navigate('voice'),
            },
            { id: 'div-1', divider: true },
            {
              id: 'help',
              label: 'Help & Support',
              icon: HelpCircle,
              onClick: () => setHelpOpen(true),
            },
          ]}
        />
      </div>
    </header>
  );
}
