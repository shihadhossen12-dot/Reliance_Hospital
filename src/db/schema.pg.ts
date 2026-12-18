import {
  boolean,
  date,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const hospitalSettings = pgTable('hospital_settings', {
  id: serial('id').primaryKey(),
  hospitalNameBn: text('hospital_name_bn').notNull(),
  hospitalNameEn: text('hospital_name_en').notNull(),
  addressBn: text('address_bn').notNull(),
  phone: text('phone').notNull(),
  whatsapp: text('whatsapp').notNull(),
  email: text('email'),
  emergencyBadgeBn: text('emergency_badge_bn').notNull(),
  aboutBn: text('about_bn').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const departments = pgTable('departments', {
  id: serial('id').primaryKey(),
  nameBn: text('name_bn').notNull(),
  nameEn: text('name_en').notNull(),
  iconName: text('icon_name').notNull().default('Stethoscope'),
  descriptionBn: text('description_bn').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const doctors = pgTable('doctors', {
  id: serial('id').primaryKey(),
  departmentId: integer('department_id')
    .references(() => departments.id, { onDelete: 'restrict' })
    .notNull(),
  nameBn: text('name_bn').notNull(),
  nameEn: text('name_en'),
  qualificationBn: text('qualification_bn').notNull(),
  designationBn: text('designation_bn').notNull(),
  specialtyBn: text('specialty_bn').notNull(),
  roomNo: text('room_no').notNull().default('রুম-১০১'),
  consultationFee: numeric('consultation_fee', { precision: 10, scale: 2 }).notNull().default('500.00'),
  photo: text('photo').notNull(),
  bioBn: text('bio_bn'),
  bmdcNumber: text('bmdc_number'),
  experienceYears: integer('experience_years').notNull().default(8),
  phone: text('phone'),
  email: text('email'),
  passwordHash: text('password_hash'),
  signatureText: text('signature_text'),
  portalSettingsJson: text('portal_settings_json'),
  isFeatured: boolean('is_featured').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull().default('reception'), // 'chairman' | 'doctor' | 'attendance' | 'reception'
  doctorId: integer('doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  isActive: boolean('is_active').notNull().default(true),
  lastLogin: timestamp('last_login'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const doctorSchedules = pgTable(
  'doctor_schedules',
  {
    id: serial('id').primaryKey(),
    doctorId: integer('doctor_id')
      .references(() => doctors.id, { onDelete: 'cascade' })
      .notNull(),
    dayOfWeek: integer('day_of_week').notNull(), // 0=Sun .. 6=Sat
    startTime: text('start_time').notNull(), // HH:MM
    endTime: text('end_time').notNull(), // HH:MM
    slotMinutes: integer('slot_minutes').notNull().default(15),
    maxPatients: integer('max_patients').notNull().default(20),
    isActive: boolean('is_active').notNull().default(true),
  },
  (table) => [
    uniqueIndex('uq_doctor_day_start').on(table.doctorId, table.dayOfWeek, table.startTime),
  ],
);

export const appointments = pgTable(
  'appointments',
  {
    id: serial('id').primaryKey(),
    appointmentCode: text('appointment_code').notNull().unique(),
    doctorId: integer('doctor_id')
      .references(() => doctors.id, { onDelete: 'restrict' })
      .notNull(),
    appointmentDate: date('appointment_date').notNull(), // YYYY-MM-DD
    timeSlot: text('time_slot').notNull(), // HH:MM
    serialNumber: integer('serial_number').notNull(),
    patientName: text('patient_name').notNull(),
    age: integer('age').notNull(),
    sex: text('sex').notNull(), // 'পুরুষ' | 'মহিলা' | 'অন্যান্য'
    district: text('district').notNull(),
    upazila: text('upazila').notNull(),
    unionName: text('union_name').notNull(),
    village: text('village').notNull(),
    mobile: text('mobile').notNull(),
    referredBy: text('referred_by'),
    status: text('status').notNull().default('waiting'), // 'waiting' | 'confirmed' | 'called' | 'done' | 'absent' | 'cancelled'
    bookingSource: text('booking_source').notNull().default('online'), // 'online' | 'reception'
    activeSlotKey: text('active_slot_key').unique(), // doctorId|date|timeSlot when active, null when cancelled
    patientId: integer('patient_id'),
    followUpDate: date('follow_up_date'),
    notes: text('notes'),
    createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    calledAt: timestamp('called_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_doctor_date_serial').on(table.doctorId, table.appointmentDate, table.serialNumber),
  ],
);

export const staff = pgTable('staff', {
  id: serial('id').primaryKey(),
  employeeCode: text('employee_code').notNull().unique(),
  fullNameBn: text('full_name_bn').notNull(),
  designationBn: text('designation_bn').notNull(),
  departmentBn: text('department_bn').notNull(),
  mobile: text('mobile').notNull(),
  shiftName: text('shift_name').notNull().default('সকাল (০৮:০০ - ১৬:০০)'),
  email: text('email'),
  baseSalary: numeric('base_salary', { precision: 10, scale: 2 }).notNull().default('18000.00'),
  allowance: numeric('allowance', { precision: 10, scale: 2 }).notNull().default('2000.00'),
  joinDate: date('join_date').default('2025-01-01'),
  performanceScore: integer('performance_score').notNull().default(90),
  passwordHash: text('password_hash'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const staffAttendance = pgTable(
  'staff_attendance',
  {
    id: serial('id').primaryKey(),
    staffId: integer('staff_id')
      .references(() => staff.id, { onDelete: 'cascade' })
      .notNull(),
    attendanceDate: date('attendance_date').notNull(),
    checkInTime: text('check_in_time'),
    checkOutTime: text('check_out_time'),
    status: text('status').notNull().default('present'), // 'present' | 'late' | 'absent' | 'leave'
    earlyLeave: boolean('early_leave').notNull().default(false),
    remarks: text('remarks'),
    recordedBy: integer('recorded_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uq_staff_date').on(table.staffId, table.attendanceDate)],
);

export const sliders = pgTable('sliders', {
  id: serial('id').primaryKey(),
  titleBn: text('title_bn').notNull(),
  subtitleBn: text('subtitle_bn').notNull(),
  messageBn: text('message_bn').notNull(),
  speakerNameBn: text('speaker_name_bn').notNull(),
  speakerRoleBn: text('speaker_role_bn').notNull(),
  imagePath: text('image_path').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const notices = pgTable('notices', {
  id: serial('id').primaryKey(),
  noticeTextBn: text('notice_text_bn').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const services = pgTable('services', {
  id: serial('id').primaryKey(),
  titleBn: text('title_bn').notNull(),
  categoryBn: text('category_bn').notNull(),
  descriptionBn: text('description_bn').notNull(),
  iconName: text('icon_name').notNull().default('HeartPulse'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const campaigns = pgTable('campaigns', {
  id: serial('id').primaryKey(),
  titleBn: text('title_bn').notNull(),
  campaignDate: date('campaign_date').notNull(),
  locationBn: text('location_bn').notNull(),
  descriptionBn: text('description_bn').notNull(),
  imagePath: text('image_path').notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const healthTips = pgTable('health_tips', {
  id: serial('id').primaryKey(),
  titleBn: text('title_bn').notNull(),
  summaryBn: text('summary_bn').notNull(),
  authorBn: text('author_bn').notNull(),
  publishedDate: date('published_date').notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const gallery = pgTable('gallery', {
  id: serial('id').primaryKey(),
  titleBn: text('title_bn').notNull(),
  categoryBn: text('category_bn').notNull(),
  imagePath: text('image_path').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  mobile: text('mobile').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================
// ENTERPRISE MD ADMIN PANEL & STAFF PORTAL TABLES
// ============================================================

export const patients = pgTable('patients', {
  id: serial('id').primaryKey(),
  patientCode: text('patient_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  age: integer('age').notNull(),
  gender: text('gender').notNull(),
  phone: text('phone').notNull(),
  address: text('address').notNull(),
  bloodGroup: text('blood_group'),
  allergies: text('allergies'),
  medicalHistory: text('medical_history'),
  currentMedications: text('current_medications'),
  emergencyContact: text('emergency_contact'),
  assignedDoctorId: integer('assigned_doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  departmentId: integer('department_id').references(() => departments.id, { onDelete: 'set null' }),
  patientType: text('patient_type').notNull().default('outpatient'), // 'outpatient' | 'admitted' | 'discharged' | 'emergency'
  diagnosisSummary: text('diagnosis_summary'),
  visitDate: date('visit_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wardsBeds = pgTable('wards_beds', {
  id: serial('id').primaryKey(),
  bedCode: text('bed_code').notNull().unique(),
  wardName: text('ward_name').notNull(),
  bedType: text('bed_type').notNull().default('General'), // 'General' | 'Cabin' | 'ICU' | 'NICU' | 'Emergency'
  dailyCharge: numeric('daily_charge', { precision: 10, scale: 2 }).notNull().default('1500.00'),
  status: text('status').notNull().default('available'), // 'available' | 'occupied' | 'maintenance'
  patientId: integer('patient_id').references(() => patients.id, { onDelete: 'set null' }),
  patientName: text('patient_name'),
  doctorId: integer('doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  admittedAt: timestamp('admitted_at'),
  notes: text('notes'),
});

export const emergencyCases = pgTable('emergency_cases', {
  id: serial('id').primaryKey(),
  caseCode: text('case_code').notNull().unique(),
  patientName: text('patient_name').notNull(),
  age: integer('age').notNull(),
  gender: text('gender').notNull(),
  phone: text('phone').notNull(),
  triageLevel: text('triage_level').notNull().default('urgent'), // 'critical' | 'urgent' | 'moderate'
  chiefComplaint: text('chief_complaint').notNull(),
  assignedDoctorId: integer('assigned_doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  bedId: integer('bed_id').references(() => wardsBeds.id, { onDelete: 'set null' }),
  status: text('status').notNull().default('active'), // 'active' | 'stabilized' | 'admitted' | 'discharged'
  arrivalTime: timestamp('arrival_time').defaultNow().notNull(),
  notes: text('notes'),
});

export const staffLeaves = pgTable('staff_leaves', {
  id: serial('id').primaryKey(),
  staffId: integer('staff_id')
    .references(() => staff.id, { onDelete: 'cascade' })
    .notNull(),
  leaveType: text('leave_type').notNull().default('casual'), // 'sick' | 'casual' | 'annual' | 'emergency'
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  daysCount: integer('days_count').notNull().default(1),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const staffPayroll = pgTable(
  'staff_payroll',
  {
    id: serial('id').primaryKey(),
    staffId: integer('staff_id')
      .references(() => staff.id, { onDelete: 'cascade' })
      .notNull(),
    salaryMonth: text('salary_month').notNull(), // YYYY-MM
    baseSalary: numeric('base_salary', { precision: 10, scale: 2 }).notNull(),
    allowances: numeric('allowances', { precision: 10, scale: 2 }).notNull().default('0.00'),
    bonus: numeric('bonus', { precision: 10, scale: 2 }).notNull().default('0.00'),
    deductions: numeric('deductions', { precision: 10, scale: 2 }).notNull().default('0.00'),
    netSalary: numeric('net_salary', { precision: 10, scale: 2 }).notNull(),
    paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'paid'
    paidAt: timestamp('paid_at'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uq_staff_payroll_month').on(table.staffId, table.salaryMonth)],
);

export const financeTransactions = pgTable('finance_transactions', {
  id: serial('id').primaryKey(),
  txnCode: text('txn_code').notNull().unique(),
  type: text('type').notNull(), // 'income' | 'expense'
  category: text('category').notNull(), // 'consultation' | 'pathology' | 'pharmacy' | 'admission_bed' | 'salary' | 'equipment' | 'utilities' | 'other'
  title: text('title').notNull(),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  paymentMethod: text('payment_method').notNull().default('cash'), // 'cash' | 'card' | 'bkash' | 'nagad' | 'bank'
  status: text('status').notNull().default('paid'), // 'paid' | 'pending' | 'partial'
  patientName: text('patient_name'),
  doctorId: integer('doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  departmentId: integer('department_id').references(() => departments.id, { onDelete: 'set null' }),
  recordedBy: text('recorded_by'),
  txnDate: date('txn_date').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pharmacyMedicines = pgTable('pharmacy_medicines', {
  id: serial('id').primaryKey(),
  medicineCode: text('medicine_code').notNull().unique(),
  name: text('name').notNull(),
  genericName: text('generic_name').notNull(),
  category: text('category').notNull(),
  manufacturer: text('manufacturer').notNull(),
  stockQty: integer('stock_qty').notNull().default(0),
  reorderLevel: integer('reorder_level').notNull().default(20),
  unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
  expiryDate: date('expiry_date').notNull(),
  batchNo: text('batch_no').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const labTests = pgTable('lab_tests', {
  id: serial('id').primaryKey(),
  testCode: text('test_code').notNull().unique(),
  patientName: text('patient_name').notNull(),
  patientPhone: text('patient_phone').notNull(),
  doctorName: text('doctor_name').notNull(),
  testName: text('test_name').notNull(),
  category: text('category').notNull(),
  fee: numeric('fee', { precision: 10, scale: 2 }).notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'sample_collected' | 'processing' | 'completed'
  resultSummary: text('result_summary'),
  orderedDate: date('ordered_date').notNull(),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inventoryItems = pgTable('inventory_items', {
  id: serial('id').primaryKey(),
  itemCode: text('item_code').notNull().unique(),
  itemName: text('item_name').notNull(),
  category: text('category').notNull(),
  quantity: integer('quantity').notNull().default(0),
  minStockLevel: integer('min_stock_level').notNull().default(10),
  unit: text('unit').notNull().default('pcs'),
  unitCost: numeric('unit_cost', { precision: 10, scale: 2 }).notNull(),
  supplier: text('supplier').notNull(),
  lastRestockedDate: date('last_restocked_date').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const medicalEquipment = pgTable('medical_equipment', {
  id: serial('id').primaryKey(),
  assetCode: text('asset_code').notNull().unique(),
  name: text('name').notNull(),
  departmentName: text('department_name').notNull(),
  modelSerial: text('model_serial').notNull(),
  purchaseDate: date('purchase_date').notNull(),
  warrantyExpiry: date('warranty_expiry'),
  lastMaintenanceDate: date('last_maintenance_date'),
  nextMaintenanceDate: date('next_maintenance_date'),
  status: text('status').notNull().default('operational'), // 'operational' | 'maintenance' | 'out_of_order'
  notes: text('notes'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const patientReviews = pgTable('patient_reviews', {
  id: serial('id').primaryKey(),
  patientName: text('patient_name').notNull(),
  treatmentDept: text('treatment_dept').notNull(),
  rating: integer('rating').notNull().default(5),
  reviewText: text('review_text').notNull(),
  isApproved: boolean('is_approved').notNull().default(true),
  isFeatured: boolean('is_featured').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminAccounts = pgTable('admin_accounts', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  title: text('title').notNull(),
  photoUrl: text('photo_url'),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('managing_director'), // 'managing_director' | 'admin' | 'hr' | 'accounts' | 'doctor' | 'reception' | 'staff'
  twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
  twoFactorPinHash: text('two_factor_pin_hash'),
  isActive: boolean('is_active').notNull().default(true),
  lastLogin: timestamp('last_login'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rolePermissions = pgTable('role_permissions', {
  id: serial('id').primaryKey(),
  role: text('role').notNull().unique(),
  label: text('label').notNull(),
  description: text('description').notNull(),
  permissionsJson: text('permissions_json').notNull(), // JSON array of permission keys
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorId: integer('actor_id'),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  module: text('module').notNull(),
  targetId: text('target_id'),
  details: text('details'),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  securityRequire2FA: boolean('security_require_2fa').notNull().default(false),
  sessionTimeoutMinutes: integer('session_timeout_minutes').notNull().default(480),
  lateThresholdTime: text('late_threshold_time').notNull().default('08:15'),
  earlyLeaveThresholdTime: text('early_leave_threshold_time').notNull().default('15:45'),
  backupLastAt: timestamp('backup_last_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('info'), // 'info' | 'warning' | 'alert' | 'approval'
  module: text('module').notNull().default('system'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================
// PROFESSIONAL DOCTOR PORTAL TABLES
// ============================================================

export const consultations = pgTable('consultations', {
  id: serial('id').primaryKey(),
  consultationCode: text('consultation_code').notNull().unique(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  patientId: integer('patient_id')
    .references(() => patients.id, { onDelete: 'cascade' })
    .notNull(),
  appointmentId: integer('appointment_id').references(() => appointments.id, { onDelete: 'set null' }),
  visitDate: date('visit_date').notNull(),
  chiefComplaints: text('chief_complaints').notNull().default(''),
  historyOfPresentIllness: text('history_of_present_illness').default(''),
  physicalExamination: text('physical_examination').default(''),
  bloodPressure: text('blood_pressure').default(''),
  pulseRate: text('pulse_rate').default(''),
  temperature: text('temperature').default(''),
  respiratoryRate: text('respiratory_rate').default(''),
  oxygenSaturation: text('oxygen_saturation').default(''),
  height: text('height').default(''),
  weight: text('weight').default(''),
  diagnosis: text('diagnosis').default(''),
  clinicalNotes: text('clinical_notes').default(''),
  treatmentPlan: text('treatment_plan').default(''),
  investigationRecommendations: text('investigation_recommendations').default(''),
  followUpDate: date('follow_up_date'),
  status: text('status').notNull().default('draft'), // 'draft' | 'finalized'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const prescriptions = pgTable('prescriptions', {
  id: serial('id').primaryKey(),
  prescriptionCode: text('prescription_code').notNull().unique(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  patientId: integer('patient_id')
    .references(() => patients.id, { onDelete: 'cascade' })
    .notNull(),
  consultationId: integer('consultation_id').references(() => consultations.id, { onDelete: 'set null' }),
  appointmentId: integer('appointment_id').references(() => appointments.id, { onDelete: 'set null' }),
  prescriptionDate: date('prescription_date').notNull(),
  chiefComplaints: text('chief_complaints').default(''),
  diagnosis: text('diagnosis').default(''),
  clinicalFindings: text('clinical_findings').default(''),
  investigationAdvice: text('investigation_advice').default(''),
  medicinesJson: text('medicines_json').notNull().default('[]'),
  generalAdvice: text('general_advice').default(''),
  followUpDate: date('follow_up_date'),
  status: text('status').notNull().default('draft'), // 'draft' | 'finalized'
  version: integer('version').notNull().default(1),
  parentPrescriptionId: integer('parent_prescription_id'),
  amendmentReason: text('amendment_reason'),
  finalizedAt: timestamp('finalized_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const prescriptionVersions = pgTable('prescription_versions', {
  id: serial('id').primaryKey(),
  prescriptionId: integer('prescription_id')
    .references(() => prescriptions.id, { onDelete: 'cascade' })
    .notNull(),
  version: integer('version').notNull(),
  snapshotJson: text('snapshot_json').notNull(),
  changedByDoctorId: integer('changed_by_doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  changeReason: text('change_reason').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const followUps = pgTable('follow_ups', {
  id: serial('id').primaryKey(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  patientId: integer('patient_id')
    .references(() => patients.id, { onDelete: 'cascade' })
    .notNull(),
  appointmentId: integer('appointment_id').references(() => appointments.id, { onDelete: 'set null' }),
  prescriptionId: integer('prescription_id').references(() => prescriptions.id, { onDelete: 'set null' }),
  followUpDate: date('follow_up_date').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('scheduled'), // 'scheduled' | 'completed' | 'missed' | 'cancelled'
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const doctorLeaveRequests = pgTable('doctor_leave_requests', {
  id: serial('id').primaryKey(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  leaveType: text('leave_type').notNull().default('casual'), // 'casual' | 'sick' | 'annual' | 'emergency' | 'conference'
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  daysCount: integer('days_count').notNull().default(1),
  reason: text('reason').notNull(),
  attachmentName: text('attachment_name'),
  attachmentData: text('attachment_data'),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const doctorScheduleRequests = pgTable('doctor_schedule_requests', {
  id: serial('id').primaryKey(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  requestType: text('request_type').notNull().default('update_slot'), // 'add_slot' | 'update_slot' | 'off_day' | 'visiting_hours'
  dayOfWeek: integer('day_of_week'), // 0=Sun..6=Sat
  targetDate: date('target_date'),
  startTime: text('start_time'),
  endTime: text('end_time'),
  slotMinutes: integer('slot_minutes').default(15),
  maxPatients: integer('max_patients').default(20),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const doctorProfileChangeRequests = pgTable('doctor_profile_change_requests', {
  id: serial('id').primaryKey(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  requestedChangesJson: text('requested_changes_json').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const doctorNotifications = pgTable('doctor_notifications', {
  id: serial('id').primaryKey(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('new_appointment'), // 'new_appointment' | 'cancellation' | 'reschedule' | 'follow_up' | 'leave_approval' | 'schedule_approval' | 'announcement' | 'emergency'
  isRead: boolean('is_read').notNull().default(false),
  relatedId: text('related_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appointmentActionRequests = pgTable('appointment_action_requests', {
  id: serial('id').primaryKey(),
  appointmentId: integer('appointment_id')
    .references(() => appointments.id, { onDelete: 'cascade' })
    .notNull(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  requestType: text('request_type').notNull(), // 'reschedule' | 'cancel'
  requestedDate: date('requested_date'),
  requestedTimeSlot: text('requested_time_slot'),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
