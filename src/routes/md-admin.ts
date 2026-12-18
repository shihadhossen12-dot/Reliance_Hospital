import express from 'express';
import { and, asc, desc, eq, gte, lte, ne, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adminAccounts,
  appointmentActionRequests,
  appointments,
  auditLogs,
  campaigns,
  contactMessages,
  departments,
  doctorLeaveRequests,
  doctorNotifications,
  doctorProfileChangeRequests,
  doctorScheduleRequests,
  doctorSchedules,
  doctors,
  emergencyCases,
  financeTransactions,
  gallery,
  healthTips,
  hospitalSettings,
  inventoryItems,
  labTests,
  medicalEquipment,
  notices,
  notifications,
  patientReviews,
  patients,
  pharmacyMedicines,
  rolePermissions,
  services,
  sliders,
  staff,
  staffAttendance,
  staffLeaves,
  staffPayroll,
  systemSettings,
  users,
  wardsBeds,
} from '../db/schema.ts';
import { createAppointmentTransactional, getDhakaToday } from '../db/queries.ts';
import {
  type AdminAuthRequest,
  getPermissionsForRole,
  hashPassword,
  recordAuditLog,
  requireAdminSession,
  requirePermission,
  signSessionToken,
  verifyPassword,
} from '../lib/admin-auth.ts';
import { sortDoctorsByPhoto } from '../utils/doctor-directory.ts';

export const mdAdminRouter = express.Router();

function sanitizeAccount(acct: typeof adminAccounts.$inferSelect) {
  return {
    id: acct.id,
    username: acct.username,
    email: acct.email,
    fullName: acct.fullName,
    title: acct.title,
    photoUrl: acct.photoUrl,
    role: acct.role,
    twoFactorEnabled: acct.twoFactorEnabled,
    isActive: acct.isActive,
    lastLogin: acct.lastLogin,
    createdAt: acct.createdAt,
  };
}

// ============================================================
// 1. AUTHENTICATION & 2FA
// ============================================================

mdAdminRouter.post('/auth/login', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier || 'md-selim').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const twoFactorPin = req.body?.twoFactorPin ? String(req.body.twoFactorPin).trim() : '';

    if (!password) {
      res.status(400).json({ error: 'পাসওয়ার্ড প্রদান করুন।' });
      return;
    }

    const matches = await db
      .select()
      .from(adminAccounts)
      .where(or(eq(adminAccounts.username, identifier), eq(adminAccounts.email, identifier)))
      .limit(1);

    if (matches.length === 0) {
      res.status(401).json({ error: 'অ্যাকাউন্ট বা পাসওয়ার্ড সঠিক নয়।' });
      return;
    }

    const account = matches[0];
    if (!account.isActive) {
      res.status(403).json({ error: 'এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।' });
      return;
    }

    if (!verifyPassword(password, account.passwordHash)) {
      await recordAuditLog({
        actorId: account.id,
        actorName: account.fullName,
        actorRole: account.role,
        action: 'LOGIN_FAILED',
        module: 'auth',
        details: `Failed login attempt for ${account.username}`,
      });
      res.status(401).json({ error: 'ভুল পাসওয়ার্ড! অনুগ্রহ করে সঠিক পাসওয়ার্ড দিন।' });
      return;
    }

    const sysRows = await db.select().from(systemSettings).limit(1);
    const sysCfg = sysRows[0];
    const require2FA = account.twoFactorEnabled || Boolean(sysCfg?.securityRequire2FA && account.twoFactorPinHash);

    if (require2FA) {
      if (!twoFactorPin) {
        res.json({ requiresTwoFactor: true, message: '২-স্তরের নিরাপত্তা পিন (2FA PIN) প্রদান করুন।' });
        return;
      }
      if (!account.twoFactorPinHash || !verifyPassword(twoFactorPin, account.twoFactorPinHash)) {
        res.status(401).json({ error: '২-স্তরের নিরাপত্তা পিন সঠিক নয়।' });
        return;
      }
    }

    await db.update(adminAccounts).set({ lastLogin: new Date() }).where(eq(adminAccounts.id, account.id));
    const permissions = await getPermissionsForRole(account.role);
    const ttl = sysCfg?.sessionTimeoutMinutes || 480;
    const token = signSessionToken(
      {
        sub: account.id,
        kind: 'admin',
        username: account.username,
        fullName: account.fullName,
        title: account.title,
        role: account.role,
        photoUrl: account.photoUrl,
      },
      ttl,
    );

    await recordAuditLog({
      actorId: account.id,
      actorName: account.fullName,
      actorRole: account.role,
      action: 'LOGIN_SUCCESS',
      module: 'auth',
      details: `Signed into MD Admin Panel as ${account.role}`,
    });

    res.json({
      token,
      account: sanitizeAccount(account),
      permissions,
    });
  } catch (err) {
    console.error('MD login error:', err);
    res.status(500).json({ error: 'লগইন প্রক্রিয়ায় সমস্যা হয়েছে।' });
  }
});

mdAdminRouter.get('/auth/me', requireAdminSession, async (req: AdminAuthRequest, res) => {
  const acctRows = await db.select().from(adminAccounts).where(eq(adminAccounts.id, req.adminSession!.sub)).limit(1);
  if (acctRows.length === 0) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({
    account: sanitizeAccount(acctRows[0]),
    permissions: req.permissions ?? [],
  });
});

mdAdminRouter.post('/auth/change-password', requireAdminSession, async (req: AdminAuthRequest, res) => {
  try {
    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '');
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const rows = await db.select().from(adminAccounts).where(eq(adminAccounts.id, req.adminSession!.sub)).limit(1);
    if (rows.length === 0 || !verifyPassword(currentPassword, rows[0].passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    await db
      .update(adminAccounts)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(adminAccounts.id, rows[0].id));

    await recordAuditLog({
      req,
      action: 'PASSWORD_CHANGED',
      module: 'security',
      targetId: rows[0].id,
      details: `Password updated for ${rows[0].username}`,
    });
    res.json({ success: true });
  } catch (err) {
    console.error('Change password failed:', err);
    res.status(500).json({ error: 'Password update failed.' });
  }
});

mdAdminRouter.post('/auth/toggle-2fa', requireAdminSession, async (req: AdminAuthRequest, res) => {
  try {
    const enabled = Boolean(req.body?.enabled);
    const pin = req.body?.pin ? String(req.body.pin).trim() : '';
    const updateData: Partial<typeof adminAccounts.$inferInsert> = { twoFactorEnabled: enabled };
    if (enabled && pin) {
      if (pin.length < 4) {
        res.status(400).json({ error: '2FA PIN must be at least 4 digits.' });
        return;
      }
      updateData.twoFactorPinHash = hashPassword(pin);
    }
    const updated = await db
      .update(adminAccounts)
      .set(updateData)
      .where(eq(adminAccounts.id, req.adminSession!.sub))
      .returning();

    await recordAuditLog({
      req,
      action: enabled ? '2FA_ENABLED' : '2FA_DISABLED',
      module: 'security',
      targetId: req.adminSession!.sub,
    });
    res.json({ account: sanitizeAccount(updated[0]) });
  } catch (err) {
    console.error('2FA toggle error:', err);
    res.status(500).json({ error: 'Failed to update 2FA settings.' });
  }
});

// ============================================================
// 2. DASHBOARD OVERVIEW & NOTIFICATIONS
// ============================================================

mdAdminRouter.get('/dashboard', requireAdminSession, requirePermission('dashboard:view'), async (_req, res) => {
  try {
    const today = getDhakaToday();
    const monthPrefix = today.slice(0, 7);
    const [y, m, d] = today.split('-').map(Number);
    const todayDow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

    const [
      allPatients,
      allDoctors,
      allSchedules,
      allStaff,
      allAppointments,
      allBeds,
      allEmergencies,
      allTxns,
      todayAtt,
      allLeaves,
      allDepts,
      allPayroll,
      recentLogs,
      allNotifications,
      unreadMsgs,
    ] = await Promise.all([
      db.select().from(patients),
      db.select().from(doctors).where(eq(doctors.isActive, true)),
      db.select().from(doctorSchedules).where(eq(doctorSchedules.isActive, true)),
      db.select().from(staff).where(eq(staff.isActive, true)),
      db.select().from(appointments),
      db.select().from(wardsBeds),
      db.select().from(emergencyCases),
      db.select().from(financeTransactions).orderBy(desc(financeTransactions.txnDate)),
      db.select().from(staffAttendance).where(eq(staffAttendance.attendanceDate, today)),
      db.select().from(staffLeaves),
      db.select().from(departments).where(eq(departments.isActive, true)),
      db.select().from(staffPayroll).where(eq(staffPayroll.salaryMonth, monthPrefix)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8),
      db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(15),
      db.select().from(contactMessages).where(eq(contactMessages.isRead, false)),
    ]);

    const todayPatientsCount = allPatients.filter((p) => p.visitDate === today).length;
    const availableDoctorIds = new Set(
      allSchedules.filter((s) => s.dayOfWeek === todayDow).map((s) => s.doctorId),
    );
    const todayAppointments = allAppointments.filter((a) => a.appointmentDate === today && a.status !== 'cancelled');
    const pendingAppointments = todayAppointments.filter((a) => a.status === 'waiting' || a.status === 'called');

    const availableBeds = allBeds.filter((b) => b.status === 'available').length;
    const occupiedBeds = allBeds.filter((b) => b.status === 'occupied').length;
    const activeEmergencies = allEmergencies.filter((e) => e.status === 'active' || e.status === 'stabilized').length;

    const todayRevenue = allTxns
      .filter((t) => t.type === 'income' && t.txnDate === today)
      .reduce((acc, t) => acc + Number(t.amount), 0);
    const monthlyTxns = allTxns.filter((t) => t.txnDate.startsWith(monthPrefix));
    const monthlyRevenue = monthlyTxns
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + Number(t.amount), 0);
    const monthlyExpenses = monthlyTxns
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + Number(t.amount), 0);
    const netIncome = monthlyRevenue - monthlyExpenses;

    const presentToday = todayAtt.filter((a) => a.status === 'present').length;
    const lateArrivals = todayAtt.filter((a) => a.status === 'late').length;
    const onLeaveToday = todayAtt.filter((a) => a.status === 'leave').length;
    const absentToday = todayAtt.filter((a) => a.status === 'absent').length;
    const earlyLeavesToday = todayAtt.filter((a) => a.earlyLeave).length;

    // 7-day revenue & appointment trend
    const revenueTrend: Array<{ date: string; label: string; income: number; expense: number; appointments: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(Date.UTC(y, m - 1, d) - i * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const dayIncome = allTxns
        .filter((t) => t.txnDate === iso && t.type === 'income')
        .reduce((s, t) => s + Number(t.amount), 0);
      const dayExpense = allTxns
        .filter((t) => t.txnDate === iso && t.type === 'expense')
        .reduce((s, t) => s + Number(t.amount), 0);
      const dayAppts = allAppointments.filter((a) => a.appointmentDate === iso && a.status !== 'cancelled').length;
      revenueTrend.push({
        date: iso,
        label: iso.slice(5),
        income: dayIncome,
        expense: dayExpense,
        appointments: dayAppts,
      });
    }

    // Department performance
    const departmentPerformance = allDepts.map((dept) => {
      const deptDocs = allDoctors.filter((doc) => doc.departmentId === dept.id);
      const deptDocIds = new Set(deptDocs.map((doc) => doc.id));
      const deptAppts = allAppointments.filter((a) => deptDocIds.has(a.doctorId) && a.status !== 'cancelled').length;
      const deptPatients = allPatients.filter((p) => p.departmentId === dept.id).length;
      const deptRevenue = allTxns
        .filter((t) => t.type === 'income' && t.departmentId === dept.id)
        .reduce((s, t) => s + Number(t.amount), 0);
      return {
        id: dept.id,
        nameBn: dept.nameBn,
        nameEn: dept.nameEn,
        doctorsCount: deptDocs.length,
        appointmentsCount: deptAppts,
        patientsCount: deptPatients,
        revenue: deptRevenue,
      };
    });

    const patientStatsByType = {
      outpatient: allPatients.filter((p) => p.patientType === 'outpatient').length,
      admitted: allPatients.filter((p) => p.patientType === 'admitted').length,
      emergency: allPatients.filter((p) => p.patientType === 'emergency').length,
      discharged: allPatients.filter((p) => p.patientType === 'discharged').length,
    };

    const appointmentOverview = {
      waiting: allAppointments.filter((a) => a.status === 'waiting').length,
      called: allAppointments.filter((a) => a.status === 'called').length,
      done: allAppointments.filter((a) => a.status === 'done').length,
      absent: allAppointments.filter((a) => a.status === 'absent').length,
      cancelled: allAppointments.filter((a) => a.status === 'cancelled').length,
    };

    const pendingLeaves = allLeaves.filter((l) => l.status === 'pending');
    const pendingPayrolls = allPayroll.filter((p) => p.paymentStatus === 'pending');

    res.json({
      today,
      kpis: {
        totalPatients: allPatients.length + allAppointments.length,
        todayPatients: todayPatientsCount + todayAppointments.length,
        totalDoctors: allDoctors.length,
        totalStaff: allStaff.length,
        availableDoctors: availableDoctorIds.size,
        todayAppointments: todayAppointments.length,
        pendingAppointments: pendingAppointments.length,
        availableBeds,
        occupiedBeds,
        totalBeds: allBeds.length,
        emergencyCases: activeEmergencies,
        todayRevenue,
        monthlyRevenue,
        monthlyExpenses,
        netIncome,
        staffPresentToday: presentToday + lateArrivals,
        staffAbsentToday: absentToday,
        staffOnLeave: onLeaveToday,
        lateArrivals,
        earlyLeavesToday,
      },
      charts: {
        revenueTrend,
        patientStatsByType,
        appointmentOverview,
        departmentPerformance,
        attendanceOverview: {
          present: presentToday,
          late: lateArrivals,
          absent: absentToday,
          leave: onLeaveToday,
          earlyLeave: earlyLeavesToday,
        },
      },
      recentActivities: recentLogs,
      notifications: allNotifications,
      pendingApprovals: {
        pendingLeavesCount: pendingLeaves.length,
        pendingPayrollCount: pendingPayrolls.length,
        unreadMessagesCount: unreadMsgs.length,
        pendingLeaves: pendingLeaves.slice(0, 5),
      },
    });
  } catch (err) {
    console.error('MD dashboard error:', err);
    res.status(500).json({ error: 'ড্যাশবোর্ড তথ্য লোড করা যায়নি।' });
  }
});

