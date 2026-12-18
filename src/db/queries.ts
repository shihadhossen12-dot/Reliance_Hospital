import { and, asc, desc, eq, gte, like, lte, ne, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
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
  patientReviews,
  services,
  sliders,
  staff,
  staffAttendance,
  users,
} from './schema.ts';
import { resolveDoctorPhoto, sortDoctorsByPhoto } from '../utils/doctor-directory.ts';

export type UserRole = 'chairman' | 'doctor' | 'attendance' | 'reception';

export function getDhakaToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function generateTimeSlots(
  startTime: string,
  endTime: string,
  slotMinutes: number,
  maxPatients: number,
): string[] {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  const step = Math.max(5, slotMinutes || 15);
  const slots: string[] = [];
  for (let m = startTotal; m + step <= endTotal && slots.length < maxPatients; m += step) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

export async function getPublicHomeData() {
  try {
    const [
      settingsRows,
      noticeRows,
      sliderRows,
      departmentRows,
      doctorRows,
      scheduleRows,
      serviceRows,
      campaignRows,
      tipRows,
      galleryRows,
      reviewRows,
    ] = await Promise.all([
      db.select().from(hospitalSettings).limit(1),
      db.select().from(notices).where(eq(notices.isActive, true)).orderBy(desc(notices.id)),
      db.select().from(sliders).where(eq(sliders.isActive, true)).orderBy(asc(sliders.sortOrder)),
      db.select().from(departments).where(eq(departments.isActive, true)).orderBy(asc(departments.sortOrder)),
      db.select().from(doctors).where(eq(doctors.isActive, true)).orderBy(asc(doctors.id)),
      db.select().from(doctorSchedules).where(eq(doctorSchedules.isActive, true)).orderBy(asc(doctorSchedules.dayOfWeek)),
      db.select().from(services).where(eq(services.isActive, true)).orderBy(asc(services.sortOrder)),
      db.select().from(campaigns).where(eq(campaigns.isActive, true)).orderBy(desc(campaigns.campaignDate)),
      db.select().from(healthTips).where(eq(healthTips.isActive, true)).orderBy(desc(healthTips.publishedDate)),
      db.select().from(gallery).where(eq(gallery.isActive, true)).orderBy(desc(gallery.id)),
      db.select().from(patientReviews).where(eq(patientReviews.isApproved, true)).orderBy(desc(patientReviews.id)),
    ]);

    const deptMap = new Map(departmentRows.map((d) => [d.id, d.nameBn]));
    const scheduleByDoc = new Map<number, typeof scheduleRows>();
    for (const s of scheduleRows) {
      const list = scheduleByDoc.get(s.doctorId) ?? [];
      list.push(s);
      scheduleByDoc.set(s.doctorId, list);
    }

    const enrichedDoctors = sortDoctorsByPhoto(
      doctorRows.map((doc) => ({
        ...doc,
        photo: resolveDoctorPhoto(doc),
        departmentNameBn: deptMap.get(doc.departmentId) ?? '',
        schedules: scheduleByDoc.get(doc.id) ?? [],
      })),
    );

    return {
      settings: settingsRows[0] ?? null,
      notices: noticeRows,
      sliders: sliderRows,
      departments: departmentRows,
      doctors: enrichedDoctors,
      services: serviceRows,
      campaigns: campaignRows,
      healthTips: tipRows,
      gallery: galleryRows,
      reviews: reviewRows,
    };
  } catch (error) {
    console.error('Failed to fetch public home data:', error);
    throw new Error('ডাটা লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।', { cause: error });
  }
}

export async function getAvailableDatesForDoctor(doctorId: number) {
  try {
    const schedules = await db
      .select()
      .from(doctorSchedules)
      .where(and(eq(doctorSchedules.doctorId, doctorId), eq(doctorSchedules.isActive, true)));

    const activeDays = new Set(schedules.map((s) => s.dayOfWeek));
    const todayStr = getDhakaToday();
    const [y, m, d] = todayStr.split('-').map(Number);
    const baseUtc = Date.UTC(y, m - 1, d);
    const results: Array<{ date: string; dayOfWeek: number; startTime: string; endTime: string }> = [];

    for (let offset = 0; offset < 14; offset++) {
      const dt = new Date(baseUtc + offset * 86400000);
      const dayOfWeek = dt.getUTCDay();
      if (activeDays.has(dayOfWeek)) {
        const sched = schedules.find((s) => s.dayOfWeek === dayOfWeek)!;
        const isoDate = dt.toISOString().slice(0, 10);
        results.push({
          date: isoDate,
          dayOfWeek,
          startTime: sched.startTime,
          endTime: sched.endTime,
        });
      }
    }
    return results;
  } catch (error) {
    console.error('Failed to fetch doctor dates:', error);
    throw new Error('তারিখ লোড করা যায়নি।', { cause: error });
  }
}

export async function getTimeSlotsForDoctorDate(doctorId: number, dateStr: string) {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

    const schedRows = await db
      .select()
      .from(doctorSchedules)
      .where(
        and(
          eq(doctorSchedules.doctorId, doctorId),
          eq(doctorSchedules.dayOfWeek, dayOfWeek),
          eq(doctorSchedules.isActive, true),
        ),
      );

    if (schedRows.length === 0) {
      return [];
    }

    const bookedRows = await db
      .select({ timeSlot: appointments.timeSlot })
      .from(appointments)
      .where(
        and(
          eq(appointments.doctorId, doctorId),
          eq(appointments.appointmentDate, dateStr),
          ne(appointments.status, 'cancelled'),
        ),
      );

    const bookedSet = new Set(bookedRows.map((r) => r.timeSlot));
    const allSlots: Array<{ time: string; isBooked: boolean }> = [];

    for (const sched of schedRows) {
      const generated = generateTimeSlots(
        sched.startTime,
        sched.endTime,
        sched.slotMinutes,
        sched.maxPatients,
      );
      for (const slot of generated) {
        allSlots.push({
          time: slot,
          isBooked: bookedSet.has(slot),
        });
      }
    }
    return allSlots;
  } catch (error) {
    console.error('Failed to fetch time slots:', error);
    throw new Error('সময় স্লট লোড করা যায়নি।', { cause: error });
  }
}

