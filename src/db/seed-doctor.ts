import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  appointments,
  consultations,
  doctorLeaveRequests,
  doctorNotifications,
  doctorSchedules,
  doctors,
  followUps,
  patients,
  prescriptionVersions,
  prescriptions,
} from './schema.ts';
import { hashPassword } from '../lib/admin-auth.ts';
import { getDhakaToday } from './queries.ts';

function offsetIsoDate(daysOffset: number): string {
  const today = getDhakaToday();
  const [y, m, d] = today.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + daysOffset * 86400000);
  return dt.toISOString().slice(0, 10);
}

export async function ensureDoctorPortalSeeded(): Promise<void> {
  try {
    const today = getDhakaToday();
    const allDoctors = await db.select().from(doctors);
    if (allDoctors.length === 0) return;

    const doctorPasswords: Array<{ aliases: string[]; password: string }> = [
      { aliases: ['মাহবুব', 'mahbub'], password: 'Mahbub@2027' },
      { aliases: ['পুনম', 'punom', 'punam'], password: 'Punom@2027' },
      { aliases: ['সাকেরা', 'sakera'], password: 'Sakera@2027' },
      { aliases: ['মোস্তফা জামাল', 'mustofa jamal'], password: 'Jamal@2027' },
      { aliases: ['মতিউর', 'motiur'], password: 'Motiur@2027' },
      { aliases: ['বিপ্লব', 'biplop', 'biplab'], password: 'Biplop@2027' },
      { aliases: ['হারুন', 'harun'], password: 'Harun@2027' },
      { aliases: ['নাঈমা', 'naima'], password: 'Naima@2027' },
      { aliases: ['শফিউল আলম বাবুল', 'বাবুল', 'babul'], password: 'Babul@2027' },
      { aliases: ['শাফী', 'shafi'], password: 'Shafi@2027' },
      { aliases: ['সালমা', 'নীলা', 'nila'], password: 'Nila@2027' },
      { aliases: ['হাসনাত', 'hasnat'], password: 'Hasnat@2027' },
      { aliases: ['আরিফ', 'arif'], password: 'Arif@2027' },
      { aliases: ['রীপা', 'রিপা', 'ripa', 'হালিমা'], password: 'Ripa@2027' },
    ];

    for (const doc of allDoctors) {
      const doctorName = `${doc.nameBn} ${doc.nameEn || ''}`.toLowerCase();
      const passwordConfig = doctorPasswords.find(({ aliases }) =>
        aliases.some((alias) => doctorName.includes(alias.toLowerCase())),
      );
      if (passwordConfig) {
        await db.update(doctors).set({ passwordHash: hashPassword(passwordConfig.password) }).where(eq(doctors.id, doc.id));
      }
    }

    // Ensure every doctor has login credentials, BMDC registration, experience, contact
    for (let i = 0; i < allDoctors.length; i++) {
      const doc = allDoctors[i];
      const updates: Partial<typeof doctors.$inferInsert> = {};
      if (!doc.bmdcNumber) updates.bmdcNumber = `BMDC-A-${42100 + doc.id * 137}`;
      if (!doc.phone) updates.phone = `01711${String(300000 + doc.id * 111).slice(0, 6)}`;
      if (!doc.email) {
        const slug = (doc.nameEn || `doctor${doc.id}`)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '.')
          .replace(/^\.+|\.+$/g, '');
        updates.email = `${slug || `dr.${doc.id}`}@reliancehospital.com`;
      }
      if (!doc.signatureText) updates.signatureText = doc.nameEn || doc.nameBn;
      if (!doc.experienceYears) updates.experienceYears = 6 + (i % 12);

      if (Object.keys(updates).length > 0) {
        await db.update(doctors).set(updates).where(eq(doctors.id, doc.id));
      }
    }

    // Enrich existing seeded patients with clinical fields if empty
    const existingPatients = await db.select().from(patients);
    for (let i = 0; i < existingPatients.length; i++) {
      const p = existingPatients[i];
      if (!p.allergies && !p.medicalHistory && !p.currentMedications) {
        const sampleClinical = [
          {
            allergies: 'Penicillin (Mild Rash)',
            medicalHistory: 'Hypertension (8 years), Mild Dyslipidemia',
            currentMedications: 'Amlodipine 5mg (1+0+0), Atorvastatin 10mg (0+0+1)',
            emergencyContact: '01712345699 (Son)',
          },
          {
            allergies: 'No known drug allergies (NKDA)',
            medicalHistory: 'Gestational Diabetes Mellitus (Resolved), Previous LSCS',
            currentMedications: 'Calcium + Vitamin D3 (0+1+0), Iron + Folic Acid (0+0+1)',
            emergencyContact: '01812345688 (Husband)',
          },
          {
            allergies: 'Sulfa drugs',
            medicalHistory: 'Type 2 Diabetes Mellitus (4 years), GERD',
            currentMedications: 'Metformin 500mg (1+0+1), Esomeprazole 20mg (1+0+1)',
            emergencyContact: '01912345677 (Spouse)',
          },
          {
            allergies: 'NSAIDs (Bronchospasm)',
            medicalHistory: 'COPD / Bronchial Asthma (12 years), Hypertension',
            currentMedications: 'Salbutamol + Ipratropium Nebulization, Montelukast 10mg (0+0+1)',
            emergencyContact: '01612345666 (Daughter)',
          },
          {
            allergies: 'NKDA',
            medicalHistory: 'Right Ankle Soft Tissue Injury (Recovered)',
            currentMedications: 'None currently',
            emergencyContact: '01512345655 (Brother)',
          },
        ];
        const info = sampleClinical[i % sampleClinical.length];
        await db.update(patients).set(info).where(eq(patients.id, p.id));
      }
    }

    // Seed sample appointments for doctors if none exist today so dashboards have real DB data
    await db.delete(appointments).where(sql`${appointments.appointmentCode} like 'RSH-%'`);
    const apptCountRes = await db.select({ count: sql<number>`count(*)` }).from(appointments);
    if (false) {
      const schedules = await db.select().from(doctorSchedules);
      const apptRows: Array<typeof appointments.$inferInsert> = [];
      let seq = 1;
      for (let dIdx = 0; dIdx < Math.min(allDoctors.length, 4); dIdx++) {
        const doc = allDoctors[dIdx];
        const docSched = schedules.find((s) => s.doctorId === doc.id);
        const baseStart = docSched?.startTime || '10:00';
        const [bh, bm] = baseStart.split(':').map(Number);

        const statuses = ['done', 'called', 'waiting', 'waiting', 'confirmed'] as const;
        for (let k = 0; k < 4; k++) {
          const pat = existingPatients[(dIdx + k) % existingPatients.length];
          const totalMin = bh * 60 + bm + k * 15;
          const slot = `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
          const targetDate = k === 3 ? offsetIsoDate(1) : today;
          const serial = k === 3 ? 1 : k + 1;
          const status = k === 3 ? 'confirmed' : statuses[k];
          apptRows.push({
            appointmentCode: `RSH-${targetDate.replace(/-/g, '').slice(2)}-${doc.id}${serial}-${1000 + seq}`,
            doctorId: doc.id,
            patientId: pat.id,
            appointmentDate: targetDate,
            timeSlot: slot,
            serialNumber: serial,
            patientName: pat.fullName,
            age: pat.age,
            sex: pat.gender,
            district: 'জামালপুর',
            upazila: 'জামালপুর সদর',
            unionName: 'পৌরসভা',
            village: pat.address,
            mobile: pat.phone,
            status,
            bookingSource: k % 2 === 0 ? 'online' : 'reception',
            activeSlotKey: `${doc.id}|${targetDate}|${slot}`,
            calledAt: status === 'called' || status === 'done' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null,
            completedAt: status === 'done' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null,
          });
          seq++;
        }

        // Also add 2 past appointments for weekly chart realism
        for (let pastDay = 1; pastDay <= 2; pastDay++) {
          const pat = existingPatients[(dIdx + pastDay) % existingPatients.length];
          const pDate = offsetIsoDate(-pastDay);
          const slot = `${String(bh).padStart(2, '0')}:${String(bm).padStart(2, '0')}`;
          apptRows.push({
            appointmentCode: `RSH-${pDate.replace(/-/g, '').slice(2)}-${doc.id}1-${2000 + seq}`,
            doctorId: doc.id,
            patientId: pat.id,
            appointmentDate: pDate,
            timeSlot: slot,
            serialNumber: 1,
            patientName: pat.fullName,
            age: pat.age,
            sex: pat.gender,
            district: 'জামালপুর',
            upazila: 'জামালপুর সদর',
            unionName: 'পৌরসভা',
            village: pat.address,
            mobile: pat.phone,
            status: 'done',
            bookingSource: 'online',
            activeSlotKey: `${doc.id}|${pDate}|${slot}`,
            calledAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
            completedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
          });
          seq++;
        }
      }
      if (apptRows.length > 0) {
        await db.insert(appointments).ignore().values(apptRows);
      }
    }

    // Seed consultations if empty
    const consultCountRes = await db.select({ count: sql<number>`count(*)` }).from(consultations);
    if (Number(consultCountRes[0]?.count ?? 0) === 0 && existingPatients.length > 0) {
      const doc1 = allDoctors[0];
      const pat1 = existingPatients[0];
      const pat2 = existingPatients[1] ?? existingPatients[0];

      const insertedConsults = await db
        .insert(consultations)
        .values([
          {
            consultationCode: `CON-${today.replace(/-/g, '').slice(2)}-101`,
            doctorId: doc1.id,
            patientId: pat1.id,
            visitDate: today,
            chiefComplaints: 'Chest tightness on exertion and occasional dizziness for 3 days.',
            historyOfPresentIllness: 'Known hypertensive patient on irregular medication. Reports mild dyspnea while climbing stairs.',
            physicalExamination: 'Alert, oriented. Mild pedal edema absent. Heart sounds S1+S2 audible, no murmur. Lungs clear bilaterally.',
            bloodPressure: '150/95 mmHg',
            pulseRate: '84 bpm',
            temperature: '98.4 °F',
            respiratoryRate: '18 /min',
            oxygenSaturation: '97%',
            height: '168 cm',
            weight: '74 kg',
            diagnosis: 'Essential Hypertension (Uncontrolled), Rule out IHD',
            clinicalNotes: 'Advised low-salt diet, daily BP charting, and ECG + Troponin-I evaluation.',
            treatmentPlan: 'Continue Amlodipine 5mg OD, add Losartan 50mg OD, review with ECG & Lipid Profile.',
            investigationRecommendations: '12-Lead ECG, Troponin-I, Fasting Lipid Profile, Serum Creatinine',
            followUpDate: offsetIsoDate(7),
            status: 'finalized',
          },
          {
            consultationCode: `CON-${today.replace(/-/g, '').slice(2)}-102`,
            doctorId: doc1.id,
            patientId: pat2.id,
            visitDate: offsetIsoDate(-2),
            chiefComplaints: 'Routine post-operative follow-up & mild epigastric discomfort.',
            historyOfPresentIllness: 'Patient recovering well post-procedure. Mild acidity after meals.',
            physicalExamination: 'Wound clean, dry, healing well. Abdomen soft, non-tender.',
            bloodPressure: '118/76 mmHg',
            pulseRate: '76 bpm',
            temperature: '98.2 °F',
            respiratoryRate: '16 /min',
            oxygenSaturation: '99%',
            height: '156 cm',
            weight: '58 kg',
            diagnosis: 'Post-operative Recovery with Mild Dyspepsia',
            clinicalNotes: 'Satisfactory healing. Advised adequate hydration and light diet.',
            treatmentPlan: 'Continue oral PPI before breakfast for 14 days.',
            investigationRecommendations: 'CBC, RBS at next visit',
            followUpDate: offsetIsoDate(5),
            status: 'finalized',
          },
        ])
        .returning();

      // Seed prescriptions + version snapshot
      const rxCountRes = await db.select({ count: sql<number>`count(*)` }).from(prescriptions);
      if (Number(rxCountRes[0]?.count ?? 0) === 0 && insertedConsults.length > 0) {
        const meds = [
          {
            name: 'Tab. Amlovas 5mg (Amlodipine)',
            dosage: '5 mg',
            frequency: '1+0+0 (সকালে)',
            duration: '৩০ দিন',
            instructions: 'খাবারের পর প্রতিদিন সকালে',
          },
          {
            name: 'Tab. Losartil 50mg (Losartan Potassium)',
            dosage: '50 mg',
            frequency: '0+0+1 (রাতে)',
            duration: '৩০ দিন',
            instructions: 'রাতের খাবারের পর',
          },
          {
            name: 'Tab. Sergel 20mg (Esomeprazole)',
            dosage: '20 mg',
            frequency: '1+0+1',
            duration: '১৪ দিন',
            instructions: 'সকাল ও রাতের খাবারের ৩০ মিনিট আগে',
          },
        ];

        const [rx] = await db
          .insert(prescriptions)
          .values({
            prescriptionCode: `RX-${today.replace(/-/g, '').slice(2)}-1001`,
            doctorId: doc1.id,
            patientId: pat1.id,
            consultationId: insertedConsults[0].id,
            prescriptionDate: today,
            chiefComplaints: 'বুকে চাপ অনুভব এবং মাথা ঘোরা (৩ দিন)',
            diagnosis: 'Essential Hypertension (Uncontrolled)',
            clinicalFindings: 'BP: 150/95 mmHg, Pulse: 84 bpm, SpO2: 97%',
            investigationAdvice: '12-Lead ECG, Troponin-I, Lipid Profile, Serum Creatinine',
            medicinesJson: JSON.stringify(meds),
            generalAdvice: 'লবণ কম খাবেন, নিয়মিত রক্তচাপ মাপবেন এবং প্রতিদিন ৩০ মিনিট হালকা হাঁটবেন।',
            followUpDate: offsetIsoDate(7),
            status: 'finalized',
            version: 1,
            finalizedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
          })
          .returning();

        await db.insert(prescriptionVersions).values({
          prescriptionId: rx.id,
          version: 1,
          snapshotJson: JSON.stringify(rx),
          changedByDoctorId: doc1.id,
          changeReason: 'Initial finalized prescription',
        });

        // Also seed a draft prescription
        await db.insert(prescriptions).values({
          prescriptionCode: `RX-${today.replace(/-/g, '').slice(2)}-1002`,
          doctorId: doc1.id,
          patientId: pat2.id,
          consultationId: insertedConsults[1]?.id ?? null,
          prescriptionDate: today,
          chiefComplaints: 'Post-operative checkup & mild acidity',
          diagnosis: 'Post-operative Recovery',
          clinicalFindings: 'BP: 118/76 mmHg, Afebrile',
          investigationAdvice: 'CBC, RBS',
          medicinesJson: JSON.stringify([meds[2]]),
          generalAdvice: 'পর্যাপ্ত পানি পান করুন ও সময়মতো খাবার গ্রহণ করুন।',
          followUpDate: offsetIsoDate(5),
          status: 'draft',
          version: 1,
        });
      }

      // Seed follow-ups
      const fuCountRes = await db.select({ count: sql<number>`count(*)` }).from(followUps);
      if (Number(fuCountRes[0]?.count ?? 0) === 0) {
        await db.insert(followUps).values([
          {
            doctorId: doc1.id,
            patientId: pat1.id,
            followUpDate: offsetIsoDate(7),
            reason: 'Review BP chart, ECG & Lipid Profile results',
            status: 'scheduled',
            notes: 'Check response to Losartan 50mg addition',
          },
          {
            doctorId: doc1.id,
            patientId: pat2.id,
            followUpDate: today,
            reason: 'Post-operative wound inspection & CBC review',
            status: 'scheduled',
            notes: 'Due today',
          },
        ]);
      }

      // Seed a sample leave request & notifications for doc1
      const leaveCountRes = await db.select({ count: sql<number>`count(*)` }).from(doctorLeaveRequests);
      if (Number(leaveCountRes[0]?.count ?? 0) === 0) {
        await db.insert(doctorLeaveRequests).values({
          doctorId: doc1.id,
          leaveType: 'conference',
          startDate: offsetIsoDate(10),
          endDate: offsetIsoDate(11),
          daysCount: 2,
          reason: 'National Cardiology & Internal Medicine Annual CME Conference, Dhaka',
          status: 'pending',
        });
      }

      const notifCountRes = await db.select({ count: sql<number>`count(*)` }).from(doctorNotifications);
      if (Number(notifCountRes[0]?.count ?? 0) === 0) {
        await db.insert(doctorNotifications).values(
          allDoctors.slice(0, 6).flatMap((d) => [
            {
              doctorId: d.id,
              title: 'নতুন অ্যাপয়েন্টমেন্ট নিশ্চিত হয়েছে',
              message: `আজকের চেম্বার সেশনের জন্য নতুন রোগীর সিরিয়াল যুক্ত হয়েছে (${d.roomNo})।`,
              category: 'new_appointment',
              isRead: false,
            },
            {
              doctorId: d.id,
              title: 'ফলো-আপ রিমাইন্ডার',
              message: 'আপনার ১ জন রোগীর ফলো-আপ পরিদর্শন আজ নির্ধারিত রয়েছে।',
              category: 'follow_up',
              isRead: false,
            },
            {
              doctorId: d.id,
              title: 'ডাক্তার পোর্টাল নিরাপত্তা নির্দেশিকা',
              message: 'অনুগ্রহ করে প্রেসক্রিপশন চূড়ান্ত করার আগে রোগীর অ্যালার্জি ও বর্তমান ওষুধ যাচাই করুন।',
              category: 'announcement',
              isRead: true,
            },
          ]),
        );
      }
    }
  } catch (err) {
    console.error('Doctor portal seed check failed:', err);
  }
}

