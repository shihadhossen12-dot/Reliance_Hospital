import express from 'express';
import { and, asc, desc, eq, gte, lte, ne, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  appointmentActionRequests,
  appointments,
  auditLogs,
  consultations,
  departments,
  doctorLeaveRequests,
  doctorNotifications,
  doctorProfileChangeRequests,
  doctorScheduleRequests,
  doctorSchedules,
  doctors,
  followUps,
  hospitalSettings,
  labTests,
  notices,
  notifications,
  patients,
  pharmacyMedicines,
  prescriptionVersions,
  prescriptions,
} from '../db/schema.ts';
import { getDhakaToday } from '../db/queries.ts';
import {
  type DoctorAuthRequest,
  hashPassword,
  recordAuditLog,
  requireDoctorSession,
  signSessionToken,
  verifyPassword,
} from '../lib/admin-auth.ts';
import { resolveDoctorPhoto, sortDoctorsByPhoto } from '../utils/doctor-directory.ts';

export const doctorPortalRouter = express.Router();

function sanitizeDoctor(doc: typeof doctors.$inferSelect, deptNameBn = '') {
  return {
    id: doc.id,
    departmentId: doc.departmentId,
    departmentNameBn: deptNameBn,
    nameBn: doc.nameBn,
    nameEn: doc.nameEn,
    qualificationBn: doc.qualificationBn,
    designationBn: doc.designationBn,
    specialtyBn: doc.specialtyBn,
    roomNo: doc.roomNo,
    consultationFee: doc.consultationFee,
    photo: resolveDoctorPhoto(doc),
    bioBn: doc.bioBn,
    bmdcNumber: doc.bmdcNumber || `BMDC-A-${42100 + doc.id * 137}`,
    experienceYears: doc.experienceYears,
    phone: doc.phone,
    email: doc.email,
    signatureText: doc.signatureText || doc.nameEn || doc.nameBn,
    portalSettings: (() => {
      try {
        return doc.portalSettingsJson ? JSON.parse(doc.portalSettingsJson) : {};
      } catch {
        return {};
      }
    })(),
    isActive: doc.isActive,
  };
}

function offsetDateIso(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + deltaDays * 86400000);
  return dt.toISOString().slice(0, 10);
}

async function getAuthorizedPatientIds(doctorId: number): Promise<Set<number>> {
  const [assignedRows, apptRows, consultRows, rxRows, fuRows] = await Promise.all([
    db.select({ id: patients.id }).from(patients).where(eq(patients.assignedDoctorId, doctorId)),
    db.select({ patientId: appointments.patientId }).from(appointments).where(eq(appointments.doctorId, doctorId)),
    db.select({ patientId: consultations.patientId }).from(consultations).where(eq(consultations.doctorId, doctorId)),
    db.select({ patientId: prescriptions.patientId }).from(prescriptions).where(eq(prescriptions.doctorId, doctorId)),
    db.select({ patientId: followUps.patientId }).from(followUps).where(eq(followUps.doctorId, doctorId)),
  ]);

  const ids = new Set<number>();
  for (const r of assignedRows) ids.add(r.id);
  for (const r of apptRows) if (r.patientId) ids.add(r.patientId);
  for (const r of consultRows) ids.add(r.patientId);
  for (const r of rxRows) ids.add(r.patientId);
  for (const r of fuRows) ids.add(r.patientId);
  return ids;
}

async function ensureDoctorOwnsPatient(doctorId: number, patientId: number): Promise<boolean> {
  const ids = await getAuthorizedPatientIds(doctorId);
  return ids.has(patientId);
}

async function findOrCreatePatientForAppointment(
  appt: typeof appointments.$inferSelect,
  doctorId: number,
  departmentId: number | null,
): Promise<number> {
  if (appt.patientId) return appt.patientId;

  const existing = await db
    .select()
    .from(patients)
    .where(and(eq(patients.phone, appt.mobile), eq(patients.fullName, appt.patientName)))
    .limit(1);

  let patientId: number;
  if (existing.length > 0) {
    patientId = existing[0].id;
  } else {
    const code = `PAT-${appt.appointmentDate.replace(/-/g, '').slice(2)}-${Math.floor(100 + Math.random() * 900)}`;
    const [created] = await db
      .insert(patients)
      .values({
        patientCode: code,
        fullName: appt.patientName,
        age: appt.age,
        gender: appt.sex,
        phone: appt.mobile,
        address: [appt.village, appt.unionName, appt.upazila, appt.district].filter(Boolean).join(', '),
        assignedDoctorId: doctorId,
        departmentId: departmentId ?? null,
        patientType: 'outpatient',
        visitDate: appt.appointmentDate,
      })
      .returning();
    patientId = created.id;
  }

  await db.update(appointments).set({ patientId, updatedAt: new Date() }).where(eq(appointments.id, appt.id));
  return patientId;
}

// ============================================================
// 1. PUBLIC DOCTOR DIRECTORY & LOGIN (Photo-Click Entry)
// ============================================================

doctorPortalRouter.get('/directory', async (_req, res) => {
  try {
    const [docRows, deptRows, schedRows] = await Promise.all([
      db.select().from(doctors).where(eq(doctors.isActive, true)).orderBy(asc(doctors.id)),
      db.select().from(departments).orderBy(asc(departments.sortOrder)),
      db.select().from(doctorSchedules).where(eq(doctorSchedules.isActive, true)),
    ]);

    const deptMap = new Map(deptRows.map((d) => [d.id, d.nameBn]));
    const ordered = sortDoctorsByPhoto(docRows).map((doc) => ({
      id: doc.id,
      departmentId: doc.departmentId,
      departmentNameBn: deptMap.get(doc.departmentId) ?? '',
      nameBn: doc.nameBn,
      nameEn: doc.nameEn,
      qualificationBn: doc.qualificationBn,
      designationBn: doc.designationBn,
      specialtyBn: doc.specialtyBn,
      roomNo: doc.roomNo,
      photo: resolveDoctorPhoto(doc),
      bmdcNumber: doc.bmdcNumber || `BMDC-A-${42100 + doc.id * 137}`,
      experienceYears: doc.experienceYears,
      schedules: schedRows.filter((s) => s.doctorId === doc.id),
    }));

    res.json({ doctors: ordered, departments: deptRows });
  } catch (err) {
    console.error('Doctor directory fetch failed:', err);
    res.status(500).json({ error: 'ডাক্তার তালিকা লোড করা যায়নি।' });
  }
});

doctorPortalRouter.post('/login', async (req, res) => {
  try {
    const doctorId = Number(req.body?.doctorId);
    const password = String(req.body?.password ?? '');

    if (!Number.isInteger(doctorId) || doctorId <= 0 || !password) {
      res.status(400).json({ error: 'ডাক্তার নির্বাচন করুন এবং সঠিক পাসওয়ার্ড দিন।' });
      return;
    }

    const docRows = await db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1);
    if (docRows.length === 0 || !docRows[0].isActive) {
      res.status(404).json({ error: 'ডাক্তার প্রোফাইল পাওয়া যায়নি বা নিষ্ক্রিয়।' });
      return;
    }

    const doc = docRows[0];
    if (!doc.passwordHash || !verifyPassword(password, doc.passwordHash)) {
      await recordAuditLog({
        actorId: doc.id,
        actorName: doc.nameEn || doc.nameBn,
        actorRole: 'doctor',
        action: 'DOCTOR_LOGIN_FAILED',
        module: 'doctor_portal',
        targetId: doc.id,
        details: `Failed password attempt for ${doc.nameBn}`,
      });
      res.status(401).json({ error: 'ভুল পাসওয়ার্ড! অনুগ্রহ করে সঠিক পাসওয়ার্ড দিন।' });
      return;
    }

    const deptRows = await db.select().from(departments).where(eq(departments.id, doc.departmentId)).limit(1);
    const deptNameBn = deptRows[0]?.nameBn ?? '';

    const token = signSessionToken({
      sub: doc.id,
      kind: 'doctor',
      username: `doctor-${doc.id}`,
      fullName: doc.nameEn || doc.nameBn,
      title: doc.designationBn,
      role: 'doctor',
      photoUrl: resolveDoctorPhoto(doc),
      doctorId: doc.id,
    });

    await recordAuditLog({
      actorId: doc.id,
      actorName: doc.nameEn || doc.nameBn,
      actorRole: 'doctor',
      action: 'DOCTOR_PORTAL_LOGIN',
      module: 'doctor_portal',
      targetId: doc.id,
      details: `${doc.nameBn} signed into Doctor Portal`,
    });

    res.json({
      token,
      doctor: sanitizeDoctor(doc, deptNameBn),
    });
  } catch (err) {
    console.error('Doctor login error:', err);
    res.status(500).json({ error: 'ডাক্তার পোর্টাল লগইন সম্পন্ন হয়নি।' });
  }
});