mdAdminRouter.post('/notifications/:id/read', requireAdminSession, async (req, res) => {
  await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, Number(req.params['id'])));
  res.json({ success: true });
});

mdAdminRouter.post('/notifications/read-all', requireAdminSession, async (_req, res) => {
  await db.update(notifications).set({ isRead: true });
  res.json({ success: true });
});

// ============================================================
// 3. HOSPITAL MANAGEMENT
// ============================================================

mdAdminRouter.get('/doctors', requireAdminSession, requirePermission('hospital:manage'), async (_req, res) => {
  const [docRows, schedRows, deptRows] = await Promise.all([
    db.select().from(doctors).orderBy(asc(doctors.id)),
    db.select().from(doctorSchedules).orderBy(asc(doctorSchedules.dayOfWeek)),
    db.select().from(departments).orderBy(asc(departments.sortOrder)),
  ]);
  const deptMap = new Map(deptRows.map((d) => [d.id, d.nameBn]));
  const ordered = sortDoctorsByPhoto(docRows).map((doc) => ({
    ...doc,
    departmentNameBn: deptMap.get(doc.departmentId) ?? '',
    schedules: schedRows.filter((s) => s.doctorId === doc.id),
  }));
  res.json({ doctors: ordered, departments: deptRows });
});

mdAdminRouter.post('/doctors', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const inserted = await db
      .insert(doctors)
      .values({
        departmentId: Number(b.departmentId),
        nameBn: String(b.nameBn ?? '').trim(),
        nameEn: b.nameEn ? String(b.nameEn).trim() : null,
        qualificationBn: String(b.qualificationBn ?? '').trim(),
        designationBn: String(b.designationBn ?? '').trim(),
        specialtyBn: String(b.specialtyBn ?? '').trim(),
        roomNo: String(b.roomNo ?? 'রুম-১০১').trim(),
        consultationFee: String(Number(b.consultationFee || 500).toFixed(2)),
        photo: String(b.photo || '/src/assets/images/mahbub%20bappy.jpg'),
        bioBn: b.bioBn ? String(b.bioBn).trim() : null,
        isFeatured: Boolean(b.isFeatured ?? true),
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      })
      .returning();
    await recordAuditLog({ req, action: 'DOCTOR_CREATED', module: 'hospital', targetId: inserted[0].id, details: inserted[0].nameBn });
    res.status(201).json({ doctor: inserted[0] });
  } catch (err) {
    console.error('Create doctor failed:', err);
    res.status(400).json({ error: 'ডাক্তার যোগ করা যায়নি।' });
  }
});

mdAdminRouter.put('/doctors/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const updated = await db
      .update(doctors)
      .set({
        departmentId: Number(b.departmentId),
        nameBn: String(b.nameBn ?? '').trim(),
        nameEn: b.nameEn ? String(b.nameEn).trim() : null,
        qualificationBn: String(b.qualificationBn ?? '').trim(),
        designationBn: String(b.designationBn ?? '').trim(),
        specialtyBn: String(b.specialtyBn ?? '').trim(),
        roomNo: String(b.roomNo ?? 'রুম-১০১').trim(),
        consultationFee: String(Number(b.consultationFee || 500).toFixed(2)),
        photo: b.photo ? String(b.photo).trim() : undefined,
        bioBn: b.bioBn !== undefined ? String(b.bioBn).trim() || null : undefined,
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      })
      .where(eq(doctors.id, id))
      .returning();
    await recordAuditLog({ req, action: 'DOCTOR_UPDATED', module: 'hospital', targetId: id, details: updated[0]?.nameBn });
    res.json({ doctor: updated[0] });
  } catch (err) {
    res.status(400).json({ error: 'ডাক্তার তথ্য হালনাগাদ করা যায়নি।' });
  }
});

mdAdminRouter.delete('/doctors/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.update(doctors).set({ isActive: false }).where(eq(doctors.id, id));
    await recordAuditLog({ req, action: 'DOCTOR_DEACTIVATED', module: 'hospital', targetId: id });
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: 'ডাক্তার নিষ্ক্রিয় করা যায়নি।' });
  }
});

mdAdminRouter.post('/schedules', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const doctorId = Number(b.doctorId);
    const dayOfWeek = Number(b.dayOfWeek);
    const startTime = String(b.startTime ?? '');
    const endTime = String(b.endTime ?? '');
    const slotMinutes = Number(b.slotMinutes || 15);
    const maxPatients = Number(b.maxPatients || 20);

    const saved = await db
      .insert(doctorSchedules)
      .values({ doctorId, dayOfWeek, startTime, endTime, slotMinutes, maxPatients, isActive: true })
      .onConflictDoUpdate({
        target: [doctorSchedules.doctorId, doctorSchedules.dayOfWeek, doctorSchedules.startTime],
        set: { endTime, slotMinutes, maxPatients, isActive: true },
      })
      .returning();
    await recordAuditLog({ req, action: 'SCHEDULE_SAVED', module: 'hospital', targetId: saved[0].id });
    res.status(201).json({ schedule: saved[0] });
  } catch {
    res.status(400).json({ error: 'সময়সূচী সংরক্ষণ করা যায়নি।' });
  }
});

mdAdminRouter.delete('/schedules/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  await db.delete(doctorSchedules).where(eq(doctorSchedules.id, id));
  await recordAuditLog({ req, action: 'SCHEDULE_DELETED', module: 'hospital', targetId: id });
  res.json({ success: true });
});

// Doctor Portal Approval Workflows (Leaves, Schedule Changes, Verified Credentials, Appointment Requests)
mdAdminRouter.get('/doctor-requests', requireAdminSession, requirePermission('hospital:manage'), async (_req, res) => {
  const [docRows, leaveReqs, schedReqs, credReqs, apptReqs] = await Promise.all([
    db.select().from(doctors),
    db.select().from(doctorLeaveRequests).orderBy(desc(doctorLeaveRequests.createdAt)),
    db.select().from(doctorScheduleRequests).orderBy(desc(doctorScheduleRequests.createdAt)),
    db.select().from(doctorProfileChangeRequests).orderBy(desc(doctorProfileChangeRequests.createdAt)),
    db.select().from(appointmentActionRequests).orderBy(desc(appointmentActionRequests.createdAt)),
  ]);
  const docMap = new Map(docRows.map((d) => [d.id, d.nameBn]));
  res.json({
    leaveRequests: leaveReqs.map((r) => ({ ...r, doctorName: docMap.get(r.doctorId) ?? '' })),
    scheduleRequests: schedReqs.map((r) => ({ ...r, doctorName: docMap.get(r.doctorId) ?? '' })),
    credentialRequests: credReqs.map((r) => ({ ...r, doctorName: docMap.get(r.doctorId) ?? '' })),
    appointmentRequests: apptReqs.map((r) => ({ ...r, doctorName: docMap.get(r.doctorId) ?? '' })),
  });
});

