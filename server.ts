import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, asc, desc, eq, gte, lte, ne } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  appointments,
  campaigns,
  contactMessages,
  departments,
  doctorSchedules,
  doctors,
  gallery,
  healthTips,
  hospitalSettings,
  notices,
  services,
  sliders,
  staff,
  staffAttendance,
  users,
} from './src/db/schema.ts';
import {
  createAppointmentTransactional,
  getAvailableDatesForDoctor,
  getChairmanOverview,
  getChairmanReports,
  getDhakaToday,
  getLiveQueueStatus,
  getOrSyncUser,
  getPublicHomeData,
  getReceptionAppointments,
  getTimeSlotsForDoctorDate,
  type UserRole,
} from './src/db/queries.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { sortDoctorsByPhoto } from './src/utils/doctor-directory.ts';
import { ensureEnterpriseSeeded } from './src/db/seed-md.ts';
import { mdAdminRouter } from './src/routes/md-admin.ts';
import { staffPortalRouter } from './src/routes/staff-portal.ts';
import { doctorPortalRouter } from './src/routes/doctor-portal.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use('/api/md', mdAdminRouter);
app.use('/api/staff-portal', staffPortalRouter);
app.use('/api/doctor-portal', doctorPortalRouter);

// Attach synced DB user on protected routes
async function loadCurrentUser(req: AuthRequest, res: express.Response) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
  const dbUser = await getOrSyncUser(uid, email, name);
  if (!dbUser.isActive) {
    res.status(403).json({ error: 'আপনার অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।' });
    return null;
  }
  return dbUser;
}

function hasRole(userRole: string, allowed: UserRole[]): boolean {
  return allowed.includes(userRole as UserRole);
}

// ============================================================
// PUBLIC ROUTES (No Login Required)
// ============================================================

app.get('/api/public/home', async (_req, res) => {
  const requiredDatabaseConfig = ['SQL_HOST', 'SQL_USER', 'SQL_PASSWORD', 'SQL_DB_NAME'];
  const missingDatabaseConfig = requiredDatabaseConfig.filter((key) => !process.env[key]);
  if (missingDatabaseConfig.length > 0) {
    console.error(`Public home data unavailable; missing database configuration: ${missingDatabaseConfig.join(', ')}`);
    res.status(503).json({
      error: `ডাটাবেস সংযোগ কনফিগার করা নেই। ${missingDatabaseConfig.join(', ')} সেট করুন।`,
    });
    return;
  }

  try {
    const data = await getPublicHomeData();
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'ডাটা লোড করা যায়নি';
    res.status(500).json({ error: message });
  }
});

app.get('/api/public/doctor-dates', async (req, res) => {
  try {
    const doctorId = Number(req.query['doctorId']);
    if (!Number.isInteger(doctorId) || doctorId <= 0) {
      res.status(400).json({ error: 'সঠিক ডাক্তার নির্বাচন করুন।' });
      return;
    }
    const dates = await getAvailableDatesForDoctor(doctorId);
    res.json({ dates });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'তারিখ লোড করা যায়নি';
    res.status(500).json({ error: message });
  }
});

app.get('/api/public/time-slots', async (req, res) => {
  try {
    const doctorId = Number(req.query['doctorId']);
    const dateStr = String(req.query['date'] ?? '');
    if (!Number.isInteger(doctorId) || doctorId <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      res.status(400).json({ error: 'ডাক্তার ও তারিখ সঠিকভাবে নির্বাচন করুন।' });
      return;
    }
    const slots = await getTimeSlotsForDoctorDate(doctorId, dateStr);
    res.json({ slots });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'সময় স্লট লোড করা যায়নি';
    res.status(500).json({ error: message });
  }
});

