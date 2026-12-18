import React, { useState } from 'react';
import { ShieldCheck, Stethoscope, ClipboardCheck, Monitor } from 'lucide-react';
import type { DbUser, DoctorItem, UserRole } from '../types.ts';
import { ROLE_LABELS_BN } from '../utils/format.ts';
import { ChairmanPortal } from './portals/ChairmanPortal.tsx';
import { DoctorPortal } from './portals/DoctorPortal.tsx';
import { AttendancePortal } from './portals/AttendancePortal.tsx';
import { ReceptionPortal } from './portals/ReceptionPortal.tsx';

interface PortalShellProps {
  user: DbUser;
  doctors: DoctorItem[];
}

export const PortalShell: React.FC<PortalShellProps> = ({ user, doctors }) => {
  const [activeWorkspace, setActiveWorkspace] = useState<UserRole>(user.role);

  const isChairman = user.role === 'chairman';

  const navItems: Array<{ role: UserRole; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { role: 'chairman', label: 'চেয়ারম্যান প্যানেল', icon: ShieldCheck },
    { role: 'doctor', label: 'ডাক্তার পোর্টাল', icon: Stethoscope },
    { role: 'attendance', label: 'স্টাফ উপস্থিতি', icon: ClipboardCheck },
    { role: 'reception', label: 'রিসেপশন ডেস্ক', icon: Monitor },
  ];

  const effectiveRole = isChairman ? activeWorkspace : user.role;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="no-print mb-6 bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">লগইনকৃত ব্যবহারকারী</div>
          <div className="font-bold text-slate-900">
            {user.fullName} · <span className="text-[#167786]">{ROLE_LABELS_BN[user.role]}</span>
          </div>
        </div>

        {isChairman && (
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = effectiveRole === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => setActiveWorkspace(item.role)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                    active ? 'bg-white text-[#167786] shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {effectiveRole === 'chairman' && <ChairmanPortal />}
      {effectiveRole === 'doctor' && <DoctorPortal />}
      {effectiveRole === 'attendance' && <AttendancePortal />}
      {effectiveRole === 'reception' && <ReceptionPortal doctors={doctors} />}
    </div>
  );
};
