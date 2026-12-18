import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  HeartPulse,
  Pill,
  Save,
  Stethoscope,
} from 'lucide-react';
import { doctorFetch } from '../../lib/md-client.ts';
import { getTodayIsoDhaka, toBnDigits } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, SectionCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';

export interface ConsultationHandoff {
  patientId: number;
  appointmentId?: number | null;
  consultationId?: number | null;
  chiefComplaints?: string;
  diagnosis?: string;
  clinicalFindings?: string;
  investigationAdvice?: string;
  followUpDate?: string | null;
}

interface DoctorConsultationWorkspaceProps {
  initialContext?: { appointmentId?: number | null; patientId?: number | null } | null;
  onClearContext: () => void;
  onProceedToPrescription: (handoff: ConsultationHandoff) => void;
}

const EMPTY_FORM = {
  id: null as number | null,
  patientId: '',
  appointmentId: null as number | null,
  visitDate: getTodayIsoDhaka(),
  chiefComplaints: '',
  historyOfPresentIllness: '',
  physicalExamination: '',
  bloodPressure: '',
  pulseRate: '',
  temperature: '',
  respiratoryRate: '',
  oxygenSaturation: '',
  height: '',
  weight: '',
  diagnosis: '',
  clinicalNotes: '',
  treatmentPlan: '',
  investigationRecommendations: '',
  followUpDate: '',
};