app.post('/api/public/appointments', async (req, res) => {
  try {
    const body = req.body ?? {};
    const doctorId = Number(body.doctorId);
    const appointmentDate = String(body.appointmentDate ?? '');
    const timeSlot = String(body.timeSlot ?? '');
    const patientName = String(body.patientName ?? '').trim();
    const age = Number(body.age);
    const sex = String(body.sex ?? '');
    const district = String(body.district ?? '').trim();
    const upazila = String(body.upazila ?? '').trim();
    const unionName = String(body.unionName ?? '').trim();
    const village = String(body.village ?? '').trim();
    const mobile = String(body.mobile ?? '').trim();
    const referredBy = body.referredBy ? String(body.referredBy).trim() : undefined;

    if (
      !Number.isInteger(doctorId) ||
      doctorId <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate) ||
      !/^\d{2}:\d{2}$/.test(timeSlot) ||
      patientName.length < 2 ||
      !Number.isInteger(age) ||
      age < 0 ||
      age > 125 ||
      !['পুরুষ', 'মহিলা', 'অন্যান্য'].includes(sex) ||
      !district ||
      !upazila ||
      !unionName ||
      !village ||
      !/^01[3-9]\d{8}$/.test(mobile)
    ) {
      res.status(400).json({
        error: 'অনুগ্রহ করে সকল আবশ্যিক তথ্য ও ১১ ডিজিটের সঠিক মোবাইল নম্বর (01XXXXXXXXX) প্রদান করুন।',
      });
      return;
    }

    const result = await createAppointmentTransactional({
      doctorId,
      appointmentDate,
      timeSlot,
      patientName,
      age,
      sex: sex as 'পুরুষ' | 'মহিলা' | 'অন্যান্য',
      district,
      upazila,
      unionName,
      village,
      mobile,
      referredBy,
      bookingSource: 'online',
    });

    res.status(201).json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'অ্যাপয়েন্টমেন্ট সম্পন্ন হয়নি';
    const status = message.includes('ইতিমধ্যে বুক') ? 409 : 400;
    res.status(status).json({ error: message });
  }
});

// Privacy-safe TV Queue endpoint: ZERO phone numbers, addresses, or patient names
app.get('/api/public/queue', async (_req, res) => {
  try {
    const queue = await getLiveQueueStatus();
    res.json(queue);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'লাইভ কিউ লোড হয়নি';
    res.status(500).json({ error: message });
  }
});

app.post('/api/public/contact', async (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const mobile = String(req.body?.mobile ?? '').trim();
    const subject = String(req.body?.subject ?? '').trim();
    const message = String(req.body?.message ?? '').trim();

    if (name.length < 2 || mobile.length < 11 || subject.length < 2 || message.length < 5) {
      res.status(400).json({ error: 'অনুগ্রহ করে নাম, মোবাইল, বিষয় এবং বার্তা সঠিকভাবে লিখুন।' });
      return;
    }

    const inserted = await db
      .insert(contactMessages)
      .values({ name, mobile, subject, message })
      .returning();

    res.status(201).json({ message: 'আপনার বার্তা সফলভাবে পাঠানো হয়েছে।', item: inserted[0] });
  } catch (error) {
    console.error('Contact submit error:', error);
    res.status(500).json({ error: 'বার্তা পাঠানো যায়নি।' });
  }
});

// ============================================================
// AUTHENTICATED USER SYNC
// ============================================================

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser) return;
    res.json({ user: dbUser });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'প্রোফাইল লোড হয়নি';
    res.status(500).json({ error: message });
  }
});

// ============================================================
// CHAIRMAN PORTAL ROUTES
// ============================================================

app.get('/api/chairman/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser) return;
    if (!hasRole(dbUser.role, ['chairman'])) {
      res.status(403).json({ error: 'শুধুমাত্র চেয়ারম্যান এই ড্যাশবোর্ড দেখতে পারবেন।' });
      return;
    }
    const overview = await getChairmanOverview();
    res.json(overview);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'ওভারভিউ লোড হয়নি';
    res.status(500).json({ error: message });
  }
});

app.get('/api/chairman/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser) return;
    if (!hasRole(dbUser.role, ['chairman'])) {
      res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const today = getDhakaToday();
    const fromDate = String(req.query['from'] || today);
    const toDate = String(req.query['to'] || today);
    const doctorId = req.query['doctorId'] ? Number(req.query['doctorId']) : undefined;
    const reports = await getChairmanReports(fromDate, toDate, doctorId);
    res.json(reports);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'রিপোর্ট লোড হয়নি';
    res.status(500).json({ error: message });
  }
});