mdAdminRouter.put('/doctor-requests/leaves/:id', requireAdminSession, requirePermission('hr:approve_leave'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  const decision = String(req.body?.status ?? '');
  if (!['approved', 'rejected'].includes(decision)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  const [updated] = await db
    .update(doctorLeaveRequests)
    .set({
      status: decision,
      reviewedBy: `${req.adminSession!.fullName} (${req.adminSession!.title})`,
      reviewNotes: req.body?.reviewNotes ? String(req.body.reviewNotes).trim() : null,
      updatedAt: new Date(),
    })
    .where(eq(doctorLeaveRequests.id, id))
    .returning();

  if (updated) {
    await db.insert(doctorNotifications).values({
      doctorId: updated.doctorId,
      title: decision === 'approved' ? 'ছুটির আবেদন অনুমোদিত হয়েছে' : 'ছুটির আবেদন প্রত্যাখ্যান করা হয়েছে',
      message: `${updated.startDate} থেকে ${updated.endDate} পর্যন্ত ছুটির আবেদন ${decision === 'approved' ? 'অনুমোদিত' : 'বাতিল'} হয়েছে।`,
      category: 'leave_approval',
      isRead: false,
    });
    await recordAuditLog({ req, action: `DOCTOR_LEAVE_${decision.toUpperCase()}`, module: 'hospital', targetId: id });
  }
  res.json({ leave: updated });
});

mdAdminRouter.put('/doctor-requests/schedules/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  const decision = String(req.body?.status ?? '');
  if (!['approved', 'rejected'].includes(decision)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  const [updated] = await db
    .update(doctorScheduleRequests)
    .set({
      status: decision,
      reviewedBy: `${req.adminSession!.fullName} (${req.adminSession!.title})`,
      reviewNotes: req.body?.reviewNotes ? String(req.body.reviewNotes).trim() : null,
    })
    .where(eq(doctorScheduleRequests.id, id))
    .returning();

  if (updated && decision === 'approved' && updated.dayOfWeek !== null && updated.startTime && updated.endTime) {
    await db
      .insert(doctorSchedules)
      .values({
        doctorId: updated.doctorId,
        dayOfWeek: updated.dayOfWeek,
        startTime: updated.startTime,
        endTime: updated.endTime,
        slotMinutes: updated.slotMinutes || 15,
        maxPatients: updated.maxPatients || 20,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [doctorSchedules.doctorId, doctorSchedules.dayOfWeek, doctorSchedules.startTime],
        set: { endTime: updated.endTime, slotMinutes: updated.slotMinutes || 15, maxPatients: updated.maxPatients || 20, isActive: true },
      });
  }
  if (updated) {
    await db.insert(doctorNotifications).values({
      doctorId: updated.doctorId,
      title: decision === 'approved' ? 'সময়সূচী পরিবর্তনের অনুরোধ অনুমোদিত' : 'সময়সূচী পরিবর্তনের অনুরোধ প্রত্যাখ্যান',
      message: `আপনার সময়সূচী পরিবর্তনের অনুরোধ (${updated.requestType}) ${decision === 'approved' ? 'অনুমোদিত হয়েছে' : 'প্রত্যাখ্যান করা হয়েছে'}।`,
      category: 'schedule_approval',
      isRead: false,
    });
    await recordAuditLog({ req, action: `DOCTOR_SCHEDULE_${decision.toUpperCase()}`, module: 'hospital', targetId: id });
  }
  res.json({ request: updated });
});

mdAdminRouter.put('/doctor-requests/credentials/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  const decision = String(req.body?.status ?? '');
  if (!['approved', 'rejected'].includes(decision)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  const [updated] = await db
    .update(doctorProfileChangeRequests)
    .set({
      status: decision,
      reviewedBy: `${req.adminSession!.fullName} (${req.adminSession!.title})`,
      reviewNotes: req.body?.reviewNotes ? String(req.body.reviewNotes).trim() : null,
    })
    .where(eq(doctorProfileChangeRequests.id, id))
    .returning();

  if (updated && decision === 'approved') {
    try {
      const changes = JSON.parse(updated.requestedChangesJson) as Record<string, any>;
      const patch: Partial<typeof doctors.$inferInsert> = {};
      if (changes.qualificationBn) patch.qualificationBn = String(changes.qualificationBn);
      if (changes.designationBn) patch.designationBn = String(changes.designationBn);
      if (changes.specialtyBn) patch.specialtyBn = String(changes.specialtyBn);
      if (changes.bmdcNumber) patch.bmdcNumber = String(changes.bmdcNumber);
      if (changes.roomNo) patch.roomNo = String(changes.roomNo);
      if (changes.experienceYears) patch.experienceYears = Number(changes.experienceYears);
      if (Object.keys(patch).length > 0) {
        await db.update(doctors).set(patch).where(eq(doctors.id, updated.doctorId));
      }
    } catch {
      // ignore malformed JSON
    }
  }
  if (updated) {
    await db.insert(doctorNotifications).values({
      doctorId: updated.doctorId,
      title: decision === 'approved' ? 'প্রোফাইল ক্রেডেনশিয়াল আপডেট অনুমোদিত' : 'প্রোফাইল ক্রেডেনশিয়াল আপডেট প্রত্যাখ্যান',
      message: `আপনার ভেরিফাইড প্রফেশনাল তথ্য পরিবর্তনের অনুরোধ ${decision === 'approved' ? 'অনুমোদিত ও কার্যকর হয়েছে' : 'প্রত্যাখ্যান করা হয়েছে'}।`,
      category: 'announcement',
      isRead: false,
    });
    await recordAuditLog({ req, action: `DOCTOR_CREDENTIAL_${decision.toUpperCase()}`, module: 'hospital', targetId: id });
  }
  res.json({ request: updated });
});

// Patients CRUD (Sensitive clinical notes restricted by patients:view_sensitive)
mdAdminRouter.get('/patients', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  const canViewSensitive = req.permissions?.includes('patients:view_sensitive');
  const [rows, allDocs, allDepts, allAppointments] = await Promise.all([
    db.select().from(patients).orderBy(desc(patients.id)),
    db.select().from(doctors),
    db.select().from(departments),
    db.select().from(appointments).orderBy(desc(appointments.createdAt)),
  ]);
  const docMap = new Map(allDocs.map((d) => [d.id, d.nameBn]));
  const deptMap = new Map(allDepts.map((d) => [d.id, d.nameBn]));
  const combined = new Map<string, any>();

  for (const patient of rows) {
    const key = `${patient.assignedDoctorId ?? 'unassigned'}|${patient.phone}|${patient.fullName}`;
    combined.set(key, {
      ...patient,
      id: patient.id,
      source: 'registry',
      diagnosisSummary: canViewSensitive ? patient.diagnosisSummary : '[Restricted Clinical Record]',
      doctorName: patient.assignedDoctorId ? docMap.get(patient.assignedDoctorId) ?? '' : '',
      departmentName: patient.departmentId ? deptMap.get(patient.departmentId) ?? '' : '',
    });
  }

  for (const appointment of allAppointments) {
    const key = `${appointment.doctorId}|${appointment.mobile}|${appointment.patientName}`;
    if (combined.has(key)) continue;
    const doctor = allDocs.find((doc) => doc.id === appointment.doctorId);
    combined.set(key, {
      id: `appointment-${appointment.id}`,
      patientCode: appointment.appointmentCode,
      fullName: appointment.patientName,
      age: appointment.age,
      gender: appointment.sex,
      phone: appointment.mobile,
      address: [appointment.district, appointment.upazila, appointment.unionName, appointment.village].filter(Boolean).join(', '),
      assignedDoctorId: appointment.doctorId,
      departmentId: doctor?.departmentId ?? null,
      patientType: 'appointment',
      diagnosisSummary: appointment.notes || null,
      visitDate: appointment.appointmentDate,
      source: 'appointment',
      doctorName: doctor?.nameBn ?? docMap.get(appointment.doctorId) ?? '',
      departmentName: doctor?.departmentId ? deptMap.get(doctor.departmentId) ?? '' : '',
    });
  }

  res.json({
    patients: Array.from(combined.values()),
    doctors: allDocs,
    departments: allDepts,
  });
});

mdAdminRouter.post('/patients', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const code = b.patientCode ? String(b.patientCode).trim() : `PAT-${Math.floor(1000 + Math.random() * 9000)}`;
    const inserted = await db
      .insert(patients)
      .values({
        patientCode: code,
        fullName: String(b.fullName ?? '').trim(),
        age: Number(b.age || 0),
        gender: String(b.gender ?? 'পুরুষ'),
        phone: String(b.phone ?? '').trim(),
        address: String(b.address ?? '').trim(),
        bloodGroup: b.bloodGroup ? String(b.bloodGroup).trim() : null,
        assignedDoctorId: b.assignedDoctorId ? Number(b.assignedDoctorId) : null,
        departmentId: b.departmentId ? Number(b.departmentId) : null,
        patientType: String(b.patientType ?? 'outpatient'),
        diagnosisSummary: b.diagnosisSummary ? String(b.diagnosisSummary).trim() : null,
        visitDate: String(b.visitDate || getDhakaToday()),
      })
      .returning();
    await recordAuditLog({ req, action: 'PATIENT_CREATED', module: 'patients', targetId: inserted[0].id, details: inserted[0].fullName });
    res.status(201).json({ patient: inserted[0] });
  } catch (err) {
    console.error('Patient create error:', err);
    res.status(400).json({ error: 'রোগীর তথ্য সংরক্ষণ করা যায়নি।' });
  }
});

mdAdminRouter.put('/patients/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const updated = await db
      .update(patients)
      .set({
        fullName: String(b.fullName ?? '').trim(),
        age: Number(b.age || 0),
        gender: String(b.gender ?? 'পুরুষ'),
        phone: String(b.phone ?? '').trim(),
        address: String(b.address ?? '').trim(),
        bloodGroup: b.bloodGroup ? String(b.bloodGroup).trim() : null,
        assignedDoctorId: b.assignedDoctorId ? Number(b.assignedDoctorId) : null,
        departmentId: b.departmentId ? Number(b.departmentId) : null,
        patientType: String(b.patientType ?? 'outpatient'),
        diagnosisSummary: b.diagnosisSummary !== undefined ? String(b.diagnosisSummary).trim() || null : undefined,
      })
      .where(eq(patients.id, id))
      .returning();
    await recordAuditLog({ req, action: 'PATIENT_UPDATED', module: 'patients', targetId: id });
    res.json({ patient: updated[0] });
  } catch {
    res.status(400).json({ error: 'রোগীর তথ্য হালনাগাদ করা যায়নি।' });
  }
});

mdAdminRouter.delete('/patients/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  await db.delete(patients).where(eq(patients.id, id));
  await recordAuditLog({ req, action: 'PATIENT_DELETED', module: 'patients', targetId: id });
  res.json({ success: true });
});

mdAdminRouter.delete('/patients', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  await db.delete(patients);
  await recordAuditLog({ req, action: 'PATIENTS_CLEARED', module: 'patients', details: 'All registry patients cleared' });
  res.json({ success: true });
});

// Departments CRUD
mdAdminRouter.get('/departments', requireAdminSession, requirePermission('hospital:manage'), async (_req, res) => {
  const rows = await db.select().from(departments).orderBy(asc(departments.sortOrder));
  res.json({ departments: rows });
});

mdAdminRouter.post('/departments', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const inserted = await db
      .insert(departments)
      .values({
        nameBn: String(b.nameBn ?? '').trim(),
        nameEn: String(b.nameEn ?? '').trim(),
        iconName: String(b.iconName ?? 'Stethoscope'),
        descriptionBn: String(b.descriptionBn ?? '').trim(),
        sortOrder: Number(b.sortOrder || 0),
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      })
      .returning();
    await recordAuditLog({ req, action: 'DEPARTMENT_CREATED', module: 'hospital', targetId: inserted[0].id, details: inserted[0].nameEn });
    res.status(201).json({ department: inserted[0] });
  } catch {
    res.status(400).json({ error: 'বিভাগ তৈরি করা যায়নি।' });
  }
});

mdAdminRouter.put('/departments/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const updated = await db
      .update(departments)
      .set({
        nameBn: String(b.nameBn ?? '').trim(),
        nameEn: String(b.nameEn ?? '').trim(),
        descriptionBn: String(b.descriptionBn ?? '').trim(),
        sortOrder: Number(b.sortOrder || 0),
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      })
      .where(eq(departments.id, id))
      .returning();
    await recordAuditLog({ req, action: 'DEPARTMENT_UPDATED', module: 'hospital', targetId: id });
    res.json({ department: updated[0] });
  } catch {
    res.status(400).json({ error: 'বিভাগ হালনাগাদ করা যায়নি।' });
  }
});

mdAdminRouter.delete('/departments/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.update(departments).set({ isActive: false }).where(eq(departments.id, id));
    await recordAuditLog({ req, action: 'DEPARTMENT_DEACTIVATED', module: 'hospital', targetId: id });
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: 'বিভাগ নিষ্ক্রিয় করা যায়নি।' });
  }
});

