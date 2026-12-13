import React from 'react';
import {
  LayoutDashboard,
  Upload,
  Database,
  TrendingUp,
  Package,
  Users,
  MapPin,
  Scale,
  LineChart,
  Lightbulb,
  FileBarChart2,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { NavPageId } from '../lib/types';

export interface NavItem {
  id: NavPageId;
  label: string;
  section: 'Core' | 'Analytics' | 'Intelligence';
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Dashboard Overview', section: 'Core', icon: LayoutDashboard },
  { id: 'upload', label: 'Dataset Upload', section: 'Core', icon: Upload },
  { id: 'management', label: 'Data Management', section: 'Core', icon: Database },
  { id: 'sales', label: 'Sales Analysis', section: 'Analytics', icon: TrendingUp },
  { id: 'products', label: 'Product Analysis', section: 'Analytics', icon: Package },
  { id: 'customers', label: 'Customer Analysis', section: 'Analytics', icon: Users },
  { id: 'regional', label: 'Regional Analysis', section: 'Analytics', icon: MapPin },
  { id: 'pnl', label: 'Profit & Loss', section: 'Analytics', icon: Scale },
  { id: 'forecast', label: 'Sales Forecasting', section: 'Intelligence', icon: LineChart },
  { id: 'insights', label: 'Smart Insights', section: 'Intelligence', icon: Lightbulb },
  { id: 'reports', label: 'Reports', section: 'Intelligence', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', section: 'Intelligence', icon: Settings },
];

interface SidebarProps {
  activePage: NavPageId;
  onSelectPage: (page: NavPageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activePage,
  onSelectPage,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const sections: Array<NavItem['section']> = ['Core', 'Analytics', 'Intelligence'];

  const renderNavContent = (isMobileDrawer = false) => {
    const isCompact = collapsed && !isMobileDrawer;
    return (
      <div className="flex h-full flex-col bg-[#0F2544] text-slate-200 dark:bg-[#091224] border-r border-[#1C3559] dark:border-slate-800">
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b border-[#1C3559] dark:border-slate-800/80 ${
            isCompact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!isCompact && (
            <button
              type="button"
              onClick={() => {
                onSelectPage('overview');
                onCloseMobile();
              }}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-md"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500 text-white font-display font-bold text-sm shrink-0">
                SQ
              </span>
              <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
                SalesIQ
              </span>
            </button>
          )}
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={isCompact ? 'Expand sidebar navigation' : 'Collapse sidebar navigation'}
              title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              {isCompact ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
          {sections.map((section) => {
            const items = NAV_ITEMS.filter((i) => i.section === section);
            return (
              <div key={section}>
                {!isCompact && (
                  <p className="px-3 mb-1.5 text-[11px] font-medium tracking-wide text-slate-400">
                    {section}
                  </p>
                )}
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = activePage === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPage(item.id);
                            onCloseMobile();
                          }}
                          title={isCompact ? item.label : undefined}
                          aria-label={item.label}
                          aria-current={active ? 'page' : undefined}
                          className={`group flex w-full items-center gap-3 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                            isCompact ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
                          } ${
                            active
                              ? 'bg-teal-600 text-white'
                              : 'text-slate-300 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              active ? 'text-white' : 'text-slate-400 group-hover:text-teal-300'
                            }`}
                          />
                          {!isCompact && <span className="truncate whitespace-nowrap">{item.label}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Quiet Footer */}
        {!isCompact && (
          <div className="border-t border-[#1C3559] dark:border-slate-800/80 px-4 py-3 text-xs text-slate-400">
            SalesIQ Analytics · SQLite
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[264px] max-w-[85vw] h-full">{renderNavContent(true)}</div>
        </div>
      )}
    </>
  );
}