app.get('/api/chairman/management', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser) return;
    if (!hasRole(dbUser.role, ['chairman'])) {
      res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const [
      allUsers,
      allDoctors,
      allSchedules,
      allDepts,
      allNotices,
      allSliders,
      allTips,
      allMessages,
    ] = await Promise.all([
      db.select().from(users).orderBy(asc(users.id)),
      db.select().from(doctors).orderBy(asc(doctors.id)),
      db.select().from(doctorSchedules).orderBy(asc(doctorSchedules.doctorId), asc(doctorSchedules.dayOfWeek)),
      db.select().from(departments).orderBy(asc(departments.sortOrder)),
      db.select().from(notices).orderBy(desc(notices.id)),
      db.select().from(sliders).orderBy(asc(sliders.sortOrder)),
      db.select().from(healthTips).orderBy(desc(healthTips.id)),
      db.select().from(contactMessages).orderBy(desc(contactMessages.id)).limit(50),
    ]);
    const orderedDoctors = sortDoctorsByPhoto(allDoctors);
    res.json({
      users: allUsers,
      doctors: orderedDoctors,
      schedules: allSchedules,
      departments: allDepts,
      notices: allNotices,
      sliders: allSliders,
      healthTips: allTips,
      messages: allMessages,
    });
  } catch (error) {
    console.error('Chairman management load failed:', error);
    res.status(500).json({ error: 'ম্যানেজমেন্ট ডাটা লোড হয়নি।' });
  }
});

app.post('/api/chairman/doctors', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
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
        photo: String(b.photo || '/src/assets/images/doctor_male_medicine_1797394861969.jpg'),
        bioBn: b.bioBn ? String(b.bioBn).trim() : null,
        isFeatured: Boolean(b.isFeatured ?? true),
        isActive: true,
      })
      .returning();
    res.status(201).json({ doctor: inserted[0] });
  } catch (error) {
    console.error('Create doctor failed:', error);
    res.status(400).json({ error: 'ডাক্তার যোগ করা যায়নি।' });
  }
});

app.put('/api/chairman/doctors/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const updated = await db
      .update(doctors)
      .set({
        departmentId: Number(b.departmentId),
        nameBn: String(b.nameBn ?? '').trim(),
        qualificationBn: String(b.qualificationBn ?? '').trim(),
        designationBn: String(b.designationBn ?? '').trim(),
        specialtyBn: String(b.specialtyBn ?? '').trim(),
        roomNo: String(b.roomNo ?? 'রুম-১০১').trim(),
        consultationFee: String(Number(b.consultationFee || 500).toFixed(2)),
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      })
      .where(eq(doctors.id, id))
      .returning();
    res.json({ doctor: updated[0] });
  } catch (error) {
    console.error('Update doctor failed:', error);
    res.status(400).json({ error: 'ডাক্তার তথ্য হালনাগাদ করা যায়নি।' });
  }
});

app.post('/api/chairman/schedules', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const b = req.body ?? {};
    const doctorId = Number(b.doctorId);
    const dayOfWeek = Number(b.dayOfWeek);
    const startTime = String(b.startTime ?? '');
    const endTime = String(b.endTime ?? '');
    const slotMinutes = Number(b.slotMinutes || 15);
    const maxPatients = Number(b.maxPatients || 20);

    const inserted = await db
      .insert(doctorSchedules)
      .values({ doctorId, dayOfWeek, startTime, endTime, slotMinutes, maxPatients, isActive: true })
      .onConflictDoUpdate({
        target: [doctorSchedules.doctorId, doctorSchedules.dayOfWeek, doctorSchedules.startTime],
        set: { endTime, slotMinutes, maxPatients, isActive: true },
      })
      .returning();
    res.status(201).json({ schedule: inserted[0] });
  } catch (error) {
    console.error('Create schedule failed:', error);
    res.status(400).json({ error: 'সময়সূচী সংরক্ষণ করা যায়নি।' });
  }
});

app.delete('/api/chairman/schedules/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const id = Number(req.params['id']);
    await db.delete(doctorSchedules).where(eq(doctorSchedules.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error('Delete schedule failed:', error);
    res.status(400).json({ error: 'সময়সূচী মুছে ফেলা যায়নি।' });
  }
});

