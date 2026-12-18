const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export const BN_WEEKDAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

export const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'অপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function toBnDigits(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function toEnDigits(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[০-৯]/g, (digit) => String(BN_DIGITS.indexOf(digit)));
}

export function formatBnDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return toEnDigits(dateStr);
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = BN_WEEKDAYS[dt.getUTCDay()];
  const monthName = BN_MONTHS[m - 1] ?? '';
  return `${weekday}, ${d} ${monthName} ${y}`;
}

export function formatBnTime(time24: string): string {
  if (!time24) return '';
  const normalizedTime = toEnDigits(time24);
  const [hhStr, mmStr] = normalizedTime.split(':');
  const hh = Number(hhStr);
  const mm = Number(mmStr || 0);
  if (Number.isNaN(hh)) return normalizedTime;

  const period = hh < 12 ? 'AM' : 'PM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${period}`;
}

export function getTodayIsoDhaka(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const ROLE_LABELS_BN: Record<string, string> = {
  chairman: 'চেয়ারম্যান প্যানেল',
  doctor: 'ডাক্তার পোর্টাল',
  attendance: 'স্টাফ উপস্থিতি',
  reception: 'রিসেপশন ডেস্ক',
};

export const STATUS_LABELS_BN: Record<string, { label: string; colorClass: string }> = {
  waiting: { label: 'অপেক্ষমাণ', colorClass: 'text-amber-700 bg-amber-50 border-amber-200' },
  called: { label: 'চেম্বারে চলমান', colorClass: 'text-[#167786] bg-[#eaf5f7] border-[#167786]/30' },
  done: { label: 'সম্পন্ন', colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  absent: { label: 'অনুপস্থিত', colorClass: 'text-slate-600 bg-slate-100 border-slate-200' },
  cancelled: { label: 'বাতিল', colorClass: 'text-rose-700 bg-rose-50 border-rose-200' },
};
