import express from 'express';
import { and, desc, eq, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  notifications,
  staff,
  staffAttendance,
  staffLeaves,
  staffPayroll,
  systemSettings,
} from '../db/schema.ts';
import { getDhakaToday } from '../db/queries.ts';
import {
  type AdminAuthRequest,
  recordAuditLog,
  requireStaffSession,
  signSessionToken,
  verifyPassword,
} from '../lib/admin-auth.ts';

export const staffPortalRouter = express.Router();

function getDhakaHHMM(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

staffPortalRouter.post('/login', async (req, res) => {
  try {
    const identifier = String(req.body?.identifier ?? '').trim();
    const password = String(req.body?.password ?? '');
    if (!identifier || !password) {
      res.status(400).json({ error: 'Employee Code/Email এবং পাসওয়ার্ড দিন।' });
      return;
    }

    const rows = await db
      .select()
      .from(staff)
      .where(or(eq(staff.employeeCode, identifier.toUpperCase()), eq(staff.email, identifier.toLowerCase())))
      .limit(1);

    if (rows.length === 0 || !rows[0].isActive) {
      res.status(401).json({ error: 'কর্মচারী আইডি পাওয়া যায়নি বা নিষ্ক্রিয়।' });
      return;
    }

    const member = rows[0];
    if (!member.passwordHash || !verifyPassword(password, member.passwordHash)) {
      res.status(401).json({ error: 'ভুল পাসওয়ার্ড।' });
      return;
    }

    const token = signSessionToken({
      sub: member.id,
      kind: 'staff',
      username: member.employeeCode,
      fullName: member.fullNameBn,
      title: member.designationBn,
      role: 'staff',
      photoUrl: null,
    });

    await recordAuditLog({
      actorId: member.id,
      actorName: member.fullNameBn,
      actorRole: 'staff',
      action: 'STAFF_PORTAL_LOGIN',
      module: 'staff_portal',
      targetId: member.employeeCode,
    });

    res.json({
      token,
      staff: { ...member, passwordHash: undefined },
    });
  } catch (err) {
    console.error('Staff login error:', err);
    res.status(500).json({ error: 'স্টাফ পোর্টাল লগইন ব্যর্থ হয়েছে।' });
  }
});

staffPortalRouter.get('/me', requireStaffSession, async (req: AdminAuthRequest, res) => {
  const staffId = req.adminSession!.sub;
  const today = getDhakaToday();

  const [memberRows, attHistory, leaves, payrolls] = await Promise.all([
    db.select().from(staff).where(eq(staff.id, staffId)).limit(1),
    db.select().from(staffAttendance).where(eq(staffAttendance.staffId, staffId)).orderBy(desc(staffAttendance.attendanceDate)).limit(30),
    db.select().from(staffLeaves).where(eq(staffLeaves.staffId, staffId)).orderBy(desc(staffLeaves.createdAt)),
    db.select().from(staffPayroll).where(eq(staffPayroll.staffId, staffId)).orderBy(desc(staffPayroll.salaryMonth)),
  ]);

  if (memberRows.length === 0) {
    res.status(404).json({ error: 'Staff profile not found.' });
    return;
  }

  const todayAttendance = attHistory.find((a) => a.attendanceDate === today) ?? null;
  res.json({
    today,
    staff: { ...memberRows[0], passwordHash: undefined },
    todayAttendance,
    attendanceHistory: attHistory,
    leaves,
    payrolls,
  });
});

staffPortalRouter.post('/check-in', requireStaffSession, async (req: AdminAuthRequest, res) => {
  const staffId = req.adminSession!.sub;
  const today = getDhakaToday();
  const nowHHMM = getDhakaHHMM();

  const sysRows = await db.select().from(systemSettings).limit(1);
  const lateThreshold = sysRows[0]?.lateThresholdTime || '08:15';
  const status = nowHHMM > lateThreshold ? 'late' : 'present';

  const saved = await db
    .insert(staffAttendance)
    .values({
      staffId,
      attendanceDate: today,
      checkInTime: nowHHMM,
      status,
      remarks: status === 'late' ? 'Self check-in (Late)' : 'Self check-in',
    })
    .onConflictDoUpdate({
      target: [staffAttendance.staffId, staffAttendance.attendanceDate],
      set: { checkInTime: nowHHMM, status, updatedAt: new Date() },
    })
    .returning();

  await recordAuditLog({
    req,
    action: 'STAFF_CHECK_IN',
    module: 'staff_portal',
    targetId: staffId,
    details: `${today} ${nowHHMM} (${status})`,
  });

  res.json({ attendance: saved[0] });
});

staffPortalRouter.post('/check-out', requireStaffSession, async (req: AdminAuthRequest, res) => {
  const staffId = req.adminSession!.sub;
  const today = getDhakaToday();
  const nowHHMM = getDhakaHHMM();

  const sysRows = await db.select().from(systemSettings).limit(1);
  const earlyThreshold = sysRows[0]?.earlyLeaveThresholdTime || '15:45';
  const earlyLeave = nowHHMM < earlyThreshold;

  const existing = await db
    .select()
    .from(staffAttendance)
    .where(and(eq(staffAttendance.staffId, staffId), eq(staffAttendance.attendanceDate, today)))
    .limit(1);

  if (existing.length === 0) {
    res.status(400).json({ error: 'আজকের চেক-ইন পাওয়া যায়নি। আগে চেক-ইন করুন।' });
    return;
  }

  const updated = await db
    .update(staffAttendance)
    .set({
      checkOutTime: nowHHMM,
      earlyLeave,
      remarks: earlyLeave ? `${existing[0].remarks || ''} | Early Check-out`.trim() : existing[0].remarks,
      updatedAt: new Date(),
    })
    .where(eq(staffAttendance.id, existing[0].id))
    .returning();

  await recordAuditLog({
    req,
    action: 'STAFF_CHECK_OUT',
    module: 'staff_portal',
    targetId: staffId,
    details: `${today} ${nowHHMM}${earlyLeave ? ' (Early Leave)' : ''}`,
  });

  res.json({ attendance: updated[0] });
});

staffPortalRouter.post('/leaves', requireStaffSession, async (req: AdminAuthRequest, res) => {
  try {
    const staffId = req.adminSession!.sub;
    const b = req.body ?? {};
    const startDate = String(b.startDate || getDhakaToday());
    const endDate = String(b.endDate || startDate);
    const reason = String(b.reason ?? '').trim();
    if (!reason) {
      res.status(400).json({ error: 'ছুটির কারণ লিখুন।' });
      return;
    }

    const sDt = new Date(startDate);
    const eDt = new Date(endDate);
    const daysCount = Math.max(1, Math.round((eDt.getTime() - sDt.getTime()) / 86400000) + 1);

    const inserted = await db
      .insert(staffLeaves)
      .values({
        staffId,
        leaveType: String(b.leaveType || 'casual'),
        startDate,
        endDate,
        daysCount,
        reason,
        status: 'pending',
      })
      .returning();

    await db.insert(notifications).values({
      title: 'New Staff Leave Request',
      message: `${req.adminSession!.fullName} requested ${daysCount} day(s) ${b.leaveType || 'casual'} leave (${startDate}).`,
      type: 'approval',
      module: 'hr',
    });

    await recordAuditLog({
      req,
      action: 'STAFF_LEAVE_APPLIED',
      module: 'staff_portal',
      targetId: inserted[0].id,
    });

    res.status(201).json({ leave: inserted[0] });
  } catch {
    res.status(400).json({ error: 'ছুটির আবেদন জমা দেওয়া যায়নি।' });
  }
});