// ============================================================
// 2. AUTHENTICATED DOCTOR PROFILE & DASHBOARD
// ============================================================

doctorPortalRouter.get('/me', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  const [docRows, deptRows, schedRows, settingsRows, unreadNotifs] = await Promise.all([
    db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1),
    db.select().from(departments),
    db.select().from(doctorSchedules).where(eq(doctorSchedules.doctorId, doctorId)).orderBy(asc(doctorSchedules.dayOfWeek)),
    db.select().from(hospitalSettings).limit(1),
    db
      .select()
      .from(doctorNotifications)
      .where(and(eq(doctorNotifications.doctorId, doctorId), eq(doctorNotifications.isRead, false))),
  ]);

  if (docRows.length === 0) {
    res.status(404).json({ error: 'Doctor profile not found.' });
    return;
  }

  const deptMap = new Map(deptRows.map((d) => [d.id, d.nameBn]));
  res.json({
    doctor: sanitizeDoctor(docRows[0], deptMap.get(docRows[0].departmentId) ?? ''),
    schedules: schedRows,
    hospital: settingsRows[0] ?? null,
    unreadNotificationsCount: unreadNotifs.length,
  });
});

doctorPortalRouter.get('/dashboard', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const today = getDhakaToday();
    const weekStart = offsetDateIso(today, -6);
    const monthStart = `${today.slice(0, 7)}-01`;
    const [y, m] = today.split('-').map(Number);
    const todayDow = new Date(Date.UTC(y, m - 1, Number(today.slice(8, 10)))).getUTCDay();

    const authorizedIds = await getAuthorizedPatientIds(doctorId);

    const [
      allDocAppts,
      allSchedules,
      allPatients,
      docPrescriptions,
      docConsultations,
      docFollowUps,
      docNotifs,
      hospitalNotices,
      recentAudits,
    ] = await Promise.all([
      db.select().from(appointments).where(eq(appointments.doctorId, doctorId)).orderBy(asc(appointments.appointmentDate), asc(appointments.serialNumber)),
      db.select().from(doctorSchedules).where(and(eq(doctorSchedules.doctorId, doctorId), eq(doctorSchedules.isActive, true))).orderBy(asc(doctorSchedules.dayOfWeek)),
      db.select().from(patients).orderBy(desc(patients.createdAt)),
      db.select().from(prescriptions).where(eq(prescriptions.doctorId, doctorId)).orderBy(desc(prescriptions.updatedAt)),
      db.select().from(consultations).where(eq(consultations.doctorId, doctorId)).orderBy(desc(consultations.updatedAt)),
      db.select().from(followUps).where(eq(followUps.doctorId, doctorId)).orderBy(asc(followUps.followUpDate)),
      db.select().from(doctorNotifications).where(eq(doctorNotifications.doctorId, doctorId)).orderBy(desc(doctorNotifications.createdAt)).limit(20),
      db.select().from(notices).where(eq(notices.isActive, true)).orderBy(desc(notices.id)).limit(10),
      db
        .select()
        .from(auditLogs)
        .where(and(eq(auditLogs.actorRole, 'doctor'), eq(auditLogs.actorId, doctorId)))
        .orderBy(desc(auditLogs.createdAt))
        .limit(10),
    ]);

    const myPatients = allPatients.filter((p) => authorizedIds.has(p.id));
    const patMap = new Map(myPatients.map((p) => [p.id, p]));

    const todayAppts = allDocAppts.filter((a) => a.appointmentDate === today && a.status !== 'cancelled');
    const completedToday = todayAppts.filter((a) => a.status === 'done').length;
    const waitingToday = todayAppts.filter((a) => a.status === 'waiting' || a.status === 'confirmed' || a.status === 'called').length;
    const upcomingAppts = allDocAppts.filter((a) => a.appointmentDate > today && a.status !== 'cancelled');
    const nextAppointment =
      todayAppts.find((a) => a.status === 'called') ??
      todayAppts.find((a) => a.status === 'waiting' || a.status === 'confirmed') ??
      upcomingAppts[0] ??
      null;

    // Weekly Appointment Chart (last 7 days)
    const weeklyAppointmentChart: Array<{ date: string; label: string; total: number; completed: number }> = [];
    for (let i = -6; i <= 0; i++) {
      const iso = offsetDateIso(today, i);
      const dayAppts = allDocAppts.filter((a) => a.appointmentDate === iso && a.status !== 'cancelled');
      weeklyAppointmentChart.push({
        date: iso,
        label: iso.slice(5),
        total: dayAppts.length,
        completed: dayAppts.filter((a) => a.status === 'done').length,
      });
    }

    // Monthly Patient Statistics (last 6 months)
    const monthlyPatientStats: Array<{ month: string; appointments: number; consultations: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(Date.UTC(y, m - 1 - i, 1));
      const mKey = dt.toISOString().slice(0, 7);
      monthlyPatientStats.push({
        month: mKey,
        appointments: allDocAppts.filter((a) => a.appointmentDate.startsWith(mKey) && a.status !== 'cancelled').length,
        consultations: docConsultations.filter((c) => c.visitDate.startsWith(mKey)).length,
      });
    }

    // Appointment Status Overview (overall for this doctor)
    const appointmentStatusOverview = {
      pending: allDocAppts.filter((a) => a.status === 'waiting').length,
      confirmed: allDocAppts.filter((a) => a.status === 'confirmed' || a.status === 'called').length,
      completed: allDocAppts.filter((a) => a.status === 'done').length,
      cancelled: allDocAppts.filter((a) => a.status === 'cancelled').length,
      noShow: allDocAppts.filter((a) => a.status === 'absent').length,
    };

    const pendingPrescriptions = docPrescriptions
      .filter((rx) => rx.status === 'draft')
      .map((rx) => ({
        ...rx,
        patientName: patMap.get(rx.patientId)?.fullName ?? 'Patient',
        patientCode: patMap.get(rx.patientId)?.patientCode ?? '',
      }));

    const followUpReminders = docFollowUps
      .filter((f) => f.status === 'scheduled')
      .slice(0, 8)
      .map((f) => ({
        ...f,
        patientName: patMap.get(f.patientId)?.fullName ?? 'Patient',
        patientCode: patMap.get(f.patientId)?.patientCode ?? '',
        phone: patMap.get(f.patientId)?.phone ?? '',
      }));

    const recentPatients = myPatients.slice(0, 6);
    const todaySchedule = allSchedules.filter((s) => s.dayOfWeek === todayDow);

    const recentActivities = [
      ...docConsultations.slice(0, 4).map((c) => ({
        id: `con-${c.id}`,
        title: `Consultation ${c.status === 'finalized' ? 'Finalized' : 'Draft'}: ${patMap.get(c.patientId)?.fullName ?? 'Patient'}`,
        subtitle: c.diagnosis || c.chiefComplaints || 'Clinical record',
        timestamp: c.updatedAt,
        kind: 'consultation',
      })),
      ...docPrescriptions.slice(0, 4).map((rx) => ({
        id: `rx-${rx.id}`,
        title: `Prescription ${rx.prescriptionCode} (v${rx.version})`,
        subtitle: `${patMap.get(rx.patientId)?.fullName ?? 'Patient'} · ${rx.status}`,
        timestamp: rx.updatedAt,
        kind: 'prescription',
      })),
      ...recentAudits.slice(0, 4).map((a) => ({
        id: `aud-${a.id}`,
        title: a.action.replace(/_/g, ' '),
        subtitle: a.details || a.module,
        timestamp: a.createdAt,
        kind: 'audit',
      })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);

    res.json({
      today,
      weekStart,
      monthStart,
      kpis: {
        todayPatients: todayAppts.length,
        completedConsultations: completedToday,
        waitingPatients: waitingToday,
        upcomingAppointments: upcomingAppts.length,
        totalAuthorizedPatients: myPatients.length,
        pendingPrescriptionsCount: pendingPrescriptions.length,
        followUpsDueCount: followUpReminders.filter((f) => f.followUpDate <= today).length,
      },
      nextAppointment,
      todayAppointments: todayAppts,
      upcomingAppointmentsList: upcomingAppts.slice(0, 6),
      todaySchedule,
      weeklySchedules: allSchedules,
      recentPatients,
      pendingPrescriptions,
      followUpReminders,
      notifications: docNotifs,
      unreadNotificationsCount: docNotifs.filter((n) => !n.isRead).length,
      hospitalAnnouncements: hospitalNotices,
      charts: {
        weeklyAppointmentChart,
        monthlyPatientStats,
        appointmentStatusOverview,
      },
      recentClinicalActivities: recentActivities,
    });
  } catch (err) {
    console.error('Doctor dashboard fetch failed:', err);
    res.status(500).json({ error: 'ড্যাশবোর্ড তথ্য লোড করা যায়নি।' });
  }
});

