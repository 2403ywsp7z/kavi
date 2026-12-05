import React from 'react';
import {
  Activity,
  AudioLines,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  LayoutDashboard,
  Mic,
  Settings,
  X,
} from 'lucide-react';
import { NAV_ITEMS, useKavi } from '../../context/KaviContext';
import { cn, Tooltip } from '../ui/Primitives';

const NAV_ICONS = {
  overview: LayoutDashboard,
  voice: Mic,
  appointments: CalendarClock,
  meetings: AudioLines,
  planner: CalendarDays,
  analytics: Activity,
};

function BrandMark() {
  return (
    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8602C]/40 bg-[#141414]">
      <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#E8602C]" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="4.5" stroke="#FF7A2E" strokeWidth="1.75" />
        <circle cx="12" cy="12" r="1.8" fill="#F2F2F2" />
      </svg>
    </div>
  );
}

export function Sidebar() {
  const {
    activePage,
    navigate,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    setHelpOpen,
  } = useKavi();

  const renderContent = (isMobile = false) => {
    const collapsed = isMobile ? false : sidebarCollapsed;

    return (
      <div className="flex h-full flex-col bg-[#101010] border-r border-[#262626] select-none">
        {/* Brand header */}
        <div
          className={cn(
            'flex items-center border-b border-[#262626] h-16 px-4',
            collapsed ? 'justify-center' : 'justify-between'
          )}
        >
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="flex items-center gap-3 text-left focus-visible:outline-none"
          >
            <BrandMark />
            {!collapsed && (
              <div className="leading-tight">
                <div className="font-display text-base font-medium tracking-wide text-[#F2F2F2]">
                  KAVI
                </div>
                <div className="text-[10px] font-medium tracking-[0.18em] text-[#9A9A9A] uppercase">
                  AI Voice Intelligence
                </div>
              </div>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-[#9A9A9A] hover:bg-[#181818] hover:text-[#F2F2F2]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-label="Collapse sidebar"
                className="rounded-lg p-1.5 text-[#9A9A9A] hover:bg-[#181818] hover:text-[#F2F2F2] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Expand button when collapsed */}
        {!isMobile && collapsed && (
          <div className="flex justify-center pt-3">
            <Tooltip text="Expand sidebar" side="bottom">
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Expand sidebar"
                className="rounded-lg p-1.5 text-[#9A9A9A] hover:bg-[#181818] hover:text-[#F2F2F2] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </Tooltip>
          </div>
        )}

        {/* Primary Nav */}
        <nav aria-label="Primary Navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
          {!collapsed && (
            <div className="px-2.5 pb-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#666666]">
              Workspace
            </div>
          )}
          {NAV_ITEMS.map((item) => {
            const Icon = NAV_ICONS[item.id];
            const isActive = activePage === item.id;
            const button = (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'group relative flex w-full items-center rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8602C]/60',
                  collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5',
                  isActive
                    ? 'bg-[#191919] text-[#F2F2F2] border border-[#2A2A2A]'
                    : 'text-[#9A9A9A] hover:bg-[#151515] hover:text-[#F2F2F2] border border-transparent'
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#E8602C]"
                  />
                )}
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    isActive ? 'text-[#E8602C]' : 'text-[#9A9A9A] group-hover:text-[#F2F2F2]'
                  )}
                />
                {!collapsed && <span className="text-sm font-medium truncate">{item.label}</span>}
              </button>
            );

            return collapsed ? (
              <Tooltip key={item.id} text={item.label} side="bottom">
                {button}
              </Tooltip>
            ) : (
              button
            );
          })}
        </nav>

        {/* Bottom Section */}
        <div className="border-t border-[#262626] p-3 space-y-1">
          <button
            type="button"
            onClick={() => navigate('settings')}
            aria-current={activePage === 'settings' ? 'page' : undefined}
            className={cn(
              'group relative flex w-full items-center rounded-xl transition-colors',
              collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5',
              activePage === 'settings'
                ? 'bg-[#191919] text-[#F2F2F2] border border-[#2A2A2A]'
                : 'text-[#9A9A9A] hover:bg-[#151515] hover:text-[#F2F2F2] border border-transparent'
            )}
          >
            {activePage === 'settings' && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#E8602C]"
              />
            )}
            <Settings
              className={cn(
                'h-4 w-4 shrink-0',
                activePage === 'settings' ? 'text-[#E8602C]' : 'text-[#9A9A9A] group-hover:text-[#F2F2F2]'
              )}
            />
            {!collapsed && <span className="text-sm font-medium">Settings</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setHelpOpen(true);
              if (isMobile) setMobileMenuOpen(false);
            }}
            className={cn(
              'group flex w-full items-center rounded-xl text-[#9A9A9A] hover:bg-[#151515] hover:text-[#F2F2F2] transition-colors',
              collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5'
            )}
          >
            <HelpCircle className="h-4 w-4 shrink-0 text-[#9A9A9A] group-hover:text-[#F2F2F2]" />
            {!collapsed && <span className="text-sm font-medium">Help & Support</span>}
          </button>

        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200',
          sidebarCollapsed ? 'w-[74px]' : 'w-[252px]'
        )}
      >
        <div className="sticky top-0 h-screen">{renderContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full">{renderContent(true)}</aside>
        </div>
      )}
    </>
  );
}
