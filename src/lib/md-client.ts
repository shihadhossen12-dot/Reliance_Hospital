import * as XLSX from 'xlsx';

const MD_TOKEN_KEY = 'rsh_md_admin_token';
const STAFF_TOKEN_KEY = 'rsh_staff_portal_token';
const DOCTOR_TOKEN_KEY = 'rsh_doctor_portal_token';

export function getMdToken(): string | null {
  return localStorage.getItem(MD_TOKEN_KEY);
}

export function setMdToken(token: string | null): void {
  if (token) localStorage.setItem(MD_TOKEN_KEY, token);
  else localStorage.removeItem(MD_TOKEN_KEY);
}

export function getStaffToken(): string | null {
  return localStorage.getItem(STAFF_TOKEN_KEY);
}

export function setStaffToken(token: string | null): void {
  if (token) localStorage.setItem(STAFF_TOKEN_KEY, token);
  else localStorage.removeItem(STAFF_TOKEN_KEY);
}

export function getDoctorToken(): string | null {
  return localStorage.getItem(DOCTOR_TOKEN_KEY);
}

export function setDoctorToken(token: string | null): void {
  if (token) localStorage.setItem(DOCTOR_TOKEN_KEY, token);
  else localStorage.removeItem(DOCTOR_TOKEN_KEY);
}

export async function mdFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = getMdToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}

export async function staffFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = getStaffToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}

export async function doctorFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = getDoctorToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}

export function formatCurrencyBDT(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  return `৳${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function exportReportToExcel(
  title: string,
  columns: string[],
  rows: Array<Array<string | number>>,
  filename: string,
): void {
  const sheetData = [[title], [`Generated: ${new Date().toLocaleString()}`], [], columns, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportReportToPdf(
  title: string,
  subtitle: string,
  columns: string[],
  rows: Array<Array<string | number>>,
): void {
  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) return;

  const headHtml = columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const bodyHtml =
    rows.length === 0
      ? `<tr><td colspan="${columns.length}" style="text-align:center;padding:24px;color:#64748b;">No records found for the selected filter.</td></tr>`
      : rows
          .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
          .join('');

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — Reliance Specialized Hospital</title>
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    body { font-family: "Inter", "Hind Siliguri", sans-serif; color: #0f172a; margin: 28px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0b2545; padding-bottom: 14px; margin-bottom: 18px; }
    .brand h1 { margin: 0; font-size: 20px; color: #0b2545; }
    .brand p { margin: 3px 0 0; font-size: 12px; color: #475569; }
    .meta { text-align: right; font-size: 11px; color: #475569; }
    .report-title { font-size: 16px; font-weight: 700; color: #0d9488; margin: 0 0 4px; }
    .report-sub { font-size: 12px; color: #64748b; margin: 0 0 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #0b2545; color: #ffffff; text-align: left; padding: 8px 10px; font-weight: 600; }
    td { border-bottom: 1px solid #e2e8f0; padding: 7px 10px; }
    tr:nth-child(even) td { background: #f8fafc; }
    .footer { margin-top: 32px; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <h1>Reliance Specialized Hospital</h1>
      <p>Sardarpara, Jamalpur · Executive Management Report</p>
    </div>
    <div class="meta">
      <div>Generated: ${escapeHtml(new Date().toLocaleString())}</div>
      <div>Authorized by: Managing Director Office</div>
    </div>
  </div>
  <h2 class="report-title">${escapeHtml(title)}</h2>
  <p class="report-sub">${escapeHtml(subtitle)}</p>
  <table>
    <thead><tr>${headHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>
  <div class="footer">
    <span>Reliance Specialized Hospital — Confidential Executive Report</span>
    <span>Syed Selim Zaman, Managing Director</span>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 350); };</script>
</body>
</html>`);
  win.document.close();
}

