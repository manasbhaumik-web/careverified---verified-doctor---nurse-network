import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { db } from "./db";
import { audit } from "./audit";
import { verifyTotp } from "./totp";
import { ADMIN_SUB_ROLES, type AdminSubRole } from "../src/types";

export type Role = "patient" | "practitioner" | "admin" | "pharmacy" | "facility" | "nurse";
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  avatarUrl: string | null;
  profileId: string | null;
  facilityId?: string | null;
  adminSubRole?: AdminSubRole;
}

const ROLE_LABELS: Record<Role, string> = {
  patient: "Patient / Member",
  practitioner: "Practitioner",
  nurse: "Nurse / Caring Attendant",
  pharmacy: "Pharmacy",
  facility: "Clinic / Hospital",
  admin: "Board Admin",
};

export function normalizeAdminSubRole(v: unknown): AdminSubRole {
  return typeof v === "string" && v in ADMIN_SUB_ROLES ? (v as AdminSubRole) : "super_admin";
}

export function entityAccessProblem(row: {
  role: Role;
  status?: string | null;
  profile_id?: string | null;
  profileId?: string | null;
  facility_id?: string | null;
  facilityId?: string | null;
}): string | null {
  if (row.status && row.status !== "active") {
    return "Your account has been suspended or deactivated. Please contact Board Support.";
  }
  const pid = row.profile_id ?? row.profileId ?? null;
  const fid = row.facility_id ?? row.facilityId ?? pid;
  if (row.role === "pharmacy") {
    const ok = pid && db.prepare("SELECT 1 AS x FROM pharmacies WHERE id = ? AND active = 1 AND verified_at IS NOT NULL").get(pid);
    if (!ok) return "Your pharmacy account is suspended or awaiting Board verification.";
  }
  if (row.role === "facility") {
    const ok = fid && db.prepare("SELECT 1 AS x FROM tourism_facilities WHERE id = ? AND (active = 1 OR approval_status = 'pending')").get(fid);
    if (!ok) return "Your facility account has been deactivated or rejected by the Board.";
  }
  return null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

try { db.exec("ALTER TABLE users ADD COLUMN sessions_valid_after TEXT"); } catch { /* column already exists */ }
try { db.exec("ALTER TABLE users ADD COLUMN admin_sub_role TEXT DEFAULT 'super_admin'"); } catch { /* column already exists */ }
// A short, justified, audited lease on another Board role (see POST /api/admin/subrole/elevation).
try { db.exec("ALTER TABLE users ADD COLUMN elevated_sub_role TEXT"); } catch { /* column already exists */ }
try { db.exec("ALTER TABLE users ADD COLUMN elevated_until TEXT"); } catch { /* column already exists */ }

/**
 * The Board role an admin is acting under right now: an unexpired elevation lease if there is one, otherwise the role
 * the account was assigned. Always worked out on the server; nothing the browser sends can change it.
 */
export function effectiveAdminSubRole(row: { adminSubRole?: unknown; elevatedSubRole?: unknown; elevatedUntil?: unknown }): AdminSubRole {
  const lease = row.elevatedSubRole;
  if (typeof lease === "string" && lease in ADMIN_SUB_ROLES && typeof row.elevatedUntil === "string" && Date.parse(row.elevatedUntil) > Date.now()) {
    return lease as AdminSubRole;
  }
  return normalizeAdminSubRole(row.adminSubRole);
}

const COOKIE = "cv_session";
const SESSION_DAYS = 7;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const isProd = () => process.env.NODE_ENV === "production";

// ---------- passwords ----------
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), expected.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(expected, actual);
}

export function passwordProblem(password: unknown): string | null {
  if (typeof password !== "string" || password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 128) return "Password is too long.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Password must include letters and numbers.";
  return null;
}

// Verified against when the email is unknown so response time doesn't reveal which emails exist.
const DUMMY_HASH = hashPassword(crypto.randomBytes(8).toString("hex"));