export interface BookAppointmentInput {
  doctorId: number;
  appointmentDate: string;
  timeSlot: string;
  patientName: string;
  age: number;
  sex: 'পুরুষ' | 'মহিলা' | 'অন্যান্য';
  district: string;
  upazila: string;
  unionName: string;
  village: string;
  mobile: string;
  referredBy?: string;
  bookingSource: 'online' | 'reception';
  createdByUserId?: number | null;
}

export async function createAppointmentTransactional(input: BookAppointmentInput) {
  try {
    return await db.transaction(async (tx) => {
      const docRows = await tx
        .select()
        .from(doctors)
        .where(and(eq(doctors.id, input.doctorId), eq(doctors.isActive, true)))
        .limit(1);

      if (docRows.length === 0) {
        throw new Error('নির্বাচিত ডাক্তার পাওয়া যায়নি।');
      }
      const doctor = docRows[0];

      const [y, m, d] = input.appointmentDate.split('-').map(Number);
      const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const schedRows = await tx
        .select()
        .from(doctorSchedules)
        .where(
          and(
            eq(doctorSchedules.doctorId, input.doctorId),
            eq(doctorSchedules.dayOfWeek, dayOfWeek),
            eq(doctorSchedules.isActive, true),
          ),
        );

      const validSlot = schedRows.some((s: any) =>
        generateTimeSlots(s.startTime, s.endTime, s.slotMinutes, s.maxPatients).includes(input.timeSlot),
      );
      if (!validSlot) {
        throw new Error('নির্বাচিত তারিখ ও সময় স্লট বৈধ নয়।');
      }

      const activeSlotKey = `${input.doctorId}|${input.appointmentDate}|${input.timeSlot}`;

      const maxRes = await tx
        .select({
          maxSerial: sql<number>`COALESCE(MAX(${appointments.serialNumber}), 0)`,
        })
        .from(appointments)
        .where(
          and(
            eq(appointments.doctorId, input.doctorId),
            eq(appointments.appointmentDate, input.appointmentDate),
          ),
        );

      const serialNumber = Number(maxRes[0]?.maxSerial ?? 0) + 1;
      const randSuffix = Math.floor(1000 + Math.random() * 9000);
      const appointmentCode = `RSH-${input.appointmentDate.replace(/-/g, '').slice(2)}-${input.doctorId}${serialNumber}-${randSuffix}`;

      const inserted = await tx
        .insert(appointments)
        .values({
          appointmentCode,
          doctorId: input.doctorId,
          appointmentDate: input.appointmentDate,
          timeSlot: input.timeSlot,
          serialNumber,
          patientName: input.patientName.trim(),
          age: input.age,
          sex: input.sex,
          district: input.district.trim(),
          upazila: input.upazila.trim(),
          unionName: input.unionName.trim(),
          village: input.village.trim(),
          mobile: input.mobile.trim(),
          referredBy: input.referredBy?.trim() || null,
          status: 'waiting',
          bookingSource: input.bookingSource,
          activeSlotKey,
          createdByUserId: input.createdByUserId ?? null,
        })
        .returning();

      return {
        appointment: inserted[0],
        doctor,
      };
    });
  } catch (error: unknown) {
    const dbErr = error as { code?: string | number; errno?: number; message?: string };
    if (dbErr?.code === '23505' || dbErr?.code === 'ER_DUP_ENTRY' || dbErr?.errno === 1062 || dbErr?.code === 1062) {
      throw new Error('দুঃখিত, এই সময় স্লটটি ইতিমধ্যে বুক হয়ে গেছে। অনুগ্রহ করে অন্য স্লট নির্বাচন করুন।', {
        cause: error,
      });
    }
    if (error instanceof Error && error.message.includes('নির্বাচিত')) {
      throw error;
    }
    console.error('Appointment creation failed:', error);
    throw new Error('অ্যাপয়েন্টমেন্ট সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।', { cause: error });
  }
}