// Beds & Wards CRUD
mdAdminRouter.get('/beds', requireAdminSession, requirePermission('hospital:manage'), async (_req, res) => {
  const [beds, allDocs, allPatients] = await Promise.all([
    db.select().from(wardsBeds).orderBy(asc(wardsBeds.bedCode)),
    db.select().from(doctors),
    db.select().from(patients),
  ]);
  res.json({ beds, doctors: allDocs, patients: allPatients });
});

mdAdminRouter.post('/beds', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const inserted = await db
      .insert(wardsBeds)
      .values({
        bedCode: String(b.bedCode ?? '').trim(),
        wardName: String(b.wardName ?? '').trim(),
        bedType: String(b.bedType ?? 'General'),
        dailyCharge: String(Number(b.dailyCharge || 1500).toFixed(2)),
        status: String(b.status ?? 'available'),
        patientName: b.patientName ? String(b.patientName).trim() : null,
        doctorId: b.doctorId ? Number(b.doctorId) : null,
        admittedAt: b.status === 'occupied' ? new Date() : null,
        notes: b.notes ? String(b.notes).trim() : null,
      })
      .returning();
    await recordAuditLog({ req, action: 'BED_CREATED', module: 'beds', targetId: inserted[0].bedCode });
    res.status(201).json({ bed: inserted[0] });
  } catch {
    res.status(400).json({ error: 'বেড যোগ করা যায়নি (কোড ডুপ্লিকেট হতে পারে)।' });
  }
});

mdAdminRouter.put('/beds/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const status = String(b.status ?? 'available');
    const updated = await db
      .update(wardsBeds)
      .set({
        wardName: b.wardName ? String(b.wardName).trim() : undefined,
        bedType: b.bedType ? String(b.bedType) : undefined,
        dailyCharge: b.dailyCharge !== undefined ? String(Number(b.dailyCharge).toFixed(2)) : undefined,
        status,
        patientId: status === 'occupied' && b.patientId ? Number(b.patientId) : null,
        patientName: status === 'occupied' && b.patientName ? String(b.patientName).trim() : null,
        doctorId: status === 'occupied' && b.doctorId ? Number(b.doctorId) : null,
        admittedAt: status === 'occupied' ? new Date() : null,
        notes: b.notes !== undefined ? String(b.notes).trim() || null : undefined,
      })
      .where(eq(wardsBeds.id, id))
      .returning();
    await recordAuditLog({ req, action: `BED_STATUS_${status.toUpperCase()}`, module: 'beds', targetId: id, details: updated[0]?.bedCode });
    res.json({ bed: updated[0] });
  } catch {
    res.status(400).json({ error: 'বেড আপডেট করা যায়নি।' });
  }
});

// Appointments Management
mdAdminRouter.get('/appointments', requireAdminSession, requirePermission('hospital:manage'), async (req, res) => {
  const dateFilter = req.query['date'] ? String(req.query['date']) : '';
  const rows = await db
    .select({
      appointment: appointments,
      doctorNameBn: doctors.nameBn,
      roomNo: doctors.roomNo,
      consultationFee: doctors.consultationFee,
    })
    .from(appointments)
    .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
    .where(dateFilter ? eq(appointments.appointmentDate, dateFilter) : undefined)
    .orderBy(desc(appointments.appointmentDate), asc(appointments.serialNumber))
    .limit(200);

  res.json({
    appointments: rows.map((r) => ({
      ...r.appointment,
      doctorNameBn: r.doctorNameBn,
      roomNo: r.roomNo,
      consultationFee: r.consultationFee,
    })),
  });
});

mdAdminRouter.post('/appointments', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const result = await createAppointmentTransactional({
      doctorId: Number(b.doctorId),
      appointmentDate: String(b.appointmentDate),
      timeSlot: String(b.timeSlot),
      patientName: String(b.patientName ?? ''),
      age: Number(b.age || 30),
      sex: (b.sex || 'পুরুষ') as 'পুরুষ' | 'মহিলা' | 'অন্যান্য',
      district: String(b.district || 'জামালপুর'),
      upazila: String(b.upazila || 'জামালপুর সদর'),
      unionName: String(b.unionName || 'পৌরসভা'),
      village: String(b.village || 'সরদারপাড়া'),
      mobile: String(b.mobile ?? ''),
      referredBy: b.referredBy ? String(b.referredBy) : undefined,
      bookingSource: 'reception',
    });
    await recordAuditLog({ req, action: 'APPOINTMENT_CREATED', module: 'appointments', targetId: result.appointment.appointmentCode });
    res.status(201).json(result);
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'অ্যাপয়েন্টমেন্ট তৈরি হয়নি।' });
  }
});

mdAdminRouter.put('/appointments/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const status = String(req.body?.status ?? '');
    if (!['waiting', 'called', 'done', 'absent', 'cancelled'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    const updated = await db
      .update(appointments)
      .set({
        status,
        activeSlotKey: status === 'cancelled' ? null : undefined,
        calledAt: status === 'called' ? new Date() : undefined,
        completedAt: status === 'done' ? new Date() : undefined,
        updatedAt: new Date(),
      })
      .where(eq(appointments.id, id))
      .returning();
    await recordAuditLog({ req, action: `APPOINTMENT_${status.toUpperCase()}`, module: 'appointments', targetId: id });
    res.json({ appointment: updated[0] });
  } catch {
    res.status(400).json({ error: 'স্ট্যাটাস আপডেট হয়নি।' });
  }
});

// Emergency Management
mdAdminRouter.get('/emergencies', requireAdminSession, requirePermission('hospital:manage'), async (_req, res) => {
  const [cases, docs, beds] = await Promise.all([
    db.select().from(emergencyCases).orderBy(desc(emergencyCases.arrivalTime)),
    db.select().from(doctors),
    db.select().from(wardsBeds),
  ]);
  const docMap = new Map(docs.map((d) => [d.id, d.nameBn]));
  const bedMap = new Map(beds.map((b) => [b.id, b.bedCode]));
  res.json({
    cases: cases.map((c) => ({
      ...c,
      doctorName: c.assignedDoctorId ? docMap.get(c.assignedDoctorId) ?? '' : '',
      bedCode: c.bedId ? bedMap.get(c.bedId) ?? '' : '',
    })),
    doctors: docs,
    beds,
  });
});

mdAdminRouter.post('/emergencies', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const code = `ER-${Math.floor(100 + Math.random() * 900)}`;
    const inserted = await db
      .insert(emergencyCases)
      .values({
        caseCode: code,
        patientName: String(b.patientName ?? '').trim(),
        age: Number(b.age || 0),
        gender: String(b.gender ?? 'পুরুষ'),
        phone: String(b.phone ?? '').trim(),
        triageLevel: String(b.triageLevel ?? 'urgent'),
        chiefComplaint: String(b.chiefComplaint ?? '').trim(),
        assignedDoctorId: b.assignedDoctorId ? Number(b.assignedDoctorId) : null,
        bedId: b.bedId ? Number(b.bedId) : null,
        status: String(b.status ?? 'active'),
        notes: b.notes ? String(b.notes).trim() : null,
      })
      .returning();
    await recordAuditLog({ req, action: 'EMERGENCY_ADMITTED', module: 'emergency', targetId: code, details: inserted[0].chiefComplaint });
    res.status(201).json({ emergency: inserted[0] });
  } catch {
    res.status(400).json({ error: 'ইমার্জেন্সি কেস যোগ করা যায়নি।' });
  }
});

mdAdminRouter.put('/emergencies/:id', requireAdminSession, requirePermission('hospital:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  const b = req.body ?? {};
  const updated = await db
    .update(emergencyCases)
    .set({
      triageLevel: b.triageLevel ? String(b.triageLevel) : undefined,
      status: b.status ? String(b.status) : undefined,
      assignedDoctorId: b.assignedDoctorId !== undefined ? (b.assignedDoctorId ? Number(b.assignedDoctorId) : null) : undefined,
      bedId: b.bedId !== undefined ? (b.bedId ? Number(b.bedId) : null) : undefined,
      notes: b.notes !== undefined ? String(b.notes) : undefined,
    })
    .where(eq(emergencyCases.id, id))
    .returning();
  await recordAuditLog({ req, action: 'EMERGENCY_UPDATED', module: 'emergency', targetId: id, details: `Status: ${updated[0]?.status}` });
  res.json({ emergency: updated[0] });
});

// ============================================================
// 4. HUMAN RESOURCE MANAGEMENT
// ============================================================

mdAdminRouter.get('/hr/overview', requireAdminSession, requirePermission('hr:manage'), async (req, res) => {
  const dateStr = String(req.query['date'] || getDhakaToday());
  const monthKey = String(req.query['month'] || dateStr.slice(0, 7));

  const [staffRows, dailyAtt, monthAtt, leaves, payroll] = await Promise.all([
    db.select().from(staff).orderBy(asc(staff.employeeCode)),
    db.select().from(staffAttendance).where(eq(staffAttendance.attendanceDate, dateStr)),
    db.select().from(staffAttendance).where(and(gte(staffAttendance.attendanceDate, `${monthKey}-01`), lte(staffAttendance.attendanceDate, `${monthKey}-31`))),
    db.select().from(staffLeaves).orderBy(desc(staffLeaves.createdAt)),
    db.select().from(staffPayroll).where(eq(staffPayroll.salaryMonth, monthKey)),
  ]);

  const attMap = new Map(dailyAtt.map((a) => [a.staffId, a]));
  const staffMap = new Map(staffRows.map((s) => [s.id, s]));

  const staffList = staffRows.map((s) => {
    const sMonthAtt = monthAtt.filter((a) => a.staffId === s.id);
    const presentDays = sMonthAtt.filter((a) => a.status === 'present' || a.status === 'late').length;
    const lateDays = sMonthAtt.filter((a) => a.status === 'late').length;
    const absentDays = sMonthAtt.filter((a) => a.status === 'absent').length;
    const earlyLeaveDays = sMonthAtt.filter((a) => a.earlyLeave).length;
    return {
      ...s,
      passwordHash: undefined,
      todayAttendance: attMap.get(s.id) ?? null,
      monthlyStats: { presentDays, lateDays, absentDays, earlyLeaveDays },
    };
  });

  res.json({
    date: dateStr,
    month: monthKey,
    staff: staffList,
    leaves: leaves.map((l) => ({
      ...l,
      staffName: staffMap.get(l.staffId)?.fullNameBn ?? '',
      employeeCode: staffMap.get(l.staffId)?.employeeCode ?? '',
      departmentBn: staffMap.get(l.staffId)?.departmentBn ?? '',
    })),
    payroll: payroll.map((p) => ({
      ...p,
      staffName: staffMap.get(p.staffId)?.fullNameBn ?? '',
      employeeCode: staffMap.get(p.staffId)?.employeeCode ?? '',
      designationBn: staffMap.get(p.staffId)?.designationBn ?? '',
    })),
    monthAttendanceRecords: monthAtt.map((a) => ({
      ...a,
      staffName: staffMap.get(a.staffId)?.fullNameBn ?? '',
      employeeCode: staffMap.get(a.staffId)?.employeeCode ?? '',
      departmentBn: staffMap.get(a.staffId)?.departmentBn ?? '',
    })),
  });
});