app.post('/api/chairman/users', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const fullName = String(req.body?.fullName ?? '').trim();
    const role = String(req.body?.role ?? 'reception') as UserRole;
    const doctorId = req.body?.doctorId ? Number(req.body.doctorId) : null;

    if (!email || !fullName || !['chairman', 'doctor', 'attendance', 'reception'].includes(role)) {
      res.status(400).json({ error: 'সঠিক নাম, ইমেইল ও পদবি নির্বাচন করুন।' });
      return;
    }

    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({ fullName, role, doctorId: role === 'doctor' ? doctorId : null, isActive: true })
        .where(eq(users.id, existing[0].id))
        .returning();
      res.json({ user: updated[0] });
      return;
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: `pending:${email}`,
        email,
        fullName,
        role,
        doctorId: role === 'doctor' ? doctorId : null,
        isActive: true,
      })
      .returning();
    res.status(201).json({ user: inserted[0] });
  } catch (error) {
    console.error('Save user failed:', error);
    res.status(400).json({ error: 'ব্যবহারকারী সংরক্ষণ করা যায়নি।' });
  }
});

app.put('/api/chairman/users/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const id = Number(req.params['id']);
    const role = String(req.body?.role ?? '') as UserRole;
    const doctorId = req.body?.doctorId ? Number(req.body.doctorId) : null;
    const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true;

    const updated = await db
      .update(users)
      .set({ role, doctorId: role === 'doctor' ? doctorId : null, isActive })
      .where(eq(users.id, id))
      .returning();
    res.json({ user: updated[0] });
  } catch (error) {
    console.error('Update user failed:', error);
    res.status(400).json({ error: 'ব্যবহারকারী হালনাগাদ করা যায়নি।' });
  }
});

app.post('/api/chairman/notices', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const textBn = String(req.body?.noticeTextBn ?? '').trim();
    if (!textBn) {
      res.status(400).json({ error: 'নোটিশ লিখুন।' });
      return;
    }
    const inserted = await db.insert(notices).values({ noticeTextBn: textBn, isActive: true }).returning();
    res.status(201).json({ notice: inserted[0] });
  } catch (error) {
    console.error('Create notice failed:', error);
    res.status(400).json({ error: 'নোটিশ যোগ করা যায়নি।' });
  }
});

app.delete('/api/chairman/notices/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    await db.delete(notices).where(eq(notices.id, Number(req.params['id'])));
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: 'নোটিশ মুছা যায়নি।' });
  }
});

app.post('/api/chairman/health-tips', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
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
  } catch (error) {
    res.status(400).json({ error: 'স্বাস্থ্য পরামর্শ যোগ করা যায়নি।' });
  }
});

app.post('/api/chairman/sliders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const b = req.body ?? {};
    const titleBn = String(b.titleBn ?? '').trim();
    const subtitleBn = String(b.subtitleBn ?? 'পরিচালকের বার্তা').trim();
    const messageBn = String(b.messageBn ?? '').trim();
    const speakerNameBn = String(b.speakerNameBn ?? '').trim();
    const speakerRoleBn = String(b.speakerRoleBn ?? 'পরিচালক, রিলায়েন্স স্পেশালাইজড হাসপাতাল').trim();
    const imagePath = String(b.imagePath || '/src/assets/images/chairman_executive_portrait_1797394861429.jpg').trim();
    const sortOrder = Number(b.sortOrder || 0);

    if (!speakerNameBn || !messageBn) {
      res.status(400).json({ error: 'বক্তার নাম ও বাণী/বার্তা আবশ্যিক।' });
      return;
    }

    const inserted = await db
      .insert(sliders)
      .values({
        titleBn: titleBn || subtitleBn,
        subtitleBn,
        messageBn,
        speakerNameBn,
        speakerRoleBn,
        imagePath,
        sortOrder,
        isActive: true,
      })
      .returning();
    res.status(201).json({ slider: inserted[0] });
  } catch (error) {
    console.error('Create slider failed:', error);
    res.status(400).json({ error: 'স্লাইড সংরক্ষণ করা যায়নি।' });
  }
});

app.put('/api/chairman/sliders/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const updated = await db
      .update(sliders)
      .set({
        titleBn: String(b.titleBn ?? '').trim(),
        subtitleBn: String(b.subtitleBn ?? '').trim(),
        messageBn: String(b.messageBn ?? '').trim(),
        speakerNameBn: String(b.speakerNameBn ?? '').trim(),
        speakerRoleBn: String(b.speakerRoleBn ?? '').trim(),
        imagePath: String(b.imagePath ?? '').trim(),
        sortOrder: Number(b.sortOrder || 0),
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      })
      .where(eq(sliders.id, id))
      .returning();
    res.json({ slider: updated[0] });
  } catch (error) {
    console.error('Update slider failed:', error);
    res.status(400).json({ error: 'স্লাইড হালনাগাদ করা যায়নি।' });
  }
});