export async function getLiveQueueStatus() {
  try {
    const today = getDhakaToday();
    const [activeDoctors, deptRows, todayAppointments] = await Promise.all([
      db.select().from(doctors).where(eq(doctors.isActive, true)).orderBy(asc(doctors.id)),
      db.select().from(departments),
      db
        .select({
          doctorId: appointments.doctorId,
          serialNumber: appointments.serialNumber,
          status: appointments.status,
          timeSlot: appointments.timeSlot,
        })
        .from(appointments)
        .where(and(eq(appointments.appointmentDate, today), ne(appointments.status, 'cancelled')))
        .orderBy(asc(appointments.serialNumber)),
    ]);

    const deptMap = new Map(deptRows.map((d) => [d.id, d.nameBn]));

    const queueByDoctor = sortDoctorsByPhoto(activeDoctors).map((doc) => {
      const list = todayAppointments.filter((a) => a.doctorId === doc.id);
      const called = list.filter((a) => a.status === 'called');
      const waiting = list.filter((a) => a.status === 'waiting');
      const done = list.filter((a) => a.status === 'done');

      const currentSerial =
        called.length > 0
          ? called[called.length - 1].serialNumber
          : done.length > 0
            ? done[done.length - 1].serialNumber
            : null;

      const nextSerial = waiting.length > 0 ? waiting[0].serialNumber : null;

      return {
        doctorId: doc.id,
        doctorNameBn: doc.nameBn,
        departmentNameBn: deptMap.get(doc.departmentId) ?? '',
        roomNo: doc.roomNo,
        photo: resolveDoctorPhoto(doc),
        currentSerial,
        nextSerial,
        waitingCount: waiting.length,
        doneCount: done.length,
        totalCount: list.length,
        isServing: called.length > 0,
      };
    });

    return {
      date: today,
      updatedAt: new Date().toISOString(),
      doctors: queueByDoctor,
    };
  } catch (error) {
    console.error('Live queue fetch failed:', error);
    throw new Error('লাইভ সিরিয়াল তথ্য লোড করা যায়নি।', { cause: error });
  }
}

export async function getOrSyncUser(uid: string, email: string, displayName?: string) {
  try {
    // First try finding by exact Firebase UID
    const existingByUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existingByUid.length > 0) {
      const updated = await db
        .update(users)
        .set({ email, lastLogin: new Date() })
        .where(eq(users.id, existingByUid[0].id))
        .returning();
      return updated[0];
    }

    // Check if pre-provisioned by email (e.g., Chairman added staff email ahead of time)
    if (email) {
      const existingByEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existingByEmail.length > 0) {
        const updated = await db
          .update(users)
          .set({ uid, lastLogin: new Date() })
          .where(eq(users.id, existingByEmail[0].id))
          .returning();
        return updated[0];
      }
    }

    // First ever user in system (or primary owner email) becomes chairman automatically
    const totalUsers = await db.select({ count: sql<number>`count(*)` }).from(users);
    const isFirstUser = Number(totalUsers[0]?.count ?? 0) === 0;
    const assignedRole: UserRole =
      isFirstUser || email.toLowerCase() === 'shihadhossen12@gmail.com' ? 'chairman' : 'reception';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: displayName || email.split('@')[0] || 'Hospital Staff',
        role: assignedRole,
        lastLogin: new Date(),
      })
      .onDuplicateKeyUpdate({ set: { email, lastLogin: new Date() } })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('User sync failed:', error);
    throw new Error('ব্যবহারকারী যাচাই করা যায়নি।', { cause: error });
  }
}