export interface PrintablePrescriptionPayload {
  prescriptionCode: string;
  prescriptionDate: string;
  version: number;
  status: string;
  hospital: {
    nameBn: string;
    nameEn: string;
    address: string;
    phone: string;
  };
  doctor: {
    nameBn: string;
    nameEn?: string | null;
    qualificationBn: string;
    specializationBn: string;
    designationBn: string;
    bmdcNumber: string;
    signatureText: string;
  };
  patient: {
    name: string;
    patientCode: string;
    age: number;
    gender: string;
  };
  chiefComplaints?: string;
  diagnosis?: string;
  clinicalFindings?: string;
  investigationAdvice?: string;
  generalAdvice?: string;
  followUpDate?: string | null;
  medicines: Array<{
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions: string;
  }>;
}

export function printPrescriptionA4(rx: PrintablePrescriptionPayload): void {
  const win = window.open('', '_blank', 'width=900,height=1100');
  if (!win) return;

  const medRows =
    rx.medicines.length === 0
      ? `<tr><td colspan="5" style="text-align:center;padding:16px;color:#64748b;">No medications listed</td></tr>`
      : rx.medicines
          .map(
            (m, i) => `
      <tr>
        <td style="font-weight:600;color:#0b2545;">${i + 1}. ${escapeHtml(m.name)}</td>
        <td>${escapeHtml(m.dosage)}</td>
        <td>${escapeHtml(m.frequency)}</td>
        <td>${escapeHtml(m.duration)}</td>
        <td>${escapeHtml(m.instructions)}</td>
      </tr>`,
          )
          .join('');

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Prescription ${escapeHtml(rx.prescriptionCode)} — ${escapeHtml(rx.hospital.nameEn)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: "Inter", "Hind Siliguri", sans-serif; color: #0f172a; margin: 0; padding: 18px; background: #fff; }
    .rx-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0B2545; padding-bottom: 12px; margin-bottom: 14px; gap: 16px; }
    .hosp-brand { display: flex; align-items: center; gap: 12px; }
    .hosp-brand img { height: 52px; width: auto; object-fit: contain; }
    .hosp-brand h1 { margin: 0; font-size: 18px; color: #0B2545; }
    .hosp-brand p { margin: 2px 0 0; font-size: 11px; color: #475569; }
    .doc-box { text-align: right; max-width: 310px; }
    .doc-box h2 { margin: 0; font-size: 15px; color: #0B2545; }
    .doc-box p { margin: 2px 0; font-size: 11px; color: #334155; line-height: 1.35; }
    .bmdc { display: inline-block; margin-top: 3px; padding: 2px 8px; background: #eaf5f7; color: #0d9488; font-weight: 700; border-radius: 4px; font-size: 10px; }
    .pat-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 9px 12px; font-size: 11.5px; margin-bottom: 14px; }
    .pat-bar strong { color: #0B2545; }
    .body-grid { display: grid; grid-template-columns: 220px 1fr; gap: 18px; min-height: 520px; }
    .left-col { border-right: 1px solid #cbd5e1; padding-right: 14px; font-size: 11.5px; }
    .sec-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #0d9488; margin: 12px 0 4px; }
    .sec-title:first-child { margin-top: 0; }
    .sec-text { margin: 0; white-space: pre-wrap; line-height: 1.45; color: #1e293b; }
    .rx-symbol { font-size: 26px; font-weight: 800; color: #0B2545; font-family: Georgia, serif; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 16px; }
    th { background: #0B2545; color: #fff; text-align: left; padding: 7px 8px; font-weight: 600; font-size: 11px; }
    td { border-bottom: 1px solid #e2e8f0; padding: 8px; vertical-align: top; }
    .advice-box { background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; padding: 10px 12px; font-size: 11.5px; margin-top: 12px; }
    .rx-footer { margin-top: 28px; border-top: 1px solid #cbd5e1; padding-top: 12px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 11px; color: #475569; }
    .sig-box { text-align: center; min-width: 190px; }
    .sig-line { border-top: 1.5px solid #0B2545; padding-top: 4px; font-weight: 700; color: #0B2545; }
    .sig-script { font-family: Georgia, serif; font-style: italic; font-size: 16px; color: #0B2545; margin-bottom: 4px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="rx-header">
    <div class="hosp-brand">
      <img src="${window.location.origin}/assets/reliance-hospital-logo.png" alt="Logo" />
      <div>
        <h1>${escapeHtml(rx.hospital.nameBn)}</h1>
        <p>${escapeHtml(rx.hospital.nameEn)}</p>
        <p>${escapeHtml(rx.hospital.address)} · HotLine: ${escapeHtml(rx.hospital.phone)}</p>
      </div>
    </div>
    <div class="doc-box">
      <h2>${escapeHtml(rx.doctor.nameBn)}</h2>
      <p>${escapeHtml(rx.doctor.qualificationBn)}</p>
      <p>${escapeHtml(rx.doctor.designationBn)} · ${escapeHtml(rx.doctor.specializationBn)}</p>
      <span class="bmdc">BMDC Reg: ${escapeHtml(rx.doctor.bmdcNumber)}</span>
    </div>
  </div>

  <div class="pat-bar">
    <div><strong>Patient:</strong> ${escapeHtml(rx.patient.name)}</div>
    <div><strong>ID:</strong> ${escapeHtml(rx.patient.patientCode)}</div>
    <div><strong>Age / Gender:</strong> ${escapeHtml(rx.patient.age)} yrs / ${escapeHtml(rx.patient.gender)}</div>
    <div><strong>Date:</strong> ${escapeHtml(rx.prescriptionDate)} (v${rx.version})</div>
  </div>

  <div class="body-grid">
    <div class="left-col">
      <div class="sec-title">Chief Complaints</div>
      <p class="sec-text">${escapeHtml(rx.chiefComplaints || '-')}</p>
      <div class="sec-title">Clinical Findings</div>
      <p class="sec-text">${escapeHtml(rx.clinicalFindings || '-')}</p>
      <div class="sec-title">Diagnosis</div>
      <p class="sec-text" style="font-weight:600;color:#0B2545;">${escapeHtml(rx.diagnosis || '-')}</p>
      <div class="sec-title">Investigations</div>
      <p class="sec-text">${escapeHtml(rx.investigationAdvice || '-')}</p>
    </div>

    <div>
      <div class="rx-symbol">℞</div>
      <table>
        <thead>
          <tr>
            <th>Medicine Name</th>
            <th>Dosage</th>
            <th>Frequency</th>
            <th>Duration</th>
            <th>Instructions</th>
          </tr>
        </thead>
        <tbody>${medRows}</tbody>
      </table>

      ${
        rx.generalAdvice
          ? `<div class="advice-box"><strong>পরামর্শ / Advice:</strong><br/>${escapeHtml(rx.generalAdvice)}</div>`
          : ''
      }
      ${
        rx.followUpDate
          ? `<p style="margin-top:12px;font-size:12px;"><strong>Follow-up Date / পরবর্তী সাক্ষাৎ:</strong> <span style="color:#0d9488;font-weight:700;">${escapeHtml(rx.followUpDate)}</span></p>`
          : ''
      }
    </div>
  </div>

  <div class="rx-footer">
    <div>
      <div>Rx Code: <strong>${escapeHtml(rx.prescriptionCode)}</strong> · Status: ${escapeHtml(rx.status.toUpperCase())} (Version ${rx.version})</div>
      <div>Electronic Clinical Prescription — Reliance Specialized Hospital</div>
    </div>
    <div class="sig-box">
      <div class="sig-script">${escapeHtml(rx.doctor.signatureText)}</div>
      <div class="sig-line">${escapeHtml(rx.doctor.nameBn)}</div>
      <div style="font-size:10px;">BMDC: ${escapeHtml(rx.doctor.bmdcNumber)}</div>
    </div>
  </div>

  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 350); };</script>
</body>
</html>`);
  win.document.close();
}
