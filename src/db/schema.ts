import {
  boolean,
  date,
  decimal,
  int,
  longtext,
  mysqlTable,
  text,
  varchar,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/mysql-core';

export const hospitalSettings = mysqlTable('hospital_settings', {
  id: int('id').autoincrement().primaryKey(),
  hospitalNameBn: text('hospital_name_bn').notNull(),
  hospitalNameEn: text('hospital_name_en').notNull(),
  addressBn: text('address_bn').notNull(),
  phone: text('phone').notNull(),
  whatsapp: text('whatsapp').notNull(),
  email: text('email'),
  emergencyBadgeBn: text('emergency_badge_bn').notNull(),
  aboutBn: text('about_bn').notNull(),
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const departments = mysqlTable('departments', {
  id: int('id').autoincrement().primaryKey(),
  nameBn: text('name_bn').notNull(),
  nameEn: text('name_en').notNull(),
  iconName: text('icon_name').notNull().default('Stethoscope'),
  descriptionBn: text('description_bn').notNull(),
  sortOrder: int('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const doctors = mysqlTable('doctors', {
  id: int('id').autoincrement().primaryKey(),
  departmentId: int('department_id')
    .references(() => departments.id, { onDelete: 'restrict' })
    .notNull(),
  nameBn: text('name_bn').notNull(),
  nameEn: text('name_en'),
  qualificationBn: text('qualification_bn').notNull(),
  designationBn: text('designation_bn').notNull(),
  specialtyBn: text('specialty_bn').notNull(),
  roomNo: text('room_no').notNull().default('Ã Â¦Â°Ã Â§ÂÃ Â¦Â®-Ã Â§Â§Ã Â§Â¦Ã Â§Â§'),
  consultationFee: decimal('consultation_fee', { precision: 10, scale: 2 }).notNull().default('500.00'),
  photo: text('photo').notNull(),
  bioBn: text('bio_bn'),
  bmdcNumber: text('bmdc_number'),
  experienceYears: int('experience_years').notNull().default(8),
  phone: text('phone'),
  email: text('email'),
  passwordHash: text('password_hash'),
  signatureText: text('signature_text'),
  portalSettingsJson: text('portal_settings_json'),
  isFeatured: boolean('is_featured').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const users = mysqlTable('users', {
  id: int('id').autoincrement().primaryKey(),
  uid: varchar('uid', { length: 255 }).notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull().default('reception'), // 'chairman' | 'doctor' | 'attendance' | 'reception'
  doctorId: int('doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  isActive: boolean('is_active').notNull().default(true),
  lastLogin: timestamp('last_login', { mode: 'string' }),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const doctorSchedules = mysqlTable(
  'doctor_schedules',
  {
    id: int('id').autoincrement().primaryKey(),
    doctorId: int('doctor_id')
      .references(() => doctors.id, { onDelete: 'cascade' })
      .notNull(),
    dayOfWeek: int('day_of_week').notNull(), // 0=Sun .. 6=Sat
    startTime: varchar('start_time', { length: 10 }).notNull(), // HH:MM
    endTime: text('end_time').notNull(), // HH:MM
    slotMinutes: int('slot_minutes').notNull().default(15),
    maxPatients: int('max_patients').notNull().default(20),
    isActive: boolean('is_active').notNull().default(true),
  },
  (table) => [
    uniqueIndex('uq_doctor_day_start').on(table.doctorId, table.dayOfWeek, table.startTime),
  ],
);

export const appointments = mysqlTable(
  'appointments',
  {
    id: int('id').autoincrement().primaryKey(),
    appointmentCode: varchar('appointment_code', { length: 255 }).notNull().unique(),
    doctorId: int('doctor_id')
      .references(() => doctors.id, { onDelete: 'restrict' })
      .notNull(),
    appointmentDate: date('appointment_date', { mode: 'string' }).notNull(), // YYYY-MM-DD
    timeSlot: text('time_slot').notNull(), // HH:MM
    serialNumber: int('serial_number').notNull(),
    patientName: text('patient_name').notNull(),
    age: int('age').notNull(),
    sex: text('sex').notNull(), // 'Ã Â¦ÂªÃ Â§ÂÃ Â¦Â°Ã Â§ÂÃ Â¦Â·' | 'Ã Â¦Â®Ã Â¦Â¹Ã Â¦Â¿Ã Â¦Â²Ã Â¦Â¾' | 'Ã Â¦â€¦Ã Â¦Â¨Ã Â§ÂÃ Â¦Â¯Ã Â¦Â¾Ã Â¦Â¨Ã Â§ÂÃ Â¦Â¯'
    district: text('district').notNull(),
    upazila: text('upazila').notNull(),
    unionName: text('union_name').notNull(),
    village: text('village').notNull(),
    mobile: text('mobile').notNull(),
    referredBy: text('referred_by'),
    status: text('status').notNull().default('waiting'), // 'waiting' | 'confirmed' | 'called' | 'done' | 'absent' | 'cancelled'
    bookingSource: text('booking_source').notNull().default('online'), // 'online' | 'reception'
    activeSlotKey: varchar('active_slot_key', { length: 255 }).unique(), // doctorId|date|timeSlot when active, null when cancelled
    patientId: int('patient_id'),
    followUpDate: date('follow_up_date', { mode: 'string' }),
    notes: text('notes'),
    createdByUserId: int('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    calledAt: timestamp('called_at', { mode: 'string' }),
    completedAt: timestamp('completed_at', { mode: 'string' }),
    createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_doctor_date_serial').on(table.doctorId, table.appointmentDate, table.serialNumber),
  ],
);

export const staff = mysqlTable('staff', {
  id: int('id').autoincrement().primaryKey(),
  employeeCode: varchar('employee_code', { length: 255 }).notNull().unique(),
  fullNameBn: text('full_name_bn').notNull(),
  designationBn: text('designation_bn').notNull(),
  departmentBn: text('department_bn').notNull(),
  mobile: text('mobile').notNull(),
  shiftName: text('shift_name').notNull().default('Ã Â¦Â¸Ã Â¦â€¢Ã Â¦Â¾Ã Â¦Â² (Ã Â§Â¦Ã Â§Â®:Ã Â§Â¦Ã Â§Â¦ - Ã Â§Â§Ã Â§Â¬:Ã Â§Â¦Ã Â§Â¦)'),
  email: text('email'),
  baseSalary: decimal('base_salary', { precision: 10, scale: 2 }).notNull().default('18000.00'),
  allowance: decimal('allowance', { precision: 10, scale: 2 }).notNull().default('2000.00'),
  joinDate: date('join_date', { mode: 'string' }).default('2025-01-01'),
  performanceScore: int('performance_score').notNull().default(90),
  passwordHash: text('password_hash'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const staffAttendance = mysqlTable(
  'staff_attendance',
  {
    id: int('id').autoincrement().primaryKey(),
    staffId: int('staff_id')
      .references(() => staff.id, { onDelete: 'cascade' })
      .notNull(),
    attendanceDate: date('attendance_date', { mode: 'string' }).notNull(),
    checkInTime: text('check_in_time'),
    checkOutTime: text('check_out_time'),
    status: text('status').notNull().default('present'), // 'present' | 'late' | 'absent' | 'leave'
    earlyLeave: boolean('early_leave').notNull().default(false),
    remarks: text('remarks'),
    recordedBy: int('recorded_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uq_staff_date').on(table.staffId, table.attendanceDate)],
);

export const sliders = mysqlTable('sliders', {
  id: int('id').autoincrement().primaryKey(),
  titleBn: text('title_bn').notNull(),
  subtitleBn: text('subtitle_bn').notNull(),
  messageBn: text('message_bn').notNull(),
  speakerNameBn: text('speaker_name_bn').notNull(),
  speakerRoleBn: text('speaker_role_bn').notNull(),
  imagePath: text('image_path').notNull(),
  sortOrder: int('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const notices = mysqlTable('notices', {
  id: int('id').autoincrement().primaryKey(),
  noticeTextBn: text('notice_text_bn').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const services = mysqlTable('services', {
  id: int('id').autoincrement().primaryKey(),
  titleBn: text('title_bn').notNull(),
  categoryBn: text('category_bn').notNull(),
  descriptionBn: text('description_bn').notNull(),
  iconName: text('icon_name').notNull().default('HeartPulse'),
  sortOrder: int('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const campaigns = mysqlTable('campaigns', {
  id: int('id').autoincrement().primaryKey(),
  titleBn: text('title_bn').notNull(),
  campaignDate: date('campaign_date', { mode: 'string' }).notNull(),
  locationBn: text('location_bn').notNull(),
  descriptionBn: text('description_bn').notNull(),
  imagePath: text('image_path').notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const healthTips = mysqlTable('health_tips', {
  id: int('id').autoincrement().primaryKey(),
  titleBn: text('title_bn').notNull(),
  summaryBn: text('summary_bn').notNull(),
  authorBn: text('author_bn').notNull(),
  publishedDate: date('published_date', { mode: 'string' }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const gallery = mysqlTable('gallery', {
  id: int('id').autoincrement().primaryKey(),
  titleBn: text('title_bn').notNull(),
  categoryBn: text('category_bn').notNull(),
  imagePath: text('image_path').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const contactMessages = mysqlTable('contact_messages', {
  id: int('id').autoincrement().primaryKey(),
  name: text('name').notNull(),
  mobile: text('mobile').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

// ============================================================
// ENTERPRISE MD ADMIN PANEL & STAFF PORTAL TABLES
// ============================================================

export const patients = mysqlTable('patients', {
  id: int('id').autoincrement().primaryKey(),
  patientCode: varchar('patient_code', { length: 255 }).notNull().unique(),
  fullName: text('full_name').notNull(),
  age: int('age').notNull(),
  gender: text('gender').notNull(),
  phone: text('phone').notNull(),
  address: text('address').notNull(),
  bloodGroup: text('blood_group'),
  allergies: text('allergies'),
  medicalHistory: text('medical_history'),
  currentMedications: text('current_medications'),
  emergencyContact: text('emergency_contact'),
  assignedDoctorId: int('assigned_doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  departmentId: int('department_id').references(() => departments.id, { onDelete: 'set null' }),
  patientType: text('patient_type').notNull().default('outpatient'), // 'outpatient' | 'admitted' | 'discharged' | 'emergency'
  diagnosisSummary: text('diagnosis_summary'),
  visitDate: date('visit_date', { mode: 'string' }).notNull(),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const wardsBeds = mysqlTable('wards_beds', {
  id: int('id').autoincrement().primaryKey(),
  bedCode: varchar('bed_code', { length: 255 }).notNull().unique(),
  wardName: text('ward_name').notNull(),
  bedType: text('bed_type').notNull().default('General'), // 'General' | 'Cabin' | 'ICU' | 'NICU' | 'Emergency'
  dailyCharge: decimal('daily_charge', { precision: 10, scale: 2 }).notNull().default('1500.00'),
  status: text('status').notNull().default('available'), // 'available' | 'occupied' | 'maintenance'
  patientId: int('patient_id').references(() => patients.id, { onDelete: 'set null' }),
  patientName: text('patient_name'),
  doctorId: int('doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  admittedAt: timestamp('admitted_at', { mode: 'string' }),
  notes: text('notes'),
});

export const emergencyCases = mysqlTable('emergency_cases', {
  id: int('id').autoincrement().primaryKey(),
  caseCode: varchar('case_code', { length: 255 }).notNull().unique(),
  patientName: text('patient_name').notNull(),
  age: int('age').notNull(),
  gender: text('gender').notNull(),
  phone: text('phone').notNull(),
  triageLevel: text('triage_level').notNull().default('urgent'), // 'critical' | 'urgent' | 'moderate'
  chiefComplaint: text('chief_complaint').notNull(),
  assignedDoctorId: int('assigned_doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  bedId: int('bed_id').references(() => wardsBeds.id, { onDelete: 'set null' }),
  status: text('status').notNull().default('active'), // 'active' | 'stabilized' | 'admitted' | 'discharged'
  arrivalTime: timestamp('arrival_time', { mode: 'string' }).defaultNow().notNull(),
  notes: text('notes'),
});

export const staffLeaves = mysqlTable('staff_leaves', {
  id: int('id').autoincrement().primaryKey(),
  staffId: int('staff_id')
    .references(() => staff.id, { onDelete: 'cascade' })
    .notNull(),
  leaveType: text('leave_type').notNull().default('casual'), // 'sick' | 'casual' | 'annual' | 'emergency'
  startDate: date('start_date', { mode: 'string' }).notNull(),
  endDate: date('end_date', { mode: 'string' }).notNull(),
  daysCount: int('days_count').notNull().default(1),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const staffPayroll = mysqlTable(
  'staff_payroll',
  {
    id: int('id').autoincrement().primaryKey(),
    staffId: int('staff_id')
      .references(() => staff.id, { onDelete: 'cascade' })
      .notNull(),
    salaryMonth: varchar('salary_month', { length: 10 }).notNull(), // YYYY-MM
    baseSalary: decimal('base_salary', { precision: 10, scale: 2 }).notNull(),
    allowances: decimal('allowances', { precision: 10, scale: 2 }).notNull().default('0.00'),
    bonus: decimal('bonus', { precision: 10, scale: 2 }).notNull().default('0.00'),
    deductions: decimal('deductions', { precision: 10, scale: 2 }).notNull().default('0.00'),
    netSalary: decimal('net_salary', { precision: 10, scale: 2 }).notNull(),
    paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'paid'
    paidAt: timestamp('paid_at', { mode: 'string' }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uq_staff_payroll_month').on(table.staffId, table.salaryMonth)],
);

export const financeTransactions = mysqlTable('finance_transactions', {
  id: int('id').autoincrement().primaryKey(),
  txnCode: varchar('txn_code', { length: 255 }).notNull().unique(),
  type: text('type').notNull(), // 'income' | 'expense'
  category: text('category').notNull(), // 'consultation' | 'pathology' | 'pharmacy' | 'admission_bed' | 'salary' | 'equipment' | 'utilities' | 'other'
  title: text('title').notNull(),
  amount: decimal('amount', { precision: 12, scale: 2 }).notNull(),
  paymentMethod: text('payment_method').notNull().default('cash'), // 'cash' | 'card' | 'bkash' | 'nagad' | 'bank'
  status: text('status').notNull().default('paid'), // 'paid' | 'pending' | 'partial'
  patientName: text('patient_name'),
  doctorId: int('doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
  departmentId: int('department_id').references(() => departments.id, { onDelete: 'set null' }),
  recordedBy: text('recorded_by'),
  txnDate: date('txn_date', { mode: 'string' }).notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const pharmacyMedicines = mysqlTable('pharmacy_medicines', {
  id: int('id').autoincrement().primaryKey(),
  medicineCode: varchar('medicine_code', { length: 255 }).notNull().unique(),
  name: text('name').notNull(),
  genericName: text('generic_name').notNull(),
  category: text('category').notNull(),
  manufacturer: text('manufacturer').notNull(),
  stockQty: int('stock_qty').notNull().default(0),
  reorderLevel: int('reorder_level').notNull().default(20),
  unitPrice: decimal('unit_price', { precision: 10, scale: 2 }).notNull(),
  expiryDate: date('expiry_date', { mode: 'string' }).notNull(),
  batchNo: text('batch_no').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const labTests = mysqlTable('lab_tests', {
  id: int('id').autoincrement().primaryKey(),
  testCode: varchar('test_code', { length: 255 }).notNull().unique(),
  patientName: text('patient_name').notNull(),
  patientPhone: text('patient_phone').notNull(),
  doctorName: text('doctor_name').notNull(),
  testName: text('test_name').notNull(),
  category: text('category').notNull(),
  fee: decimal('fee', { precision: 10, scale: 2 }).notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'sample_collected' | 'processing' | 'completed'
  resultSummary: text('result_summary'),
  orderedDate: date('ordered_date', { mode: 'string' }).notNull(),
  completedAt: timestamp('completed_at', { mode: 'string' }),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const inventoryItems = mysqlTable('inventory_items', {
  id: int('id').autoincrement().primaryKey(),
  itemCode: varchar('item_code', { length: 255 }).notNull().unique(),
  itemName: text('item_name').notNull(),
  category: text('category').notNull(),
  quantity: int('quantity').notNull().default(0),
  minStockLevel: int('min_stock_level').notNull().default(10),
  unit: text('unit').notNull().default('pcs'),
  unitCost: decimal('unit_cost', { precision: 10, scale: 2 }).notNull(),
  supplier: text('supplier').notNull(),
  lastRestockedDate: date('last_restocked_date', { mode: 'string' }).notNull(),
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const medicalEquipment = mysqlTable('medical_equipment', {
  id: int('id').autoincrement().primaryKey(),
  assetCode: varchar('asset_code', { length: 255 }).notNull().unique(),
  name: text('name').notNull(),
  departmentName: text('department_name').notNull(),
  modelSerial: text('model_serial').notNull(),
  purchaseDate: date('purchase_date', { mode: 'string' }).notNull(),
  warrantyExpiry: date('warranty_expiry', { mode: 'string' }),
  lastMaintenanceDate: date('last_maintenance_date', { mode: 'string' }),
  nextMaintenanceDate: date('next_maintenance_date', { mode: 'string' }),
  status: text('status').notNull().default('operational'), // 'operational' | 'maintenance' | 'out_of_order'
  notes: text('notes'),
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const patientReviews = mysqlTable('patient_reviews', {
  id: int('id').autoincrement().primaryKey(),
  patientName: text('patient_name').notNull(),
  treatmentDept: text('treatment_dept').notNull(),
  rating: int('rating').notNull().default(5),
  reviewText: text('review_text').notNull(),
  isApproved: boolean('is_approved').notNull().default(true),
  isFeatured: boolean('is_featured').notNull().default(true),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const adminAccounts = mysqlTable('admin_accounts', {
  id: int('id').autoincrement().primaryKey(),
  username: varchar('username', { length: 255 }).notNull().unique(),
email: varchar('email', { length: 255 }).notNull().unique(),
  fullName: text('full_name').notNull(),
  title: text('title').notNull(),
  photoUrl: text('photo_url'),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('managing_director'), // 'managing_director' | 'admin' | 'hr' | 'accounts' | 'doctor' | 'reception' | 'staff'
  twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
  twoFactorPinHash: text('two_factor_pin_hash'),
  isActive: boolean('is_active').notNull().default(true),
  lastLogin: timestamp('last_login', { mode: 'string' }),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const rolePermissions = mysqlTable('role_permissions', {
  id: int('id').autoincrement().primaryKey(),
  role: varchar('role', { length: 255 }).notNull().unique(),
  label: text('label').notNull(),
  description: text('description').notNull(),
  permissionsJson: text('permissions_json').notNull(), // JSON array of permission keys
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const auditLogs = mysqlTable('audit_logs', {
  id: int('id').autoincrement().primaryKey(),
  actorId: int('actor_id'),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  module: text('module').notNull(),
  targetId: text('target_id'),
  details: text('details'),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const systemSettings = mysqlTable('system_settings', {
  id: int('id').autoincrement().primaryKey(),
  securityRequire2FA: boolean('security_require_2fa').notNull().default(false),
  sessionTimeoutMinutes: int('session_timeout_minutes').notNull().default(480),
  lateThresholdTime: text('late_threshold_time').notNull().default('08:15'),
  earlyLeaveThresholdTime: text('early_leave_threshold_time').notNull().default('15:45'),
  backupLastAt: timestamp('backup_last_at', { mode: 'string' }),
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const notifications = mysqlTable('notifications', {
  id: int('id').autoincrement().primaryKey(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('info'), // 'info' | 'warning' | 'alert' | 'approval'
  module: text('module').notNull().default('system'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

// ============================================================
// PROFESSIONAL DOCTOR PORTAL TABLES
// ============================================================

export const consultations = mysqlTable('consultations', {
  id: int('id').autoincrement().primaryKey(),
  consultationCode: varchar('consultation_code', { length: 255 }).notNull().unique(),
  doctorId: int('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  patientId: int('patient_id')
    .references(() => patients.id, { onDelete: 'cascade' })
    .notNull(),
  appointmentId: int('appointment_id').references(() => appointments.id, { onDelete: 'set null' }),
  visitDate: date('visit_date', { mode: 'string' }).notNull(),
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
  followUpDate: date('follow_up_date', { mode: 'string' }),
  status: text('status').notNull().default('draft'), // 'draft' | 'finalized'
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const prescriptions = mysqlTable('prescriptions', {
  id: int('id').autoincrement().primaryKey(),
  prescriptionCode: varchar('prescription_code', { length: 255 }).notNull().unique(),
  doctorId: int('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  patientId: int('patient_id')
    .references(() => patients.id, { onDelete: 'cascade' })
    .notNull(),
  consultationId: int('consultation_id').references(() => consultations.id, { onDelete: 'set null' }),
  appointmentId: int('appointment_id').references(() => appointments.id, { onDelete: 'set null' }),
  prescriptionDate: date('prescription_date', { mode: 'string' }).notNull(),
  chiefComplaints: text('chief_complaints').default(''),
  diagnosis: text('diagnosis').default(''),
  clinicalFindings: text('clinical_findings').default(''),
  investigationAdvice: text('investigation_advice').default(''),
  medicinesJson: text('medicines_json').notNull().default('[]'),
  generalAdvice: text('general_advice').default(''),
  followUpDate: date('follow_up_date', { mode: 'string' }),
  status: text('status').notNull().default('draft'), // 'draft' | 'finalized'
  version: int('version').notNull().default(1),
  parentPrescriptionId: int('parent_prescription_id'),
  amendmentReason: text('amendment_reason'),
  finalizedAt: timestamp('finalized_at', { mode: 'string' }),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const prescriptionVersions = mysqlTable('prescription_versions', {
  id: int('id').autoincrement().primaryKey(),
  prescriptionId: int('prescription_id')
    .references(() => prescriptions.id, { onDelete: 'cascade' })
    .notNull(),
  version: int('version').notNull(),
  snapshotJson: text('snapshot_json').notNull(),
  changedByDoctorId: int('changed_by_doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  changeReason: text('change_reason').notNull(),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const followUps = mysqlTable('follow_ups', {
  id: int('id').autoincrement().primaryKey(),
  doctorId: int('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  patientId: int('patient_id')
    .references(() => patients.id, { onDelete: 'cascade' })
    .notNull(),
  appointmentId: int('appointment_id').references(() => appointments.id, { onDelete: 'set null' }),
  prescriptionId: int('prescription_id').references(() => prescriptions.id, { onDelete: 'set null' }),
  followUpDate: date('follow_up_date', { mode: 'string' }).notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('scheduled'), // 'scheduled' | 'completed' | 'missed' | 'cancelled'
  notes: text('notes'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const doctorLeaveRequests = mysqlTable('doctor_leave_requests', {
  id: int('id').autoincrement().primaryKey(),
  doctorId: int('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  leaveType: text('leave_type').notNull().default('casual'), // 'casual' | 'sick' | 'annual' | 'emergency' | 'conference'
  startDate: date('start_date', { mode: 'string' }).notNull(),
  endDate: date('end_date', { mode: 'string' }).notNull(),
  daysCount: int('days_count').notNull().default(1),
  reason: text('reason').notNull(),
  attachmentName: text('attachment_name'),
  attachmentData: longtext('attachment_data'),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { mode: 'string' }).defaultNow().notNull(),
});

export const doctorScheduleRequests = mysqlTable('doctor_schedule_requests', {
  id: int('id').autoincrement().primaryKey(),
  doctorId: int('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  requestType: text('request_type').notNull().default('update_slot'), // 'add_slot' | 'update_slot' | 'off_day' | 'visiting_hours'
  dayOfWeek: int('day_of_week'), // 0=Sun..6=Sat
  targetDate: date('target_date', { mode: 'string' }),
  startTime: text('start_time'),
  endTime: text('end_time'),
  slotMinutes: int('slot_minutes').default(15),
  maxPatients: int('max_patients').default(20),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const doctorProfileChangeRequests = mysqlTable('doctor_profile_change_requests', {
  id: int('id').autoincrement().primaryKey(),
  doctorId: int('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  requestedChangesJson: text('requested_changes_json').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const doctorNotifications = mysqlTable('doctor_notifications', {
  id: int('id').autoincrement().primaryKey(),
  doctorId: int('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('new_appointment'), // 'new_appointment' | 'cancellation' | 'reschedule' | 'follow_up' | 'leave_approval' | 'schedule_approval' | 'announcement' | 'emergency'
  isRead: boolean('is_read').notNull().default(false),
  relatedId: text('related_id'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});

export const appointmentActionRequests = mysqlTable('appointment_action_requests', {
  id: int('id').autoincrement().primaryKey(),
  appointmentId: int('appointment_id')
    .references(() => appointments.id, { onDelete: 'cascade' })
    .notNull(),
  doctorId: int('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  requestType: text('request_type').notNull(), // 'reschedule' | 'cancel'
  requestedDate: date('requested_date', { mode: 'string' }),
  requestedTimeSlot: text('requested_time_slot'),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  reviewedBy: text('reviewed_by'),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow().notNull(),
});
