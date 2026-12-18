import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  FileText,
  FlaskConical,
  HeartPulse,
  Phone,
  Pill,
  Search,
  Stethoscope,
  User,
} from 'lucide-react';
import { doctorFetch } from '../../lib/md-client.ts';
import { toBnDigits } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, ModalDialog, SectionCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';

interface DoctorPatientsModuleProps {
  onStartConsultationForPatient: (patientId: number) => void;
  onCreatePrescriptionForPatient: (patientId: number) => void;
  mode?: 'patients' | 'medical-records';
}

export const DoctorPatientsModule: React.FC<DoctorPatientsModuleProps> = ({
  onStartConsultationForPatient,
  onCreatePrescriptionForPatient,
  mode = 'patients',
}) => {
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  const [selectedProfile, setSelectedProfile] = useState<any>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileTab, setProfileTab] = useState<'overview' | 'consultations' | 'prescriptions' | 'labs' | 'followups'>('overview');

  const [editingClinical, setEditingClinical] = useState(false);
  const [clinicalForm, setClinicalForm] = useState({
    bloodGroup: '',
    allergies: '',
    medicalHistory: '',
    currentMedications: '',
    emergencyContact: '',
  });
  const [savingClinical, setSavingClinical] = useState(false);

  const loadPatients = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (status !== 'all') params.set('status', status);
      if (dateFilter) params.set('date', dateFilter);

      const res = await doctorFetch(`/api/doctor-portal/patients?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'রোগীর তালিকা লোড হয়নি।');
      setPatients(json.patients || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, [status, dateFilter]);

  const openProfile = async (patientId: number) => {
    setProfileLoading(true);
    setProfileTab('overview');
    setEditingClinical(false);
    try {
      const res = await doctorFetch(`/api/doctor-portal/patients/${patientId}`);
      const json = await res.json();
      if (res.ok) {
        setSelectedProfile(json);
        setClinicalForm({
          bloodGroup: json.patient.bloodGroup || '',
          allergies: json.patient.allergies || '',
          medicalHistory: json.patient.medicalHistory || '',
          currentMedications: json.patient.currentMedications || '',
          emergencyContact: json.patient.emergencyContact || '',
        });
      }
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSaveClinical = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile?.patient?.id) return;
    setSavingClinical(true);
    try {
      const res = await doctorFetch(`/api/doctor-portal/patients/${selectedProfile.patient.id}/clinical`, {
        method: 'PUT',
        body: JSON.stringify(clinicalForm),
      });
      if (res.ok) {
        setEditingClinical(false);
        await openProfile(selectedProfile.patient.id);
        await loadPatients();
      }
    } finally {
      setSavingClinical(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title={mode === 'medical-records' ? 'Medical Records & Patient History' : 'My Authorized Patients'}
        subtitle="শুধুমাত্র আপনার কাছে নির্ধারিত ও চিকিৎসাধীন রোগীদের সম্পূর্ণ প্রোফাইল ও মেডিকেল রেকর্ড"
        actions={
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadPatients();
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="নাম, ফোন বা Patient ID..."
                className="rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">সকল অবস্থা</option>
              <option value="outpatient">Outpatient</option>
              <option value="admitted">Admitted</option>
              <option value="emergency">Emergency</option>
              <option value="discharged">Discharged</option>
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-tabular"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-[#0B2545] text-white text-xs font-semibold cursor-pointer"
            >
              Search
            </button>
          </form>
        }
      >
        {loading ? (
          <LoadingState label="অনুমোদিত রোগীর তালিকা লোড হচ্ছে..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadPatients} />
        ) : patients.length === 0 ? (
          <EmptyState title="কোনো রোগী পাওয়া যায়নি" subtitle="ফিল্টার বা সার্চ পরিবর্তন করে আবার চেষ্টা করুন।" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs">
                <tr>
                  <th className="px-4 py-3">Patient ID</th>
                  <th className="px-4 py-3">রোগীর নাম ও বয়স</th>
                  <th className="px-4 py-3">মোবাইল ও রক্তের গ্রুপ</th>
                  <th className="px-4 py-3">সর্বশেষ রোগ নির্ণয়</th>
                  <th className="px-4 py-3">রেকর্ড</th>
                  <th className="px-4 py-3">অবস্থা</th>
                  <th className="px-4 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono-tabular font-bold text-[#0B2545]">{p.patientCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{p.fullName}</div>
                      <div className="text-xs text-slate-500">
                        {toBnDigits(p.age)} বছর · {p.gender} · Visit: {p.visitDate}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-mono-tabular font-medium text-slate-700">{p.phone}</div>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold text-[11px]">
                        Blood: {p.bloodGroup || 'N/A'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 max-w-xs truncate">
                      {p.diagnosisSummary || 'ক্লিনিক্যাল মূল্যায়ন চলমান'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 font-mono-tabular">
                      Visits: {p.visitsCount} · Rx: {p.prescriptionsCount}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.patientType} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openProfile(p.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#13315C] cursor-pointer"
                        >
                          View Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartConsultationForPatient(p.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-semibold hover:bg-teal-100 cursor-pointer"
                        >
                          Consult
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* Patient Full Profile Modal */}
      <ModalDialog
        open={Boolean(selectedProfile) || profileLoading}
        title={selectedProfile ? `Patient Medical Profile — ${selectedProfile.patient.fullName} (${selectedProfile.patient.patientCode})` : 'Loading Patient Profile...'}
        onClose={() => setSelectedProfile(null)}
        maxWidth="max-w-4xl"
      >
        {profileLoading || !selectedProfile ? (
          <LoadingState label="রোগীর মেডিকেল রেকর্ড লোড হচ্ছে..." />
        ) : (
          <div className="space-y-5">
            {/* Personal Information Banner */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-slate-500 flex items-center gap-1">
                  <User className="w-3.5 h-3.5" /> Full Name & ID
                </div>
                <div className="font-bold text-[#0B2545] text-sm mt-0.5">{selectedProfile.patient.fullName}</div>
                <div className="font-mono-tabular text-teal-700 font-semibold">{selectedProfile.patient.patientCode}</div>
              </div>
              <div>
                <div className="text-slate-500">Age / Gender / Blood</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {toBnDigits(selectedProfile.patient.age)} বছর · {selectedProfile.patient.gender}
                </div>
                <span className="inline-block mt-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                  Blood Group: {selectedProfile.patient.bloodGroup || 'Unknown'}
                </span>
              </div>
              <div>
                <div className="text-slate-500 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" /> Contact & Address
                </div>
                <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5">{selectedProfile.patient.phone}</div>
                <div className="text-slate-600 mt-0.5">{selectedProfile.patient.address}</div>
              </div>
              <div className="flex flex-col justify-between items-end gap-2">
                <StatusBadge status={selectedProfile.patient.patientType} />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const pid = selectedProfile.patient.id;
                      setSelectedProfile(null);
                      onStartConsultationForPatient(pid);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0B2545] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    + New Consult
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const pid = selectedProfile.patient.id;
                      setSelectedProfile(null);
                      onCreatePrescriptionForPatient(pid);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-teal-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    + Prescription
                  </button>
                </div>
              </div>
            </div>

            {/* Profile Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
              {[
                { key: 'overview', label: 'Medical History & Allergies' },
                { key: 'consultations', label: `Consultations (${selectedProfile.consultations.length})` },
                { key: 'prescriptions', label: `Prescriptions (${selectedProfile.prescriptions.length})` },
                { key: 'labs', label: `Lab Reports (${selectedProfile.labReports.length})` },
                { key: 'followups', label: `Follow-ups (${selectedProfile.followUps.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setProfileTab(t.key as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    profileTab === t.key ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {profileTab === 'overview' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#0B2545]">Clinical Baseline & Safety Alerts</h4>
                  <button
                    type="button"
                    onClick={() => setEditingClinical((v) => !v)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    {editingClinical ? 'Cancel Edit' : 'Update Allergies / History'}
                  </button>
                </div>

                {editingClinical ? (
                  <form onSubmit={handleSaveClinical} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold mb-1">Blood Group</label>
                        <input
                          value={clinicalForm.bloodGroup}
                          onChange={(e) => setClinicalForm({ ...clinicalForm, bloodGroup: e.target.value })}
                          placeholder="e.g. O+"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Emergency Contact</label>
                        <input
                          value={clinicalForm.emergencyContact}
                          onChange={(e) => setClinicalForm({ ...clinicalForm, emergencyContact: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Known Allergies</label>
                      <input
                        value={clinicalForm.allergies}
                        onChange={(e) => setClinicalForm({ ...clinicalForm, allergies: e.target.value })}
                        placeholder="e.g. Penicillin, NSAIDs or NKDA"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Medical History & Previous Diagnoses</label>
                      <textarea
                        rows={2}
                        value={clinicalForm.medicalHistory}
                        onChange={(e) => setClinicalForm({ ...clinicalForm, medicalHistory: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Current Medications</label>
                      <textarea
                        rows={2}
                        value={clinicalForm.currentMedications}
                        onChange={(e) => setClinicalForm({ ...clinicalForm, currentMedications: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingClinical}
                      className="px-4 py-2 rounded-xl bg-teal-600 text-white font-semibold cursor-pointer"
                    >
                      {savingClinical ? 'Saving...' : 'Save Clinical Profile'}
                    </button>
                  </form>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/50 space-y-1">
                      <div className="font-bold text-rose-800 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4" /> Allergies
                      </div>
                      <p className="text-slate-800">{selectedProfile.patient.allergies || 'No allergies recorded'}</p>
                    </div>
                    <div className="p-4 rounded-xl border border-teal-200 bg-teal-50/40 space-y-1">
                      <div className="font-bold text-teal-800 flex items-center gap-1.5">
                        <Pill className="w-4 h-4" /> Current Medications
                      </div>
                      <p className="text-slate-800">{selectedProfile.patient.currentMedications || 'None recorded'}</p>
                    </div>
                    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-1 md:col-span-2">
                      <div className="font-bold text-[#0B2545] flex items-center gap-1.5">
                        <HeartPulse className="w-4 h-4 text-teal-600" /> Medical History & Previous Diagnoses
                      </div>
                      <p className="text-slate-700 whitespace-pre-wrap">
                        {selectedProfile.patient.medicalHistory || selectedProfile.patient.diagnosisSummary || 'No prior history recorded'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Previous Visits */}
                <div>
                  <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Previous Appointments / Visits</h4>
                  {selectedProfile.appointments.length === 0 ? (
                    <EmptyState title="কোনো পূর্ববর্তী ভিজিট নেই" />
                  ) : (
                    <div className="space-y-2">
                      {selectedProfile.appointments.map((a: any) => (
                        <div key={a.id} className="p-3 rounded-xl border border-slate-200 text-xs flex items-center justify-between">
                          <div>
                            <span className="font-mono-tabular font-bold text-[#0B2545]">{a.appointmentDate}</span>
                            <span className="text-slate-500 ml-2">Slot {a.timeSlot} · {a.appointmentCode}</span>
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {profileTab === 'consultations' && (
              <div className="space-y-3">
                {selectedProfile.consultations.length === 0 ? (
                  <EmptyState title="কোনো কনসালটেশন রেকর্ড নেই" />
                ) : (
                  selectedProfile.consultations.map((c: any) => (
                    <div key={c.id} className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-[#0B2545] flex items-center gap-2">
                          <Stethoscope className="w-4 h-4 text-teal-600" />
                          <span>{c.consultationCode} · {c.visitDate}</span>
                        </div>
                        <StatusBadge status={c.status} />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-2.5 rounded-lg font-mono-tabular text-[11px]">
                        <span>BP: {c.bloodPressure || '-'}</span>
                        <span>Pulse: {c.pulseRate || '-'}</span>
                        <span>Temp: {c.temperature || '-'}</span>
                        <span>SpO2: {c.oxygenSaturation || '-'}</span>
                      </div>
                      <div><strong>Chief Complaints:</strong> {c.chiefComplaints || '-'}</div>
                      <div><strong>Diagnosis:</strong> <span className="text-[#0B2545] font-semibold">{c.diagnosis || '-'}</span></div>
                      <div><strong>Treatment Plan:</strong> {c.treatmentPlan || '-'}</div>
                    </div>
                  ))
                )}
              </div>
            )}

            {profileTab === 'prescriptions' && (
              <div className="space-y-3">
                {selectedProfile.prescriptions.length === 0 ? (
                  <EmptyState title="কোনো প্রেসক্রিপশন ইতিহাস নেই" />
                ) : (
                  selectedProfile.prescriptions.map((rx: any) => {
                    const meds = (() => {
                      try {
                        return JSON.parse(rx.medicinesJson || '[]');
                      } catch {
                        return [];
                      }
                    })();
                    return (
                      <div key={rx.id} className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <div className="font-bold text-[#0B2545] flex items-center gap-2">
                            <FileText className="w-4 h-4 text-teal-600" />
                            <span>{rx.prescriptionCode} (v{rx.version}) · {rx.prescriptionDate}</span>
                          </div>
                          <StatusBadge status={rx.status} />
                        </div>
                        <div><strong>Diagnosis:</strong> {rx.diagnosis || '-'}</div>
                        <div className="space-y-1">
                          {meds.map((m: any, idx: number) => (
                            <div key={idx} className="bg-slate-50 px-2.5 py-1.5 rounded-lg flex justify-between">
                              <span className="font-semibold">{m.name} ({m.dosage})</span>
                              <span className="text-slate-600">{m.frequency} · {m.duration}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {profileTab === 'labs' && (
              <div className="space-y-3">
                {selectedProfile.labReports.length === 0 ? (
                  <EmptyState title="কোনো ল্যাবরেটরি রিপোর্ট পাওয়া যায়নি" />
                ) : (
                  selectedProfile.labReports.map((lab: any) => (
                    <div key={lab.id} className="p-4 rounded-xl border border-slate-200 text-xs flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-bold text-[#0B2545] flex items-center gap-2">
                          <FlaskConical className="w-4 h-4 text-teal-600" />
                          <span>{lab.testCode} · {lab.testName}</span>
                        </div>
                        <div className="text-slate-500">Ordered: {lab.orderedDate} · Category: {lab.category}</div>
                        {lab.resultSummary && (
                          <div className="p-2 rounded-lg bg-teal-50 text-teal-900 font-medium mt-1">
                            Result: {lab.resultSummary}
                          </div>
                        )}
                      </div>
                      <StatusBadge status={lab.status} />
                    </div>
                  ))
                )}
              </div>
            )}

            {profileTab === 'followups' && (
              <div className="space-y-2.5">
                {selectedProfile.followUps.length === 0 ? (
                  <EmptyState title="কোনো ফলো-আপ রেকর্ড নেই" />
                ) : (
                  selectedProfile.followUps.map((fu: any) => (
                    <div key={fu.id} className="p-3.5 rounded-xl border border-slate-200 text-xs flex items-center justify-between">
                      <div>
                        <div className="font-bold text-[#0B2545] flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-teal-600" />
                          <span>{fu.followUpDate}</span>
                        </div>
                        <div className="text-slate-600 mt-0.5">{fu.reason}</div>
                      </div>
                      <StatusBadge status={fu.status} />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