// ============================================================
// 3. MY PATIENTS (Authorized Patients Only)
// ============================================================

doctorPortalRouter.get('/patients', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const q = String(req.query['q'] || '').trim().toLowerCase();
    const status = String(req.query['status'] || 'all');
    const dateFilter = String(req.query['date'] || '');

    const [doctorRows, doctorAppointments] = await Promise.all([
      db.select({ departmentId: doctors.departmentId }).from(doctors).where(eq(doctors.id, doctorId)).limit(1),
      db.select().from(appointments).where(eq(appointments.doctorId, doctorId)),
    ]);
    for (const appointment of doctorAppointments) {
      await findOrCreatePatientForAppointment(appointment, doctorId, doctorRows[0]?.departmentId ?? null);
    }

    const authorizedIds = await getAuthorizedPatientIds(doctorId);
    const [allPatients, allAppts, allConsults, allRx] = await Promise.all([
      db.select().from(patients).orderBy(desc(patients.visitDate), desc(patients.id)),
      db.select().from(appointments).where(eq(appointments.doctorId, doctorId)),
      db.select().from(consultations).where(eq(consultations.doctorId, doctorId)),
      db.select().from(prescriptions).where(eq(prescriptions.doctorId, doctorId)),
    ]);

    const filtered = allPatients
      .filter((p) => authorizedIds.has(p.id))
      .filter((p) => {
        if (status !== 'all' && p.patientType !== status) return false;
        if (dateFilter && p.visitDate !== dateFilter) return false;
        if (q) {
          const hay = `${p.fullName} ${p.phone} ${p.patientCode} ${p.diagnosisSummary || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((p) => {
        const visits = allAppts.filter((a) => a.patientId === p.id).length;
        const consultCount = allConsults.filter((c) => c.patientId === p.id).length;
        const rxCount = allRx.filter((r) => r.patientId === p.id).length;
        return {
          ...p,
          visitsCount: visits,
          consultationsCount: consultCount,
          prescriptionsCount: rxCount,
        };
      });

    res.json({ patients: filtered });
  } catch (err) {
    console.error('Doctor patients list failed:', err);
    res.status(500).json({ error: 'রোগীর তালিকা লোড করা যায়নি।' });
  }
});

doctorPortalRouter.get('/patients/:id', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const patientId = Number(req.params['id']);
    const allowed = await ensureDoctorOwnsPatient(doctorId, patientId);
    if (!allowed) {
      res.status(403).json({ error: 'অনুমতি নেই: এই রোগীর রেকর্ড দেখার অনুমতি আপনার নেই।' });
      return;
    }

    const patRows = await db.select().from(patients).where(eq(patients.id, patientId)).limit(1);
    if (patRows.length === 0) {
      res.status(404).json({ error: 'রোগী পাওয়া যায়নি।' });
      return;
    }
    const patient = patRows[0];

    const [apptHistory, consultHistory, rxHistory, fuHistory, labs] = await Promise.all([
      db
        .select()
        .from(appointments)
        .where(and(eq(appointments.patientId, patientId), eq(appointments.doctorId, doctorId)))
        .orderBy(desc(appointments.appointmentDate)),
      db
        .select()
        .from(consultations)
        .where(and(eq(consultations.patientId, patientId), eq(consultations.doctorId, doctorId)))
        .orderBy(desc(consultations.visitDate), desc(consultations.id)),
      db
        .select()
        .from(prescriptions)
        .where(and(eq(prescriptions.patientId, patientId), eq(prescriptions.doctorId, doctorId)))
        .orderBy(desc(prescriptions.prescriptionDate), desc(prescriptions.id)),
      db
        .select()
        .from(followUps)
        .where(and(eq(followUps.patientId, patientId), eq(followUps.doctorId, doctorId)))
        .orderBy(desc(followUps.followUpDate)),
      db
        .select()
        .from(labTests)
        .where(or(eq(labTests.patientPhone, patient.phone), eq(labTests.patientName, patient.fullName)))
        .orderBy(desc(labTests.orderedDate)),
    ]);

    res.json({
      patient,
      appointments: apptHistory,
      consultations: consultHistory,
      prescriptions: rxHistory,
      followUps: fuHistory,
      labReports: labs,
    });
  } catch (err) {
    console.error('Patient profile load failed:', err);
    res.status(500).json({ error: 'রোগীর প্রোফাইল লোড করা যায়নি।' });
  }
});

doctorPortalRouter.put('/patients/:id/clinical', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const patientId = Number(req.params['id']);
    const allowed = await ensureDoctorOwnsPatient(doctorId, patientId);
    if (!allowed) {
      res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }

    const b = req.body ?? {};
    const updated = await db
      .update(patients)
      .set({
        bloodGroup: b.bloodGroup !== undefined ? String(b.bloodGroup || '').trim() || null : undefined,
        allergies: b.allergies !== undefined ? String(b.allergies || '').trim() || null : undefined,
        medicalHistory: b.medicalHistory !== undefined ? String(b.medicalHistory || '').trim() || null : undefined,
        currentMedications: b.currentMedications !== undefined ? String(b.currentMedications || '').trim() || null : undefined,
        emergencyContact: b.emergencyContact !== undefined ? String(b.emergencyContact || '').trim() || null : undefined,
        diagnosisSummary: b.diagnosisSummary !== undefined ? String(b.diagnosisSummary || '').trim() || null : undefined,
      })
      .where(eq(patients.id, patientId))
      .returning();

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: 'PATIENT_CLINICAL_UPDATED',
      module: 'doctor_portal',
      targetId: patientId,
      details: `Updated clinical profile for ${updated[0]?.fullName}`,
    });

    res.json({ patient: updated[0] });
  } catch (err) {
    console.error('Update patient clinical failed:', err);
    res.status(400).json({ error: 'রোগীর তথ্য হালনাগাদ করা যায়নি।' });
  }
});

// ============================================================
// 4. MY APPOINTMENTS (No billing/payment records exposed)
// ============================================================

doctorPortalRouter.get('/appointments', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const today = getDhakaToday();
    const filter = String(req.query['filter'] || 'today');
    const dateFilter = String(req.query['date'] || '');
    const q = String(req.query['q'] || '').trim().toLowerCase();

    const [rows, requests] = await Promise.all([
      db
        .select()
        .from(appointments)
        .where(eq(appointments.doctorId, doctorId))
        .orderBy(desc(appointments.appointmentDate), asc(appointments.serialNumber)),
      db
        .select()
        .from(appointmentActionRequests)
        .where(eq(appointmentActionRequests.doctorId, doctorId))
        .orderBy(desc(appointmentActionRequests.createdAt)),
    ]);

    const filtered = rows.filter((a) => {
      if (dateFilter && a.appointmentDate !== dateFilter) return false;
      if (!dateFilter) {
        if (filter === 'today' && a.appointmentDate !== today) return false;
        if (filter === 'upcoming' && (a.appointmentDate <= today || a.status === 'cancelled')) return false;
        if (filter === 'pending' && a.status !== 'waiting') return false;
        if (filter === 'confirmed' && a.status !== 'confirmed' && a.status !== 'called') return false;
        if (filter === 'completed' && a.status !== 'done') return false;
        if (filter === 'cancelled' && a.status !== 'cancelled') return false;
        if (filter === 'no_show' && a.status !== 'absent') return false;
      }
      if (q) {
        const hay = `${a.patientName} ${a.mobile} ${a.appointmentCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    res.json({
      today,
      appointments: filtered,
      actionRequests: requests,
    });
  } catch (err) {
    console.error('Doctor appointments error:', err);
    res.status(500).json({ error: 'অ্যাপয়েন্টমেন্ট তালিকা লোড হয়নি।' });
  }
});

doctorPortalRouter.post('/appointments/call-next', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const dateStr = String(req.body?.date || getDhakaToday());

    const called = await db.transaction(async (tx) => {
      await tx
        .update(appointments)
        .set({ status: 'done', completedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(appointments.doctorId, doctorId), eq(appointments.appointmentDate, dateStr), eq(appointments.status, 'called')));

      const nextRows = await tx
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.doctorId, doctorId),
            eq(appointments.appointmentDate, dateStr),
            or(eq(appointments.status, 'waiting'), eq(appointments.status, 'confirmed')),
          ),
        )
        .orderBy(asc(appointments.serialNumber))
        .limit(1);

      if (nextRows.length === 0) return null;

      const updated = await tx
        .update(appointments)
        .set({ status: 'called', calledAt: new Date(), updatedAt: new Date() })
        .where(eq(appointments.id, nextRows[0].id))
        .returning();

      return updated[0];
    });

    res.json({ called });
  } catch (err) {
    console.error('Doctor call next failed:', err);
    res.status(500).json({ error: 'পরবর্তী রোগী ডাকা যায়নি।' });
  }
});