mdAdminRouter.post('/hr/staff', requireAdminSession, requirePermission('hr:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const pwd = b.password ? String(b.password) : 'Staff@123';
    const inserted = await db
      .insert(staff)
      .values({
        employeeCode: String(b.employeeCode ?? '').trim(),
        fullNameBn: String(b.fullNameBn ?? '').trim(),
        designationBn: String(b.designationBn ?? '').trim(),
        departmentBn: String(b.departmentBn ?? '').trim(),
        mobile: String(b.mobile ?? '').trim(),
        shiftName: String(b.shiftName ?? 'সকাল (০৮:০০ - ১৬:০০)').trim(),
        email: b.email ? String(b.email).trim() : null,
        baseSalary: String(Number(b.baseSalary || 18000).toFixed(2)),
        allowance: String(Number(b.allowance || 2000).toFixed(2)),
        joinDate: String(b.joinDate || getDhakaToday()),
        performanceScore: Number(b.performanceScore || 90),
        passwordHash: hashPassword(pwd),
        isActive: true,
      })
      .returning();
    await recordAuditLog({ req, action: 'STAFF_CREATED', module: 'hr', targetId: inserted[0].employeeCode, details: inserted[0].fullNameBn });
    res.status(201).json({ staff: { ...inserted[0], passwordHash: undefined } });
  } catch {
    res.status(400).json({ error: 'কর্মচারী যোগ করা যায়নি (কোড ডুপ্লিকেট হতে পারে)।' });
  }
});

mdAdminRouter.put('/hr/staff/:id', requireAdminSession, requirePermission('hr:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const updateValues: Partial<typeof staff.$inferInsert> = {
      fullNameBn: b.fullNameBn ? String(b.fullNameBn).trim() : undefined,
      designationBn: b.designationBn ? String(b.designationBn).trim() : undefined,
      departmentBn: b.departmentBn ? String(b.departmentBn).trim() : undefined,
      mobile: b.mobile ? String(b.mobile).trim() : undefined,
      shiftName: b.shiftName ? String(b.shiftName).trim() : undefined,
      email: b.email !== undefined ? String(b.email).trim() || null : undefined,
      baseSalary: b.baseSalary !== undefined ? String(Number(b.baseSalary).toFixed(2)) : undefined,
      allowance: b.allowance !== undefined ? String(Number(b.allowance).toFixed(2)) : undefined,
      performanceScore: b.performanceScore !== undefined ? Number(b.performanceScore) : undefined,
      isActive: b.isActive !== undefined ? Boolean(b.isActive) : undefined,
    };
    if (b.newPassword && String(b.newPassword).length >= 4) {
      updateValues.passwordHash = hashPassword(String(b.newPassword));
    }
    const updated = await db.update(staff).set(updateValues).where(eq(staff.id, id)).returning();
    await recordAuditLog({ req, action: 'STAFF_UPDATED', module: 'hr', targetId: id });
    res.json({ staff: { ...updated[0], passwordHash: undefined } });
  } catch {
    res.status(400).json({ error: 'কর্মচারী তথ্য আপডেট করা যায়নি।' });
  }
});

mdAdminRouter.post('/hr/attendance', requireAdminSession, requirePermission('hr:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const staffId = Number(b.staffId);
    const attendanceDate = String(b.attendanceDate || getDhakaToday());
    const status = String(b.status || 'present');
    const saved = await db
      .insert(staffAttendance)
      .values({
        staffId,
        attendanceDate,
        checkInTime: b.checkInTime || null,
        checkOutTime: b.checkOutTime || null,
        status,
        earlyLeave: Boolean(b.earlyLeave),
        remarks: b.remarks ? String(b.remarks).trim() : null,
      })
      .onConflictDoUpdate({
        target: [staffAttendance.staffId, staffAttendance.attendanceDate],
        set: {
          checkInTime: b.checkInTime || null,
          checkOutTime: b.checkOutTime || null,
          status,
          earlyLeave: Boolean(b.earlyLeave),
          remarks: b.remarks ? String(b.remarks).trim() : null,
          updatedAt: new Date(),
        },
      })
      .returning();
    await recordAuditLog({ req, action: 'ATTENDANCE_MARKED', module: 'hr', targetId: staffId, details: `${attendanceDate} -> ${status}` });
    res.json({ record: saved[0] });
  } catch {
    res.status(400).json({ error: 'হাজিরা সংরক্ষণ করা যায়নি।' });
  }
});

mdAdminRouter.put('/hr/leaves/:id/review', requireAdminSession, requirePermission('hr:approve_leave'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const decision = String(req.body?.status ?? '');
    if (!['approved', 'rejected'].includes(decision)) {
      res.status(400).json({ error: 'Invalid leave decision.' });
      return;
    }
    const updated = await db
      .update(staffLeaves)
      .set({
        status: decision,
        reviewedBy: `${req.adminSession!.fullName} (${req.adminSession!.title})`,
        reviewNotes: req.body?.reviewNotes ? String(req.body.reviewNotes).trim() : null,
      })
      .where(eq(staffLeaves.id, id))
      .returning();

    if (updated.length > 0 && decision === 'approved') {
      const leave = updated[0];
      await db
        .insert(staffAttendance)
        .values({
          staffId: leave.staffId,
          attendanceDate: leave.startDate,
          status: 'leave',
          remarks: `Approved ${leave.leaveType} leave`,
        })
        .onConflictDoUpdate({
          target: [staffAttendance.staffId, staffAttendance.attendanceDate],
          set: { status: 'leave', remarks: `Approved ${leave.leaveType} leave`, updatedAt: new Date() },
        });
    }

    await recordAuditLog({ req, action: `LEAVE_${decision.toUpperCase()}`, module: 'hr', targetId: id });
    res.json({ leave: updated[0] });
  } catch {
    res.status(400).json({ error: 'ছুটি অনুমোদন/বাতিল করা যায়নি।' });
  }
});

mdAdminRouter.post('/hr/payroll', requireAdminSession, requirePermission('hr:payroll'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const staffId = Number(b.staffId);
    const salaryMonth = String(b.salaryMonth || getDhakaToday().slice(0, 7));
    const baseSalary = Number(b.baseSalary || 0);
    const allowances = Number(b.allowances || 0);
    const bonus = Number(b.bonus || 0);
    const deductions = Number(b.deductions || 0);
    const netSalary = Math.max(0, baseSalary + allowances + bonus - deductions);
    const paymentStatus = String(b.paymentStatus || 'pending');

    const saved = await db
      .insert(staffPayroll)
      .values({
        staffId,
        salaryMonth,
        baseSalary: baseSalary.toFixed(2),
        allowances: allowances.toFixed(2),
        bonus: bonus.toFixed(2),
        deductions: deductions.toFixed(2),
        netSalary: netSalary.toFixed(2),
        paymentStatus,
        paidAt: paymentStatus === 'paid' ? new Date() : null,
        notes: b.notes ? String(b.notes).trim() : null,
      })
      .onConflictDoUpdate({
        target: [staffPayroll.staffId, staffPayroll.salaryMonth],
        set: {
          baseSalary: baseSalary.toFixed(2),
          allowances: allowances.toFixed(2),
          bonus: bonus.toFixed(2),
          deductions: deductions.toFixed(2),
          netSalary: netSalary.toFixed(2),
          paymentStatus,
          paidAt: paymentStatus === 'paid' ? new Date() : null,
          notes: b.notes ? String(b.notes).trim() : null,
        },
      })
      .returning();

    if (paymentStatus === 'paid') {
      const staffRow = await db.select().from(staff).where(eq(staff.id, staffId)).limit(1);
      const txnCode = `SAL-${salaryMonth.replace('-', '')}-${staffId}`;
      await db
        .insert(financeTransactions)
        .values({
          txnCode,
          type: 'expense',
          category: 'salary',
          title: `Staff Salary (${salaryMonth}) - ${staffRow[0]?.fullNameBn || staffId}`,
          amount: netSalary.toFixed(2),
          paymentMethod: 'bank',
          status: 'paid',
          recordedBy: req.adminSession!.fullName,
          txnDate: getDhakaToday(),
        })
        .onConflictDoNothing();
    }

    await recordAuditLog({ req, action: 'PAYROLL_SAVED', module: 'hr', targetId: `${staffId}:${salaryMonth}`, details: `Net: ${netSalary}, Status: ${paymentStatus}` });
    res.json({ payroll: saved[0] });
  } catch (err) {
    console.error('Payroll save error:', err);
    res.status(400).json({ error: 'বেতন ও বোনাস সংরক্ষণ করা যায়নি।' });
  }
});

// ============================================================
// 5. ACCOUNTS & FINANCE
// ============================================================

mdAdminRouter.get('/finance/overview', requireAdminSession, requirePermission('finance:view'), async (req, res) => {
  const from = req.query['from'] ? String(req.query['from']) : `${getDhakaToday().slice(0, 7)}-01`;
  const to = req.query['to'] ? String(req.query['to']) : getDhakaToday();
  const yearPrefix = getDhakaToday().slice(0, 4);

  const [rangeTxns, yearTxns] = await Promise.all([
    db
      .select()
      .from(financeTransactions)
      .where(and(gte(financeTransactions.txnDate, from), lte(financeTransactions.txnDate, to)))
      .orderBy(desc(financeTransactions.txnDate), desc(financeTransactions.id)),
    db.select().from(financeTransactions).where(gte(financeTransactions.txnDate, `${yearPrefix}-01-01`)),
  ]);

  const sumBy = (rows: typeof rangeTxns, type: string, category?: string) =>
    rows
      .filter((r) => r.type === type && (!category || r.category === category))
      .reduce((acc, r) => acc + Number(r.amount), 0);

  const totalIncome = sumBy(rangeTxns, 'income');
  const totalExpense = sumBy(rangeTxns, 'expense');
  const yearlyIncome = sumBy(yearTxns, 'income');
  const yearlyExpense = sumBy(yearTxns, 'expense');

  res.json({
    from,
    to,
    summary: {
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      consultationRevenue: sumBy(rangeTxns, 'income', 'consultation'),
      pathologyRevenue: sumBy(rangeTxns, 'income', 'pathology'),
      pharmacyRevenue: sumBy(rangeTxns, 'income', 'pharmacy'),
      admissionBedRevenue: sumBy(rangeTxns, 'income', 'admission_bed'),
      salaryExpense: sumBy(rangeTxns, 'expense', 'salary'),
      equipmentExpense: sumBy(rangeTxns, 'expense', 'equipment'),
      utilitiesExpense: sumBy(rangeTxns, 'expense', 'utilities'),
      yearlyIncome,
      yearlyExpense,
      yearlyProfit: yearlyIncome - yearlyExpense,
    },
    transactions: rangeTxns,
  });
});

mdAdminRouter.post('/finance/transactions', requireAdminSession, requirePermission('finance:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const txnCode = b.txnCode ? String(b.txnCode).trim() : `TXN-${Math.floor(10000 + Math.random() * 90000)}`;
    const inserted = await db
      .insert(financeTransactions)
      .values({
        txnCode,
        type: String(b.type || 'income'),
        category: String(b.category || 'other'),
        title: String(b.title ?? '').trim(),
        amount: String(Number(b.amount || 0).toFixed(2)),
        paymentMethod: String(b.paymentMethod || 'cash'),
        status: String(b.status || 'paid'),
        patientName: b.patientName ? String(b.patientName).trim() : null,
        doctorId: b.doctorId ? Number(b.doctorId) : null,
        departmentId: b.departmentId ? Number(b.departmentId) : null,
        recordedBy: req.adminSession!.fullName,
        txnDate: String(b.txnDate || getDhakaToday()),
        notes: b.notes ? String(b.notes).trim() : null,
      })
      .returning();
    await recordAuditLog({ req, action: 'FINANCE_TXN_CREATED', module: 'finance', targetId: txnCode, details: `${inserted[0].type}: ${inserted[0].amount}` });
    res.status(201).json({ transaction: inserted[0] });
  } catch {
    res.status(400).json({ error: 'লেনদেন সংরক্ষণ করা যায়নি।' });
  }
});

