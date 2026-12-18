import React, { useEffect, useState } from 'react';
import { BedDouble, Building2, Calendar, CheckCircle2, ClipboardCheck, HeartPulse, Plus, Search, Stethoscope, Users, XCircle } from 'lucide-react';
import { formatCurrencyBDT, mdFetch } from '../../lib/md-client.ts';
import type { DepartmentItem, DoctorItem } from '../../types.ts';
import { getTodayIsoDhaka } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, ModalDialog, SectionCard, StatusBadge } from './MdSharedUI.tsx';

type SubTab = 'doctors' | 'patients' | 'departments' | 'beds' | 'appointments' | 'emergencies' | 'doctor-requests';

export const MdHospitalModule: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('doctors');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [emergencies, setEmergencies] = useState<any[]>([]);
  const [selectedPatientDoctorId, setSelectedPatientDoctorId] = useState<number | null>(null);
  const [docRequests, setDocRequests] = useState<{
    leaveRequests: any[];
    scheduleRequests: any[];
    credentialRequests: any[];
  }>({ leaveRequests: [], scheduleRequests: [], credentialRequests: [] });

  // Modal states
  const [showDocModal, setShowDocModal] = useState(false);
  const [docForm, setDocForm] = useState({
    departmentId: '',
    nameBn: '',
    nameEn: '',
    qualificationBn: '',
    designationBn: '',
    specialtyBn: '',
    roomNo: 'রুম-১০৮',
    consultationFee: '600',
  });

  const [showPatientModal, setShowPatientModal] = useState(false);
  const [patientForm, setPatientForm] = useState({
    fullName: '',
    age: '35',
    gender: 'পুরুষ',
    phone: '',
    address: '',
    bloodGroup: 'O+',
    assignedDoctorId: '',
    departmentId: '',
    patientType: 'outpatient',
    diagnosisSummary: '',
  });

  const [showDeptModal, setShowDeptModal] = useState(false);
  const [deptForm, setDeptForm] = useState({ nameBn: '', nameEn: '', descriptionBn: '', sortOrder: '1' });

  const [showBedModal, setShowBedModal] = useState(false);
  const [selectedBed, setSelectedBed] = useState<any | null>(null);
  const [bedAssign, setBedAssign] = useState({ status: 'occupied', patientName: '', doctorId: '', notes: '' });

  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [emgForm, setEmgForm] = useState({
    patientName: '',
    age: '40',
    gender: 'পুরুষ',
    phone: '',
    triageLevel: 'urgent',
    chiefComplaint: '',
    assignedDoctorId: '',
    bedId: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [docRes, patRes, bedRes, apptRes, emgRes, reqRes] = await Promise.all([
        mdFetch('/api/md/doctors'),
        mdFetch('/api/md/patients'),
        mdFetch('/api/md/beds'),
        mdFetch('/api/md/appointments'),
        mdFetch('/api/md/emergencies'),
        mdFetch('/api/md/doctor-requests'),
      ]);
      if (!docRes.ok) throw new Error('Failed to load hospital data');
      const dData = await docRes.json();
      const pData = patRes.ok ? await patRes.json() : { patients: [] };
      const bData = bedRes.ok ? await bedRes.json() : { beds: [] };
      const aData = apptRes.ok ? await apptRes.json() : { appointments: [] };
      const eData = emgRes.ok ? await emgRes.json() : { cases: [] };
      const rData = reqRes.ok ? await reqRes.json() : { leaveRequests: [], scheduleRequests: [], credentialRequests: [] };

      setDoctors(dData.doctors || []);
      setDepartments(dData.departments || []);
      setPatients(pData.patients || []);
      setBeds(bData.beds || []);
      setAppointments(aData.appointments || []);
      setEmergencies(eData.cases || []);
      setDocRequests(rData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/doctors', {
      method: 'POST',
      body: JSON.stringify({ ...docForm, departmentId: docForm.departmentId || departments[0]?.id }),
    });
    if (res.ok) {
      setShowDocModal(false);
      setDocForm({ departmentId: '', nameBn: '', nameEn: '', qualificationBn: '', designationBn: '', specialtyBn: '', roomNo: 'রুম-১০৮', consultationFee: '600' });
      loadData();
    }
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/patients', {
      method: 'POST',
      body: JSON.stringify({ ...patientForm, visitDate: getTodayIsoDhaka() }),
    });
    if (res.ok) {
      setShowPatientModal(false);
      setPatientForm({ fullName: '', age: '35', gender: 'পুরুষ', phone: '', address: '', bloodGroup: 'O+', assignedDoctorId: '', departmentId: '', patientType: 'outpatient', diagnosisSummary: '' });
      loadData();
    }
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/departments', { method: 'POST', body: JSON.stringify(deptForm) });
    if (res.ok) {
      setShowDeptModal(false);
      setDeptForm({ nameBn: '', nameEn: '', descriptionBn: '', sortOrder: '1' });
      loadData();
    }
  };

  const handleUpdateBed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBed) return;
    const res = await mdFetch(`/api/md/beds/${selectedBed.id}`, {
      method: 'PUT',
      body: JSON.stringify(bedAssign),
    });
    if (res.ok) {
      setShowBedModal(false);
      setSelectedBed(null);
      loadData();
    }
  };

  const handleCreateEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/emergencies', { method: 'POST', body: JSON.stringify(emgForm) });
    if (res.ok) {
      setShowEmergencyModal(false);
      setEmgForm({ patientName: '', age: '40', gender: 'পুরুষ', phone: '', triageLevel: 'urgent', chiefComplaint: '', assignedDoctorId: '', bedId: '' });
      loadData();
    }
  };

  const handleApptStatus = async (id: number, status: string) => {
    const res = await mdFetch(`/api/md/appointments/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (res.ok) loadData();
  };

  const handleClearPatients = async () => {
    if (!window.confirm('সব registry patient record মুছে ফেলবেন? Appointments তালিকায় থাকবে।')) return;
    const res = await mdFetch('/api/md/patients', { method: 'DELETE' });
    if (res.ok) {
      setSelectedPatientDoctorId(null);
      loadData();
    }
  };

  const handleDeleteRegistryPatient = async (patient: any) => {
    if (patient.source !== 'registry') return;
    if (!window.confirm(`${patient.fullName}-এর registry record মুছে ফেলবেন?`)) return;
    const res = await mdFetch(`/api/md/patients/${patient.id}`, { method: 'DELETE' });
    if (res.ok) loadData();
  };

  const handleEmergencyStatus = async (id: number, status: string) => {
    const res = await mdFetch(`/api/md/emergencies/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (res.ok) loadData();
  };

  const pendingDocReqCount =
    docRequests.leaveRequests.filter((r) => r.status === 'pending').length +
    docRequests.scheduleRequests.filter((r) => r.status === 'pending').length +
    docRequests.credentialRequests.filter((r) => r.status === 'pending').length;

  const handleDoctorReqDecision = async (kind: 'leaves' | 'schedules' | 'credentials', id: number, status: 'approved' | 'rejected') => {
    const res = await mdFetch(`/api/md/doctor-requests/${kind}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (res.ok) loadData();
  };

  const tabs: Array<{ key: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'doctors', label: `Doctors (${doctors.length})`, icon: Stethoscope },
    { key: 'doctor-requests', label: `Doctor Approvals (${pendingDocReqCount})`, icon: ClipboardCheck },
    { key: 'patients', label: `Patients (${patients.length})`, icon: Users },
    { key: 'departments', label: `Departments (${departments.length})`, icon: Building2 },
    { key: 'beds', label: `Beds & Wards (${beds.length})`, icon: BedDouble },
    { key: 'appointments', label: `Appointments (${appointments.length})`, icon: Calendar },
    { key: 'emergencies', label: `Emergency (${emergencies.length})`, icon: HeartPulse },
  ];

  const q = search.trim().toLowerCase();

  if (loading) return <LoadingState label="Loading hospital management records..." />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-5">
      {/* Sub-navigation & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-3">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSubTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'bg-[#0B2545] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search records..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Doctors Tab */}
      {subTab === 'doctors' && (
        <SectionCard
          title="Doctor Management"
          subtitle="Consultant profiles, room assignments, fees & active status"
          actions={
            <button
              type="button"
              onClick={() => setShowDocModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Doctor
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Doctor</th>
                  <th className="pb-2.5">Department</th>
                  <th className="pb-2.5">Room</th>
                  <th className="pb-2.5">Fee</th>
                  <th className="pb-2.5">Schedules</th>
                  <th className="pb-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doctors
                  .filter((d) => !q || d.nameBn.toLowerCase().includes(q) || d.departmentNameBn.toLowerCase().includes(q))
                  .map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50">
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <img src={doc.photo} alt={doc.nameBn} className="w-10 h-10 rounded-lg object-contain bg-slate-100" />
                          <div>
                            <div className="font-semibold text-[#0B2545]">{doc.nameBn}</div>
                            <div className="text-[11px] text-slate-500">{doc.qualificationBn}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-xs text-slate-700">{doc.departmentNameBn}</td>
                      <td className="py-3 text-xs font-mono-tabular">{doc.roomNo}</td>
                      <td className="py-3 text-xs font-mono-tabular font-semibold text-teal-700">
                        {formatCurrencyBDT(doc.consultationFee)}
                      </td>
                      <td className="py-3 text-xs">{doc.schedules?.length || 0} slots/wk</td>
                      <td className="py-3">
                        <StatusBadge status={doc.isActive ? 'active' : 'cancelled'} label={doc.isActive ? 'Active' : 'Inactive'} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {/* Patients Tab */}
      {subTab === 'patients' && (
        <SectionCard
          title="Doctor-wise Patients"
          subtitle="Only real registry records and booked appointments are counted"
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPatientModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Register Patient
              </button>
              <button
                type="button"
                onClick={handleClearPatients}
                className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 cursor-pointer"
              >
                Clear Registry Patients
              </button>
            </div>
          }
        >
          <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {doctors
                  .filter((doc) => !q || doc.nameBn.toLowerCase().includes(q) || doc.departmentNameBn?.toLowerCase().includes(q))
                  .map((doc) => {
                    const doctorPatients = patients.filter((patient) => Number(patient.assignedDoctorId) === doc.id);
                    const active = selectedPatientDoctorId === doc.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setSelectedPatientDoctorId(active ? null : doc.id)}
                        className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                          active ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-bold text-[#0B2545]">{doc.nameBn}</div>
                        <div className="mt-1 text-xs text-slate-500">{doc.departmentNameBn}</div>
                        <div className="mt-3 text-2xl font-bold text-teal-700">{doctorPatients.length}</div>
                        <div className="text-[11px] text-slate-500">patient(s)</div>
                      </button>
                    );
                  })}
              </div>

              {selectedPatientDoctorId !== null && (
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-bold text-sm text-[#0B2545]">
                    {doctors.find((doc) => doc.id === selectedPatientDoctorId)?.nameBn || 'Doctor'}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                          <th className="px-4 py-2.5">Code</th>
                          <th className="px-4 py-2.5">Patient</th>
                          <th className="px-4 py-2.5">Phone</th>
                          <th className="px-4 py-2.5">Address</th>
                          <th className="px-4 py-2.5">Source</th>
                          <th className="px-4 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {patients
                          .filter((patient) => Number(patient.assignedDoctorId) === selectedPatientDoctorId)
                          .filter((patient) => !q || `${patient.fullName} ${patient.patientCode} ${patient.phone}`.toLowerCase().includes(q))
                          .map((patient) => (
                            <tr key={String(patient.id)} className="hover:bg-slate-50">
                              <td className="px-4 py-3 text-xs font-mono-tabular">{patient.patientCode}</td>
                              <td className="px-4 py-3">
                                <div className="font-semibold">{patient.fullName}</div>
                                <div className="text-[11px] text-slate-500">{patient.age} yrs · {patient.gender} · {patient.bloodGroup || '-'}</div>
                              </td>
                              <td className="px-4 py-3 text-xs font-mono-tabular">{patient.phone}</td>
                              <td className="px-4 py-3 text-xs text-slate-600">{patient.address || '-'}</td>
                              <td className="px-4 py-3 text-xs"><StatusBadge status={patient.source === 'appointment' ? 'confirmed' : patient.patientType} /></td>
                              <td className="px-4 py-3 text-right">
                                {patient.source === 'registry' && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRegistryPatient(patient)}
                                    className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        {patients.filter((patient) => Number(patient.assignedDoctorId) === selectedPatientDoctorId).length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                              এই doctor-এর কোনো real patient নেই।
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
          </div>
        </SectionCard>
      )}

      {/* Departments Tab */}
      {subTab === 'departments' && (
        <SectionCard
          title="Department Management"
          subtitle="Medical specialties & clinical units"
          actions={
            <button
              type="button"
              onClick={() => setShowDeptModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Department
            </button>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((d) => (
              <div key={d.id} className="rounded-xl border border-slate-200 p-4 bg-slate-50/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono-tabular text-slate-500">Order #{d.sortOrder}</span>
                  <StatusBadge status={d.isActive ? 'active' : 'cancelled'} />
                </div>
                <h4 className="font-bold text-[#0B2545]">{d.nameBn}</h4>
                <p className="text-xs font-medium text-teal-700">{d.nameEn}</p>
                <p className="text-xs text-slate-600">{d.descriptionBn}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Beds & Wards Tab */}
      {subTab === 'beds' && (
        <SectionCard title="Bed & Ward Management" subtitle="Real-time bed occupancy across General, Cabin, ICU & Emergency bays">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {beds.map((bed) => (
              <div key={bed.id} className="rounded-xl border border-slate-200 p-4 bg-white shadow-xs flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular font-bold text-sm text-[#0B2545]">{bed.bedCode}</span>
                    <StatusBadge status={bed.status} />
                  </div>
                  <div className="text-xs font-semibold text-teal-700 mt-1">{bed.wardName} ({bed.bedType})</div>
                  <div className="text-xs text-slate-500 mt-0.5">{formatCurrencyBDT(bed.dailyCharge)} / day</div>
                  {bed.patientName && (
                    <div className="mt-2 p-2 rounded-lg bg-slate-50 text-xs">
                      <div className="font-semibold text-slate-900">Patient: {bed.patientName}</div>
                      {bed.notes && <div className="text-slate-500 mt-0.5">{bed.notes}</div>}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBed(bed);
                    setBedAssign({
                      status: bed.status === 'occupied' ? 'available' : 'occupied',
                      patientName: bed.patientName || '',
                      doctorId: bed.doctorId ? String(bed.doctorId) : '',
                      notes: bed.notes || '',
                    });
                    setShowBedModal(true);
                  }}
                  className="w-full py-1.5 rounded-lg border border-[#0B2545]/20 text-[#0B2545] text-xs font-semibold hover:bg-[#0B2545] hover:text-white transition-colors cursor-pointer"
                >
                  {bed.status === 'occupied' ? 'Discharge / Manage Bed' : 'Assign Patient / Status'}
                </button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Appointments Tab */}
      {subTab === 'appointments' && (
        <SectionCard title="Appointment Management" subtitle="Online & reception bookings across all consultants">
          {appointments.length === 0 ? (
            <EmptyState title="No appointments found" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                    <th className="pb-2.5">Code / Serial</th>
                    <th className="pb-2.5">Date & Slot</th>
                    <th className="pb-2.5">Patient</th>
                    <th className="pb-2.5">Doctor</th>
                    <th className="pb-2.5">Status</th>
                    <th className="pb-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments
                    .filter((a) => !q || a.patientName.toLowerCase().includes(q) || a.appointmentCode.toLowerCase().includes(q) || a.mobile.includes(q))
                    .map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="py-2.5">
                          <div className="font-mono-tabular text-xs font-bold text-[#0B2545]">#{a.serialNumber}</div>
                          <div className="font-mono-tabular text-[11px] text-slate-500">{a.appointmentCode}</div>
                        </td>
                        <td className="py-2.5 text-xs font-mono-tabular">
                          {a.appointmentDate} · {a.timeSlot}
                        </td>
                        <td className="py-2.5">
                          <div className="font-semibold text-slate-900">{a.patientName}</div>
                          <div className="text-[11px] text-slate-500 font-mono-tabular">{a.mobile}</div>
                        </td>
                        <td className="py-2.5 text-xs text-slate-700">{a.doctorNameBn}</td>
                        <td className="py-2.5"><StatusBadge status={a.status} /></td>
                        <td className="py-2.5 text-right">
                          <select
                            value={a.status}
                            onChange={(e) => handleApptStatus(a.id, e.target.value)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white"
                          >
                            <option value="waiting">waiting</option>
                            <option value="called">called</option>
                            <option value="done">done</option>
                            <option value="absent">absent</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* Emergency Tab */}
      {subTab === 'emergencies' && (
        <SectionCard
          title="Emergency Management"
          subtitle="24/7 Trauma & Critical Care triage tracking"
          actions={
            <button
              type="button"
              onClick={() => setShowEmergencyModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Log Emergency Case
            </button>
          }
        >
          {emergencies.length === 0 ? (
            <EmptyState title="No emergency cases logged" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                    <th className="pb-2.5">Case</th>
                    <th className="pb-2.5">Patient</th>
                    <th className="pb-2.5">Triage</th>
                    <th className="pb-2.5">Chief Complaint</th>
                    <th className="pb-2.5">Doctor / Bed</th>
                    <th className="pb-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {emergencies.map((em) => (
                    <tr key={em.id} className="hover:bg-slate-50">
                      <td className="py-3 font-mono-tabular text-xs font-bold text-rose-700">{em.caseCode}</td>
                      <td className="py-3">
                        <div className="font-semibold">{em.patientName}</div>
                        <div className="text-[11px] text-slate-500">{em.age}y · {em.phone}</div>
                      </td>
                      <td className="py-3"><StatusBadge status={em.triageLevel} /></td>
                      <td className="py-3 text-xs text-slate-700 max-w-xs">{em.chiefComplaint}</td>
                      <td className="py-3 text-xs">
                        <div>{em.doctorName || '-'}</div>
                        <div className="text-teal-700 font-mono-tabular">{em.bedCode || 'Unassigned'}</div>
                      </td>
                      <td className="py-3">
                        <select
                          value={em.status}
                          onChange={(e) => handleEmergencyStatus(em.id, e.target.value)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white"
                        >
                          <option value="active">active</option>
                          <option value="stabilized">stabilized</option>
                          <option value="admitted">admitted</option>
                          <option value="discharged">discharged</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* Doctor Requests Approval Tab */}
      {subTab === 'doctor-requests' && (
        <div className="space-y-5">
          <SectionCard title="Doctor Leave Requests" subtitle="Review and approve/reject doctor leave applications">
            {docRequests.leaveRequests.length === 0 ? (
              <EmptyState title="No doctor leave requests" />
            ) : (
              <div className="space-y-2.5">
                {docRequests.leaveRequests.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-[#0B2545]">{r.doctorName} · <span className="uppercase text-teal-700">{r.leaveType}</span></div>
                      <div className="text-slate-600 mt-0.5 font-mono-tabular">{r.startDate} → {r.endDate} ({r.daysCount}d) — {r.reason}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={r.status} />
                      {r.status === 'pending' && (
                        <>
                          <button type="button" onClick={() => handleDoctorReqDecision('leaves', r.id, 'approved')} className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer" title="Approve">
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => handleDoctorReqDecision('leaves', r.id, 'rejected')} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer" title="Reject">
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Doctor Schedule Change Requests" subtitle="Approve visiting hours, new slots or off-day requests">
            {docRequests.scheduleRequests.length === 0 ? (
              <EmptyState title="No schedule change requests" />
            ) : (
              <div className="space-y-2.5">
                {docRequests.scheduleRequests.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-[#0B2545]">{r.doctorName} · {r.requestType}</div>
                      <div className="text-slate-600 mt-0.5">{r.startTime ? `${r.startTime}-${r.endTime}` : r.targetDate} — {r.reason}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={r.status} />
                      {r.status === 'pending' && (
                        <>
                          <button type="button" onClick={() => handleDoctorReqDecision('schedules', r.id, 'approved')} className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer">
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => handleDoctorReqDecision('schedules', r.id, 'rejected')} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer">
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Verified Credential Change Requests" subtitle="Approve qualification, designation, BMDC or room updates">
            {docRequests.credentialRequests.length === 0 ? (
              <EmptyState title="No credential change requests" />
            ) : (
              <div className="space-y-2.5">
                {docRequests.credentialRequests.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-[#0B2545]">{r.doctorName}</div>
                      <div className="text-slate-600 mt-0.5">{r.reason}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={r.status} />
                      {r.status === 'pending' && (
                        <>
                          <button type="button" onClick={() => handleDoctorReqDecision('credentials', r.id, 'approved')} className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer">
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => handleDoctorReqDecision('credentials', r.id, 'rejected')} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer">
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* Modals */}
      <ModalDialog open={showDocModal} title="Add New Consultant Doctor" onClose={() => setShowDocModal(false)}>
        <form onSubmit={handleCreateDoctor} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Department *</label>
              <select
                value={docForm.departmentId || departments[0]?.id || ''}
                onChange={(e) => setDocForm({ ...docForm, departmentId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {departments.map((d) => <option key={d.id} value={d.id}>{d.nameBn}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Room No *</label>
              <input required value={docForm.roomNo} onChange={(e) => setDocForm({ ...docForm, roomNo: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Doctor Name (Bangla) *</label>
              <input required value={docForm.nameBn} onChange={(e) => setDocForm({ ...docForm, nameBn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Qualification *</label>
              <input required value={docForm.qualificationBn} onChange={(e) => setDocForm({ ...docForm, qualificationBn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Fee (BDT) *</label>
              <input type="number" required value={docForm.consultationFee} onChange={(e) => setDocForm({ ...docForm, consultationFee: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Designation *</label>
              <input required value={docForm.designationBn} onChange={(e) => setDocForm({ ...docForm, designationBn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Specialty *</label>
              <input required value={docForm.specialtyBn} onChange={(e) => setDocForm({ ...docForm, specialtyBn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowDocModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold">Save Doctor</button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog open={showPatientModal} title="Register Patient" onClose={() => setShowPatientModal(false)}>
        <form onSubmit={handleCreatePatient} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Full Name *</label>
              <input required value={patientForm.fullName} onChange={(e) => setPatientForm({ ...patientForm, fullName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Age *</label>
              <input type="number" required value={patientForm.age} onChange={(e) => setPatientForm({ ...patientForm, age: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone *</label>
              <input required value={patientForm.phone} onChange={(e) => setPatientForm({ ...patientForm, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Type</label>
              <select value={patientForm.patientType} onChange={(e) => setPatientForm({ ...patientForm, patientType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="outpatient">Outpatient</option>
                <option value="admitted">Admitted</option>
                <option value="emergency">Emergency</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Blood Group</label>
              <input value={patientForm.bloodGroup} onChange={(e) => setPatientForm({ ...patientForm, bloodGroup: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Address *</label>
              <input required value={patientForm.address} onChange={(e) => setPatientForm({ ...patientForm, address: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Clinical Diagnosis Summary</label>
              <textarea rows={2} value={patientForm.diagnosisSummary} onChange={(e) => setPatientForm({ ...patientForm, diagnosisSummary: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowPatientModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold">Save Patient</button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog open={showDeptModal} title="Add Medical Department" onClose={() => setShowDeptModal(false)}>
        <form onSubmit={handleCreateDept} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Name (Bangla) *</label>
            <input required value={deptForm.nameBn} onChange={(e) => setDeptForm({ ...deptForm, nameBn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Name (English) *</label>
            <input required value={deptForm.nameEn} onChange={(e) => setDeptForm({ ...deptForm, nameEn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Description *</label>
            <textarea required rows={3} value={deptForm.descriptionBn} onChange={(e) => setDeptForm({ ...deptForm, descriptionBn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowDeptModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold">Create Department</button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog open={showBedModal} title={`Manage Bed ${selectedBed?.bedCode || ''}`} onClose={() => setShowBedModal(false)}>
        <form onSubmit={handleUpdateBed} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Bed Status</label>
            <select value={bedAssign.status} onChange={(e) => setBedAssign({ ...bedAssign, status: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="available">Available</option>
              <option value="occupied">Occupied</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>
          {bedAssign.status === 'occupied' && (
            <div>
              <label className="block text-xs font-semibold mb-1">Patient Name</label>
              <input value={bedAssign.patientName} onChange={(e) => setBedAssign({ ...bedAssign, patientName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Notes</label>
            <input value={bedAssign.notes} onChange={(e) => setBedAssign({ ...bedAssign, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowBedModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold">Update Bed</button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog open={showEmergencyModal} title="Log Emergency Case" onClose={() => setShowEmergencyModal(false)}>
        <form onSubmit={handleCreateEmergency} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Patient Name *</label>
              <input required value={emgForm.patientName} onChange={(e) => setEmgForm({ ...emgForm, patientName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Age *</label>
              <input type="number" required value={emgForm.age} onChange={(e) => setEmgForm({ ...emgForm, age: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone *</label>
              <input required value={emgForm.phone} onChange={(e) => setEmgForm({ ...emgForm, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Triage Level</label>
              <select value={emgForm.triageLevel} onChange={(e) => setEmgForm({ ...emgForm, triageLevel: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="critical">Critical</option>
                <option value="urgent">Urgent</option>
                <option value="moderate">Moderate</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Assign Doctor</label>
              <select value={emgForm.assignedDoctorId} onChange={(e) => setEmgForm({ ...emgForm, assignedDoctorId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select Doctor</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.nameBn}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Chief Complaint *</label>
              <textarea required rows={2} value={emgForm.chiefComplaint} onChange={(e) => setEmgForm({ ...emgForm, chiefComplaint: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowEmergencyModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold">Admit Emergency</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