doctorPortalRouter.put('/appointments/:id/status', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const id = Number(req.params['id']);
    const status = String(req.body?.status ?? '');
    const followUpDate = req.body?.followUpDate ? String(req.body.followUpDate) : undefined;

    if (!['waiting', 'confirmed', 'called', 'done', 'absent'].includes(status)) {
      res.status(400).json({ error: 'অবৈধ অ্যাপয়েন্টমেন্ট স্ট্যাটাস।' });
      return;
    }

    const existing = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।' });
      return;
    }
    if (existing[0].doctorId !== doctorId) {
      res.status(403).json({ error: 'অন্য ডাক্তারের অ্যাপয়েন্টমেন্ট পরিবর্তন করা যাবে না।' });
      return;
    }

    const docRows = await db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1);
    const linkedPatientId = await findOrCreatePatientForAppointment(
      existing[0],
      doctorId,
      docRows[0]?.departmentId ?? 1,
    );

    const updated = await db
      .update(appointments)
      .set({
        status,
        patientId: linkedPatientId,
        followUpDate: followUpDate ?? existing[0].followUpDate,
        calledAt: status === 'called' ? new Date() : existing[0].calledAt,
        completedAt: status === 'done' ? new Date() : existing[0].completedAt,
        updatedAt: new Date(),
      })
      .where(eq(appointments.id, id))
      .returning();

    if (followUpDate) {
      await db.insert(followUps).values({
        doctorId,
        patientId: linkedPatientId,
        appointmentId: id,
        followUpDate,
        reason: String(req.body?.followUpReason || 'Scheduled follow-up from appointment'),
        status: 'scheduled',
      });
    }

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: `DOCTOR_APPOINTMENT_${status.toUpperCase()}`,
      module: 'doctor_portal',
      targetId: existing[0].appointmentCode,
    });

    res.json({ appointment: updated[0] });
  } catch (err) {
    console.error('Update doctor appointment failed:', err);
    res.status(500).json({ error: 'অ্যাপয়েন্টমেন্ট স্ট্যাটাস আপডেট করা যায়নি।' });
  }
});

doctorPortalRouter.post('/appointments/:id/start-consultation', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const id = Number(req.params['id']);
    const existing = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।' });
      return;
    }
    if (existing[0].doctorId !== doctorId) {
      res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }

    const docRows = await db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1);
    const patientId = await findOrCreatePatientForAppointment(existing[0], doctorId, docRows[0]?.departmentId ?? 1);

    let appt = existing[0];
    if (appt.status === 'waiting' || appt.status === 'confirmed') {
      const [updated] = await db
        .update(appointments)
        .set({ status: 'called', patientId, calledAt: new Date(), updatedAt: new Date() })
        .where(eq(appointments.id, id))
        .returning();
      appt = updated;
    }

    res.json({ appointment: appt, patientId });
  } catch (err) {
    console.error('Start consultation failed:', err);
    res.status(500).json({ error: 'কনসালটেশন শুরু করা যায়নি।' });
  }
});

doctorPortalRouter.post('/appointments/:id/request', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const id = Number(req.params['id']);
    const requestType = String(req.body?.requestType || 'reschedule');
    const reason = String(req.body?.reason ?? '').trim();
    if (!['reschedule', 'cancel'].includes(requestType) || reason.length < 3) {
      res.status(400).json({ error: 'অনুরোধের ধরন এবং কারণ সঠিকভাবে লিখুন।' });
      return;
    }

    const existing = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
    if (existing.length === 0 || existing[0].doctorId !== doctorId) {
      res.status(403).json({ error: 'অ্যাপয়েন্টমেন্ট পাওয়া যায়নি বা অনুমতি নেই।' });
      return;
    }

    const [created] = await db
      .insert(appointmentActionRequests)
      .values({
        appointmentId: id,
        doctorId,
        requestType,
        requestedDate: req.body?.requestedDate ? String(req.body.requestedDate) : null,
        requestedTimeSlot: req.body?.requestedTimeSlot ? String(req.body.requestedTimeSlot) : null,
        reason,
        status: 'pending',
      })
      .returning();

    await db.insert(notifications).values({
      title: `Doctor Appointment ${requestType === 'cancel' ? 'Cancellation' : 'Reschedule'} Request`,
      message: `${req.doctorSession!.fullName} requested ${requestType} for ${existing[0].appointmentCode} (${existing[0].patientName}).`,
      type: 'approval',
      module: 'appointments',
    });

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: `APPOINTMENT_${requestType.toUpperCase()}_REQUESTED`,
      module: 'doctor_portal',
      targetId: existing[0].appointmentCode,
      details: reason,
    });

    res.status(201).json({ request: created });
  } catch (err) {
    console.error('Appointment request failed:', err);
    res.status(400).json({ error: 'অনুরোধ পাঠানো যায়নি।' });
  }
});

// ============================================================
// 5. CONSULTATION & CLINICAL NOTES
// ============================================================

doctorPortalRouter.get('/consultations', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const rows = await db
      .select({
        consultation: consultations,
        patientName: patients.fullName,
        patientCode: patients.patientCode,
        age: patients.age,
        gender: patients.gender,
        phone: patients.phone,
        bloodGroup: patients.bloodGroup,
        allergies: patients.allergies,
      })
      .from(consultations)
      .innerJoin(patients, eq(consultations.patientId, patients.id))
      .where(eq(consultations.doctorId, doctorId))
      .orderBy(desc(consultations.visitDate), desc(consultations.id));

    res.json({
      consultations: rows.map((r) => ({
        ...r.consultation,
        patientName: r.patientName,
        patientCode: r.patientCode,
        age: r.age,
        gender: r.gender,
        phone: r.phone,
        bloodGroup: r.bloodGroup,
        allergies: r.allergies,
      })),
    });
  } catch (err) {
    console.error('Consultations list failed:', err);
    res.status(500).json({ error: 'ক্লিনিক্যাল নোট লোড করা যায়নি।' });
  }
});