export async function getReceptionAppointments(dateStr: string, doctorId?: number, search?: string) {
  try {
    const conditions = [eq(appointments.appointmentDate, dateStr)];
    if (doctorId) {
      conditions.push(eq(appointments.doctorId, doctorId));
    }
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(
        or(
          like(appointments.patientName, term),
          like(appointments.mobile, term),
          like(appointments.appointmentCode, term),
        )!,
      );
    }

    const rows = await db
      .select({
        appointment: appointments,
        doctorNameBn: doctors.nameBn,
        roomNo: doctors.roomNo,
        consultationFee: doctors.consultationFee,
      })
      .from(appointments)
      .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
      .where(and(...conditions))
      .orderBy(asc(appointments.doctorId), asc(appointments.serialNumber));

    return rows.map((r) => ({
      ...r.appointment,
      doctorNameBn: r.doctorNameBn,
      roomNo: r.roomNo,
      consultationFee: r.consultationFee,
    }));
  } catch (error) {
    console.error('Reception appointments fetch failed:', error);
    throw new Error('অ্যাপয়েন্টমেন্ট তালিকা লোড করা যায়নি।', { cause: error });
  }
}

export async function getChairmanOverview() {
  try {
    const today = getDhakaToday();
    const [todayAppts, totalDoctors, totalStaff, todayAttendance, unreadMsgs, allDoctors] = await Promise.all([
      db.select().from(appointments).where(eq(appointments.appointmentDate, today)),
      db.select({ count: sql<number>`count(*)` }).from(doctors).where(eq(doctors.isActive, true)),
      db.select({ count: sql<number>`count(*)` }).from(staff).where(eq(staff.isActive, true)),
      db.select().from(staffAttendance).where(eq(staffAttendance.attendanceDate, today)),
      db.select({ count: sql<number>`count(*)` }).from(contactMessages).where(eq(contactMessages.isRead, false)),
      db.select().from(doctors).orderBy(asc(doctors.id)),
    ]);

    const activeAppts = todayAppts.filter((a) => a.status !== 'cancelled');
    const waitingCount = activeAppts.filter((a) => a.status === 'waiting').length;
    const calledCount = activeAppts.filter((a) => a.status === 'called').length;
    const doneCount = activeAppts.filter((a) => a.status === 'done').length;

    const presentStaff = todayAttendance.filter((a) => a.status === 'present' || a.status === 'late').length;

    const doctorSummary = sortDoctorsByPhoto(allDoctors).map((doc) => {
      const docAppts = activeAppts.filter((a) => a.doctorId === doc.id);
      return {
        doctorId: doc.id,
        nameBn: doc.nameBn,
        roomNo: doc.roomNo,
        total: docAppts.length,
        waiting: docAppts.filter((a) => a.status === 'waiting').length,
        done: docAppts.filter((a) => a.status === 'done').length,
        revenue: docAppts.filter((a) => a.status === 'done').length * Number(doc.consultationFee),
      };
    });

    return {
      today,
      kpis: {
        todayAppointments: activeAppts.length,
        waitingCount,
        calledCount,
        doneCount,
        activeDoctors: Number(totalDoctors[0]?.count ?? 0),
        totalStaff: Number(totalStaff[0]?.count ?? 0),
        presentStaff,
        unreadMessages: Number(unreadMsgs[0]?.count ?? 0),
      },
      doctorSummary,
    };
  } catch (error) {
    console.error('Chairman overview failed:', error);
    throw new Error('ড্যাশবোর্ড তথ্য লোড করা যায়নি।', { cause: error });
  }
}

export async function getChairmanReports(fromDate: string, toDate: string, doctorId?: number) {
  try {
    const conditions = [gte(appointments.appointmentDate, fromDate), lte(appointments.appointmentDate, toDate)];
    if (doctorId) {
      conditions.push(eq(appointments.doctorId, doctorId));
    }

    const [apptRows, attRows] = await Promise.all([
      db
        .select({
          appointment: appointments,
          doctorNameBn: doctors.nameBn,
          consultationFee: doctors.consultationFee,
        })
        .from(appointments)
        .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
        .where(and(...conditions))
        .orderBy(desc(appointments.appointmentDate), asc(appointments.serialNumber)),
      db
        .select({
          attendance: staffAttendance,
          staffName: staff.fullNameBn,
          employeeCode: staff.employeeCode,
          designationBn: staff.designationBn,
        })
        .from(staffAttendance)
        .innerJoin(staff, eq(staffAttendance.staffId, staff.id))
        .where(and(gte(staffAttendance.attendanceDate, fromDate), lte(staffAttendance.attendanceDate, toDate)))
        .orderBy(desc(staffAttendance.attendanceDate)),
    ]);

    return {
      appointments: apptRows.map((r) => ({
        ...r.appointment,
        doctorNameBn: r.doctorNameBn,
        consultationFee: r.consultationFee,
      })),
      attendance: attRows.map((r) => ({
        ...r.attendance,
        staffName: r.staffName,
        employeeCode: r.employeeCode,
        designationBn: r.designationBn,
      })),
    };
  } catch (error) {
    console.error('Chairman report failed:', error);
    throw new Error('রিপোর্ট তৈরি করা যায়নি।', { cause: error });
  }
}
