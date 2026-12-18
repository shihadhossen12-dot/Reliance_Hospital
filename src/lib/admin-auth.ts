import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { adminAccounts, auditLogs, doctors, rolePermissions } from '../db/schema.ts';

export const ALL_PERMISSIONS = [
  'dashboard:view',
  'hospital:manage',
  'patients:view_sensitive',
  'hr:manage',
  'hr:approve_leave',
  'hr:payroll',
  'finance:view',
  'finance:manage',
  'operations:manage',
  'website:manage',
  'reports:export',
  'system:admin',
  'security:audit',
] as const;

export type PermissionKey = (typeof ALL_PERMISSIONS)[number];

export const ROLE_PERMISSION_DEFAULTS: Array<{
  role: string;
  label: string;
  description: string;
  permissions: PermissionKey[];
}> = [
  {
    role: 'managing_director',
    label: 'Managing Director (MD)',
    description: 'Full executive control across all hospital operations, HR, finance, website & security.',
    permissions: [...ALL_PERMISSIONS],
  },
  {
    role: 'admin',
    label: 'Hospital Administrator',
    description: 'Hospital operations, website content, reports and staff coordination.',
    permissions: [
      'dashboard:view',
      'hospital:manage',
      'patients:view_sensitive',
      'hr:manage',
      'operations:manage',
      'website:manage',
      'reports:export',
    ],
  },
  {
    role: 'hr',
    label: 'HR Manager',
    description: 'Staff profiles, daily attendance monitoring, leave requests and payroll preparation.',
    permissions: ['dashboard:view', 'hr:manage', 'hr:approve_leave', 'hr:payroll', 'reports:export'],
  },
  {
    role: 'accounts',
    label: 'Accounts & Finance Officer',
    description: 'Billing, income/expense ledgers, payroll disbursement and financial reports.',
    permissions: ['dashboard:view', 'finance:view', 'finance:manage', 'hr:payroll', 'reports:export'],
  },
  {
    role: 'doctor',
    label: 'Consultant Doctor',
    description: 'Patient clinical records, appointment queues and diagnostic orders.',
    permissions: ['dashboard:view', 'patients:view_sensitive'],
  },
  {
    role: 'reception',
    label: 'Reception Desk',
    description: 'Appointment scheduling, patient check-in and front-desk billing.',
    permissions: ['dashboard:view', 'hospital:manage'],
  },
  {
    role: 'staff',
    label: 'Hospital Staff',
    description: 'Self-service Staff Portal access for attendance, leave applications and payslips.',
    permissions: [],
  },
];

function getSessionSecret(): string {
  return process.env['ADMIN_SESSION_SECRET'] || process.env['SQL_PASSWORD'] || 'Relience@99-enterprise-secret';
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export interface AdminSessionPayload {
  sub: number;
  kind: 'admin' | 'staff' | 'doctor';
  username: string;
  fullName: string;
  title: string;
  role: string;
  photoUrl: string | null;
  doctorId?: number;
  exp: number;
}

export function signSessionToken(payload: Omit<AdminSessionPayload, 'exp'>, ttlMinutes = 480): string {
  const fullPayload: AdminSessionPayload = {
    ...payload,
    exp: Date.now() + ttlMinutes * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): AdminSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface AdminAuthRequest extends Request {
  adminSession?: AdminSessionPayload;
  permissions?: string[];
}

export async function getPermissionsForRole(role: string): Promise<string[]> {
  if (role === 'managing_director') {
    return [...ALL_PERMISSIONS];
  }
  const rows = await db.select().from(rolePermissions).where(eq(rolePermissions.role, role)).limit(1);
  if (rows.length > 0) {
    try {
      const parsed = JSON.parse(rows[0].permissionsJson);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      // fall through
    }
  }
  const fallback = ROLE_PERMISSION_DEFAULTS.find((r) => r.role === role);
  return fallback ? [...fallback.permissions] : [];
}

export async function requireAdminSession(
  req: AdminAuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload || payload.kind !== 'admin') {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const acctRows = await db.select().from(adminAccounts).where(eq(adminAccounts.id, payload.sub)).limit(1);
  if (acctRows.length === 0 || !acctRows[0].isActive) {
    res.status(403).json({ error: 'Account is inactive or not found.' });
    return;
  }

  const account = acctRows[0];
  req.adminSession = {
    ...payload,
    role: account.role,
    fullName: account.fullName,
    title: account.title,
    photoUrl: account.photoUrl,
  };
  req.permissions = await getPermissionsForRole(account.role);
  next();
}

export async function requireStaffSession(
  req: AdminAuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Staff login required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload || payload.kind !== 'staff') {
    res.status(401).json({ error: 'Staff session expired or invalid.' });
    return;
  }
  req.adminSession = payload;
  next();
}

export interface DoctorAuthRequest extends Request {
  doctorSession?: AdminSessionPayload & { doctorId: number };
}

export async function requireDoctorSession(
  req: DoctorAuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Doctor authentication required. Please log in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload || payload.kind !== 'doctor' || !payload.doctorId) {
    res.status(401).json({ error: 'Doctor session expired or invalid. Please sign in again.' });
    return;
  }

  const docRows = await db.select().from(doctors).where(eq(doctors.id, payload.doctorId)).limit(1);
  if (docRows.length === 0 || !docRows[0].isActive) {
    res.status(403).json({ error: 'Doctor profile is inactive or not found.' });
    return;
  }

  req.doctorSession = {
    ...payload,
    doctorId: docRows[0].id,
    fullName: docRows[0].nameEn || docRows[0].nameBn,
    title: docRows[0].designationBn,
    photoUrl: docRows[0].photo,
  };
  next();
}

export function requirePermission(permission: PermissionKey) {
  return (req: AdminAuthRequest, res: Response, next: NextFunction): void => {
    const perms = req.permissions ?? [];
    if (!perms.includes(permission)) {
      res.status(403).json({ error: `Access denied: missing permission '${permission}'.` });
      return;
    }
    next();
  };
}

export async function recordAuditLog(params: {
  req?: AdminAuthRequest | DoctorAuthRequest;
  actorId?: number | null;
  actorName?: string;
  actorRole?: string;
  action: string;
  module: string;
  targetId?: string | number | null;
  details?: string;
}) {
  try {
    const adminReq = params.req as AdminAuthRequest | undefined;
    const docReq = params.req as DoctorAuthRequest | undefined;
    const session = adminReq?.adminSession ?? docReq?.doctorSession;
    await db.insert(auditLogs).values({
      actorId: params.actorId ?? session?.sub ?? null,
      actorName: params.actorName ?? session?.fullName ?? 'System',
      actorRole: params.actorRole ?? session?.role ?? 'system',
      action: params.action,
      module: params.module,
      targetId: params.targetId !== undefined && params.targetId !== null ? String(params.targetId) : null,
      details: params.details ?? null,
      ipAddress: params.req?.ip || params.req?.socket?.remoteAddress || '127.0.0.1',
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}