doctorPortalRouter.post('/consultations', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const b = req.body ?? {};
    const patientId = Number(b.patientId);
    const status = b.status === 'finalized' ? 'finalized' : 'draft';

    if (!Number.isInteger(patientId) || patientId <= 0) {
      res.status(400).json({ error: 'অনুগ্রহ করে রোগী নির্বাচন করুন।' });
      return;
    }

    const allowed = await ensureDoctorOwnsPatient(doctorId, patientId);
    if (!allowed) {
      res.status(403).json({ error: 'এই রোগীর কনসালটেশন লেখার অনুমতি নেই।' });
      return;
    }

    const chiefComplaints = String(b.chiefComplaints ?? '').trim();
    const diagnosis = String(b.diagnosis ?? '').trim();
    if (status === 'finalized' && (!chiefComplaints || !diagnosis)) {
      res.status(400).json({ error: 'চূড়ান্ত সংরক্ষণের জন্য Chief Complaints এবং Diagnosis আবশ্যিক।' });
      return;
    }

    const visitDate = String(b.visitDate || getDhakaToday());
    const code = `CON-${visitDate.replace(/-/g, '').slice(2)}-${Math.floor(1000 + Math.random() * 9000)}`;

    const [created] = await db
      .insert(consultations)
      .values({
        consultationCode: code,
        doctorId,
        patientId,
        appointmentId: b.appointmentId ? Number(b.appointmentId) : null,
        visitDate,
        chiefComplaints,
        historyOfPresentIllness: String(b.historyOfPresentIllness ?? '').trim(),
        physicalExamination: String(b.physicalExamination ?? '').trim(),
        bloodPressure: String(b.bloodPressure ?? '').trim(),
        pulseRate: String(b.pulseRate ?? '').trim(),
        temperature: String(b.temperature ?? '').trim(),
        respiratoryRate: String(b.respiratoryRate ?? '').trim(),
        oxygenSaturation: String(b.oxygenSaturation ?? '').trim(),
        height: String(b.height ?? '').trim(),
        weight: String(b.weight ?? '').trim(),
        diagnosis,
        clinicalNotes: String(b.clinicalNotes ?? '').trim(),
        treatmentPlan: String(b.treatmentPlan ?? '').trim(),
        investigationRecommendations: String(b.investigationRecommendations ?? '').trim(),
        followUpDate: b.followUpDate ? String(b.followUpDate) : null,
        status,
      })
      .returning();

    if (status === 'finalized' && diagnosis) {
      await db.update(patients).set({ diagnosisSummary: diagnosis }).where(eq(patients.id, patientId));
    }

    if (status === 'finalized' && b.followUpDate) {
      await db.insert(followUps).values({
        doctorId,
        patientId,
        appointmentId: b.appointmentId ? Number(b.appointmentId) : null,
        followUpDate: String(b.followUpDate),
        reason: diagnosis || chiefComplaints || 'Clinical follow-up',
        status: 'scheduled',
      });
    }

    if (status === 'finalized' && b.appointmentId) {
      await db
        .update(appointments)
        .set({
          status: 'done',
          completedAt: new Date(),
          followUpDate: b.followUpDate ? String(b.followUpDate) : null,
          updatedAt: new Date(),
        })
        .where(and(eq(appointments.id, Number(b.appointmentId)), eq(appointments.doctorId, doctorId)));
    }

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: status === 'finalized' ? 'CONSULTATION_FINALIZED' : 'CONSULTATION_DRAFT_SAVED',
      module: 'doctor_portal',
      targetId: created.consultationCode,
      details: `Patient #${patientId} · ${diagnosis || 'Draft'}`,
    });

    res.status(201).json({ consultation: created });
  } catch (err) {
    console.error('Create consultation failed:', err);
    res.status(400).json({ error: 'কনসালটেশন সংরক্ষণ করা যায়নি।' });
  }
});

doctorPortalRouter.put('/consultations/:id', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const id = Number(req.params['id']);
    const existing = await db.select().from(consultations).where(eq(consultations.id, id)).limit(1);
    if (existing.length === 0 || existing[0].doctorId !== doctorId) {
      res.status(403).json({ error: 'কনসালটেশন পাওয়া যায়নি বা অনুমতি নেই।' });
      return;
    }

    const b = req.body ?? {};
    const status = b.status === 'finalized' ? 'finalized' : existing[0].status === 'finalized' ? 'finalized' : 'draft';
    const chiefComplaints = b.chiefComplaints !== undefined ? String(b.chiefComplaints).trim() : existing[0].chiefComplaints;
    const diagnosis = b.diagnosis !== undefined ? String(b.diagnosis).trim() : existing[0].diagnosis || '';

    if (status === 'finalized' && (!chiefComplaints || !diagnosis)) {
      res.status(400).json({ error: 'চূড়ান্ত সংরক্ষণের জন্য Chief Complaints এবং Diagnosis আবশ্যিক।' });
      return;
    }

    const [updated] = await db
      .update(consultations)
      .set({
        chiefComplaints,
        historyOfPresentIllness: b.historyOfPresentIllness !== undefined ? String(b.historyOfPresentIllness).trim() : existing[0].historyOfPresentIllness,
        physicalExamination: b.physicalExamination !== undefined ? String(b.physicalExamination).trim() : existing[0].physicalExamination,
        bloodPressure: b.bloodPressure !== undefined ? String(b.bloodPressure).trim() : existing[0].bloodPressure,
        pulseRate: b.pulseRate !== undefined ? String(b.pulseRate).trim() : existing[0].pulseRate,
        temperature: b.temperature !== undefined ? String(b.temperature).trim() : existing[0].temperature,
        respiratoryRate: b.respiratoryRate !== undefined ? String(b.respiratoryRate).trim() : existing[0].respiratoryRate,
        oxygenSaturation: b.oxygenSaturation !== undefined ? String(b.oxygenSaturation).trim() : existing[0].oxygenSaturation,
        height: b.height !== undefined ? String(b.height).trim() : existing[0].height,
        weight: b.weight !== undefined ? String(b.weight).trim() : existing[0].weight,
        diagnosis,
        clinicalNotes: b.clinicalNotes !== undefined ? String(b.clinicalNotes).trim() : existing[0].clinicalNotes,
        treatmentPlan: b.treatmentPlan !== undefined ? String(b.treatmentPlan).trim() : existing[0].treatmentPlan,
        investigationRecommendations: b.investigationRecommendations !== undefined ? String(b.investigationRecommendations).trim() : existing[0].investigationRecommendations,
        followUpDate: b.followUpDate !== undefined ? (b.followUpDate ? String(b.followUpDate) : null) : existing[0].followUpDate,
        status,
        updatedAt: new Date(),
      })
      .where(eq(consultations.id, id))
      .returning();

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: 'CONSULTATION_UPDATED',
      module: 'doctor_portal',
      targetId: updated.consultationCode,
      details: `Status: ${updated.status}`,
    });

    res.json({ consultation: updated });
  } catch (err) {
    console.error('Update consultation failed:', err);
    res.status(400).json({ error: 'কনসালটেশন আপডেট করা যায়নি।' });
  }
});

// ============================================================
// 6. PRESCRIPTION MANAGEMENT (Draft, Finalize, Immutable Version History & Amendments)
// ============================================================