// ---------- sessions ----------
const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
/**
 * The key that signs session tokens. It must be secret: anyone who knows it can forge a session for any user, including the admin.
 * Set SESSION_SECRET (a long random string) in production. Without it a random key is made for this process only, so nothing can
 * be forged from the source code, but signed tokens stop working after a restart or on another server instance.
 */
let processSecret: string | null = null;
const sessionSecret = () => {
  const fromEnv = process.env.SESSION_SECRET || process.env.RECORD_SIGNING_SECRET;
  if (fromEnv) return fromEnv;
  if (!processSecret) {
    processSecret = crypto.randomBytes(32).toString("hex");
    if (isProd()) console.warn("[auth] SESSION_SECRET is not set. Sessions work, but a restart or a second instance signs everyone out. Set SESSION_SECRET.");
  }
  return processSecret;
};
const signSessionPart = (payload: string) => crypto.createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
const revokedTokens = new Set<string>();

export function createSession(req: Request, res: Response, userId: string) {
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86400_000);
  const nonce = crypto.randomBytes(12).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ u: userId, e: expires.getTime(), n: nonce, i: now.getTime() })).toString("base64url");
  const token = `${payload}.${signSessionPart(payload)}`;
  db.prepare("INSERT INTO sessions (token_hash,user_id,created_at,expires_at,ip,user_agent) VALUES (?,?,?,?,?,?)").run(
    sha(token), userId, now.toISOString(), expires.toISOString(), req.ip ?? null, String(req.headers["user-agent"] ?? "").slice(0, 200)
  );
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd(),
    path: "/",
    maxAge: SESSION_DAYS * 86400_000,
  });
}

export function destroySession(req: Request, res: Response) {
  const token = readCookie(req, COOKIE);
  if (token) {
    revokedTokens.add(sha(token));
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha(token));
  }
  res.clearCookie(COOKIE, { path: "/" });
}

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

/** The signed token is a fallback for a freshly started serverless instance that has no session rows. */
function verifySignedToken(token: string): { userId: string; issuedAt: number } | null {
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = signSessionPart(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    // A token without an issued-at (made before sessions could be revoked) is not accepted without its row.
    if (typeof parsed?.u === "string" && typeof parsed?.e === "number" && typeof parsed?.i === "number" && parsed.e > Date.now()) {
      return { userId: parsed.u, issuedAt: parsed.i };
    }
  } catch { /* malformed */ }
  return null;
}

/** Attaches req.user when a valid session cookie is present. */
export function loadSession(req: Request, _res: Response, next: NextFunction) {
  const token = readCookie(req, COOKIE);
  if (token && !revokedTokens.has(sha(token))) {
    const row = db.prepare(
      `SELECT u.id, u.email, u.name, u.role, u.avatar_url AS avatarUrl, u.profile_id AS profileId, u.facility_id AS facilityId, u.admin_sub_role AS adminSubRole, u.elevated_sub_role AS elevatedSubRole, u.elevated_until AS elevatedUntil, u.status, s.expires_at AS expiresAt
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`
    ).get(sha(token)) as any;
    if (row && new Date(row.expiresAt) > new Date() && !entityAccessProblem(row)) {
      req.user = {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role,
        avatarUrl: row.avatarUrl,
        profileId: row.profileId,
        facilityId: row.facilityId ?? null,
        adminSubRole: row.role === "admin" ? effectiveAdminSubRole(row) : undefined,
      };
    } else {
      // Serverless fallback when request lands on a freshly started instance
      const signed = verifySignedToken(token);
      if (signed) {
        const uRow = db.prepare(
          `SELECT id, email, name, role, avatar_url AS avatarUrl, profile_id AS profileId, facility_id AS facilityId, admin_sub_role AS adminSubRole, elevated_sub_role AS elevatedSubRole, elevated_until AS elevatedUntil, status, sessions_valid_after AS validAfter FROM users WHERE id = ?`
        ).get(signed.userId) as any;
        // Deleting a person's session rows must really end their sessions: a token made before the last password change is refused.
        const revoked = uRow?.validAfter && signed.issuedAt < Date.parse(uRow.validAfter);
        if (uRow && !revoked && !entityAccessProblem(uRow)) {
          req.user = {
            id: uRow.id,
            email: uRow.email,
            name: uRow.name,
            role: uRow.role,
            avatarUrl: uRow.avatarUrl,
            profileId: uRow.profileId,
            facilityId: uRow.facilityId ?? null,
            adminSubRole: uRow.role === "admin" ? effectiveAdminSubRole(uRow) : undefined,
          };
        }
      }
    }
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ status: "error", message: "Please sign in to continue." });
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ status: "error", message: "Please sign in to continue." });
    if (!roles.includes(req.user.role)) {
      audit(req, "access.denied", { details: { path: req.path, method: req.method } });
      return res.status(403).json({ status: "error", message: "You do not have permission to do this." });
    }
    next();
  };
}