mdAdminRouter.put('/finance/transactions/:id', requireAdminSession, requirePermission('finance:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  const b = req.body ?? {};
  const updated = await db
    .update(financeTransactions)
    .set({
      status: b.status ? String(b.status) : undefined,
      amount: b.amount !== undefined ? String(Number(b.amount).toFixed(2)) : undefined,
      notes: b.notes !== undefined ? String(b.notes) : undefined,
    })
    .where(eq(financeTransactions.id, id))
    .returning();
  await recordAuditLog({ req, action: 'FINANCE_TXN_UPDATED', module: 'finance', targetId: id });
  res.json({ transaction: updated[0] });
});

mdAdminRouter.delete('/finance/transactions/:id', requireAdminSession, requirePermission('finance:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  await db.delete(financeTransactions).where(eq(financeTransactions.id, id));
  await recordAuditLog({ req, action: 'FINANCE_TXN_DELETED', module: 'finance', targetId: id });
  res.json({ success: true });
});

// ============================================================
// 6. HOSPITAL OPERATIONS (Pharmacy, Lab, Inventory, Equipment)
// ============================================================

mdAdminRouter.get('/operations/all', requireAdminSession, requirePermission('operations:manage'), async (_req, res) => {
  const [medicines, tests, inventory, equipment] = await Promise.all([
    db.select().from(pharmacyMedicines).orderBy(asc(pharmacyMedicines.name)),
    db.select().from(labTests).orderBy(desc(labTests.id)),
    db.select().from(inventoryItems).orderBy(asc(inventoryItems.itemName)),
    db.select().from(medicalEquipment).orderBy(asc(medicalEquipment.assetCode)),
  ]);
  res.json({ medicines, tests, inventory, equipment });
});

mdAdminRouter.post('/operations/pharmacy', requireAdminSession, requirePermission('operations:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const inserted = await db
      .insert(pharmacyMedicines)
      .values({
        medicineCode: String(b.medicineCode || `MED-${Math.floor(100 + Math.random() * 900)}`),
        name: String(b.name ?? '').trim(),
        genericName: String(b.genericName ?? '').trim(),
        category: String(b.category ?? 'General'),
        manufacturer: String(b.manufacturer ?? '').trim(),
        stockQty: Number(b.stockQty || 0),
        reorderLevel: Number(b.reorderLevel || 20),
        unitPrice: String(Number(b.unitPrice || 0).toFixed(2)),
        expiryDate: String(b.expiryDate || '2028-01-01'),
        batchNo: String(b.batchNo || 'B-01'),
      })
      .returning();
    await recordAuditLog({ req, action: 'PHARMACY_ITEM_ADDED', module: 'operations', targetId: inserted[0].medicineCode });
    res.status(201).json({ medicine: inserted[0] });
  } catch {
    res.status(400).json({ error: 'ওষুধ যোগ করা যায়নি।' });
  }
});

mdAdminRouter.put('/operations/pharmacy/:id', requireAdminSession, requirePermission('operations:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  const b = req.body ?? {};
  const updated = await db
    .update(pharmacyMedicines)
    .set({
      stockQty: b.stockQty !== undefined ? Number(b.stockQty) : undefined,
      unitPrice: b.unitPrice !== undefined ? String(Number(b.unitPrice).toFixed(2)) : undefined,
      reorderLevel: b.reorderLevel !== undefined ? Number(b.reorderLevel) : undefined,
      updatedAt: new Date(),
    })
    .where(eq(pharmacyMedicines.id, id))
    .returning();
  await recordAuditLog({ req, action: 'PHARMACY_STOCK_UPDATED', module: 'operations', targetId: id });
  res.json({ medicine: updated[0] });
});

mdAdminRouter.post('/operations/lab', requireAdminSession, requirePermission('operations:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const testCode = `LAB-${Math.floor(100 + Math.random() * 900)}`;
    const inserted = await db
      .insert(labTests)
      .values({
        testCode,
        patientName: String(b.patientName ?? '').trim(),
        patientPhone: String(b.patientPhone ?? '').trim(),
        doctorName: String(b.doctorName ?? '').trim(),
        testName: String(b.testName ?? '').trim(),
        category: String(b.category ?? 'Pathology'),
        fee: String(Number(b.fee || 500).toFixed(2)),
        status: String(b.status ?? 'pending'),
        orderedDate: String(b.orderedDate || getDhakaToday()),
      })
      .returning();
    await recordAuditLog({ req, action: 'LAB_TEST_ORDERED', module: 'operations', targetId: testCode });
    res.status(201).json({ test: inserted[0] });
  } catch {
    res.status(400).json({ error: 'ল্যাব টেস্ট অর্ডার তৈরি হয়নি।' });
  }
});

mdAdminRouter.put('/operations/lab/:id', requireAdminSession, requirePermission('operations:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  const b = req.body ?? {};
  const status = String(b.status ?? 'pending');
  const updated = await db
    .update(labTests)
    .set({
      status,
      resultSummary: b.resultSummary !== undefined ? String(b.resultSummary) : undefined,
      completedAt: status === 'completed' ? new Date() : null,
    })
    .where(eq(labTests.id, id))
    .returning();
  await recordAuditLog({ req, action: 'LAB_TEST_UPDATED', module: 'operations', targetId: id, details: status });
  res.json({ test: updated[0] });
});

mdAdminRouter.post('/operations/inventory', requireAdminSession, requirePermission('operations:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const inserted = await db
      .insert(inventoryItems)
      .values({
        itemCode: String(b.itemCode || `INV-${Math.floor(100 + Math.random() * 900)}`),
        itemName: String(b.itemName ?? '').trim(),
        category: String(b.category ?? 'General'),
        quantity: Number(b.quantity || 0),
        minStockLevel: Number(b.minStockLevel || 10),
        unit: String(b.unit || 'pcs'),
        unitCost: String(Number(b.unitCost || 0).toFixed(2)),
        supplier: String(b.supplier ?? '').trim(),
        lastRestockedDate: getDhakaToday(),
      })
      .returning();
    await recordAuditLog({ req, action: 'INVENTORY_ADDED', module: 'operations', targetId: inserted[0].itemCode });
    res.status(201).json({ item: inserted[0] });
  } catch {
    res.status(400).json({ error: 'ইনভেন্টরি আইটেম যোগ করা যায়নি।' });
  }
});

mdAdminRouter.put('/operations/inventory/:id', requireAdminSession, requirePermission('operations:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  const b = req.body ?? {};
  const updated = await db
    .update(inventoryItems)
    .set({
      quantity: b.quantity !== undefined ? Number(b.quantity) : undefined,
      lastRestockedDate: getDhakaToday(),
      updatedAt: new Date(),
    })
    .where(eq(inventoryItems.id, id))
    .returning();
  await recordAuditLog({ req, action: 'INVENTORY_UPDATED', module: 'operations', targetId: id });
  res.json({ item: updated[0] });
});

mdAdminRouter.post('/operations/equipment', requireAdminSession, requirePermission('operations:manage'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const inserted = await db
      .insert(medicalEquipment)
      .values({
        assetCode: String(b.assetCode || `EQP-${Math.floor(10 + Math.random() * 90)}`),
        name: String(b.name ?? '').trim(),
        departmentName: String(b.departmentName ?? '').trim(),
        modelSerial: String(b.modelSerial ?? '').trim(),
        purchaseDate: String(b.purchaseDate || getDhakaToday()),
        warrantyExpiry: b.warrantyExpiry || null,
        lastMaintenanceDate: b.lastMaintenanceDate || null,
        nextMaintenanceDate: b.nextMaintenanceDate || null,
        status: String(b.status || 'operational'),
        notes: b.notes ? String(b.notes) : null,
      })
      .returning();
    await recordAuditLog({ req, action: 'EQUIPMENT_ADDED', module: 'operations', targetId: inserted[0].assetCode });
    res.status(201).json({ equipment: inserted[0] });
  } catch {
    res.status(400).json({ error: 'মেডিকেল ইকুইপমেন্ট যোগ করা যায়নি।' });
  }
});

mdAdminRouter.put('/operations/equipment/:id', requireAdminSession, requirePermission('operations:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  const b = req.body ?? {};
  const updated = await db
    .update(medicalEquipment)
    .set({
      status: b.status ? String(b.status) : undefined,
      lastMaintenanceDate: b.lastMaintenanceDate !== undefined ? b.lastMaintenanceDate : undefined,
      nextMaintenanceDate: b.nextMaintenanceDate !== undefined ? b.nextMaintenanceDate : undefined,
      notes: b.notes !== undefined ? String(b.notes) : undefined,
      updatedAt: new Date(),
    })
    .where(eq(medicalEquipment.id, id))
    .returning();
  await recordAuditLog({ req, action: 'EQUIPMENT_UPDATED', module: 'operations', targetId: id });
  res.json({ equipment: updated[0] });
});

// ============================================================
// 7. WEBSITE MANAGEMENT (Dynamic Public Site Control)
// ============================================================

mdAdminRouter.get('/website', requireAdminSession, requirePermission('website:manage'), async (_req, res) => {
  const [settingsRows, noticeRows, sliderRows, serviceRows, galleryRows, campRows, tipRows, reviewRows, msgRows] =
    await Promise.all([
      db.select().from(hospitalSettings).limit(1),
      db.select().from(notices).orderBy(desc(notices.id)),
      db.select().from(sliders).orderBy(asc(sliders.sortOrder)),
      db.select().from(services).orderBy(asc(services.sortOrder)),
      db.select().from(gallery).orderBy(desc(gallery.id)),
      db.select().from(campaigns).orderBy(desc(campaigns.id)),
      db.select().from(healthTips).orderBy(desc(healthTips.id)),
      db.select().from(patientReviews).orderBy(desc(patientReviews.id)),
      db.select().from(contactMessages).orderBy(desc(contactMessages.id)).limit(50),
    ]);
  res.json({
    settings: settingsRows[0] ?? null,
    notices: noticeRows,
    sliders: sliderRows,
    services: serviceRows,
    gallery: galleryRows,
    campaigns: campRows,
    healthTips: tipRows,
    reviews: reviewRows,
    messages: msgRows,
  });
});

mdAdminRouter.put('/website/settings', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  const b = req.body ?? {};
  const existing = await db.select().from(hospitalSettings).limit(1);
  if (existing.length === 0) {
    const inserted = await db
      .insert(hospitalSettings)
      .values({
        hospitalNameBn: String(b.hospitalNameBn ?? 'রিলায়েন্স স্পেশালাইজড হাসপাতাল'),
        hospitalNameEn: String(b.hospitalNameEn ?? 'Reliance Specialized Hospital'),
        addressBn: String(b.addressBn ?? ''),
        phone: String(b.phone ?? ''),
        whatsapp: String(b.whatsapp ?? ''),
        email: b.email ? String(b.email) : null,
        emergencyBadgeBn: String(b.emergencyBadgeBn ?? '24/7 জরুরি সেবা'),
        aboutBn: String(b.aboutBn ?? ''),
      })
      .returning();
    await recordAuditLog({ req, action: 'WEBSITE_SETTINGS_UPDATED', module: 'website' });
    res.json({ settings: inserted[0] });
    return;
  }
  const updated = await db
    .update(hospitalSettings)
    .set({
      hospitalNameBn: String(b.hospitalNameBn ?? existing[0].hospitalNameBn),
      hospitalNameEn: String(b.hospitalNameEn ?? existing[0].hospitalNameEn),
      addressBn: String(b.addressBn ?? existing[0].addressBn),
      phone: String(b.phone ?? existing[0].phone),
      whatsapp: String(b.whatsapp ?? existing[0].whatsapp),
      email: b.email !== undefined ? String(b.email) : existing[0].email,
      emergencyBadgeBn: String(b.emergencyBadgeBn ?? existing[0].emergencyBadgeBn),
      aboutBn: String(b.aboutBn ?? existing[0].aboutBn),
      updatedAt: new Date(),
    })
    .where(eq(hospitalSettings.id, existing[0].id))
    .returning();
  await recordAuditLog({ req, action: 'WEBSITE_SETTINGS_UPDATED', module: 'website' });
  res.json({ settings: updated[0] });
});