doctorPortalRouter.get('/prescriptions', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const [rows, medCatalog] = await Promise.all([
      db
        .select({
          prescription: prescriptions,
          patientName: patients.fullName,
          patientCode: patients.patientCode,
          age: patients.age,
          gender: patients.gender,
          phone: patients.phone,
        })
        .from(prescriptions)
        .innerJoin(patients, eq(prescriptions.patientId, patients.id))
        .where(eq(prescriptions.doctorId, doctorId))
        .orderBy(desc(prescriptions.prescriptionDate), desc(prescriptions.id)),
      db.select({ id: pharmacyMedicines.id, name: pharmacyMedicines.name, genericName: pharmacyMedicines.genericName }).from(pharmacyMedicines).orderBy(asc(pharmacyMedicines.name)),
    ]);

    res.json({
      prescriptions: rows.map((r) => ({
        ...r.prescription,
        medicines: (() => {
          try {
            return JSON.parse(r.prescription.medicinesJson);
          } catch {
            return [];
          }
        })(),
        patientName: r.patientName,
        patientCode: r.patientCode,
        age: r.age,
        gender: r.gender,
        phone: r.phone,
      })),
      medicineSuggestions: medCatalog,
    });
  } catch (err) {
    console.error('Prescriptions load failed:', err);
    res.status(500).json({ error: 'প্রেসক্রিপশন তালিকা লোড করা যায়নি।' });
  }
});

doctorPortalRouter.get('/prescriptions/:id/versions', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  const id = Number(req.params['id']);
  const rx = await db.select().from(prescriptions).where(eq(prescriptions.id, id)).limit(1);
  if (rx.length === 0 || rx[0].doctorId !== doctorId) {
    res.status(403).json({ error: 'অনুমতি নেই বা প্রেসক্রিপশন পাওয়া যায়নি।' });
    return;
  }
  const versions = await db
    .select()
    .from(prescriptionVersions)
    .where(eq(prescriptionVersions.prescriptionId, id))
    .orderBy(desc(prescriptionVersions.version));

  res.json({
    versions: versions.map((v) => ({
      ...v,
      snapshot: (() => {
        try {
          return JSON.parse(v.snapshotJson);
        } catch {
          return null;
        }
      })(),
    })),
  });
});

doctorPortalRouter.post('/prescriptions', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const b = req.body ?? {};
    const patientId = Number(b.patientId);
    const status = b.status === 'finalized' ? 'finalized' : 'draft';
    const medicines = Array.isArray(b.medicines) ? b.medicines : [];

    if (!Number.isInteger(patientId) || patientId <= 0) {
      res.status(400).json({ error: 'রোগী নির্বাচন করুন।' });
      return;
    }
    const allowed = await ensureDoctorOwnsPatient(doctorId, patientId);
    if (!allowed) {
      res.status(403).json({ error: 'এই রোগীর জন্য প্রেসক্রিপশন তৈরি করার অনুমতি নেই।' });
      return;
    }

    if (status === 'finalized' && medicines.length === 0 && !String(b.diagnosis || '').trim()) {
      res.status(400).json({ error: 'প্রেসক্রিপশন চূড়ান্ত করতে Diagnosis অথবা কমপক্ষে একটি ওষুধ যোগ করুন।' });
      return;
    }

    const prescriptionDate = String(b.prescriptionDate || getDhakaToday());
    const code = `RX-${prescriptionDate.replace(/-/g, '').slice(2)}-${Math.floor(1000 + Math.random() * 9000)}`;

    const [created] = await db
      .insert(prescriptions)
      .values({
        prescriptionCode: code,
        doctorId,
        patientId,
        consultationId: b.consultationId ? Number(b.consultationId) : null,
        appointmentId: b.appointmentId ? Number(b.appointmentId) : null,
        prescriptionDate,
        chiefComplaints: String(b.chiefComplaints ?? '').trim(),
        diagnosis: String(b.diagnosis ?? '').trim(),
        clinicalFindings: String(b.clinicalFindings ?? '').trim(),
        investigationAdvice: String(b.investigationAdvice ?? '').trim(),
        medicinesJson: JSON.stringify(medicines),
        generalAdvice: String(b.generalAdvice ?? '').trim(),
        followUpDate: b.followUpDate ? String(b.followUpDate) : null,
        status,
        version: 1,
        finalizedAt: status === 'finalized' ? new Date() : null,
      })
      .returning();

    if (status === 'finalized') {
      await db.insert(prescriptionVersions).values({
        prescriptionId: created.id,
        version: 1,
        snapshotJson: JSON.stringify({ ...created, medicines }),
        changedByDoctorId: doctorId,
        changeReason: 'Initial finalized prescription',
      });

      if (b.followUpDate) {
        await db.insert(followUps).values({
          doctorId,
          patientId,
          prescriptionId: created.id,
          followUpDate: String(b.followUpDate),
          reason: String(b.diagnosis || 'Prescription follow-up'),
          status: 'scheduled',
        });
      }
    }

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: status === 'finalized' ? 'PRESCRIPTION_FINALIZED' : 'PRESCRIPTION_DRAFT_CREATED',
      module: 'doctor_portal',
      targetId: created.prescriptionCode,
      details: `Patient #${patientId} · ${medicines.length} medicines`,
    });

    res.status(201).json({ prescription: { ...created, medicines } });
  } catch (err) {
    console.error('Create prescription failed:', err);
    res.status(400).json({ error: 'প্রেসক্রিপশন সংরক্ষণ করা যায়নি।' });
  }
});

doctorPortalRouter.put('/prescriptions/:id', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const id = Number(req.params['id']);
    const existingRows = await db.select().from(prescriptions).where(eq(prescriptions.id, id)).limit(1);
    if (existingRows.length === 0 || existingRows[0].doctorId !== doctorId) {
      res.status(403).json({ error: 'প্রেসক্রিপশন পাওয়া যায়নি বা অনুমতি নেই।' });
      return;
    }

    const existing = existingRows[0];
    if (existing.status === 'finalized') {
      res.status(409).json({
        error: 'চূড়ান্ত করা প্রেসক্রিপশন সরাসরি পরিবর্তন করা যায় না। সংশোধনের জন্য Authorized Amendment ব্যবহার করুন।',
      });
      return;
    }

    const b = req.body ?? {};
    const status = b.status === 'finalized' ? 'finalized' : 'draft';
    const medicines = Array.isArray(b.medicines) ? b.medicines : JSON.parse(existing.medicinesJson || '[]');

    const [updated] = await db
      .update(prescriptions)
      .set({
        chiefComplaints: b.chiefComplaints !== undefined ? String(b.chiefComplaints).trim() : existing.chiefComplaints,
        diagnosis: b.diagnosis !== undefined ? String(b.diagnosis).trim() : existing.diagnosis,
        clinicalFindings: b.clinicalFindings !== undefined ? String(b.clinicalFindings).trim() : existing.clinicalFindings,
        investigationAdvice: b.investigationAdvice !== undefined ? String(b.investigationAdvice).trim() : existing.investigationAdvice,
        medicinesJson: JSON.stringify(medicines),
        generalAdvice: b.generalAdvice !== undefined ? String(b.generalAdvice).trim() : existing.generalAdvice,
        followUpDate: b.followUpDate !== undefined ? (b.followUpDate ? String(b.followUpDate) : null) : existing.followUpDate,
        status,
        finalizedAt: status === 'finalized' ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(prescriptions.id, id))
      .returning();

    if (status === 'finalized') {
      await db.insert(prescriptionVersions).values({
        prescriptionId: updated.id,
        version: updated.version,
        snapshotJson: JSON.stringify({ ...updated, medicines }),
        changedByDoctorId: doctorId,
        changeReason: 'Finalized from draft',
      });
    }

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: status === 'finalized' ? 'PRESCRIPTION_FINALIZED' : 'PRESCRIPTION_DRAFT_UPDATED',
      module: 'doctor_portal',
      targetId: updated.prescriptionCode,
    });

    res.json({ prescription: { ...updated, medicines } });
  } catch (err) {
    console.error('Update prescription failed:', err);
    res.status(400).json({ error: 'প্রেসক্রিপশন আপডেট করা যায়নি।' });
  }
});

