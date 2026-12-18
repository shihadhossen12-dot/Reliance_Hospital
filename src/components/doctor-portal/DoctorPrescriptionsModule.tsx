import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  History,
  Lock,
  PenLine,
  Plus,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import { doctorFetch, printPrescriptionA4 } from '../../lib/md-client.ts';
import { getTodayIsoDhaka, toBnDigits } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, ModalDialog, SectionCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';
import type { ConsultationHandoff } from './DoctorConsultationWorkspace.tsx';

interface MedicineRow {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

interface DoctorPrescriptionsModuleProps {
  doctor: any;
  hospital: any;
  handoff?: ConsultationHandoff | null;
  onClearHandoff: () => void;
}

const EMPTY_MED: MedicineRow = {
  name: '',
  dosage: '',
  frequency: '1+0+1',
  duration: '৭ দিন',
  instructions: 'খাবারের পর',
};

export const DoctorPrescriptionsModule: React.FC<DoctorPrescriptionsModuleProps> = ({
  doctor,
  hospital,
  handoff,
  onClearHandoff,
}) => {
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [medSuggestions, setMedSuggestions] = useState<Array<{ id: number; name: string; genericName: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingStatus, setEditingStatus] = useState<'draft' | 'finalized'>('draft');
  const [isAmending, setIsAmending] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState('');

  const [form, setForm] = useState({
    patientId: '',
    consultationId: null as number | null,
    appointmentId: null as number | null,
    prescriptionDate: getTodayIsoDhaka(),
    chiefComplaints: '',
    diagnosis: '',
    clinicalFindings: '',
    investigationAdvice: '',
    generalAdvice: '',
    followUpDate: '',
  });
  const [medicines, setMedicines] = useState<MedicineRow[]>([{ ...EMPTY_MED }]);

  const [versionModalRx, setVersionModalRx] = useState<any | null>(null);
  const [versions, setVersions] = useState<any[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [rxRes, patRes] = await Promise.all([
        doctorFetch('/api/doctor-portal/prescriptions'),
        doctorFetch('/api/doctor-portal/patients'),
      ]);
      const rxJson = await rxRes.json();
      const patJson = await patRes.json();
      if (!rxRes.ok) throw new Error(rxJson.error || 'Failed to load prescriptions');
      setPrescriptions(rxJson.prescriptions || []);
      setMedSuggestions(rxJson.medicineSuggestions || []);
      setPatients(patJson.patients || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (handoff) {
      setEditingId(null);
      setEditingStatus('draft');
      setIsAmending(false);
      setAmendmentReason('');
      setForm({
        patientId: String(handoff.patientId),
        consultationId: handoff.consultationId ?? null,
        appointmentId: handoff.appointmentId ?? null,
        prescriptionDate: getTodayIsoDhaka(),
        chiefComplaints: handoff.chiefComplaints || '',
        diagnosis: handoff.diagnosis || '',
        clinicalFindings: handoff.clinicalFindings || '',
        investigationAdvice: handoff.investigationAdvice || '',
        generalAdvice: '',
        followUpDate: handoff.followUpDate || '',
      });
      setMedicines([{ ...EMPTY_MED }]);
      onClearHandoff();
    }
  }, [handoff]);

  const resetBuilder = () => {
    setEditingId(null);
    setEditingStatus('draft');
    setIsAmending(false);
    setAmendmentReason('');
    setForm({
      patientId: '',
      consultationId: null,
      appointmentId: null,
      prescriptionDate: getTodayIsoDhaka(),
      chiefComplaints: '',
      diagnosis: '',
      clinicalFindings: '',
      investigationAdvice: '',
      generalAdvice: '',
      followUpDate: '',
    });
    setMedicines([{ ...EMPTY_MED }]);
  };

  const addMedicineRow = () => setMedicines((prev) => [...prev, { ...EMPTY_MED }]);

  const updateMedicineRow = (idx: number, field: keyof MedicineRow, val: string) => {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  };

  const removeMedicineRow = (idx: number) => {
    setMedicines((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const handleSavePrescription = async (targetStatus: 'draft' | 'finalized') => {
    setError(null);
    setMessage(null);
    if (!form.patientId) {
      setError('অনুগ্রহ করে রোগী নির্বাচন করুন।');
      return;
    }
    const cleanMeds = medicines.filter((m) => m.name.trim().length > 0);
    if (targetStatus === 'finalized' && cleanMeds.length === 0 && !form.diagnosis.trim()) {
      setError('প্রেসক্রিপশন চূড়ান্ত করতে কমপক্ষে একটি ওষুধ অথবা Diagnosis যোগ করুন।');
      return;
    }
    if (isAmending && amendmentReason.trim().length < 3) {
      setError('সংশোধনের (Authorized Amendment) উপযুক্ত কারণ লিখুন।');
      return;
    }

    setSaving(true);
    try {
      let res: Response;
      if (isAmending && editingId) {
        res = await doctorFetch(`/api/doctor-portal/prescriptions/${editingId}/amend`, {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            patientId: Number(form.patientId),
            medicines: cleanMeds,
            amendmentReason: amendmentReason.trim(),
          }),
        });
      } else if (editingId) {
        res = await doctorFetch(`/api/doctor-portal/prescriptions/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...form,
            patientId: Number(form.patientId),
            medicines: cleanMeds,
            status: targetStatus,
          }),
        });
      } else {
        res = await doctorFetch('/api/doctor-portal/prescriptions', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            patientId: Number(form.patientId),
            medicines: cleanMeds,
            status: targetStatus,
          }),
        });
      }

      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'সংরক্ষণ ব্যর্থ হয়েছে।');
        return;
      }

      setMessage(
        isAmending
          ? `সংশোধিত সংস্করণ (v${json.prescription.version}) নিরাপদে সংরক্ষিত হয়েছে!`
          : targetStatus === 'finalized'
            ? `প্রেসক্রিপশন (${json.prescription.prescriptionCode}) চূড়ান্ত হয়েছে!`
            : `খসড়া (${json.prescription.prescriptionCode}) সংরক্ষিত হয়েছে।`,
      );
      resetBuilder();
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleLoadIntoBuilder = (rx: any, amendMode = false) => {
    setEditingId(rx.id);
    setEditingStatus(rx.status);
    setIsAmending(amendMode);
    setAmendmentReason('');
    setForm({
      patientId: String(rx.patientId),
      consultationId: rx.consultationId,
      appointmentId: rx.appointmentId,
      prescriptionDate: rx.prescriptionDate,
      chiefComplaints: rx.chiefComplaints || '',
      diagnosis: rx.diagnosis || '',
      clinicalFindings: rx.clinicalFindings || '',
      investigationAdvice: rx.investigationAdvice || '',
      generalAdvice: rx.generalAdvice || '',
      followUpDate: rx.followUpDate || '',
    });
    const parsedMeds = Array.isArray(rx.medicines) && rx.medicines.length > 0 ? rx.medicines : [{ ...EMPTY_MED }];
    setMedicines(parsedMeds);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrint = (rx: any) => {
    printPrescriptionA4({
      prescriptionCode: rx.prescriptionCode,
      prescriptionDate: rx.prescriptionDate,
      version: rx.version,
      status: rx.status,
      hospital: {
        nameBn: hospital?.hospitalNameBn || 'রিলায়েন্স স্পেশালাইজড হাসপাতাল',
        nameEn: hospital?.hospitalNameEn || 'Reliance Specialized Hospital',
        address: hospital?.addressBn || 'সরদারপাড়া, জামালপুর, বাংলাদেশ',
        phone: hospital?.phone || '09639444414',
      },
      doctor: {
        nameBn: doctor.nameBn,
        nameEn: doctor.nameEn,
        qualificationBn: doctor.qualificationBn,
        specializationBn: doctor.specialtyBn,
        designationBn: doctor.designationBn,
        bmdcNumber: doctor.bmdcNumber,
        signatureText: doctor.signatureText || doctor.nameEn || doctor.nameBn,
      },
      patient: {
        name: rx.patientName,
        patientCode: rx.patientCode,
        age: rx.age,
        gender: rx.gender,
      },
      chiefComplaints: rx.chiefComplaints,
      diagnosis: rx.diagnosis,
      clinicalFindings: rx.clinicalFindings,
      investigationAdvice: rx.investigationAdvice,
      generalAdvice: rx.generalAdvice,
      followUpDate: rx.followUpDate,
      medicines: rx.medicines || [],
    });
  };

  const openVersionHistory = async (rx: any) => {
    setVersionModalRx(rx);
    setVersionsLoading(true);
    try {
      const res = await doctorFetch(`/api/doctor-portal/prescriptions/${rx.id}/versions`);
      const json = await res.json();
      setVersions(json.versions || []);
    } finally {
      setVersionsLoading(false);
    }
  };

  const lockedReadOnly = editingId !== null && editingStatus === 'finalized' && !isAmending;
  const selectedPat = patients.find((p) => String(p.id) === form.patientId);

  if (loading) return <LoadingState label="ই-প্রেসক্রিপশন বিল্ডার লোড হচ্ছে..." />;

  return (
    <div className="space-y-6">
      {error && <ErrorState message={error} />}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          {message}
        </div>
      )}

      {/* Electronic Prescription Builder */}
      <SectionCard
        title="Electronic Prescription Builder (Bangla & English)"
        subtitle="হাসপাতাল ও ডাক্তারের তথ্যসহ পেশাদার A4 প্রেসক্রিপশন তৈরি, ড্রাফট ও ভার্সন কন্ট্রোল"
        actions={
          <button
            type="button"
            onClick={resetBuilder}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            + New Prescription
          </button>
        }
      >
        {/* Branded Prescription Header Preview */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/assets/reliance-hospital-logo.png" alt="Hospital Logo" className="h-11 w-auto object-contain" />
            <div>
              <div className="text-sm font-bold text-[#0B2545]">
                {hospital?.hospitalNameBn || 'রিলায়েন্স স্পেশালাইজড হাসপাতাল'}
              </div>
              <div className="text-[11px] text-slate-600">
                {hospital?.addressBn || 'সরদারপাড়া, জামালপুর'} · {hospital?.phone || '09639444414'}
              </div>
            </div>
          </div>

          <div className="text-right text-xs">
            <div className="font-bold text-[#0B2545]">{doctor.nameBn}</div>
            <div className="text-slate-600">{doctor.qualificationBn}</div>
            <div className="text-teal-700 font-semibold">
              {doctor.designationBn} · {doctor.bmdcNumber}
            </div>
          </div>
        </div>

        {lockedReadOnly && (
          <div className="mb-4 p-3.5 rounded-xl border border-amber-300 bg-amber-50 text-xs text-amber-900 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                এই প্রেসক্রিপশনটি চূড়ান্ত (Finalized) অবস্থায় রয়েছে এবং সরাসরি পরিবর্তন করা যাবে না। সংশোধন করতে Authorized Amendment চালু করুন।
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsAmending(true)}
              className="px-3 py-1.5 rounded-lg bg-[#0B2545] text-white font-semibold shrink-0 cursor-pointer"
            >
              Start Authorized Amendment
            </button>
          </div>
        )}

        {isAmending && (
          <div className="mb-4 p-3.5 rounded-xl border border-teal-300 bg-teal-50/70 space-y-2 text-xs">
            <div className="font-bold text-[#0B2545]">Authorized Amendment Reason (Required for Audit & Version History) *</div>
            <input
              value={amendmentReason}
              onChange={(e) => setAmendmentReason(e.target.value)}
              placeholder="সংশোধনের কারণ লিখুন (যেমন: ডোজ পরিবর্তন / অতিরিক্ত ওষুধ সংযোজন)..."
              className="w-full rounded-xl border border-teal-300 bg-white px-3 py-2"
            />
          </div>
        )}

        <div className="space-y-4 text-xs">
          {/* Patient Info Row */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="sm:col-span-2">
              <label className="block font-bold text-[#0B2545] mb-1">Patient *</label>
              <select
                disabled={editingId !== null}
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold disabled:opacity-70"
              >
                <option value="">-- রোগী নির্বাচন করুন --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.patientCode} — {p.fullName} ({p.age}y, {p.gender})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#0B2545] mb-1">Patient Age / Gender</label>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 font-medium">
                {selectedPat ? `${toBnDigits(selectedPat.age)} বছর · ${selectedPat.gender}` : '-'}
              </div>
            </div>
            <div>
              <label className="block font-bold text-[#0B2545] mb-1">Prescription Date *</label>
              <input
                type="date"
                disabled={lockedReadOnly}
                value={form.prescriptionDate}
                onChange={(e) => setForm({ ...form, prescriptionDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono-tabular"
              />
            </div>
          </div>

          {/* Clinical Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-[#0B2545] mb-1">Chief Complaints</label>
              <textarea
                rows={2}
                disabled={lockedReadOnly}
                value={form.chiefComplaints}
                onChange={(e) => setForm({ ...form, chiefComplaints: e.target.value })}
                placeholder="প্রধান সমস্যা..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0B2545] mb-1">Clinical Findings</label>
              <textarea
                rows={2}
                disabled={lockedReadOnly}
                value={form.clinicalFindings}
                onChange={(e) => setForm({ ...form, clinicalFindings: e.target.value })}
                placeholder="BP, Pulse, SpO2..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0B2545] mb-1">Diagnosis</label>
              <textarea
                rows={2}
                disabled={lockedReadOnly}
                value={form.diagnosis}
                onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                placeholder="রোগ নির্ণয়..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0B2545] mb-1">Investigation Advice</label>
              <textarea
                rows={2}
                disabled={lockedReadOnly}
                value={form.investigationAdvice}
                onChange={(e) => setForm({ ...form, investigationAdvice: e.target.value })}
                placeholder="CBC, ECG, X-Ray..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          {/* Medicine List Builder */}
          <div className="border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[#0B2545]">℞ Medications</h4>
              {!lockedReadOnly && (
                <button
                  type="button"
                  onClick={addMedicineRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Medicine
                </button>
              )}
            </div>

            <datalist id="med-catalog-list">
              {medSuggestions.map((m) => (
                <option key={m.id} value={`${m.name} (${m.genericName})`} />
              ))}
            </datalist>

            <div className="space-y-2.5">
              {medicines.map((med, idx) => (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <div className="md:col-span-4">
                    <input
                      list="med-catalog-list"
                      disabled={lockedReadOnly}
                      value={med.name}
                      onChange={(e) => updateMedicineRow(idx, 'name', e.target.value)}
                      placeholder="Medicine Name (e.g. Tab. Napa Extra 500mg)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <input
                      disabled={lockedReadOnly}
                      value={med.dosage}
                      onChange={(e) => updateMedicineRow(idx, 'dosage', e.target.value)}
                      placeholder="Dosage (500 mg)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <input
                      disabled={lockedReadOnly}
                      value={med.frequency}
                      onChange={(e) => updateMedicineRow(idx, 'frequency', e.target.value)}
                      placeholder="1+0+1"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <input
                      disabled={lockedReadOnly}
                      value={med.duration}
                      onChange={(e) => updateMedicineRow(idx, 'duration', e.target.value)}
                      placeholder="৭ দিন"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <input
                      disabled={lockedReadOnly}
                      value={med.instructions}
                      onChange={(e) => updateMedicineRow(idx, 'instructions', e.target.value)}
                      placeholder="খাবারের পর"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div className="md:col-span-1 flex justify-end">
                    {!lockedReadOnly && (
                      <button
                        type="button"
                        onClick={() => removeMedicineRow(idx)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* General Advice & Follow-up */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block font-bold text-[#0B2545] mb-1">General Advice / নির্দেশনা (Bangla / English)</label>
              <textarea
                rows={2}
                disabled={lockedReadOnly}
                value={form.generalAdvice}
                onChange={(e) => setForm({ ...form, generalAdvice: e.target.value })}
                placeholder="যেমন: পর্যাপ্ত পানি পান করুন, নিয়মিত রক্তচাপ মাপুন..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0B2545] mb-1">Follow-up Date / পরবর্তী সাক্ষাৎ</label>
              <input
                type="date"
                disabled={lockedReadOnly}
                value={form.followUpDate}
                onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
              />
            </div>
          </div>

          {!lockedReadOnly && (
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              {!isAmending && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSavePrescription('draft')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4 text-slate-500" />
                  <span>Save Draft</span>
                </button>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={() => handleSavePrescription('finalized')}
                className="ml-auto inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#13315C] text-white font-semibold shadow-sm cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-teal-300" />
                <span>{saving ? 'Saving...' : isAmending ? 'Save Authorized Amendment' : 'Finalize Prescription'}</span>
              </button>
            </div>
          )}
        </div>
      </SectionCard>

      {/* Prescription History */}
      <SectionCard title="Prescription History & Version Control" subtitle="সকল খসড়া ও চূড়ান্ত প্রেসক্রিপশন, প্রিন্ট এবং ভার্সন ইতিহাস">
        {prescriptions.length === 0 ? (
          <EmptyState title="কোনো প্রেসক্রিপশন তৈরি হয়নি" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Rx Code & Date</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Diagnosis</th>
                  <th className="px-4 py-3">Medicines</th>
                  <th className="px-4 py-3">Version & Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prescriptions.map((rx) => (
                  <tr key={rx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-mono-tabular font-bold text-[#0B2545]">{rx.prescriptionCode}</div>
                      <div className="text-slate-500">{rx.prescriptionDate}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{rx.patientName}</div>
                      <div className="text-slate-500">{rx.patientCode} · {rx.age}y</div>
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate text-slate-700">{rx.diagnosis || '-'}</td>
                    <td className="px-4 py-3 font-mono-tabular">{(rx.medicines || []).length} items</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-mono-tabular font-bold text-[#0B2545]">
                          v{rx.version}
                        </span>
                        <StatusBadge status={rx.status} />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePrint(rx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B2545] text-white font-semibold cursor-pointer"
                          title="Print / A4 PDF"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>A4 PDF</span>
                        </button>
                        {rx.status === 'draft' ? (
                          <button
                            type="button"
                            onClick={() => handleLoadIntoBuilder(rx, false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold cursor-pointer"
                          >
                            <PenLine className="w-3.5 h-3.5" />
                            <span>Edit Draft</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleLoadIntoBuilder(rx, true)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 font-semibold cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Amend</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openVersionHistory(rx)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="Version History"
                        >
                          <History className="w-3.5 h-3.5" />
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

      {/* Version History Modal */}
      <ModalDialog
        open={Boolean(versionModalRx)}
        title={versionModalRx ? `Prescription Version History — ${versionModalRx.prescriptionCode}` : ''}
        onClose={() => setVersionModalRx(null)}
        maxWidth="max-w-2xl"
      >
        {versionsLoading ? (
          <LoadingState label="ভার্সন ইতিহাস লোড হচ্ছে..." />
        ) : versions.length === 0 ? (
          <EmptyState title="এখনও কোনো চূড়ান্ত ভার্সন সংরক্ষিত হয়নি" subtitle="ড্রাফট চূড়ান্ত হলে ভার্সন ইতিহাস তৈরি হবে।" />
        ) : (
          <div className="space-y-3 text-xs">
            {versions.map((v) => (
              <div key={v.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0B2545]">Version v{v.version}</span>
                  <span className="text-slate-500 font-mono-tabular">{new Date(v.createdAt).toLocaleString()}</span>
                </div>
                <div className="text-teal-800 font-semibold">Reason: {v.changeReason}</div>
                {v.snapshot && (
                  <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                    <div><strong>Diagnosis:</strong> {v.snapshot.diagnosis || '-'}</div>
                    <div><strong>Medicines ({(v.snapshot.medicines || []).length}):</strong> {(v.snapshot.medicines || []).map((m: any) => m.name).join(', ') || '-'}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