mdAdminRouter.post('/website/notices', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  const textBn = String(req.body?.noticeTextBn ?? '').trim();
  if (!textBn) {
    res.status(400).json({ error: 'Notice text required.' });
    return;
  }
  const inserted = await db.insert(notices).values({ noticeTextBn: textBn, isActive: true }).returning();
  await recordAuditLog({ req, action: 'NOTICE_CREATED', module: 'website', targetId: inserted[0].id });
  res.status(201).json({ notice: inserted[0] });
});

mdAdminRouter.delete('/website/notices/:id', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  const id = Number(req.params['id']);
  await db.delete(notices).where(eq(notices.id, id));
  await recordAuditLog({ req, action: 'NOTICE_DELETED', module: 'website', targetId: id });
  res.json({ success: true });
});

mdAdminRouter.post('/website/services', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  const b = req.body ?? {};
  const inserted = await db
    .insert(services)
    .values({
      titleBn: String(b.titleBn ?? '').trim(),
      categoryBn: String(b.categoryBn ?? '').trim(),
      descriptionBn: String(b.descriptionBn ?? '').trim(),
      iconName: String(b.iconName ?? 'HeartPulse'),
      sortOrder: Number(b.sortOrder || 0),
      isActive: true,
    })
    .returning();
  await recordAuditLog({ req, action: 'SERVICE_CREATED', module: 'website', targetId: inserted[0].id });
  res.status(201).json({ service: inserted[0] });
});

mdAdminRouter.delete('/website/services/:id', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  await db.delete(services).where(eq(services.id, Number(req.params['id'])));
  res.json({ success: true });
});

mdAdminRouter.post('/website/sliders', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  const b = req.body ?? {};
  const inserted = await db
    .insert(sliders)
    .values({
      titleBn: String(b.titleBn ?? '').trim(),
      subtitleBn: String(b.subtitleBn ?? '').trim(),
      messageBn: String(b.messageBn ?? '').trim(),
      speakerNameBn: String(b.speakerNameBn ?? '').trim(),
      speakerRoleBn: String(b.speakerRoleBn ?? '').trim(),
      imagePath: String(b.imagePath ?? '/src/assets/images/reliance-hero-managing-director.png').trim(),
      sortOrder: Number(b.sortOrder || 0),
      isActive: true,
    })
    .returning();
  await recordAuditLog({ req, action: 'BANNER_CREATED', module: 'website', targetId: inserted[0].id });
  res.status(201).json({ slider: inserted[0] });
});

mdAdminRouter.delete('/website/sliders/:id', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  await db.delete(sliders).where(eq(sliders.id, Number(req.params['id'])));
  res.json({ success: true });
});

mdAdminRouter.post('/website/gallery', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  const b = req.body ?? {};
  const inserted = await db
    .insert(gallery)
    .values({
      titleBn: String(b.titleBn ?? '').trim(),
      categoryBn: String(b.categoryBn ?? '').trim(),
      imagePath: String(b.imagePath ?? '/src/assets/images/Hospital_photo1.jpg').trim(),
      isActive: true,
    })
    .returning();
  await recordAuditLog({ req, action: 'GALLERY_ADDED', module: 'website', targetId: inserted[0].id });
  res.status(201).json({ item: inserted[0] });
});

mdAdminRouter.delete('/website/gallery/:id', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  await db.delete(gallery).where(eq(gallery.id, Number(req.params['id'])));
  res.json({ success: true });
});

mdAdminRouter.post('/website/campaigns', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  const b = req.body ?? {};
  const inserted = await db
    .insert(campaigns)
    .values({
      titleBn: String(b.titleBn ?? '').trim(),
      campaignDate: String(b.campaignDate || getDhakaToday()),
      locationBn: String(b.locationBn ?? '').trim(),
      descriptionBn: String(b.descriptionBn ?? '').trim(),
      imagePath: String(b.imagePath || '/src/assets/images/Hospital_photo1.jpg').trim(),
      isActive: true,
    })
    .returning();
  res.status(201).json({ campaign: inserted[0] });
});

mdAdminRouter.delete('/website/campaigns/:id', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  await db.delete(campaigns).where(eq(campaigns.id, Number(req.params['id'])));
  res.json({ success: true });
});

mdAdminRouter.post('/website/health-tips', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  const b = req.body ?? {};
  const inserted = await db
    .insert(healthTips)
    .values({
      titleBn: String(b.titleBn ?? '').trim(),
      summaryBn: String(b.summaryBn ?? '').trim(),
      authorBn: String(b.authorBn ?? 'মেডিকেল টিম').trim(),
      publishedDate: getDhakaToday(),
      isActive: true,
    })
    .returning();
  res.status(201).json({ tip: inserted[0] });
});

mdAdminRouter.delete('/website/health-tips/:id', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  await db.delete(healthTips).where(eq(healthTips.id, Number(req.params['id'])));
  res.json({ success: true });
});

mdAdminRouter.post('/website/reviews', requireAdminSession, requirePermission('website:manage'), async (req: AdminAuthRequest, res) => {
  const b = req.body ?? {};
  const inserted = await db
    .insert(patientReviews)
    .values({
      patientName: String(b.patientName ?? '').trim(),
      treatmentDept: String(b.treatmentDept ?? '').trim(),
      rating: Math.min(5, Math.max(1, Number(b.rating || 5))),
      reviewText: String(b.reviewText ?? '').trim(),
      isApproved: b.isApproved !== undefined ? Boolean(b.isApproved) : true,
      isFeatured: b.isFeatured !== undefined ? Boolean(b.isFeatured) : true,
    })
    .returning();
  await recordAuditLog({ req, action: 'REVIEW_ADDED', module: 'website', targetId: inserted[0].id });
  res.status(201).json({ review: inserted[0] });
});

mdAdminRouter.put('/website/reviews/:id', requireAdminSession, requirePermission('website:manage'), async (req, res) => {
  const id = Number(req.params['id']);
  const updated = await db
    .update(patientReviews)
    .set({
      isApproved: req.body?.isApproved !== undefined ? Boolean(req.body.isApproved) : undefined,
      isFeatured: req.body?.isFeatured !== undefined ? Boolean(req.body.isFeatured) : undefined,
    })
    .where(eq(patientReviews.id, id))
    .returning();
  res.json({ review: updated[0] });
});

mdAdminRouter.delete('/website/reviews/:id', requireAdminSession, requirePermission('website:manage'), async (req, res) => {
  await db.delete(patientReviews).where(eq(patientReviews.id, Number(req.params['id'])));
  res.json({ success: true });
});

mdAdminRouter.put('/website/messages/:id/read', requireAdminSession, requirePermission('website:manage'), async (req, res) => {
  await db.update(contactMessages).set({ isRead: true }).where(eq(contactMessages.id, Number(req.params['id'])));
  res.json({ success: true });
});

// ============================================================
// 8. REPORTS & ANALYTICS (10 Report Types with Date Filters)
// ============================================================