doctorPortalRouter.post('/prescriptions/:id/amend', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const id = Number(req.params['id']);
    const amendmentReason = String(req.body?.amendmentReason ?? '').trim();
    if (amendmentReason.length < 3) {
      res.status(400).json({ error: 'প্রেসক্রিপশন সংশোধনের উপযুক্ত কারণ উল্লেখ করুন (Amendment Reason)।' });
      return;
    }

    const existingRows = await db.select().from(prescriptions).where(eq(prescriptions.id, id)).limit(1);
    if (existingRows.length === 0 || existingRows[0].doctorId !== doctorId) {
      res.status(403).json({ error: 'অনুমতি নেই বা প্রেসক্রিপশন পাওয়া যায়নি।' });
      return;
    }

    const existing = existingRows[0];
    const b = req.body ?? {};
    const nextVersion = existing.version + 1;
    const medicines = Array.isArray(b.medicines) ? b.medicines : JSON.parse(existing.medicinesJson || '[]');

    const [updated] = await db
      .update(prescriptions)
      .set({
        chiefComplaints: b.chiefComplaints !== undefined ? String(b.chiefComplaints).trim() : existing.chiefComplaints,
        diagnosis: b.diagnosis !== undefined ? String(b.diagnosis).trim() : existing.diagnosis,
        clinicalFindings: b.clinicalFindings !== undefined ? String(b.clinicalFindings).trim() : existing.clinicalFindings,
        investigationAdvice: b.investigationAdvice !== undefined ? String(b.investigationAdvice).trim() : existing.investigationAdvice,
        medicinesJson: JSON.stringify(medicines),
        generalAdvice: b.generalAdvice !== undefined ? String(b.generalAdvice).trim() : existing.generalAdvice,
        followUpDate: b.followUpDate !== undefined ? (b.followUpDate ? String(b.followUpDate) : null) : existing.followUpDate,
        status: 'finalized',
        version: nextVersion,
        amendmentReason,
        finalizedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(prescriptions.id, id))
      .returning();

    await db.insert(prescriptionVersions).values({
      prescriptionId: updated.id,
      version: nextVersion,
      snapshotJson: JSON.stringify({ ...updated, medicines }),
      changedByDoctorId: doctorId,
      changeReason: amendmentReason,
    });

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: 'PRESCRIPTION_AMENDED',
      module: 'doctor_portal',
      targetId: `${updated.prescriptionCode} (v${nextVersion})`,
      details: amendmentReason,
    });

    res.json({ prescription: { ...updated, medicines } });
  } catch (err) {
    console.error('Amend prescription failed:', err);
    res.status(400).json({ error: 'প্রেসক্রিপশন সংশোধন সংরক্ষণ করা যায়নি।' });
  }
});

// ============================================================
// 7. FOLLOW-UP MANAGEMENT
// ============================================================

doctorPortalRouter.get('/follow-ups', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  const rows = await db
    .select({
      followUp: followUps,
      patientName: patients.fullName,
      patientCode: patients.patientCode,
      phone: patients.phone,
    })
    .from(followUps)
    .innerJoin(patients, eq(followUps.patientId, patients.id))
    .where(eq(followUps.doctorId, doctorId))
    .orderBy(asc(followUps.followUpDate));

  res.json({
    today: getDhakaToday(),
    followUps: rows.map((r) => ({
      ...r.followUp,
      patientName: r.patientName,
      patientCode: r.patientCode,
      phone: r.phone,
    })),
  });
});

doctorPortalRouter.post('/follow-ups', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const b = req.body ?? {};
    const patientId = Number(b.patientId);
    const allowed = await ensureDoctorOwnsPatient(doctorId, patientId);
    if (!allowed) {
      res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }

    const [created] = await db
      .insert(followUps)
      .values({
        doctorId,
        patientId,
        followUpDate: String(b.followUpDate || getDhakaToday()),
        reason: String(b.reason || 'Follow-up consultation').trim(),
        status: 'scheduled',
        notes: b.notes ? String(b.notes).trim() : null,
      })
      .returning();

    res.status(201).json({ followUp: created });
  } catch {
    res.status(400).json({ error: 'ফলো-আপ তৈরি করা যায়নি।' });
  }
});

doctorPortalRouter.put('/follow-ups/:id', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  const id = Number(req.params['id']);
  const existing = await db.select().from(followUps).where(eq(followUps.id, id)).limit(1);
  if (existing.length === 0 || existing[0].doctorId !== doctorId) {
    res.status(403).json({ error: 'অনুমতি নেই।' });
    return;
  }

  const b = req.body ?? {};
  const [updated] = await db
    .update(followUps)
    .set({
      followUpDate: b.followUpDate ? String(b.followUpDate) : existing[0].followUpDate,
      status: b.status ? String(b.status) : existing[0].status,
      notes: b.notes !== undefined ? String(b.notes) : existing[0].notes,
      updatedAt: new Date(),
    })
    .where(eq(followUps.id, id))
    .returning();

  res.json({ followUp: updated });
});

// ============================================================
// 8. MY SCHEDULE & AVAILABILITY REQUESTS
// ============================================================

doctorPortalRouter.get('/schedule', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const today = getDhakaToday();
    const monthPrefix = String(req.query['month'] || today.slice(0, 7));

    const [schedules, monthAppts, approvedLeaves, scheduleRequests] = await Promise.all([
      db.select().from(doctorSchedules).where(eq(doctorSchedules.doctorId, doctorId)).orderBy(asc(doctorSchedules.dayOfWeek)),
      db
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.doctorId, doctorId),
            gte(appointments.appointmentDate, `${monthPrefix}-01`),
            lte(appointments.appointmentDate, `${monthPrefix}-31`),
            ne(appointments.status, 'cancelled'),
          ),
        ),
      db
        .select()
        .from(doctorLeaveRequests)
        .where(and(eq(doctorLeaveRequests.doctorId, doctorId), eq(doctorLeaveRequests.status, 'approved'))),
      db
        .select()
        .from(doctorScheduleRequests)
        .where(eq(doctorScheduleRequests.doctorId, doctorId))
        .orderBy(desc(doctorScheduleRequests.createdAt)),
    ]);

    res.json({
      today,
      month: monthPrefix,
      schedules,
      bookedAppointments: monthAppts,
      approvedLeaves,
      scheduleRequests,
    });
  } catch (err) {
    console.error('Schedule fetch failed:', err);
    res.status(500).json({ error: 'সময়সূচী লোড করা যায়নি।' });
  }
});

doctorPortalRouter.post('/schedule/requests', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const b = req.body ?? {};
    const reason = String(b.reason ?? '').trim();
    if (reason.length < 3) {
      res.status(400).json({ error: 'সময়সূচী পরিবর্তনের কারণ লিখুন।' });
      return;
    }

    const [created] = await db
      .insert(doctorScheduleRequests)
      .values({
        doctorId,
        requestType: String(b.requestType || 'update_slot'),
        dayOfWeek: b.dayOfWeek !== undefined && b.dayOfWeek !== '' ? Number(b.dayOfWeek) : null,
        targetDate: b.targetDate ? String(b.targetDate) : null,
        startTime: b.startTime ? String(b.startTime) : null,
        endTime: b.endTime ? String(b.endTime) : null,
        slotMinutes: b.slotMinutes ? Number(b.slotMinutes) : 15,
        maxPatients: b.maxPatients ? Number(b.maxPatients) : 20,
        reason,
        status: 'pending',
      })
      .returning();

    await db.insert(notifications).values({
      title: 'Doctor Schedule Change Request',
      message: `${req.doctorSession!.fullName} submitted a schedule change request (${created.requestType}).`,
      type: 'approval',
      module: 'hospital',
    });

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: 'DOCTOR_SCHEDULE_CHANGE_REQUESTED',
      module: 'doctor_portal',
      targetId: created.id,
      details: reason,
    });

    res.status(201).json({ request: created });
  } catch (err) {
    console.error('Schedule request failed:', err);
    res.status(400).json({ error: 'সময়সূচী পরিবর্তনের অনুরোধ পাঠানো যায়নি।' });
  }
});

// ============================================================
// 9. LEAVE REQUESTS
// ============================================================

doctorPortalRouter.get('/leaves', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  const rows = await db
    .select()
    .from(doctorLeaveRequests)
    .where(eq(doctorLeaveRequests.doctorId, doctorId))
    .orderBy(desc(doctorLeaveRequests.createdAt));

  res.json({ today: getDhakaToday(), leaves: rows });
});

