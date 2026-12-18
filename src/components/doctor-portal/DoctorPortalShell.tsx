import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  FileText,
  FolderHeart,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Pill,
  Settings,
  Stethoscope,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { doctorFetch, setDoctorToken } from '../../lib/md-client.ts';
import { LoadingState } from '../md-admin/MdSharedUI.tsx';
import { DoctorDashboardView, type DoctorNavKey } from './DoctorDashboardView.tsx';
import { DoctorPatientsModule } from './DoctorPatientsModule.tsx';
import { DoctorAppointmentsModule } from './DoctorAppointmentsModule.tsx';
import { DoctorConsultationWorkspace, type ConsultationHandoff } from './DoctorConsultationWorkspace.tsx';
import { DoctorPrescriptionsModule } from './DoctorPrescriptionsModule.tsx';
import { DoctorFollowUpsModule } from './DoctorFollowUpsModule.tsx';
import { DoctorScheduleModule } from './DoctorScheduleModule.tsx';
import { DoctorLeaveModule } from './DoctorLeaveModule.tsx';
import { DoctorCommunicationModule } from './DoctorCommunicationModule.tsx';
import { DoctorAccountModule } from './DoctorAccountModule.tsx';

interface DoctorPortalShellProps {
  onExitToPublic: () => void;
  onSignOut: () => void;
}