mdAdminRouter.get('/reports/:type', requireAdminSession, requirePermission('reports:export'), async (req, res) => {
  const type = String(req.params['type']);
  const today = getDhakaToday();
  const from = String(req.query['from'] || `${today.slice(0, 7)}-01`);
  const to = String(req.query['to'] || today);

  try {
    if (type === 'patients') {
      const rows = await db.select().from(patients).where(and(gte(patients.visitDate, from), lte(patients.visitDate, to))).orderBy(desc(patients.visitDate));
      res.json({
        title: 'Patient Statistics Report',
        columns: ['Code', 'Patient Name', 'Age', 'Gender', 'Phone', 'Type', 'Blood Group', 'Visit Date'],
        rows: rows.map((r) => [r.patientCode, r.fullName, r.age, r.gender, r.phone, r.patientType, r.bloodGroup || '-', r.visitDate]),
      });
      return;
    }

    if (type === 'doctors') {
      const [docs, appts, depts] = await Promise.all([
        db.select().from(doctors),
        db.select().from(appointments).where(and(gte(appointments.appointmentDate, from), lte(appointments.appointmentDate, to))),
        db.select().from(departments),
      ]);
      const deptMap = new Map(depts.map((d) => [d.id, d.nameBn]));
      res.json({
        title: 'Doctor Performance Report',
        columns: ['Doctor Name', 'Department', 'Room', 'Fee (BDT)', 'Total Appts', 'Completed', 'Est. Revenue'],
        rows: docs.map((doc) => {
          const dAppts = appts.filter((a) => a.doctorId === doc.id && a.status !== 'cancelled');
          const done = dAppts.filter((a) => a.status === 'done').length;
          return [doc.nameBn, deptMap.get(doc.departmentId) ?? '-', doc.roomNo, Number(doc.consultationFee), dAppts.length, done, done * Number(doc.consultationFee)];
        }),
      });
      return;
    }

    if (type === 'attendance') {
      const rows = await db
        .select({
          att: staffAttendance,
          empCode: staff.employeeCode,
          name: staff.fullNameBn,
          dept: staff.departmentBn,
        })
        .from(staffAttendance)
        .innerJoin(staff, eq(staffAttendance.staffId, staff.id))
        .where(and(gte(staffAttendance.attendanceDate, from), lte(staffAttendance.attendanceDate, to)))
        .orderBy(desc(staffAttendance.attendanceDate));
      res.json({
        title: 'Staff Attendance Report',
        columns: ['Date', 'Emp Code', 'Staff Name', 'Department', 'Check In', 'Check Out', 'Status', 'Early Leave'],
        rows: rows.map((r) => [r.att.attendanceDate, r.empCode, r.name, r.dept, r.att.checkInTime || '-', r.att.checkOutTime || '-', r.att.status, r.att.earlyLeave ? 'Yes' : 'No']),
      });
      return;
    }

    if (type === 'leaves') {
      const rows = await db
        .select({ leave: staffLeaves, empCode: staff.employeeCode, name: staff.fullNameBn })
        .from(staffLeaves)
        .innerJoin(staff, eq(staffLeaves.staffId, staff.id))
        .where(and(gte(staffLeaves.startDate, from), lte(staffLeaves.startDate, to)));
      res.json({
        title: 'Staff Leave Report',
        columns: ['Emp Code', 'Staff Name', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Status', 'Reviewed By'],
        rows: rows.map((r) => [r.empCode, r.name, r.leave.leaveType, r.leave.startDate, r.leave.endDate, r.leave.daysCount, r.leave.status, r.leave.reviewedBy || '-']),
      });
      return;
    }

    if (type === 'finance') {
      const rows = await db
        .select()
        .from(financeTransactions)
        .where(and(gte(financeTransactions.txnDate, from), lte(financeTransactions.txnDate, to)))
        .orderBy(desc(financeTransactions.txnDate));
      res.json({
        title: 'Financial Income & Expense Report',
        columns: ['Txn Code', 'Date', 'Type', 'Category', 'Title', 'Method', 'Status', 'Amount (BDT)'],
        rows: rows.map((r) => [r.txnCode, r.txnDate, r.type, r.category, r.title, r.paymentMethod, r.status, Number(r.amount)]),
      });
      return;
    }

    if (type === 'departments') {
      const [depts, docs, appts, txns] = await Promise.all([
        db.select().from(departments),
        db.select().from(doctors),
        db.select().from(appointments).where(and(gte(appointments.appointmentDate, from), lte(appointments.appointmentDate, to))),
        db.select().from(financeTransactions).where(and(gte(financeTransactions.txnDate, from), lte(financeTransactions.txnDate, to))),
      ]);
      res.json({
        title: 'Department Performance Report',
        columns: ['Department (BN)', 'Department (EN)', 'Doctors', 'Appointments', 'Revenue (BDT)'],
        rows: depts.map((dept) => {
          const dIds = new Set(docs.filter((d) => d.departmentId === dept.id).map((d) => d.id));
          const count = appts.filter((a) => dIds.has(a.doctorId) && a.status !== 'cancelled').length;
          const rev = txns.filter((t) => t.type === 'income' && t.departmentId === dept.id).reduce((s, t) => s + Number(t.amount), 0);
          return [dept.nameBn, dept.nameEn, dIds.size, count, rev];
        }),
      });
      return;
    }

    if (type === 'appointments') {
      const rows = await db
        .select({ appt: appointments, docName: doctors.nameBn })
        .from(appointments)
        .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
        .where(and(gte(appointments.appointmentDate, from), lte(appointments.appointmentDate, to)))
        .orderBy(desc(appointments.appointmentDate));
      res.json({
        title: 'Appointment Statistics Report',
        columns: ['Code', 'Date', 'Slot', 'Serial', 'Patient', 'Mobile', 'Doctor', 'Source', 'Status'],
        rows: rows.map((r) => [r.appt.appointmentCode, r.appt.appointmentDate, r.appt.timeSlot, r.appt.serialNumber, r.appt.patientName, r.appt.mobile, r.docName, r.appt.bookingSource, r.appt.status]),
      });
      return;
    }

    if (type === 'beds') {
      const rows = await db.select().from(wardsBeds).orderBy(asc(wardsBeds.bedCode));
      res.json({
        title: 'Bed Occupancy Report',
        columns: ['Bed Code', 'Ward Name', 'Bed Type', 'Daily Charge (BDT)', 'Status', 'Patient Name'],
        rows: rows.map((b) => [b.bedCode, b.wardName, b.bedType, Number(b.dailyCharge), b.status, b.patientName || '-']),
      });
      return;
    }

    if (type === 'pharmacy') {
      const rows = await db.select().from(pharmacyMedicines).orderBy(asc(pharmacyMedicines.name));
      res.json({
        title: 'Pharmacy Stock & Valuation Report',
        columns: ['Code', 'Medicine', 'Generic', 'Category', 'Stock Qty', 'Reorder Level', 'Unit Price', 'Expiry'],
        rows: rows.map((m) => [m.medicineCode, m.name, m.genericName, m.category, m.stockQty, m.reorderLevel, Number(m.unitPrice), m.expiryDate]),
      });
      return;
    }

    if (type === 'laboratory') {
      const rows = await db
        .select()
        .from(labTests)
        .where(and(gte(labTests.orderedDate, from), lte(labTests.orderedDate, to)))
        .orderBy(desc(labTests.orderedDate));
      res.json({
        title: 'Laboratory & Diagnostics Report',
        columns: ['Test Code', 'Ordered Date', 'Patient', 'Test Name', 'Category', 'Doctor', 'Fee (BDT)', 'Status'],
        rows: rows.map((t) => [t.testCode, t.orderedDate, t.patientName, t.testName, t.category, t.doctorName, Number(t.fee), t.status]),
      });
      return;
    }

    res.status(404).json({ error: 'Unknown report type' });
  } catch (err) {
    console.error('Report generation error:', err);
    res.status(500).json({ error: 'রিপোর্ট তৈরি করা যায়নি।' });
  }
});

// ============================================================
// 9. SYSTEM ADMINISTRATION, RBAC & BACKUP
// ============================================================

mdAdminRouter.get('/system/overview', requireAdminSession, requirePermission('system:admin'), async (_req, res) => {
  const [accounts, roles, settingsRows, logs, firebaseUsers] = await Promise.all([
    db.select().from(adminAccounts).orderBy(asc(adminAccounts.id)),
    db.select().from(rolePermissions).orderBy(asc(rolePermissions.id)),
    db.select().from(systemSettings).limit(1),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(60),
    db.select().from(users).orderBy(asc(users.id)),
  ]);
  res.json({
    accounts: accounts.map(sanitizeAccount),
    roles: roles.map((r) => ({
      ...r,
      permissions: JSON.parse(r.permissionsJson) as string[],
    })),
    systemSettings: settingsRows[0] ?? null,
    auditLogs: logs,
    portalUsers: firebaseUsers,
  });
});

mdAdminRouter.post('/system/accounts', requireAdminSession, requirePermission('system:admin'), async (req: AdminAuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const username = String(b.username ?? '').trim().toLowerCase();
    const email = String(b.email ?? '').trim().toLowerCase();
    const password = String(b.password ?? 'Relience@99');
    if (!username || !email) {
      res.status(400).json({ error: 'Username and email required.' });
      return;
    }
    const inserted = await db
      .insert(adminAccounts)
      .values({
        username,
        email,
        fullName: String(b.fullName ?? '').trim(),
        title: String(b.title ?? 'Administrator').trim(),
        photoUrl: b.photoUrl ? String(b.photoUrl).trim() : null,
        passwordHash: hashPassword(password),
        role: String(b.role ?? 'admin'),
        twoFactorEnabled: Boolean(b.twoFactorEnabled),
        twoFactorPinHash: b.twoFactorPin ? hashPassword(String(b.twoFactorPin)) : null,
        isActive: true,
      })
      .returning();
    await recordAuditLog({ req, action: 'ADMIN_ACCOUNT_CREATED', module: 'system', targetId: username, details: `Role: ${inserted[0].role}` });
    res.status(201).json({ account: sanitizeAccount(inserted[0]) });
  } catch {
    res.status(400).json({ error: 'অ্যাকাউন্ট তৈরি করা যায়নি (username/email ডুপ্লিকেট হতে পারে)।' });
  }
});

mdAdminRouter.put('/system/accounts/:id', requireAdminSession, requirePermission('system:admin'), async (req: AdminAuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const updateData: Partial<typeof adminAccounts.$inferInsert> = {
      fullName: b.fullName ? String(b.fullName).trim() : undefined,
      title: b.title ? String(b.title).trim() : undefined,
      role: b.role ? String(b.role) : undefined,
      isActive: b.isActive !== undefined ? Boolean(b.isActive) : undefined,
      twoFactorEnabled: b.twoFactorEnabled !== undefined ? Boolean(b.twoFactorEnabled) : undefined,
    };
    if (b.password && String(b.password).length >= 6) {
      updateData.passwordHash = hashPassword(String(b.password));
    }
    const updated = await db.update(adminAccounts).set(updateData).where(eq(adminAccounts.id, id)).returning();
    await recordAuditLog({ req, action: 'ADMIN_ACCOUNT_UPDATED', module: 'system', targetId: id });
    res.json({ account: sanitizeAccount(updated[0]) });
  } catch {
    res.status(400).json({ error: 'অ্যাকাউন্ট হালনাগাদ করা যায়নি।' });
  }
});

mdAdminRouter.put('/system/roles/:role', requireAdminSession, requirePermission('system:admin'), async (req: AdminAuthRequest, res) => {
  const role = String(req.params['role']);
  const perms = Array.isArray(req.body?.permissions) ? req.body.permissions.map(String) : [];
  const updated = await db
    .update(rolePermissions)
    .set({ permissionsJson: JSON.stringify(perms), updatedAt: new Date() })
    .where(eq(rolePermissions.role, role))
    .returning();
  await recordAuditLog({ req, action: 'ROLE_PERMISSIONS_UPDATED', module: 'security', targetId: role, details: perms.join(', ') });
  res.json({ role: updated[0] });
});

mdAdminRouter.put('/system/settings', requireAdminSession, requirePermission('system:admin'), async (req: AdminAuthRequest, res) => {
  const b = req.body ?? {};
  const existing = await db.select().from(systemSettings).limit(1);
  if (existing.length > 0) {
    const updated = await db
      .update(systemSettings)
      .set({
        securityRequire2FA: b.securityRequire2FA !== undefined ? Boolean(b.securityRequire2FA) : existing[0].securityRequire2FA,
        sessionTimeoutMinutes: b.sessionTimeoutMinutes ? Number(b.sessionTimeoutMinutes) : existing[0].sessionTimeoutMinutes,
        lateThresholdTime: b.lateThresholdTime ? String(b.lateThresholdTime) : existing[0].lateThresholdTime,
        earlyLeaveThresholdTime: b.earlyLeaveThresholdTime ? String(b.earlyLeaveThresholdTime) : existing[0].earlyLeaveThresholdTime,
        updatedAt: new Date(),
      })
      .where(eq(systemSettings.id, existing[0].id))
      .returning();
    await recordAuditLog({ req, action: 'SECURITY_SETTINGS_UPDATED', module: 'security' });
    res.json({ systemSettings: updated[0] });
    return;
  }
  res.json({ systemSettings: null });
});

mdAdminRouter.get('/system/backup', requireAdminSession, requirePermission('system:admin'), async (req: AdminAuthRequest, res) => {
  const [
    deptData,
    docData,
    patientData,
    bedData,
    staffData,
    txnData,
    medData,
    labData,
    invData,
    eqData,
    settingsData,
  ] = await Promise.all([
    db.select().from(departments),
    db.select().from(doctors),
    db.select().from(patients),
    db.select().from(wardsBeds),
    db.select().from(staff),
    db.select().from(financeTransactions),
    db.select().from(pharmacyMedicines),
    db.select().from(labTests),
    db.select().from(inventoryItems),
    db.select().from(medicalEquipment),
    db.select().from(hospitalSettings),
  ]);

  const sysRows = await db.select().from(systemSettings).limit(1);
  if (sysRows[0]) {
    await db.update(systemSettings).set({ backupLastAt: new Date() }).where(eq(systemSettings.id, sysRows[0].id));
  }
  await recordAuditLog({ req, action: 'DATABASE_BACKUP_EXPORTED', module: 'system' });

  res.json({
    exportedAt: new Date().toISOString(),
    hospital: 'Reliance Specialized Hospital',
    tables: {
      hospitalSettings: settingsData,
      departments: deptData,
      doctors: docData,
      patients: patientData,
      wardsBeds: bedData,
      staff: staffData.map((s) => ({ ...s, passwordHash: undefined })),
      financeTransactions: txnData,
      pharmacyMedicines: medData,
      labTests: labData,
      inventoryItems: invData,
      medicalEquipment: eqData,
    },
  });
});

mdAdminRouter.post('/system/restore-verify', requireAdminSession, requirePermission('system:admin'), async (req: AdminAuthRequest, res) => {
  const payload = req.body;
  if (!payload || !payload.tables || typeof payload.tables !== 'object') {
    res.status(400).json({ error: 'Invalid backup JSON format.' });
    return;
  }
  await recordAuditLog({ req, action: 'BACKUP_VERIFIED', module: 'system', details: `Verified backup from ${payload.exportedAt || 'unknown'}` });
  res.json({
    success: true,
    verifiedTables: Object.keys(payload.tables),
    message: 'Backup snapshot verified successfully and logged in audit trail.',
  });
});