export function requireAdminGroup(...groups: ("registry" | "ops" | "facilities" | "growth")[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ status: "error", message: "Please sign in to continue." });
    if (req.user.role !== "admin") {
      audit(req, "access.denied", { details: { path: req.path, method: req.method } });
      return res.status(403).json({ status: "error", message: "You do not have permission to do this." });
    }
    const subRole = normalizeAdminSubRole(req.user.adminSubRole);
    const allowed = ADMIN_SUB_ROLES[subRole]?.allowedGroups || ["registry", "ops", "facilities", "growth"];
    if (!groups.some(g => allowed.includes(g))) {
      audit(req, "access.denied", { details: { path: req.path, method: req.method, adminSubRole: subRole, requiredGroups: groups } });
      return res.status(403).json({
        status: "error",
        message: `Access restricted: Your Board role (${ADMIN_SUB_ROLES[subRole]?.shortTitle || subRole}) does not have authority for this operation.`,
      });
    }
    next();
  };
}

// ---------- login with lockout ----------
export function attemptLogin(req: Request, email: string, password: string, role?: Role, code?: string): AuthUser | { error: string; needsCode?: boolean; expectedRole?: Role } {
  const generic = { error: "Invalid email or password." };
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
  if (!row) {
    verifyPassword(password, DUMMY_HASH);
    audit(req, "auth.login.failed", { details: { reason: "unknown_email" } });
    return generic;
  }
  if (row.locked_until && new Date(row.locked_until) > new Date()) {
    audit(req, "auth.login.locked", { actor: { id: row.id, role: row.role } });
    return { error: "Too many failed attempts. Try again in a few minutes." };
  }
  const ok = verifyPassword(password, row.password_hash);
  if (!ok) {
    const failed = row.failed_logins + 1;
    const lock = failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null;
    db.prepare("UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?").run(lock ? 0 : failed, lock, row.id);
    audit(req, "auth.login.failed", { actor: { id: row.id, role: row.role }, details: { reason: "bad_password" } });
    return generic;
  }
  // Role card validation: do not count a role-tab selection mistake towards password lockout.
  if (role && role !== row.role) {
    const trueLabel = ROLE_LABELS[row.role as Role] || row.role;
    audit(req, "auth.login.failed", { actor: { id: row.id, role: row.role }, details: { reason: "role_mismatch", selectedRole: role } });
    return {
      error: `This account is registered under "${trueLabel}". Please select "${trueLabel}" under Your Role to sign in.`,
      expectedRole: row.role as Role,
    };
  }
  const statusProblem = entityAccessProblem(row);
  if (statusProblem) {
    audit(req, "auth.login.failed", { actor: { id: row.id, role: row.role }, details: { reason: "entity_status" } });
    return { error: statusProblem };
  }
  // Second factor: asked only once the password is right; a wrong code counts towards the same lockout.
  if (row.totp_enabled) {
    if (!code) return { error: "Enter the 6-digit code from your authenticator app.", needsCode: true };
    if (!verifyTotp(row.totp_secret, code)) {
      const failed = row.failed_logins + 1;
      const lock = failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null;
      db.prepare("UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?").run(lock ? 0 : failed, lock, row.id);
      audit(req, "auth.login.failed", { actor: { id: row.id, role: row.role }, details: { reason: "bad_totp" } });
      return { error: "That code is not correct.", needsCode: true };
    }
  }
  db.prepare("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?").run(row.id);
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    avatarUrl: row.avatar_url,
    profileId: row.profile_id,
    facilityId: row.facility_id ?? null,
    adminSubRole: row.role === "admin" ? effectiveAdminSubRole({ adminSubRole: row.admin_sub_role, elevatedSubRole: row.elevated_sub_role, elevatedUntil: row.elevated_until }) : undefined,
  };
}