interface SidebarGroup {
  heading: string;
  items: Array<{
    key: DoctorNavKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    heading: 'MAIN',
    items: [{ key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    heading: 'PATIENT CARE',
    items: [
      { key: 'patients', label: 'My Patients', icon: Users },
      { key: 'appointments', label: 'My Appointments', icon: CalendarClock },
      { key: 'medical-records', label: 'Medical Records', icon: FolderHeart },
      { key: 'prescriptions', label: 'Prescriptions', icon: Pill },
      { key: 'clinical-notes', label: 'Clinical Notes', icon: ClipboardList },
      { key: 'follow-ups', label: 'Follow-up Management', icon: CalendarCheck2 },
    ],
  },
  {
    heading: 'SCHEDULE',
    items: [
      { key: 'schedule', label: 'My Schedule', icon: Calendar },
      { key: 'availability', label: 'Availability & Visiting Hours', icon: Clock },
      { key: 'leaves', label: 'Leave Requests', icon: FileText },
    ],
  },
  {
    heading: 'COMMUNICATION',
    items: [
      { key: 'notifications', label: 'Notifications', icon: Bell },
      { key: 'announcements', label: 'Hospital Announcements', icon: Megaphone },
    ],
  },
  {
    heading: 'ACCOUNT',
    items: [
      { key: 'profile', label: 'My Profile', icon: UserCircle },
      { key: 'change-password', label: 'Change Password', icon: KeyRound },
      { key: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const DoctorPortalShell: React.FC<DoctorPortalShellProps> = ({ onExitToPublic, onSignOut }) => {
  const [activeNav, setActiveNav] = useState<DoctorNavKey>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [doctor, setDoctor] = useState<any>(null);
  const [hospital, setHospital] = useState<any>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [consultContext, setConsultContext] = useState<{ appointmentId?: number | null; patientId?: number | null } | null>(null);
  const [rxHandoff, setRxHandoff] = useState<ConsultationHandoff | null>(null);

  const loadMe = async () => {
    try {
      const res = await doctorFetch('/api/doctor-portal/me');
      if (!res.ok) {
        setDoctorToken(null);
        onSignOut();
        return;
      }
      const json = await res.json();
      setDoctor(json.doctor);
      setHospital(json.hospital);
      setUnreadCount(json.unreadNotificationsCount || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMe();
  }, []);

  const handleLogout = () => {
    setDoctorToken(null);
    onSignOut();
  };

  const handleStartConsultation = (appointmentId: number, patientId?: number | null) => {
    setConsultContext({ appointmentId, patientId: patientId ?? null });
    setActiveNav('clinical-notes');
  };

  const handleStartConsultationForPatient = (patientId: number) => {
    setConsultContext({ appointmentId: null, patientId });
    setActiveNav('clinical-notes');
  };

  const handleCreatePrescriptionForPatient = (patientId: number) => {
    setRxHandoff({ patientId });
    setActiveNav('prescriptions');
  };

  if (loading || !doctor) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <LoadingState label="ডাক্তার পোর্টাল সেশন যাচাই হচ্ছে..." />
      </div>
    );
  }

  const activeMeta =
    SIDEBAR_GROUPS.flatMap((g) => g.items).find((i) => i.key === activeNav) || SIDEBAR_GROUPS[0].items[0];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B2545] text-white">
      {/* Brand Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between gap-2">
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white truncate">Reliance Hospital</div>
            <div className="text-[10px] text-teal-300 font-semibold uppercase tracking-wider">Doctor Clinical Portal</div>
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

      {/* Doctor Photo Card */}
      <div className={`p-4 border-b border-white/10 flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}>
        <img
          src={doctor.photo}
          alt={doctor.nameBn}
          className="w-11 h-11 rounded-xl object-cover object-top border-2 border-teal-400 shrink-0 bg-slate-800"
        />
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{doctor.nameBn}</div>
            <div className="text-[11px] text-teal-300 truncate">{doctor.specialtyBn}</div>
            <div className="text-[10px] text-slate-300 truncate">{doctor.bmdcNumber}</div>
          </div>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
        {SIDEBAR_GROUPS.map((grp) => (
          <div key={grp.heading} className="space-y-1">
            {!collapsed && (
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-teal-300/80">
                {grp.heading}
              </div>
            )}
            {grp.items.map((item) => {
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
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-teal-500 text-[#0B2545] shadow-sm'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  } ${collapsed ? 'justify-center' : ''}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.key === 'notifications' && unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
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
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-slate-900">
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

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#0B2545] flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-teal-600 hidden sm:inline" />
                <span>{activeMeta.label}</span>
              </h1>
              <p className="text-[11px] text-slate-500">
                Reliance Specialized Hospital · {doctor.departmentNameBn}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveNav('notifications')}
              className="relative p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveNav('profile')}
              className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-teal-500/40 cursor-pointer"
            >
              <img src={doctor.photo} alt={doctor.nameBn} className="w-8 h-8 rounded-lg object-cover object-top" />
              <div className="leading-tight text-left">
                <div className="text-xs font-bold text-[#0B2545]">{doctor.nameBn}</div>
                <div className="text-[10px] text-teal-700 font-semibold">{doctor.bmdcNumber}</div>
              </div>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activeNav === 'dashboard' && (
            <DoctorDashboardView onNavigate={setActiveNav} onStartConsultation={handleStartConsultation} />
          )}
          {activeNav === 'patients' && (
            <DoctorPatientsModule
              mode="patients"
              onStartConsultationForPatient={handleStartConsultationForPatient}
              onCreatePrescriptionForPatient={handleCreatePrescriptionForPatient}
            />
          )}
          {activeNav === 'medical-records' && (
            <DoctorPatientsModule
              mode="medical-records"
              onStartConsultationForPatient={handleStartConsultationForPatient}
              onCreatePrescriptionForPatient={handleCreatePrescriptionForPatient}
            />
          )}
          {activeNav === 'appointments' && (
            <DoctorAppointmentsModule
              onStartConsultation={handleStartConsultation}
              onOpenPatients={() => setActiveNav('patients')}
            />
          )}
          {activeNav === 'clinical-notes' && (
            <DoctorConsultationWorkspace
              initialContext={consultContext}
              onClearContext={() => setConsultContext(null)}
              onProceedToPrescription={(handoff) => {
                setRxHandoff(handoff);
                setActiveNav('prescriptions');
              }}
            />
          )}
          {activeNav === 'prescriptions' && (
            <DoctorPrescriptionsModule
              doctor={doctor}
              hospital={hospital}
              handoff={rxHandoff}
              onClearHandoff={() => setRxHandoff(null)}
            />
          )}
          {activeNav === 'follow-ups' && (
            <DoctorFollowUpsModule onStartConsultationForPatient={handleStartConsultationForPatient} />
          )}
          {activeNav === 'schedule' && <DoctorScheduleModule mode="schedule" />}
          {activeNav === 'availability' && <DoctorScheduleModule mode="availability" />}
          {activeNav === 'leaves' && <DoctorLeaveModule />}
          {activeNav === 'notifications' && (
            <DoctorCommunicationModule mode="notifications" onUnreadCountChange={setUnreadCount} />
          )}
          {activeNav === 'announcements' && <DoctorCommunicationModule mode="announcements" />}
          {activeNav === 'profile' && <DoctorAccountModule mode="profile" onProfileUpdated={loadMe} />}
          {activeNav === 'change-password' && <DoctorAccountModule mode="change-password" onProfileUpdated={loadMe} />}
          {activeNav === 'settings' && <DoctorAccountModule mode="settings" onProfileUpdated={loadMe} />}
        </main>
      </div>
    </div>
  );
};