export const DoctorConsultationWorkspace: React.FC<DoctorConsultationWorkspaceProps> = ({
  initialContext,
  onClearContext,
  onProceedToPrescription,
}) => {
  const [patients, setPatients] = useState<any[]>([]);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [selectedPatientProfile, setSelectedPatientProfile] = useState<any>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [patRes, conRes] = await Promise.all([
        doctorFetch('/api/doctor-portal/patients'),
        doctorFetch('/api/doctor-portal/consultations'),
      ]);
      const patJson = await patRes.json();
      const conJson = await conRes.json();
      if (!patRes.ok) throw new Error(patJson.error || 'Failed to load patients');
      setPatients(patJson.patients || []);
      setConsultations(conJson.consultations || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  };

  const loadPatientHistory = async (patientId: number) => {
    if (!patientId) {
      setSelectedPatientProfile(null);
      return;
    }
    const res = await doctorFetch(`/api/doctor-portal/patients/${patientId}`);
    if (res.ok) {
      const json = await res.json();
      setSelectedPatientProfile(json);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (initialContext?.patientId) {
      setForm((f) => ({
        ...EMPTY_FORM,
        patientId: String(initialContext.patientId),
        appointmentId: initialContext.appointmentId ?? null,
      }));
      loadPatientHistory(initialContext.patientId);
    }
  }, [initialContext]);

  const handleSelectPatient = (pidStr: string) => {
    setForm((f) => ({ ...f, patientId: pidStr }));
    if (pidStr) loadPatientHistory(Number(pidStr));
    else setSelectedPatientProfile(null);
  };

  const handleSave = async (status: 'draft' | 'finalized') => {
    setMessage(null);
    setError(null);
    if (!form.patientId) {
      setError('অনুগ্রহ করে রোগী নির্বাচন করুন।');
      return;
    }
    if (status === 'finalized' && (!form.chiefComplaints.trim() || !form.diagnosis.trim())) {
      setError('চূড়ান্ত সংরক্ষণের জন্য Chief Complaints এবং Diagnosis অবশ্যই লিখুন।');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        patientId: Number(form.patientId),
        status,
      };
      const url = form.id ? `/api/doctor-portal/consultations/${form.id}` : '/api/doctor-portal/consultations';
      const method = form.id ? 'PUT' : 'POST';
      const res = await doctorFetch(url, { method, body: JSON.stringify(payload) });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'সংরক্ষণ ব্যর্থ হয়েছে।');
        return;
      }

      setForm((f) => ({ ...f, id: json.consultation.id }));
      setMessage(
        status === 'finalized'
          ? `কনসালটেশন (${json.consultation.consultationCode}) নিরাপদভাবে চূড়ান্ত ও সংরক্ষিত হয়েছে!`
          : `খসড়া (${json.consultation.consultationCode}) সংরক্ষিত হয়েছে।`,
      );
      onClearContext();
      await loadData();
      await loadPatientHistory(Number(form.patientId));
    } finally {
      setSaving(false);
    }
  };

  const handleEditExisting = (c: any) => {
    setForm({
      id: c.id,
      patientId: String(c.patientId),
      appointmentId: c.appointmentId,
      visitDate: c.visitDate,
      chiefComplaints: c.chiefComplaints || '',
      historyOfPresentIllness: c.historyOfPresentIllness || '',
      physicalExamination: c.physicalExamination || '',
      bloodPressure: c.bloodPressure || '',
      pulseRate: c.pulseRate || '',
      temperature: c.temperature || '',
      respiratoryRate: c.respiratoryRate || '',
      oxygenSaturation: c.oxygenSaturation || '',
      height: c.height || '',
      weight: c.weight || '',
      diagnosis: c.diagnosis || '',
      clinicalNotes: c.clinicalNotes || '',
      treatmentPlan: c.treatmentPlan || '',
      investigationRecommendations: c.investigationRecommendations || '',
      followUpDate: c.followUpDate || '',
    });
    loadPatientHistory(c.patientId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) return <LoadingState label="ক্লিনিক্যাল কনসালটেশন ওয়ার্কস্পেস লোড হচ্ছে..." />;

  return (
    <div className="space-y-6">
      {error && <ErrorState message={error} />}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900 flex flex-wrap items-center justify-between gap-2">
          <span>{message}</span>
          {form.patientId && (
            <button
              type="button"
              onClick={() =>
                onProceedToPrescription({
                  patientId: Number(form.patientId),
                  appointmentId: form.appointmentId,
                  consultationId: form.id,
                  chiefComplaints: form.chiefComplaints,
                  diagnosis: form.diagnosis,
                  clinicalFindings: [
                    form.bloodPressure ? `BP: ${form.bloodPressure}` : '',
                    form.pulseRate ? `Pulse: ${form.pulseRate}` : '',
                    form.temperature ? `Temp: ${form.temperature}` : '',
                    form.oxygenSaturation ? `SpO2: ${form.oxygenSaturation}` : '',
                  ]
                    .filter(Boolean)
                    .join(', '),
                  investigationAdvice: form.investigationRecommendations,
                  followUpDate: form.followUpDate || null,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B2545] text-white text-xs font-semibold cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Create Prescription Now</span>
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Consultation Editor */}
        <SectionCard
          title="Consultation & Clinical Notes Workspace"
          subtitle={form.id ? `Editing Consultation Record #${form.id}` : 'নতুন ক্লিনিক্যাল কনসালটেশন ও ভাইটালস এন্ট্রি'}
          className="xl:col-span-8"
          actions={
            <button
              type="button"
              onClick={() => {
                setForm({ ...EMPTY_FORM, visitDate: getTodayIsoDhaka() });
                setSelectedPatientProfile(null);
                onClearContext();
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              + New Blank Note
            </button>
          }
        >
          <div className="space-y-5 text-xs">
            {/* Patient & Visit Date Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="sm:col-span-2">
                <label className="block font-bold text-[#0B2545] mb-1">Select Authorized Patient *</label>
                <select
                  value={form.patientId}
                  onChange={(e) => handleSelectPatient(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="">-- রোগী নির্বাচন করুন --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.patientCode} — {p.fullName} ({p.age}y, {p.phone})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#0B2545] mb-1">Visit Date *</label>
                <input
                  type="date"
                  value={form.visitDate}
                  onChange={(e) => setForm({ ...form, visitDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono-tabular"
                />
              </div>
            </div>

            {/* Vitals Grid */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-teal-700 mb-2 flex items-center gap-1.5">
                <Activity className="w-4 h-4" /> Vital Signs & Anthropometry
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {[
                  { key: 'bloodPressure', label: 'Blood Pressure', ph: '120/80 mmHg' },
                  { key: 'pulseRate', label: 'Pulse Rate', ph: '76 bpm' },
                  { key: 'temperature', label: 'Temperature', ph: '98.6 °F' },
                  { key: 'respiratoryRate', label: 'Resp. Rate', ph: '18 /min' },
                  { key: 'oxygenSaturation', label: 'SpO2', ph: '98%' },
                  { key: 'height', label: 'Height', ph: '165 cm' },
                  { key: 'weight', label: 'Weight', ph: '68 kg' },
                ].map((v) => (
                  <div key={v.key}>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">{v.label}</label>
                    <input
                      value={(form as any)[v.key]}
                      onChange={(e) => setForm({ ...form, [v.key]: e.target.value })}
                      placeholder={v.ph}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Clinical Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-[#0B2545] mb-1">Chief Complaints *</label>
                <textarea
                  rows={3}
                  value={form.chiefComplaints}
                  onChange={(e) => setForm({ ...form, chiefComplaints: e.target.value })}
                  placeholder="রোগীর প্রধান সমস্যা ও সময়কাল (Bangla / English)..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0B2545] mb-1">History of Present Illness</label>
                <textarea
                  rows={3}
                  value={form.historyOfPresentIllness}
                  onChange={(e) => setForm({ ...form, historyOfPresentIllness: e.target.value })}
                  placeholder="বর্তমান অসুস্থতার বিস্তারিত ইতিহাস..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0B2545] mb-1">Physical Examination</label>
                <textarea
                  rows={3}
                  value={form.physicalExamination}
                  onChange={(e) => setForm({ ...form, physicalExamination: e.target.value })}
                  placeholder="Systemic & local examination findings..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0B2545] mb-1">Diagnosis *</label>
                <textarea
                  rows={3}
                  value={form.diagnosis}
                  onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                  placeholder="প্রাথমিক বা চূড়ান্ত রোগ নির্ণয়..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0B2545] mb-1">Treatment Plan</label>
                <textarea
                  rows={3}
                  value={form.treatmentPlan}
                  onChange={(e) => setForm({ ...form, treatmentPlan: e.target.value })}
                  placeholder="চিকিৎসা পরিকল্পনা ও জীবনযাপন পরামর্শ..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0B2545] mb-1">Investigation Recommendations</label>
                <textarea
                  rows={3}
                  value={form.investigationRecommendations}
                  onChange={(e) => setForm({ ...form, investigationRecommendations: e.target.value })}
                  placeholder="যেমন: CBC, RBS, ECG, Chest X-Ray..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block font-bold text-[#0B2545] mb-1">Clinical Notes</label>
                <textarea
                  rows={2}
                  value={form.clinicalNotes}
                  onChange={(e) => setForm({ ...form, clinicalNotes: e.target.value })}
                  placeholder="অতিরিক্ত ক্লিনিক্যাল পর্যবেক্ষণ..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0B2545] mb-1">Follow-up Date</label>
                <input
                  type="date"
                  value={form.followUpDate}
                  onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('draft')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4 text-slate-500" />
                <span>Save as Draft</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {form.patientId && (
                  <button
                    type="button"
                    onClick={() =>
                      onProceedToPrescription({
                        patientId: Number(form.patientId),
                        appointmentId: form.appointmentId,
                        consultationId: form.id,
                        chiefComplaints: form.chiefComplaints,
                        diagnosis: form.diagnosis,
                        clinicalFindings: [
                          form.bloodPressure ? `BP: ${form.bloodPressure}` : '',
                          form.pulseRate ? `Pulse: ${form.pulseRate}` : '',
                          form.temperature ? `Temp: ${form.temperature}` : '',
                          form.oxygenSaturation ? `SpO2: ${form.oxygenSaturation}` : '',
                        ]
                          .filter(Boolean)
                          .join(', '),
                        investigationAdvice: form.investigationRecommendations,
                        followUpDate: form.followUpDate || null,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 text-xs font-semibold cursor-pointer"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    <span>Write Prescription</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave('finalized')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold shadow-sm cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-teal-300" />
                  <span>{saving ? 'Saving...' : 'Finalize & Save Record'}</span>
                </button>
              </div>
            </div>
          </div>
        </SectionCard>

        {/* Right: Patient Relevant Medical History Sidebar */}
        <SectionCard
          title="Patient Medical History"
          subtitle="রোগীর পূর্ববর্তী ইতিহাস ও সতর্কতা"
          className="xl:col-span-4"
        >
          {!selectedPatientProfile ? (
            <EmptyState title="কোনো রোগী নির্বাচিত হয়নি" subtitle="বাম দিক থেকে একজন রোগী নির্বাচন করলে তার ইতিহাস এখানে দেখা যাবে।" />
          ) : (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#0B2545] text-white">
                <div className="font-bold text-sm">{selectedPatientProfile.patient.fullName}</div>
                <div className="text-teal-200 mt-0.5">
                  {selectedPatientProfile.patient.patientCode} · {toBnDigits(selectedPatientProfile.patient.age)} yrs ·{' '}
                  {selectedPatientProfile.patient.gender} · Blood: {selectedPatientProfile.patient.bloodGroup || 'N/A'}
                </div>
              </div>

              <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/70">
                <div className="font-bold text-rose-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Allergies
                </div>
                <p className="text-slate-800 mt-1">{selectedPatientProfile.patient.allergies || 'No known allergies'}</p>
              </div>

              <div className="p-3 rounded-xl border border-teal-200 bg-teal-50/40">
                <div className="font-bold text-teal-800 flex items-center gap-1.5">
                  <Pill className="w-3.5 h-3.5" /> Current Medications
                </div>
                <p className="text-slate-800 mt-1">{selectedPatientProfile.patient.currentMedications || 'None recorded'}</p>
              </div>

              <div className="p-3 rounded-xl border border-slate-200">
                <div className="font-bold text-[#0B2545] flex items-center gap-1.5">
                  <HeartPulse className="w-3.5 h-3.5 text-teal-600" /> Medical History
                </div>
                <p className="text-slate-700 mt-1 whitespace-pre-wrap">
                  {selectedPatientProfile.patient.medicalHistory || 'No prior history'}
                </p>
              </div>

              <div>
                <h5 className="font-bold text-slate-500 uppercase text-[11px] mb-2">
                  Previous Consultations ({selectedPatientProfile.consultations.length})
                </h5>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {selectedPatientProfile.consultations.map((c: any) => (
                    <div key={c.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                      <div className="flex justify-between font-semibold text-[#0B2545]">
                        <span>{c.visitDate}</span>
                        <StatusBadge status={c.status} />
                      </div>
                      <div className="text-slate-700 font-medium">{c.diagnosis || c.chiefComplaints}</div>
                      <div className="text-[11px] text-slate-500 font-mono-tabular">
                        BP: {c.bloodPressure || '-'} · Pulse: {c.pulseRate || '-'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Saved Consultations Table */}
      <SectionCard title="Recent Consultation & Clinical Notes" subtitle="ড্রাফট পুনরায় সম্পাদনা করুন বা চূড়ান্ত রেকর্ড দেখুন">
        {consultations.length === 0 ? (
          <EmptyState title="কোনো ক্লিনিক্যাল নোট সংরক্ষিত নেই" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Code & Date</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Vitals</th>
                  <th className="px-4 py-3">Diagnosis</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consultations.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-mono-tabular font-bold text-[#0B2545]">{c.consultationCode}</div>
                      <div className="text-slate-500">{c.visitDate}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{c.patientName}</div>
                      <div className="text-slate-500">{c.patientCode} · {c.age}y</div>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[11px] text-slate-600">
                      BP: {c.bloodPressure || '-'} · P: {c.pulseRate || '-'} · SpO2: {c.oxygenSaturation || '-'}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate font-medium text-slate-800">{c.diagnosis || c.chiefComplaints}</td>
                    <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleEditExisting(c)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold text-[#0B2545] cursor-pointer"
                      >
                        <Stethoscope className="w-3.5 h-3.5" />
                        <span>{c.status === 'draft' ? 'Resume Draft' : 'View / Update'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
};