app.delete('/api/chairman/sliders/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    await db.delete(sliders).where(eq(sliders.id, Number(req.params['id'])));
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: 'স্লাইড মুছা যায়নি।' });
  }
});

// ============================================================
// DOCTOR PORTAL ROUTES
// ============================================================

app.get('/api/doctor/queue', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'doctor'])) {
      if (dbUser) res.status(403).json({ error: 'ডাক্তার পোর্টালের অনুমতি নেই।' });
      return;
    }

    const dateStr = String(req.query['date'] || getDhakaToday());
    const targetDoctorId =
      dbUser.role === 'doctor'
        ? dbUser.doctorId
        : req.query['doctorId']
          ? Number(req.query['doctorId'])
          : null;

    const allDoctors = sortDoctorsByPhoto(
      await db.select().from(doctors).where(eq(doctors.isActive, true)).orderBy(asc(doctors.id)),
    );
    const effectiveDoctorId = targetDoctorId ?? allDoctors[0]?.id ?? null;

    if (!effectiveDoctorId) {
      res.json({ date: dateStr, doctor: null, doctors: allDoctors, appointments: [] });
      return;
    }

    const doc = allDoctors.find((d) => d.id === effectiveDoctorId) ?? null;
    const rows = await db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.doctorId, effectiveDoctorId),
          eq(appointments.appointmentDate, dateStr),
          ne(appointments.status, 'cancelled'),
        ),
      )
      .orderBy(asc(appointments.serialNumber));

    res.json({
      date: dateStr,
      doctor: doc,
      doctors: dbUser.role === 'chairman' ? allDoctors : doc ? [doc] : [],
      appointments: rows,
    });
  } catch (error) {
    console.error('Doctor queue fetch failed:', error);
    res.status(500).json({ error: 'রোগীর তালিকা লোড হয়নি।' });
  }
});

app.post('/api/doctor/call-next', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'doctor'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const dateStr = String(req.body?.date || getDhakaToday());
    const doctorId = dbUser.role === 'doctor' ? dbUser.doctorId : Number(req.body?.doctorId);
    if (!doctorId) {
      res.status(400).json({ error: 'ডাক্তার নির্ধারিত নয়।' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      // Mark currently called patient as done
      await tx
        .update(appointments)
        .set({ status: 'done', completedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(appointments.doctorId, doctorId),
            eq(appointments.appointmentDate, dateStr),
            eq(appointments.status, 'called'),
          ),
        );

      // Find next waiting serial
      const nextRows = await tx
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.doctorId, doctorId),
            eq(appointments.appointmentDate, dateStr),
            eq(appointments.status, 'waiting'),
          ),
        )
        .orderBy(asc(appointments.serialNumber))
        .limit(1);

      if (nextRows.length === 0) {
        return null;
      }

      const called = await tx
        .update(appointments)
        .set({ status: 'called', calledAt: new Date(), updatedAt: new Date() })
        .where(eq(appointments.id, nextRows[0].id))
        .returning();

      return called[0];
    });

    res.json({ called: result });
  } catch (error) {
    console.error('Call next serial failed:', error);
    res.status(500).json({ error: 'পরবর্তী সিরিয়াল ডাকা যায়নি।' });
  }
});

app.post('/api/doctor/appointments/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'doctor'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const id = Number(req.params['id']);
    const status = String(req.body?.status ?? '');
    if (!['waiting', 'called', 'done', 'absent'].includes(status)) {
      res.status(400).json({ error: 'অবৈধ স্ট্যাটাস।' });
      return;
    }

    const existing = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।' });
      return;
    }
    if (dbUser.role === 'doctor' && dbUser.doctorId !== existing[0].doctorId) {
      res.status(403).json({ error: 'অন্য ডাক্তারের রোগীর তথ্য পরিবর্তন করা যাবে না।' });
      return;
    }

    const updated = await db
      .update(appointments)
      .set({
        status,
        calledAt: status === 'called' ? new Date() : existing[0].calledAt,
        completedAt: status === 'done' ? new Date() : existing[0].completedAt,
        updatedAt: new Date(),
      })
      .where(eq(appointments.id, id))
      .returning();

    res.json({ appointment: updated[0] });
  } catch (error) {
    console.error('Update appointment status failed:', error);
    res.status(500).json({ error: 'স্ট্যাটাস পরিবর্তন করা যায়নি।' });
  }
});

