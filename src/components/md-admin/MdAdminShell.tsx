import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  Globe,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { setMdToken } from '../../lib/md-client.ts';
import type { MdAccountProfile } from './MdLoginScreen.tsx';
import { MdDashboardView } from './MdDashboardView.tsx';
import { MdHospitalModule } from './MdHospitalModule.tsx';
import { MdHrModule } from './MdHrModule.tsx';
import { MdFinanceModule } from './MdFinanceModule.tsx';
import { MdOperationsModule } from './MdOperationsModule.tsx';
import { MdWebsiteModule } from './MdWebsiteModule.tsx';
import { MdReportsModule } from './MdReportsModule.tsx';
import { MdSystemModule } from './MdSystemModule.tsx';

type NavKey = 'dashboard' | 'hospital' | 'hr' | 'finance' | 'operations' | 'website' | 'reports' | 'system';

interface MdAdminShellProps {
  account: MdAccountProfile;
  permissions: string[];
  onRefreshAccount: () => void;
  onExitToPublic: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{
  key: NavKey;
  label: string;
  perm: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'dashboard', label: 'Dashboard Overview', perm: 'dashboard:view', icon: LayoutDashboard },
  { key: 'hospital', label: 'Hospital Management', perm: 'hospital:manage', icon: Building2 },
  { key: 'hr', label: 'Human Resources (HR)', perm: 'hr:manage', icon: Users },
  { key: 'finance', label: 'Accounts & Finance', perm: 'finance:view', icon: Wallet },
  { key: 'operations', label: 'Hospital Operations', perm: 'operations:manage', icon: Activity },
  { key: 'website', label: 'Website Management', perm: 'website:manage', icon: Globe },
  { key: 'reports', label: 'Reports & Analytics', perm: 'reports:export', icon: BarChart3 },
  { key: 'system', label: 'System & Security', perm: 'system:admin', icon: Settings },
];

export const MdAdminShell: React.FC<MdAdminShellProps> = ({
  account,
  permissions,
  onRefreshAccount,
  onExitToPublic,
  onSignOut,
}) => {
  const [activeNav, setActiveNav] = useState<NavKey>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => permissions.includes(item.perm));
  const currentMeta = visibleNav.find((n) => n.key === activeNav) || visibleNav[0] || NAV_ITEMS[0];

  const handleLogout = () => {
    setMdToken(null);
    onSignOut();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B2545] text-white">
      {/* Brand + Collapse Toggle */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between gap-2">
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white truncate">Reliance Hospital</div>
            <div className="text-[10px] text-teal-300 font-semibold uppercase tracking-wider">MD Executive Suite</div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="hidden lg:inline-flex p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-teal-200 cursor-pointer"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg bg-white/10 text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* MD Selim Photo Card inside Sidebar */}
      <div className={`p-4 border-b border-white/10 flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}>
        <img
          src={account.photoUrl || '/assets/md-selim-photo.png'}
          alt={account.fullName}
          className="w-11 h-11 rounded-xl object-cover object-top border-2 border-teal-400 shrink-0 bg-slate-800"
        />
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">{account.fullName}</div>
            <div className="text-[11px] text-teal-300 truncate">{account.title}</div>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveNav(item.key);
                setMobileOpen(false);
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-teal-500 text-[#0B2545] shadow-sm'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              } ${collapsed ? 'justify-center' : ''}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="p-3 border-t border-white/10 space-y-1.5">
        <button
          type="button"
          onClick={onExitToPublic}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-teal-200 hover:bg-white/10 cursor-pointer ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Public Website</span>}
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-200 hover:bg-rose-500/20 cursor-pointer ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex text-slate-900">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 ${collapsed ? 'w-20' : 'w-64'}`}>
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#0B2545]">{currentMeta.label}</h1>
              <p className="text-[11px] text-slate-500">Reliance Specialized Hospital · Executive Control</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
              <img
                src={account.photoUrl || '/assets/md-selim-photo.png'}
                alt={account.fullName}
                className="w-8 h-8 rounded-lg object-cover object-top"
              />
              <div className="leading-tight">
                <div className="text-xs font-bold text-[#0B2545]">{account.fullName}</div>
                <div className="text-[10px] text-teal-700 font-semibold">{account.title}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activeNav === 'dashboard' && (
            <MdDashboardView onNavigateTab={(t) => setActiveNav(t as NavKey)} permissions={permissions} />
          )}
          {activeNav === 'hospital' && <MdHospitalModule />}
          {activeNav === 'hr' && <MdHrModule permissions={permissions} />}
          {activeNav === 'finance' && <MdFinanceModule permissions={permissions} />}
          {activeNav === 'operations' && <MdOperationsModule />}
          {activeNav === 'website' && <MdWebsiteModule />}
          {activeNav === 'reports' && <MdReportsModule />}
          {activeNav === 'system' && (
            <MdSystemModule currentAccount={account} onRefreshAccount={onRefreshAccount} />
          )}
        </main>
      </div>
    </div>
  );
};