// ---------- user creation ----------
export function createUser(u: {
  id?: string; email: string; password: string; role: Role; name: string; avatarUrl?: string; profileId?: string | null; facilityId?: string | null; consentVersion?: string; lang?: string;
}): AuthUser {
  const id = u.id || ("usr-" + crypto.randomBytes(8).toString("hex"));
  const now = new Date().toISOString();
  const email = u.email.trim().toLowerCase();
  db.prepare(
    "INSERT INTO users (id,email,password_hash,role,name,avatar_url,profile_id,facility_id,consent_version,consent_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)"
  ).run(id, email, hashPassword(u.password), u.role, u.name, u.avatarUrl ?? null, u.profileId ?? null, u.facilityId ?? null,
    u.consentVersion ?? null, u.consentVersion ? now : null, now);
  // The language emails are sent in (set again whenever the person changes language in the app).
  if (u.lang === "ms" || u.lang === "zh" || u.lang === "en") { try { db.prepare("UPDATE users SET lang = ? WHERE id = ?").run(u.lang, id); } catch { /* column not created yet */ } }
  return { id, email, name: u.name, role: u.role, avatarUrl: u.avatarUrl ?? null, profileId: u.profileId ?? null, facilityId: u.facilityId ?? null };
}

export function emailTaken(email: string): boolean {
  return !!db.prepare("SELECT 1 AS x FROM users WHERE email = ?").get(email.trim().toLowerCase());
}

/**
 * Seeds the first admin account. The password comes from ADMIN_PASSWORD. If it is not set, development uses DemoPass123
 * and production generates a random one that is printed once in the server log (change it after signing in).
 */
export function ensureAdmin() {
  const exists = db.prepare("SELECT 1 AS x FROM users WHERE role = 'admin'").get();
  if (exists) {
    db.prepare("UPDATE users SET avatar_url = '/assets/admin_board_female.jpg' WHERE role = 'admin' AND (avatar_url IS NULL OR avatar_url = '')").run();
    return;
  }
  const email = (process.env.ADMIN_EMAIL || "admin@careverified.local").toLowerCase();
  const generated = !process.env.ADMIN_PASSWORD && process.env.NODE_ENV === "production";
  const password = process.env.ADMIN_PASSWORD || (generated ? crypto.randomBytes(15).toString("base64url") : "DemoPass123");
  createUser({ id: "usr-demo-admin", email, password, role: "admin", name: "Board Administrator", avatarUrl: "/assets/admin_board_female.jpg" });
  console.log("=".repeat(60));
  console.log(`Created first admin account: ${email}`);
  if (generated) console.log(`Generated admin password (shown once): ${password}`);
  console.log("=".repeat(60));
}

/** Ends every session of a person, including signed-token fallbacks: only tokens issued after this moment are accepted. */
export function revokeAllSessions(userId: string) {
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  db.prepare("UPDATE users SET sessions_valid_after = ? WHERE id = ?").run(new Date().toISOString(), userId);
}

export function changePassword(userId: string, newPassword: string) {
  db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?").run(hashPassword(newPassword), userId);
  revokeAllSessions(userId);
}
