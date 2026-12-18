export type UserRole = 'chairman' | 'doctor' | 'attendance' | 'reception';

export interface HospitalSettings {
  id: number;
  hospitalNameBn: string;
  hospitalNameEn: string;
  addressBn: string;
  phone: string;
  whatsapp: string;
  email: string | null;
  emergencyBadgeBn: string;
  aboutBn: string;
}

export interface NoticeItem {
  id: number;
  noticeTextBn: string;
  isActive: boolean;
}

export interface SliderItem {
  id: number;
  titleBn: string;
  subtitleBn: string;
  messageBn: string;
  speakerNameBn: string;
  speakerRoleBn: string;
  imagePath: string;
  sortOrder: number;
}

export interface DepartmentItem {
  id: number;
  nameBn: string;
  nameEn: string;
  iconName: string;
  descriptionBn: string;
  sortOrder: number;
  isActive: boolean;
}

export interface DoctorScheduleItem {
  id: number;
  doctorId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  maxPatients: number;
  isActive: boolean;
}

export interface DoctorItem {
  id: number;
  departmentId: number;
  departmentNameBn: string;
  nameBn: string;
  nameEn: string | null;
  qualificationBn: string;
  designationBn: string;
  specialtyBn: string;
  roomNo: string;
  consultationFee: string;
  photo: string;
  bioBn: string | null;
  isFeatured: boolean;
  isActive: boolean;
  schedules: DoctorScheduleItem[];
}

export interface ServiceItem {
  id: number;
  titleBn: string;
  categoryBn: string;
  descriptionBn: string;
  iconName: string;
  sortOrder: number;
}

export interface CampaignItem {
  id: number;
  titleBn: string;
  campaignDate: string;
  locationBn: string;
  descriptionBn: string;
  imagePath: string;
}

export interface HealthTipItem {
  id: number;
  titleBn: string;
  summaryBn: string;
  authorBn: string;
  publishedDate: string;
}

export interface GalleryItem {
  id: number;
  titleBn: string;
  categoryBn: string;
  imagePath: string;
}

export interface PatientReviewItem {
  id: number;
  patientName: string;
  treatmentDept: string;
  rating: number;
  reviewText: string;
  isApproved: boolean;
  isFeatured: boolean;
  createdAt: string;
}

export interface PublicHomeData {
  settings: HospitalSettings | null;
  notices: NoticeItem[];
  sliders: SliderItem[];
  departments: DepartmentItem[];
  doctors: DoctorItem[];
  services: ServiceItem[];
  campaigns: CampaignItem[];
  healthTips: HealthTipItem[];
  gallery: GalleryItem[];
  reviews?: PatientReviewItem[];
}

export interface DoctorDateOption {
  date: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface TimeSlotOption {
  time: string;
  isBooked: boolean;
}

export interface AppointmentRecord {
  id: number;
  appointmentCode: string;
  doctorId: number;
  doctorNameBn?: string;
  roomNo?: string;
  consultationFee?: string;
  appointmentDate: string;
  timeSlot: string;
  serialNumber: number;
  patientName: string;
  age: number;
  sex: 'পুরুষ' | 'মহিলা' | 'অন্যান্য';
  district: string;
  upazila: string;
  unionName: string;
  village: string;
  mobile: string;
  referredBy: string | null;
  status: 'waiting' | 'called' | 'done' | 'absent' | 'cancelled';
  bookingSource: 'online' | 'reception';
  createdAt: string;
}

export interface LiveQueueDoctor {
  doctorId: number;
  doctorNameBn: string;
  departmentNameBn: string;
  roomNo: string;
  photo: string;
  currentSerial: number | null;
  nextSerial: number | null;
  waitingCount: number;
  doneCount: number;
  totalCount: number;
  isServing: boolean;
}

export interface LiveQueueResponse {
  date: string;
  updatedAt: string;
  doctors: LiveQueueDoctor[];
}

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  doctorId: number | null;
  isActive: boolean;
  lastLogin: string | null;
}

export interface StaffMember {
  id: number;
  employeeCode: string;
  fullNameBn: string;
  designationBn: string;
  departmentBn: string;
  mobile: string;
  shiftName: string;
  isActive: boolean;
  attendance?: StaffAttendanceRecord | null;
}

export interface StaffAttendanceRecord {
  id: number;
  staffId: number;
  attendanceDate: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  status: 'present' | 'late' | 'absent' | 'leave';
  remarks: string | null;
}