// ============================================================
// ATTENDANCE PORTAL ROUTES
// ============================================================

app.get('/api/attendance/daily', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'attendance'])) {
      if (dbUser) res.status(403).json({ error: 'উপস্থিতি পোর্টালের অনুমতি নেই।' });
      return;
    }
    const dateStr = String(req.query['date'] || getDhakaToday());
    const [staffRows, attRows] = await Promise.all([
      db.select().from(staff).where(eq(staff.isActive, true)).orderBy(asc(staff.employeeCode)),
      db.select().from(staffAttendance).where(eq(staffAttendance.attendanceDate, dateStr)),
    ]);

    const attMap = new Map(attRows.map((a) => [a.staffId, a]));
    const rows = staffRows.map((s) => ({
      ...s,
      attendance: attMap.get(s.id) ?? null,
    }));

    res.json({ date: dateStr, staff: rows });
  } catch (error) {
    console.error('Daily attendance fetch failed:', error);
    res.status(500).json({ error: 'হাজিরা তথ্য লোড হয়নি।' });
  }
});

app.post('/api/attendance/mark', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'attendance'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const staffId = Number(req.body?.staffId);
    const attendanceDate = String(req.body?.attendanceDate || getDhakaToday());
    const checkInTime = req.body?.checkInTime ? String(req.body.checkInTime) : null;
    const checkOutTime = req.body?.checkOutTime ? String(req.body.checkOutTime) : null;
    const status = String(req.body?.status || 'present');
    const remarks = req.body?.remarks ? String(req.body.remarks).trim() : null;

    if (!staffId || !['present', 'late', 'absent', 'leave'].includes(status)) {
      res.status(400).json({ error: 'সঠিক কর্মচারী ও স্ট্যাটাস নির্বাচন করুন।' });
      return;
    }

    const saved = await db
      .insert(staffAttendance)
      .values({
        staffId,
        attendanceDate,
        checkInTime,
        checkOutTime,
        status,
        remarks,
        recordedBy: dbUser.id,
      })
      .onConflictDoUpdate({
        target: [staffAttendance.staffId, staffAttendance.attendanceDate],
        set: {
          checkInTime,
          checkOutTime,
          status,
          remarks,
          recordedBy: dbUser.id,
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({ record: saved[0] });
  } catch (error) {
    console.error('Mark attendance failed:', error);
    res.status(500).json({ error: 'হাজিরা সংরক্ষণ করা যায়নি।' });
  }
});

app.post('/api/attendance/staff', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'attendance'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const b = req.body ?? {};
    const inserted = await db
      .insert(staff)
      .values({
        employeeCode: String(b.employeeCode ?? '').trim(),
        fullNameBn: String(b.fullNameBn ?? '').trim(),
        designationBn: String(b.designationBn ?? '').trim(),
        departmentBn: String(b.departmentBn ?? '').trim(),
        mobile: String(b.mobile ?? '').trim(),
        shiftName: String(b.shiftName ?? 'সকাল (০৮:০০ - ১৬:০০)').trim(),
        isActive: true,
      })
      .returning();
    res.status(201).json({ staff: inserted[0] });
  } catch (error) {
    console.error('Add staff failed:', error);
    res.status(400).json({ error: 'কর্মচারী যোগ করা যায়নি (কোড ডুপ্লিকেট হতে পারে)।' });
  }
});

app.get('/api/attendance/report', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'attendance'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const today = getDhakaToday();
    const fromDate = String(req.query['from'] || today);
    const toDate = String(req.query['to'] || today);
    const rows = await db
      .select({
        attendance: staffAttendance,
        fullNameBn: staff.fullNameBn,
        employeeCode: staff.employeeCode,
        designationBn: staff.designationBn,
        departmentBn: staff.departmentBn,
      })
      .from(staffAttendance)
      .innerJoin(staff, eq(staffAttendance.staffId, staff.id))
      .where(and(gte(staffAttendance.attendanceDate, fromDate), lte(staffAttendance.attendanceDate, toDate)))
      .orderBy(desc(staffAttendance.attendanceDate), asc(staff.employeeCode));

    res.json({
      records: rows.map((r) => ({
        ...r.attendance,
        fullNameBn: r.fullNameBn,
        employeeCode: r.employeeCode,
        designationBn: r.designationBn,
        departmentBn: r.departmentBn,
      })),
    });
  } catch (error) {
    console.error('Attendance report failed:', error);
    res.status(500).json({ error: 'হাজিরা রিপোর্ট লোড হয়নি।' });
  }
});

