import { sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminAccounts,
  auditLogs,
  campaigns,
  departments,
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
  staff,
  staffAttendance,
  staffLeaves,
  staffPayroll,
  systemSettings,
  wardsBeds,
} from './schema.ts';
import { hashPassword, ROLE_PERMISSION_DEFAULTS } from '../lib/admin-auth.ts';
import { getDhakaToday } from './queries.ts';
import { ensureDoctorPortalSeeded } from './seed-doctor.ts';

async function isEmpty(table: Parameters<typeof db.select>[0] extends never ? never : any): Promise<boolean> {
  const res = await db.select({ count: sql<number>`count(*)` }).from(table);
  return Number(res[0]?.count ?? 0) === 0;
}

async function runSeedBlock(label: string, seed: () => Promise<void>): Promise<void> {
  try {
    await seed();
  } catch (error) {
    console.error(`[seed:${label}] failed:`, error);
  }
}

function daysAgoIso(days: number): string {
  const today = getDhakaToday();
  const [y, m, d] = today.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) - days * 86400000);
  return dt.toISOString().slice(0, 10);
}

function currentMonthKey(): string {
  return getDhakaToday().slice(0, 7);
}

export async function ensureEnterpriseSeeded(): Promise<void> {
  try {
    const today = getDhakaToday();
    const monthKey = currentMonthKey();

    // 1. Role permissions
    await runSeedBlock('role permissions', async () => {
    if (await isEmpty(rolePermissions)) {
      await db.insert(rolePermissions).values(
        ROLE_PERMISSION_DEFAULTS.map((r) => ({
          role: r.role,
          label: r.label,
          description: r.description,
          permissionsJson: JSON.stringify(r.permissions),
        })),
      );
    }
    });

    // 2. Admin accounts (MD Syed Selim Zaman with password Relience@99 + sample role accounts)
    await runSeedBlock('admin accounts', async () => {
    if (await isEmpty(adminAccounts)) {
      const mdPassword = process.env['MD_ADMIN_PASSWORD'] || 'Relience@99';
      await db.insert(adminAccounts).values([
        {
          username: 'md-selim',
          email: 'md@reliancehospital.com',
          fullName: 'Syed Selim Zaman',
          title: 'Managing Director',
          photoUrl: '/assets/md-selim-photo.png',
          passwordHash: hashPassword(mdPassword),
          role: 'managing_director',
          twoFactorEnabled: false,
          twoFactorPinHash: hashPassword('123456'),
          isActive: true,
        },
        {
          username: 'hr-manager',
          email: 'hr@reliancehospital.com',
          fullName: 'Farhana Yasmin',
          title: 'HR Manager',
          photoUrl: null,
          passwordHash: hashPassword('Relience@99'),
          role: 'hr',
          twoFactorEnabled: false,
          isActive: true,
        },
        {
          username: 'accounts-head',
          email: 'accounts@reliancehospital.com',
          fullName: 'Kamrul Hasan',
          title: 'Chief Accounts Officer',
          photoUrl: null,
          passwordHash: hashPassword('Relience@99'),
          role: 'accounts',
          twoFactorEnabled: false,
          isActive: true,
        },
        {
          username: 'hospital-admin',
          email: 'admin@reliancehospital.com',
          fullName: 'Tanvir Ahmed',
          title: 'Hospital Administrator',
          photoUrl: null,
          passwordHash: hashPassword('Relience@99'),
          role: 'admin',
          twoFactorEnabled: false,
          isActive: true,
        },
      ]);
    }
    });

    // 3. System Settings
    await runSeedBlock('system settings', async () => {
    if (await isEmpty(systemSettings)) {
      await db.insert(systemSettings).values({
        securityRequire2FA: false,
        sessionTimeoutMinutes: 480,
        lateThresholdTime: '08:15',
        earlyLeaveThresholdTime: '15:45',
      });
    }
    });

    // 4. Hospital Settings (Public Website)
    await runSeedBlock('hospital settings', async () => {
    if (await isEmpty(hospitalSettings)) {
      await db.insert(hospitalSettings).values({
        hospitalNameBn: 'রিলায়েন্স স্পেশালাইজড হাসপাতাল',
        hospitalNameEn: 'Reliance Specialized Hospital',
        addressBn: 'সরদারপাড়া, জামালপুর, বাংলাদেশ',
        phone: '09639444414',
        whatsapp: '01335247761',
        email: 'info@reliancehospitaljamalpur.com',
        emergencyBadgeBn: '24/7 জরুরি সেবা',
        aboutBn:
          'জামালপুরের সরদারপাড়ায় অবস্থিত রিলায়েন্স স্পেশালাইজড হাসপাতাল আধুনিক চিকিৎসা প্রযুক্তি, অভিজ্ঞ বিশেষজ্ঞ চিকিৎসক ও ২৪ ঘণ্টা জরুরি ও আইসিইউ সেবা নিশ্চিত করে আসছে।',
      });
    }
    });

    // 5. Public notices, services, campaigns, healthTips, gallery, reviews
    await runSeedBlock('public content', async () => {
    if (await isEmpty(notices)) {
      await db.insert(notices).values([
        {
          noticeTextBn: 'প্রতি শুক্রবার সকাল ৯টা থেকে দুপুর ১টা পর্যন্ত বিনামূল্যে ডায়াবেটিস ও রক্তচাপ স্ক্রিনিং ক্যাম্প অনুষ্ঠিত হচ্ছে।',
          isActive: true,
        },
        {
          noticeTextBn: '২৪ ঘণ্টা জরুরি বিভাগ, আধুনিক ডায়াগনস্টিক ল্যাব ও অ্যাম্বুলেন্স সার্ভিস সার্বক্ষণিক চালু রয়েছে।',
          isActive: true,
        },
      ]);
    }

    if (await isEmpty(services)) {
      await db.insert(services).values([
        {
          titleBn: '২৪/৭ জরুরি ও ট্রমা কেয়ার',
          categoryBn: 'জরুরি সেবা',
          descriptionBn: 'তাৎক্ষণিক ইমার্জেন্সি রেসপন্স টিম, অক্সিজেন সাপোর্ট, ইসিজি ও অ্যাম্বুলেন্স সুবিধা।',
          iconName: 'Ambulance',
          sortOrder: 1,
          isActive: true,
        },
        {
          titleBn: 'ডিজিটাল ডায়াগনস্টিক ও প্যাথলজি',
          categoryBn: 'ডায়াগনস্টিক',
          descriptionBn: 'স্বয়ংক্রিয় হেমাটোলজি, বায়োকেমিস্ট্রি, ডিজিটাল এক্স-রে ও ৪ডি আল্ট্রাসাউন্ড।',
          iconName: 'Microscope',
          sortOrder: 2,
          isActive: true,
        },
        {
          titleBn: 'আধুনিক অপারেশন থিয়েটার ও আইসিইউ',
          categoryBn: 'সার্জারি ও ক্রিটিক্যাল কেয়ার',
          descriptionBn: 'সেন্ট্রাল অক্সিজেন, ভেন্টিলেটর ও মনিটরযুক্ত নিবিড় পরিচর্যা কেন্দ্র ও মডুলার ওটি।',
          iconName: 'HeartPulse',
          sortOrder: 3,
          isActive: true,
        },
        {
          titleBn: '২৪ ঘণ্টা ইন-হাউস ফার্মেসি',
          categoryBn: 'ফার্মেসি',
          descriptionBn: 'শতভাগ আসল ও অনুমোদিত জীবনরক্ষাকারী ওষুধ দিন-রাত ২৪ ঘণ্টা সরবরাহ।',
          iconName: 'Pill',
          sortOrder: 4,
          isActive: true,
        },
      ]);
    }

    if (await isEmpty(campaigns)) {
      await db.insert(campaigns).values([
        {
          titleBn: 'জামালপুর সদর ফ্রি হার্ট ও ডায়াবেটিস ক্যাম্প',
          campaignDate: daysAgoIso(-7),
          locationBn: 'সরদারপাড়া হাসপাতাল প্রাঙ্গণ, জামালপুর',
          descriptionBn: 'বিনামূল্যে ব্লাড সুগার, ইসিজি পরীক্ষা ও বিশেষজ্ঞ ডাক্তারের পরামর্শ প্রদান।',
          imagePath: '/src/assets/images/Hospital_photo1.jpg',
          isActive: true,
        },
        {
          titleBn: 'মা ও শিশু স্বাস্থ্য সচেতনতা কর্মসূচি',
          campaignDate: daysAgoIso(10),
          locationBn: 'মেলান্দহ উপজেলা স্বাস্থ্য কমপ্লেক্স রোড',
          descriptionBn: 'গর্ভবতী মায়েদের চেকআপ, আয়রন-ফলিক অ্যাসিড বিতরণ ও পুষ্টি পরামর্শ।',
          imagePath: '/src/assets/images/Hospital_photo2.jpg',
          isActive: true,
        },
      ]);
    }

    if (await isEmpty(healthTips)) {
      await db.insert(healthTips).values([
        {
          titleBn: 'উচ্চ রক্তচাপ নিয়ন্ত্রণে প্রতিদিনের ৫টি অভ্যাস',
          summaryBn: 'কম লবণ গ্রহণ, প্রতিদিন ৩০ মিনিট হাঁটা, পর্যাপ্ত ঘুম ও নিয়মিত রক্তচাপ পরিমাপ হৃদরোগের ঝুঁকি কমায়।',
          authorBn: 'মেডিসিন ও হৃদরোগ বিভাগ',
          publishedDate: daysAgoIso(2),
          isActive: true,
        },
        {
          titleBn: 'ডায়াবেটিস রোগীদের খাদ্যাভ্যাস ও সতর্কতা',
          summaryBn: 'পরিমিত শর্করা, আঁশযুক্ত সবজি এবং নির্দিষ্ট সময়ে খাবার গ্রহণ রক্তের গ্লুকোজ স্বাভাবিক রাখতে সাহায্য করে।',
          authorBn: 'ডায়াবেটোলজি ও এন্ডোক্রাইন ইউনিট',
          publishedDate: daysAgoIso(5),
          isActive: true,
        },
        {
          titleBn: 'শিশুর জ্বর ও ডেঙ্গু প্রতিরোধে করণীয়',
          summaryBn: 'বাড়ির আশপাশে জমে থাকা পানি পরিষ্কার রাখুন এবং টানা ২ দিনের বেশি জ্বর থাকলে দ্রুত চিকিৎসকের পরামর্শ নিন।',
          authorBn: 'শিশু স্বাস্থ্য বিভাগ',
          publishedDate: daysAgoIso(9),
          isActive: true,
        },
      ]);
    }

    if (await isEmpty(gallery)) {
      await db.insert(gallery).values([
        {
          titleBn: 'হাসপাতাল মূল ভবন ও অভ্যর্থনা কেন্দ্র',
          categoryBn: 'অবকাঠামো',
          imagePath: '/src/assets/images/Hospital_photo1.jpg',
          isActive: true,
        },
        {
          titleBn: 'আধুনিক রোগী সেবা ও ইনডোর পরিবেশ',
          categoryBn: 'রোগী সেবা',
          imagePath: '/src/assets/images/Hospital_photo2.jpg',
          isActive: true,
        },
      ]);
    }

    if (await isEmpty(patientReviews)) {
      await db.insert(patientReviews).values([
        {
          patientName: 'মোঃ রফিকুল ইসলাম',
          treatmentDept: 'মেডিসিন ও কার্ডিওলজি',
          rating: 5,
          reviewText: 'ডাক্তার ও নার্সদের আন্তরিকতা অসাধারণ। অনলাইন সিরিয়াল নেওয়ায় কোনো ভোগান্তি ছাড়াই চিকিৎসা পেয়েছি।',
          isApproved: true,
          isFeatured: true,
        },
        {
          patientName: 'সালমা খাতুন',
          treatmentDept: 'গাইনি ও প্রসূতি',
          rating: 5,
          reviewText: 'পরিচ্ছন্ন পরিবেশ এবং ২৪ ঘণ্টা কেয়ার সিস্টেম জামালপুরের সেরা অভিজ্ঞতা।',
          isApproved: true,
          isFeatured: true,
        },
        {
          patientName: 'আব্দুর রহিম',
          treatmentDept: 'অর্থোপেডিকস',
          rating: 4,
          reviewText: 'রিপোর্ট ডেলিভারি ও ফার্মেসি সার্ভিস খুব দ্রুত। ব্যবস্থাপনা খুবই সুশৃঙ্খল।',
          isApproved: true,
          isFeatured: true,
        },
      ]);
    }
    });

    // Load existing doctors and departments to link realistic operational records
    let allDoctors: (typeof doctors.$inferSelect)[] = [];
    let allDepts: (typeof departments.$inferSelect)[] = [];
    await runSeedBlock('doctor and department references', async () => {
      allDoctors = await db.select().from(doctors);
      allDepts = await db.select().from(departments);
    });
    const doc1 = allDoctors[0]?.id ?? null;
    const doc2 = allDoctors[1]?.id ?? doc1;
    const doc3 = allDoctors[2]?.id ?? doc1;
    const dept1 = allDepts[0]?.id ?? null;
    const dept2 = allDepts[1]?.id ?? dept1;
    const dept3 = allDepts[2]?.id ?? dept1;

    // 6. Staff members & HR records
    await runSeedBlock('staff and HR', async () => {
    if (process.env['SEED_DEMO_DATA'] === 'true' && (await isEmpty(staff))) {
      const defaultStaffPwd = hashPassword('Staff@123');
      const insertedStaff = await db
        .insert(staff)
        .values([
          {
            employeeCode: 'EMP-101',
            fullNameBn: 'নাসরিন আক্তার',
            designationBn: 'সিনিয়র স্টাফ নার্স',
            departmentBn: 'নার্সিং ও আইসিইউ',
            mobile: '01711001101',
            shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
            email: 'nasrin@reliancehospital.com',
            baseSalary: '24000.00',
            allowance: '3500.00',
            joinDate: '2024-03-01',
            performanceScore: 95,
            passwordHash: defaultStaffPwd,
            isActive: true,
          },
          {
            employeeCode: 'EMP-102',
            fullNameBn: 'মোঃ সাইফুল ইসলাম',
            designationBn: 'ল্যাব টেকনোলজিস্ট',
            departmentBn: 'প্যাথলজি ও ডায়াগনস্টিক',
            mobile: '01711001102',
            shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
            email: 'saiful@reliancehospital.com',
            baseSalary: '22000.00',
            allowance: '3000.00',
            joinDate: '2024-04-15',
            performanceScore: 92,
            passwordHash: defaultStaffPwd,
            isActive: true,
          },
          {
            employeeCode: 'EMP-103',
            fullNameBn: 'তানিয়া সুলতানা',
            designationBn: 'ফ্রন্ট ডেস্ক এক্সিকিউটিভ',
            departmentBn: 'রিসেপশন ও কাস্টমার কেয়ার',
            mobile: '01711001103',
            shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
            email: 'tania@reliancehospital.com',
            baseSalary: '18500.00',
            allowance: '2500.00',
            joinDate: '2024-06-01',
            performanceScore: 89,
            passwordHash: defaultStaffPwd,
            isActive: true,
          },
          {
            employeeCode: 'EMP-104',
            fullNameBn: 'মোঃ জাহিদ হাসান',
            designationBn: 'ফার্মাসিস্ট',
            departmentBn: 'ইন-হাউস ফার্মেসি',
            mobile: '01711001104',
            shiftName: 'বিকাল (১৬:০০ - ০০:০০)',
            email: 'jahid@reliancehospital.com',
            baseSalary: '21000.00',
            allowance: '2500.00',
            joinDate: '2024-05-10',
            performanceScore: 91,
            passwordHash: defaultStaffPwd,
            isActive: true,
          },
          {
            employeeCode: 'EMP-105',
            fullNameBn: 'রুমানা পারভীন',
            designationBn: 'স্টাফ নার্স',
            departmentBn: 'গাইনি ও লেবার ওয়ার্ড',
            mobile: '01711001105',
            shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
            email: 'rumana@reliancehospital.com',
            baseSalary: '20000.00',
            allowance: '2500.00',
            joinDate: '2024-08-01',
            performanceScore: 88,
            passwordHash: defaultStaffPwd,
            isActive: true,
          },
          {
            employeeCode: 'EMP-106',
            fullNameBn: 'আরিফুল ইসলাম',
            designationBn: 'অ্যাকাউন্টস অফিসার',
            departmentBn: 'অর্থ ও হিসাব',
            mobile: '01711001106',
            shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
            email: 'ariful@reliancehospital.com',
            baseSalary: '26000.00',
            allowance: '4000.00',
            joinDate: '2024-02-01',
            performanceScore: 94,
            passwordHash: defaultStaffPwd,
            isActive: true,
          },
          {
            employeeCode: 'EMP-107',
            fullNameBn: 'কামাল উদ্দিন',
            designationBn: 'ওয়ার্ড মাস্টার',
            departmentBn: 'অপারেশনস ও ওয়ার্ড',
            mobile: '01711001107',
            shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
            email: 'kamal@reliancehospital.com',
            baseSalary: '17500.00',
            allowance: '2000.00',
            joinDate: '2024-09-12',
            performanceScore: 84,
            passwordHash: defaultStaffPwd,
            isActive: true,
          },
          {
            employeeCode: 'EMP-108',
            fullNameBn: 'শিরিন আক্তার',
            designationBn: 'রেডিওলজি টেকনিশিয়ান',
            departmentBn: 'ডায়াগনস্টিক ইমেজিং',
            mobile: '01711001108',
            shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
            email: 'shirin@reliancehospital.com',
            baseSalary: '23000.00',
            allowance: '3000.00',
            joinDate: '2024-07-01',
            performanceScore: 90,
            passwordHash: defaultStaffPwd,
            isActive: true,
          },
        ])
        .returning();

      // Seed today & past attendance
      const attValues = [
        { staffId: insertedStaff[0].id, attendanceDate: today, checkInTime: '07:55', checkOutTime: null, status: 'present', earlyLeave: false, remarks: 'On time' },
        { staffId: insertedStaff[1].id, attendanceDate: today, checkInTime: '08:04', checkOutTime: null, status: 'present', earlyLeave: false, remarks: 'On time' },
        { staffId: insertedStaff[2].id, attendanceDate: today, checkInTime: '08:28', checkOutTime: null, status: 'late', earlyLeave: false, remarks: 'Traffic delay' },
        { staffId: insertedStaff[3].id, attendanceDate: today, checkInTime: '08:00', checkOutTime: '15:20', status: 'present', earlyLeave: true, remarks: 'Left 40m early (permission)' },
        { staffId: insertedStaff[4].id, attendanceDate: today, checkInTime: null, checkOutTime: null, status: 'leave', earlyLeave: false, remarks: 'Approved sick leave' },
        { staffId: insertedStaff[5].id, attendanceDate: today, checkInTime: '07:58', checkOutTime: null, status: 'present', earlyLeave: false, remarks: '' },
        { staffId: insertedStaff[6].id, attendanceDate: today, checkInTime: null, checkOutTime: null, status: 'absent', earlyLeave: false, remarks: 'Unplanned absence' },
        { staffId: insertedStaff[7].id, attendanceDate: today, checkInTime: '08:22', checkOutTime: null, status: 'late', earlyLeave: false, remarks: 'Late arrival' },
      ];
      await db.insert(staffAttendance).values(attValues);

      // Seed leave requests
      await db.insert(staffLeaves).values([
        {
          staffId: insertedStaff[4].id,
          leaveType: 'sick',
          startDate: today,
          endDate: daysAgoIso(-1),
          daysCount: 2,
          reason: 'Viral fever and doctor advised 2 days rest.',
          status: 'approved',
          reviewedBy: 'Syed Selim Zaman (MD)',
          reviewNotes: 'Approved with medical rest.',
        },
        {
          staffId: insertedStaff[2].id,
          leaveType: 'casual',
          startDate: daysAgoIso(-3),
          endDate: daysAgoIso(-4),
          daysCount: 2,
          reason: 'Family wedding ceremony in Mymensingh.',
          status: 'pending',
        },
        {
          staffId: insertedStaff[7].id,
          leaveType: 'annual',
          startDate: daysAgoIso(-6),
          endDate: daysAgoIso(-8),
          daysCount: 3,
          reason: 'Planned family visit.',
          status: 'pending',
        },
      ]);

      // Seed payroll for current month
      await db.insert(staffPayroll).values(
        insertedStaff.map((s: any, idx: number) => {
          const base = Number(s.baseSalary);
          const allow = Number(s.allowance);
          const bonus = idx % 3 === 0 ? 1500 : 0;
          const ded = idx === 6 ? 600 : 0;
          const net = base + allow + bonus - ded;
          return {
            staffId: s.id,
            salaryMonth: monthKey,
            baseSalary: base.toFixed(2),
            allowances: allow.toFixed(2),
            bonus: bonus.toFixed(2),
            deductions: ded.toFixed(2),
            netSalary: net.toFixed(2),
            paymentStatus: idx < 5 ? 'paid' : 'pending',
            paidAt: idx < 5 ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null,
            notes: idx < 5 ? 'Disbursed via bank transfer' : 'Pending MD approval',
          };
        }),
      );
    }

    });

    // 7. Patients & Beds & Emergency
    await runSeedBlock('patients and emergency', async () => {
    if (process.env['SEED_DEMO_DATA'] === 'true' && (await isEmpty(patients))) {
      const insertedPatients = await db
        .insert(patients)
        .values([
          {
            patientCode: 'PAT-2601',
            fullName: 'আব্দুল মালেক',
            age: 58,
            gender: 'পুরুষ',
            phone: '01712345601',
            address: 'দেওয়ানপাড়া, জামালপুর সদর',
            bloodGroup: 'B+',
            assignedDoctorId: doc1,
            departmentId: dept1,
            patientType: 'admitted',
            diagnosisSummary: 'Uncontrolled Hypertension & Chest Observation',
            visitDate: today,
          },
          {
            patientCode: 'PAT-2602',
            fullName: 'ফাতেমা বেগম',
            age: 29,
            gender: 'মহিলা',
            phone: '01812345602',
            address: 'মেলান্দহ, জামালপুর',
            bloodGroup: 'O+',
            assignedDoctorId: doc2,
            departmentId: dept2,
            patientType: 'admitted',
            diagnosisSummary: 'Post-operative Maternity Care',
            visitDate: daysAgoIso(1),
          },
          {
            patientCode: 'PAT-2603',
            fullName: 'মোঃ সোহেল রানা',
            age: 42,
            gender: 'পুরুষ',
            phone: '01912345603',
            address: 'ইসলামপুর, জামালপুর',
            bloodGroup: 'A+',
            assignedDoctorId: doc3,
            departmentId: dept3,
            patientType: 'outpatient',
            diagnosisSummary: 'Acute Gastritis & Diabetes Checkup',
            visitDate: today,
          },
          {
            patientCode: 'PAT-2604',
            fullName: 'রাহেলা আক্তার',
            age: 64,
            gender: 'মহিলা',
            phone: '01612345604',
            address: 'সরিষাবাড়ী, জামালপুর',
            bloodGroup: 'AB+',
            assignedDoctorId: doc1,
            departmentId: dept1,
            patientType: 'emergency',
            diagnosisSummary: 'Acute Respiratory Distress (ICU Monitoring)',
            visitDate: today,
          },
          {
            patientCode: 'PAT-2605',
            fullName: 'নাজমুল হক',
            age: 34,
            gender: 'পুরুষ',
            phone: '01512345605',
            address: 'বকশীগঞ্জ, জামালপুর',
            bloodGroup: 'O-',
            assignedDoctorId: doc2,
            departmentId: dept2,
            patientType: 'discharged',
            diagnosisSummary: 'Minor Orthopedic Trauma - Recovered',
            visitDate: daysAgoIso(3),
          },
        ])
        .returning();

      if (false) {
        const insertedBeds = await db
          .insert(wardsBeds)
          .values([
            { bedCode: 'GEN-101', wardName: 'Male General Ward', bedType: 'General', dailyCharge: '1200.00', status: 'occupied', patientId: insertedPatients[0].id, patientName: insertedPatients[0].fullName, doctorId: doc1, admittedAt: new Date().toISOString().slice(0, 19).replace('T', ' '), notes: 'BP monitoring every 4h' },
            { bedCode: 'GEN-102', wardName: 'Male General Ward', bedType: 'General', dailyCharge: '1200.00', status: 'available' },
            { bedCode: 'GEN-103', wardName: 'Female General Ward', bedType: 'General', dailyCharge: '1200.00', status: 'available' },
            { bedCode: 'CAB-201', wardName: 'Deluxe Cabin Wing', bedType: 'Cabin', dailyCharge: '3500.00', status: 'occupied', patientId: insertedPatients[1].id, patientName: insertedPatients[1].fullName, doctorId: doc2, admittedAt: new Date().toISOString().slice(0, 19).replace('T', ' '), notes: 'VIP Maternity Care' },
            { bedCode: 'CAB-202', wardName: 'Deluxe Cabin Wing', bedType: 'Cabin', dailyCharge: '3500.00', status: 'available' },
            { bedCode: 'CAB-203', wardName: 'Deluxe Cabin Wing', bedType: 'Cabin', dailyCharge: '3500.00', status: 'maintenance', notes: 'AC servicing' },
            { bedCode: 'ICU-01', wardName: 'Intensive Care Unit', bedType: 'ICU', dailyCharge: '8500.00', status: 'occupied', patientId: insertedPatients[3].id, patientName: insertedPatients[3].fullName, doctorId: doc1, admittedAt: new Date().toISOString().slice(0, 19).replace('T', ' '), notes: 'Oxygen & cardiac monitor' },
            { bedCode: 'ICU-02', wardName: 'Intensive Care Unit', bedType: 'ICU', dailyCharge: '8500.00', status: 'available' },
            { bedCode: 'EMG-01', wardName: 'Emergency Bay', bedType: 'Emergency', dailyCharge: '2000.00', status: 'occupied', patientName: 'রফিক আহমেদ', doctorId: doc3, admittedAt: new Date().toISOString().slice(0, 19).replace('T', ' '), notes: 'Road accident observation' },
            { bedCode: 'EMG-02', wardName: 'Emergency Bay', bedType: 'Emergency', dailyCharge: '2000.00', status: 'available' },
          ])
          .returning();

        if (await isEmpty(emergencyCases)) {
          await db.insert(emergencyCases).values([
            {
              caseCode: 'ER-901',
              patientName: 'রাহেলা আক্তার',
              age: 64,
              gender: 'মহিলা',
              phone: '01612345604',
              triageLevel: 'critical',
              chiefComplaint: 'Severe shortness of breath & low SpO2 (86%)',
              assignedDoctorId: doc1,
              bedId: insertedBeds[6].id,
              status: 'admitted',
              notes: 'Transferred to ICU-01 immediately.',
            },
            {
              caseCode: 'ER-902',
              patientName: 'রফিক আহমেদ',
              age: 27,
              gender: 'পুরুষ',
              phone: '01755443322',
              triageLevel: 'urgent',
              chiefComplaint: 'Road traffic laceration on right forearm',
              assignedDoctorId: doc3,
              bedId: insertedBeds[8].id,
              status: 'active',
              notes: 'Suturing & tetanus toxoid administered.',
            },
          ]);
        }
      }
    }

    if (await isEmpty(wardsBeds)) {
      await db.insert(wardsBeds).values([
        { bedCode: 'GEN-101', wardName: 'Male General Ward', bedType: 'General', dailyCharge: '1200.00', status: 'available' },
        { bedCode: 'GEN-102', wardName: 'Male General Ward', bedType: 'General', dailyCharge: '1200.00', status: 'available' },
        { bedCode: 'GEN-103', wardName: 'Female General Ward', bedType: 'General', dailyCharge: '1200.00', status: 'available' },
        { bedCode: 'CAB-201', wardName: 'Deluxe Cabin Wing', bedType: 'Cabin', dailyCharge: '3500.00', status: 'available' },
        { bedCode: 'CAB-202', wardName: 'Deluxe Cabin Wing', bedType: 'Cabin', dailyCharge: '3500.00', status: 'available' },
        { bedCode: 'CAB-203', wardName: 'Deluxe Cabin Wing', bedType: 'Cabin', dailyCharge: '3500.00', status: 'maintenance', notes: 'AC servicing' },
        { bedCode: 'ICU-01', wardName: 'Intensive Care Unit', bedType: 'ICU', dailyCharge: '8500.00', status: 'available' },
        { bedCode: 'ICU-02', wardName: 'Intensive Care Unit', bedType: 'ICU', dailyCharge: '8500.00', status: 'available' },
        { bedCode: 'EMG-01', wardName: 'Emergency Bay', bedType: 'Emergency', dailyCharge: '2000.00', status: 'available' },
        { bedCode: 'EMG-02', wardName: 'Emergency Bay', bedType: 'Emergency', dailyCharge: '2000.00', status: 'available' },
      ]);
    }

    });

    // 8. Finance Transactions
    await runSeedBlock('finance transactions', async () => {
    if (process.env['SEED_DEMO_DATA'] === 'true' && (await isEmpty(financeTransactions))) {
      await db.insert(financeTransactions).values([
        { txnCode: 'TXN-5001', type: 'income', category: 'consultation', title: 'OPD Specialist Consultation Fees (Batch)', amount: '18500.00', paymentMethod: 'cash', status: 'paid', doctorId: doc1, departmentId: dept1, recordedBy: 'Reception Desk', txnDate: today },
        { txnCode: 'TXN-5002', type: 'income', category: 'pathology', title: 'CBC, Lipid Profile & ECG Lab Billing', amount: '14200.00', paymentMethod: 'bkash', status: 'paid', patientName: 'মোঃ সোহেল রানা', departmentId: dept2, recordedBy: 'Lab Billing', txnDate: today },
        { txnCode: 'TXN-5003', type: 'income', category: 'pharmacy', title: 'In-House Pharmacy Counter Sales', amount: '24600.00', paymentMethod: 'cash', status: 'paid', recordedBy: 'Pharmacy Desk', txnDate: today },
        { txnCode: 'TXN-5004', type: 'income', category: 'admission_bed', title: 'ICU & Deluxe Cabin Daily Bed Charges', amount: '32000.00', paymentMethod: 'card', status: 'paid', patientName: 'ফাতেমা বেগম', recordedBy: 'Accounts Desk', txnDate: today },
        { txnCode: 'TXN-5005', type: 'income', category: 'consultation', title: 'OPD & Follow-up Consultations', amount: '78000.00', paymentMethod: 'cash', status: 'paid', doctorId: doc2, departmentId: dept2, recordedBy: 'Accounts Desk', txnDate: daysAgoIso(2) },
        { txnCode: 'TXN-5006', type: 'income', category: 'pathology', title: 'Diagnostic Imaging & Pathology Revenue', amount: '96500.00', paymentMethod: 'bank', status: 'paid', recordedBy: 'Accounts Desk', txnDate: daysAgoIso(4) },
        { txnCode: 'TXN-5007', type: 'income', category: 'admission_bed', title: 'Inpatient Ward & OT Packages', amount: '142000.00', paymentMethod: 'bank', status: 'paid', recordedBy: 'Accounts Desk', txnDate: daysAgoIso(6) },
        { txnCode: 'TXN-5008', type: 'expense', category: 'salary', title: 'Staff Monthly Salary Disbursement (Partial)', amount: '117000.00', paymentMethod: 'bank', status: 'paid', recordedBy: 'Accounts Officer', txnDate: daysAgoIso(1) },
        { txnCode: 'TXN-5009', type: 'expense', category: 'equipment', title: 'Oxygen Cylinder Refill & Lab Reagents', amount: '28400.00', paymentMethod: 'cash', status: 'paid', recordedBy: 'Procurement', txnDate: daysAgoIso(3) },
        { txnCode: 'TXN-5010', type: 'expense', category: 'utilities', title: 'Electricity, Generator Fuel & Maintenance', amount: '34500.00', paymentMethod: 'bank', status: 'paid', recordedBy: 'Accounts Officer', txnDate: daysAgoIso(5) },
      ]);
    }

    });

    // 9. Operations: Pharmacy, Lab, Inventory, Equipment
    await runSeedBlock('operations', async () => {
    if (await isEmpty(pharmacyMedicines)) {
      await db.insert(pharmacyMedicines).values([
        { medicineCode: 'MED-001', name: 'Napa Extra 500mg', genericName: 'Paracetamol + Caffeine', category: 'Analgesic', manufacturer: 'Beximco Pharma', stockQty: 420, reorderLevel: 100, unitPrice: '2.50', expiryDate: '2028-06-30', batchNo: 'BX-8841' },
        { medicineCode: 'MED-002', name: 'Sergel 20mg', genericName: 'Esomeprazole', category: 'Gastrointestinal', manufacturer: 'Healthcare Pharma', stockQty: 260, reorderLevel: 80, unitPrice: '7.00', expiryDate: '2027-11-15', batchNo: 'HC-3120' },
        { medicineCode: 'MED-003', name: 'Ceftriaxone 1g IV', genericName: 'Ceftriaxone', category: 'Antibiotic', manufacturer: 'Square Pharma', stockQty: 18, reorderLevel: 30, unitPrice: '195.00', expiryDate: '2027-08-20', batchNo: 'SQ-5512' },
        { medicineCode: 'MED-004', name: 'Amlovas 5mg', genericName: 'Amlodipine', category: 'Cardiovascular', manufacturer: 'Incepta Pharma', stockQty: 310, reorderLevel: 60, unitPrice: '6.00', expiryDate: '2028-03-10', batchNo: 'IN-9012' },
        { medicineCode: 'MED-005', name: 'Insulin Mixtard 100IU', genericName: 'Human Insulin', category: 'Endocrine', manufacturer: 'Novo Nordisk', stockQty: 14, reorderLevel: 20, unitPrice: '485.00', expiryDate: '2027-05-01', batchNo: 'NN-1142' },
      ]);
    }

    if (await isEmpty(labTests)) {
      await db.insert(labTests).values([
        { testCode: 'LAB-301', patientName: 'মোঃ সোহেল রানা', patientPhone: '01912345603', doctorName: 'ডাঃ মাহবুব বাপ্পী', testName: 'Complete Blood Count (CBC)', category: 'Hematology', fee: '450.00', status: 'completed', resultSummary: 'Hb: 13.8 g/dL, WBC: 7,400/cumm — Normal', orderedDate: today, completedAt: new Date().toISOString().slice(0, 19).replace('T', ' ') },
        { testCode: 'LAB-302', patientName: 'আব্দুল মালেক', patientPhone: '01712345601', doctorName: 'ডাঃ মাহবুব বাপ্পী', testName: '12-Lead ECG & Troponin-I', category: 'Cardiology', fee: '1600.00', status: 'processing', orderedDate: today },
        { testCode: 'LAB-303', patientName: 'রাহেলা আক্তার', patientPhone: '01612345604', doctorName: 'ডাঃ সাকেরা ফেরদৌস', testName: 'ABG & Chest X-Ray PA', category: 'Radiology & Critical', fee: '1800.00', status: 'sample_collected', orderedDate: today },
        { testCode: 'LAB-304', patientName: 'ফাতেমা বেগম', patientPhone: '01812345602', doctorName: 'ডাঃ পুনম', testName: 'HbA1c & Serum Creatinine', category: 'Biochemistry', fee: '1100.00', status: 'pending', orderedDate: today },
      ]);
    }

    if (await isEmpty(inventoryItems)) {
      await db.insert(inventoryItems).values([
        { itemCode: 'INV-101', itemName: 'Surgical Gloves (Sterile)', category: 'Consumables', quantity: 650, minStockLevel: 200, unit: 'pairs', unitCost: '45.00', supplier: 'MedTech BD Ltd', lastRestockedDate: daysAgoIso(5) },
        { itemCode: 'INV-102', itemName: 'IV Cannula 20G', category: 'Disposables', quantity: 35, minStockLevel: 50, unit: 'pcs', unitCost: '38.00', supplier: 'Reliance Med Supply', lastRestockedDate: daysAgoIso(12) },
        { itemCode: 'INV-103', itemName: 'N95 Medical Masks', category: 'PPE', quantity: 240, minStockLevel: 100, unit: 'pcs', unitCost: '65.00', supplier: 'SafeCare Medical', lastRestockedDate: daysAgoIso(4) },
        { itemCode: 'INV-104', itemName: 'Normal Saline 500ml IV', category: 'IV Fluids', quantity: 180, minStockLevel: 80, unit: 'bags', unitCost: '95.00', supplier: 'Opso Saline Ltd', lastRestockedDate: daysAgoIso(3) },
      ]);
    }

    if (await isEmpty(medicalEquipment)) {
      await db.insert(medicalEquipment).values([
        { assetCode: 'EQP-01', name: 'Mindray Patient Monitor BeneView T8', departmentName: 'ICU', modelSerial: 'MR-T8-99412', purchaseDate: '2024-02-15', warrantyExpiry: '2027-02-15', lastMaintenanceDate: daysAgoIso(20), nextMaintenanceDate: daysAgoIso(-40), status: 'operational', notes: 'Calibrated and active on ICU-01' },
        { assetCode: 'EQP-02', name: 'Siemens 500mA Digital X-Ray', departmentName: 'Radiology', modelSerial: 'SM-XR-44021', purchaseDate: '2024-01-10', warrantyExpiry: '2027-01-10', lastMaintenanceDate: daysAgoIso(35), nextMaintenanceDate: daysAgoIso(-25), status: 'operational' },
        { assetCode: 'EQP-03', name: 'Sysmex Automated Hematology Analyzer', departmentName: 'Pathology Lab', modelSerial: 'SX-550-812', purchaseDate: '2024-05-01', warrantyExpiry: '2027-05-01', lastMaintenanceDate: daysAgoIso(10), nextMaintenanceDate: daysAgoIso(-50), status: 'operational' },
        { assetCode: 'EQP-04', name: 'Drager Evita Ventilator', departmentName: 'ICU', modelSerial: 'DR-EV-1129', purchaseDate: '2024-06-20', warrantyExpiry: '2027-06-20', lastMaintenanceDate: daysAgoIso(2), nextMaintenanceDate: daysAgoIso(-5), status: 'maintenance', notes: 'Scheduled sensor calibration' },
      ]);
    }

    });

    // 10. Notifications & Audit Logs
    await runSeedBlock('notifications and audit logs', async () => {
    if (await isEmpty(notifications)) {
      await db.insert(notifications).values([
        {
          title: '2 Pending Leave Approvals',
          message: 'Tania Sultana and Shirin Akter have submitted leave requests awaiting MD approval.',
          type: 'approval',
          module: 'hr',
          isRead: false,
        },
        {
          title: 'Low Pharmacy Stock Alert',
          message: 'Ceftriaxone 1g IV (18 left) and Insulin Mixtard (14 left) are below reorder level.',
          type: 'warning',
          module: 'pharmacy',
          isRead: false,
        },
        {
          title: 'Critical Emergency Admission',
          message: 'Case ER-901 (Rahela Akter) admitted to ICU-01 under emergency respiratory care.',
          type: 'alert',
          module: 'emergency',
          isRead: false,
        },
        {
          title: 'Monthly Payroll Pending',
          message: `3 staff salary entries for ${monthKey} are ready for MD disbursement sign-off.`,
          type: 'info',
          module: 'finance',
          isRead: false,
        },
      ]);
    }

    if (await isEmpty(auditLogs)) {
      await db.insert(auditLogs).values([
        {
          actorId: 1,
          actorName: 'Syed Selim Zaman',
          actorRole: 'managing_director',
          action: 'SYSTEM_INITIALIZED',
          module: 'system',
          targetId: 'enterprise-suite',
          details: 'MD Admin Panel security, RBAC & operational modules initialized.',
          ipAddress: '127.0.0.1',
        },
      ]);
    }

    });

    await runSeedBlock('doctor portal', ensureDoctorPortalSeeded);
  } catch (err) {
    console.error('[seed:enterprise setup] failed:', err);
  }
}