doctorPortalRouter.post('/leaves', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const b = req.body ?? {};
    const startDate = String(b.startDate || getDhakaToday());
    const endDate = String(b.endDate || startDate);
    const reason = String(b.reason ?? '').trim();

    if (!reason || reason.length < 3) {
      res.status(400).json({ error: 'ছুটির কারণ সঠিকভাবে লিখুন।' });
      return;
    }
    if (endDate < startDate) {
      res.status(400).json({ error: 'শেষ তারিখ শুরুর তারিখের আগে হতে পারবে না।' });
      return;
    }

    const daysCount = Math.max(1, Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1);

    const [created] = await db
      .insert(doctorLeaveRequests)
      .values({
        doctorId,
        leaveType: String(b.leaveType || 'casual'),
        startDate,
        endDate,
        daysCount,
        reason,
        attachmentName: b.attachmentName ? String(b.attachmentName) : null,
        attachmentData: b.attachmentData ? String(b.attachmentData).slice(0, 200000) : null,
        status: 'pending',
      })
      .returning();

    await db.insert(notifications).values({
      title: 'New Doctor Leave Application',
      message: `${req.doctorSession!.fullName} applied for ${daysCount} day(s) ${created.leaveType} leave (${startDate} to ${endDate}).`,
      type: 'approval',
      module: 'hr',
    });

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: 'DOCTOR_LEAVE_APPLIED',
      module: 'doctor_portal',
      targetId: created.id,
      details: `${created.leaveType} (${startDate} -> ${endDate})`,
    });

    res.status(201).json({ leave: created });
  } catch (err) {
    console.error('Doctor leave apply failed:', err);
    res.status(400).json({ error: 'ছুটির আবেদন জমা দেওয়া যায়নি।' });
  }
});

// ============================================================
// 10. NOTIFICATIONS & HOSPITAL ANNOUNCEMENTS
// ============================================================

doctorPortalRouter.get('/notifications', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  const [docNotifs, hospitalNotices] = await Promise.all([
    db
      .select()
      .from(doctorNotifications)
      .where(eq(doctorNotifications.doctorId, doctorId))
      .orderBy(desc(doctorNotifications.createdAt)),
    db.select().from(notices).where(eq(notices.isActive, true)).orderBy(desc(notices.id)),
  ]);

  res.json({
    notifications: docNotifs,
    unreadCount: docNotifs.filter((n) => !n.isRead).length,
    announcements: hospitalNotices,
  });
});

doctorPortalRouter.post('/notifications/:id/read', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  const id = Number(req.params['id']);
  await db
    .update(doctorNotifications)
    .set({ isRead: true })
    .where(and(eq(doctorNotifications.id, id), eq(doctorNotifications.doctorId, doctorId)));
  res.json({ success: true });
});

doctorPortalRouter.post('/notifications/read-all', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  await db.update(doctorNotifications).set({ isRead: true }).where(eq(doctorNotifications.doctorId, doctorId));
  res.json({ success: true });
});

// ============================================================
// 11. MY PROFILE, CREDENTIAL CHANGE REQUESTS, PASSWORD & SETTINGS
// ============================================================

doctorPortalRouter.get('/profile', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  const [docRows, deptRows, schedRows, changeRequests] = await Promise.all([
    db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1),
    db.select().from(departments).orderBy(asc(departments.sortOrder)),
    db.select().from(doctorSchedules).where(eq(doctorSchedules.doctorId, doctorId)).orderBy(asc(doctorSchedules.dayOfWeek)),
    db.select().from(doctorProfileChangeRequests).where(eq(doctorProfileChangeRequests.doctorId, doctorId)).orderBy(desc(doctorProfileChangeRequests.createdAt)),
  ]);

  if (docRows.length === 0) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }

  const deptMap = new Map(deptRows.map((d) => [d.id, d.nameBn]));
  res.json({
    doctor: sanitizeDoctor(docRows[0], deptMap.get(docRows[0].departmentId) ?? ''),
    departments: deptRows,
    schedules: schedRows,
    credentialRequests: changeRequests,
  });
});

// Permitted personal info update ONLY (cannot modify verified credentials like BMDC, qualification, designation, specialty, department)
doctorPortalRouter.put('/profile', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const b = req.body ?? {};
    const [updated] = await db
      .update(doctors)
      .set({
        phone: b.phone !== undefined ? String(b.phone).trim() || null : undefined,
        email: b.email !== undefined ? String(b.email).trim() || null : undefined,
        bioBn: b.bioBn !== undefined ? String(b.bioBn).trim() || null : undefined,
        signatureText: b.signatureText !== undefined ? String(b.signatureText).trim() || null : undefined,
      })
      .where(eq(doctors.id, doctorId))
      .returning();

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: 'DOCTOR_PERSONAL_PROFILE_UPDATED',
      module: 'doctor_portal',
      targetId: doctorId,
    });

    res.json({ doctor: sanitizeDoctor(updated) });
  } catch {
    res.status(400).json({ error: 'ব্যক্তিগত তথ্য হালনাগাদ করা যায়নি।' });
  }
});

// Verified professional credentials require MD / Admin approval
doctorPortalRouter.post('/profile/credential-request', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const b = req.body ?? {};
    const reason = String(b.reason ?? '').trim();
    if (reason.length < 3) {
      res.status(400).json({ error: 'পরিবর্তনের কারণ উল্লেখ করুন।' });
      return;
    }

    const requestedChanges = {
      qualificationBn: b.qualificationBn ? String(b.qualificationBn).trim() : undefined,
      designationBn: b.designationBn ? String(b.designationBn).trim() : undefined,
      specialtyBn: b.specialtyBn ? String(b.specialtyBn).trim() : undefined,
      bmdcNumber: b.bmdcNumber ? String(b.bmdcNumber).trim() : undefined,
      roomNo: b.roomNo ? String(b.roomNo).trim() : undefined,
      experienceYears: b.experienceYears !== undefined ? Number(b.experienceYears) : undefined,
    };

    const [created] = await db
      .insert(doctorProfileChangeRequests)
      .values({
        doctorId,
        requestedChangesJson: JSON.stringify(requestedChanges),
        reason,
        status: 'pending',
      })
      .returning();

    await db.insert(notifications).values({
      title: 'Doctor Verified Credential Change Request',
      message: `${req.doctorSession!.fullName} requested verification/update of professional credentials.`,
      type: 'approval',
      module: 'hospital',
    });

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: 'DOCTOR_CREDENTIAL_CHANGE_REQUESTED',
      module: 'doctor_portal',
      targetId: created.id,
      details: reason,
    });

    res.status(201).json({ request: created });
  } catch {
    res.status(400).json({ error: 'অনুরোধ জমা দেওয়া যায়নি।' });
  }
});

doctorPortalRouter.post('/change-password', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  try {
    const doctorId = req.doctorSession!.doctorId;
    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '');
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
      return;
    }

    const docRows = await db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1);
    if (docRows.length === 0 || !docRows[0].passwordHash || !verifyPassword(currentPassword, docRows[0].passwordHash)) {
      res.status(401).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
      return;
    }

    await db.update(doctors).set({ passwordHash: hashPassword(newPassword) }).where(eq(doctors.id, doctorId));

    await recordAuditLog({
      req,
      actorId: doctorId,
      actorName: req.doctorSession!.fullName,
      actorRole: 'doctor',
      action: 'DOCTOR_PASSWORD_CHANGED',
      module: 'security',
      targetId: doctorId,
    });

    res.json({ success: true, message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।' });
  } catch {
    res.status(400).json({ error: 'পাসওয়ার্ড পরিবর্তন করা যায়নি।' });
  }
});

doctorPortalRouter.put('/settings', requireDoctorSession, async (req: DoctorAuthRequest, res) => {
  const doctorId = req.doctorSession!.doctorId;
  const settingsObj = typeof req.body?.settings === 'object' && req.body.settings !== null ? req.body.settings : {};
  await db
    .update(doctors)
    .set({ portalSettingsJson: JSON.stringify(settingsObj) })
    .where(eq(doctors.id, doctorId));

  res.json({ success: true, settings: settingsObj });
});