// ============================================================
// RECEPTION PORTAL ROUTES
// ============================================================

app.get('/api/reception/appointments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'reception'])) {
      if (dbUser) res.status(403).json({ error: 'রিসেপশন পোর্টালের অনুমতি নেই।' });
      return;
    }
    const dateStr = String(req.query['date'] || getDhakaToday());
    const doctorId = req.query['doctorId'] ? Number(req.query['doctorId']) : undefined;
    const search = req.query['q'] ? String(req.query['q']) : undefined;
    const rows = await getReceptionAppointments(dateStr, doctorId, search);
    res.json({ date: dateStr, appointments: rows });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'তালিকা লোড হয়নি';
    res.status(500).json({ error: message });
  }
});

app.post('/api/reception/appointments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'reception'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const body = req.body ?? {};
    const result = await createAppointmentTransactional({
      doctorId: Number(body.doctorId),
      appointmentDate: String(body.appointmentDate),
      timeSlot: String(body.timeSlot),
      patientName: String(body.patientName ?? '').trim(),
      age: Number(body.age),
      sex: String(body.sex ?? 'পুরুষ') as 'পুরুষ' | 'মহিলা' | 'অন্যান্য',
      district: String(body.district ?? '').trim(),
      upazila: String(body.upazila ?? '').trim(),
      unionName: String(body.unionName ?? '').trim(),
      village: String(body.village ?? '').trim(),
      mobile: String(body.mobile ?? '').trim(),
      referredBy: body.referredBy ? String(body.referredBy).trim() : undefined,
      bookingSource: 'reception',
      createdByUserId: dbUser.id,
    });
    res.status(201).json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'অ্যাপয়েন্টমেন্ট যোগ করা যায়নি';
    const status = message.includes('ইতিমধ্যে বুক') ? 409 : 400;
    res.status(status).json({ error: message });
  }
});

app.put('/api/reception/appointments/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = await loadCurrentUser(req, res);
    if (!dbUser || !hasRole(dbUser.role, ['chairman', 'reception'])) {
      if (dbUser) res.status(403).json({ error: 'অনুমতি নেই।' });
      return;
    }
    const id = Number(req.params['id']);
    const existing = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।' });
      return;
    }

    const b = req.body ?? {};
    const nextStatus = b.status ? String(b.status) : existing[0].status;
    const isCancelled = nextStatus === 'cancelled';

    const updated = await db
      .update(appointments)
      .set({
        patientName: b.patientName ? String(b.patientName).trim() : existing[0].patientName,
        age: b.age !== undefined ? Number(b.age) : existing[0].age,
        sex: b.sex ? String(b.sex) : existing[0].sex,
        district: b.district ? String(b.district).trim() : existing[0].district,
        upazila: b.upazila ? String(b.upazila).trim() : existing[0].upazila,
        unionName: b.unionName ? String(b.unionName).trim() : existing[0].unionName,
        village: b.village ? String(b.village).trim() : existing[0].village,
        mobile: b.mobile ? String(b.mobile).trim() : existing[0].mobile,
        referredBy: b.referredBy !== undefined ? String(b.referredBy).trim() || null : existing[0].referredBy,
        status: nextStatus,
        activeSlotKey: isCancelled ? null : existing[0].activeSlotKey,
        updatedAt: new Date(),
      })
      .where(eq(appointments.id, id))
      .returning();

    res.json({ appointment: updated[0] });
  } catch (error) {
    console.error('Reception update appointment failed:', error);
    res.status(400).json({ error: 'অ্যাপয়েন্টমেন্ট হালনাগাদ করা যায়নি।' });
  }
});

// ============================================================
// VITE / STATIC SERVING
// ============================================================

async function startServer() {
  await ensureEnterpriseSeeded();
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env['PORT'] || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Reliance Specialized Hospital server running on port ${PORT}`);
  });
}

startServer();
