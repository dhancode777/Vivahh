import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db } from '../db';
import {
  clearAuthCookie,
  loadUserById,
  optionalAuth,
  rateLimit,
  requireAuth,
  setAuthCookie,
  signSessionToken,
  type AuthedRequest,
} from '../auth';
import { calculateAgeFromDob } from '../../src/utils/biodataLogic';

const router = express.Router();

function sanitizeEmail(email: unknown): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Public Registration (strictly BRIDE or GROOM—never ADMIN)
router.post('/register', rateLimit(15, 60_000), async (req, res) => {
  try {
    const { fullName, email, mobile, password, profileType, dob, termsAccepted } = req.body || {};

    const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanEmail = sanitizeEmail(email);
    const cleanMobile = typeof mobile === 'string' ? mobile.trim() : '';
    const cleanDob = typeof dob === 'string' ? dob.trim() : '';

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (cleanMobile.length < 7) {
      return res.status(400).json({ error: 'Please enter a valid mobile number.' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }
    if (profileType !== 'Bride' && profileType !== 'Groom') {
      return res.status(400).json({ error: 'Profile type must be Bride or Groom.' });
    }
    if (!termsAccepted) {
      return res.status(400).json({ error: 'Please accept the Terms and Privacy Policy.' });
    }

    const age = calculateAgeFromDob(cleanDob);
    const minAge = profileType === 'Groom' ? 21 : 18;
    if (!cleanDob || age < minAge) {
      return res.status(400).json({
        error: `Minimum age requirement for ${profileType} registration is ${minAge} years.`,
      });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const role = profileType === 'Bride' ? 'BRIDE' : 'GROOM';

    const tx = db.transaction(() => {
      const result = db
        .prepare(
          `INSERT INTO users (full_name, email, mobile, password_hash, role, gender, dob, terms_accepted)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
        )
        .run(cleanName, cleanEmail, cleanMobile, passwordHash, role, profileType, cleanDob);

      const userId = Number(result.lastInsertRowid);

      db.prepare(
        `INSERT INTO biodata_profiles (
          user_id, is_demo, status, full_name, gender, dob, age, completion_pct
        ) VALUES (?, 0, 'DRAFT', ?, ?, ?, ?, 15)`
      ).run(userId, cleanName, profileType, cleanDob, age);

      db.prepare(
        `INSERT INTO notifications (user_id, title, body, type, link)
         VALUES (?, ?, ?, 'WELCOME', '/biodata/create')`
      ).run(
        userId,
        'Welcome to Vivah',
        'Complete your 8-step marriage biodata dossier to submit for concierge verification.'
      );

      return userId;
    });

    const userId = tx();
    const user = loadUserById(userId)!;
    const token = signSessionToken({ userId, role: user.role });
    setAuthCookie(res, token);

    return res.status(201).json({ user, token });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Unable to complete registration.' });
  }
});

// Member Login
router.post('/login', rateLimit(20, 60_000), async (req, res) => {
  try {
    const cleanEmail = sanitizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const row = db
      .prepare('SELECT id, password_hash, role, account_status FROM users WHERE email = ?')
      .get(cleanEmail) as
      | { id: number; password_hash: string; role: 'BRIDE' | 'GROOM' | 'ADMIN'; account_status: string }
      | undefined;

    if (!row || row.role === 'ADMIN') {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (row.account_status === 'SUSPENDED') {
      return res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    }
    if (row.account_status === 'DELETED') {
      return res.status(403).json({ error: 'This account has been permanently closed.' });
    }
    if (row.account_status === 'DEACTIVATED') {
      db.prepare("UPDATE users SET account_status = 'ACTIVE' WHERE id = ?").run(row.id);
    }

    const user = loadUserById(row.id)!;
    const token = signSessionToken({ userId: user.id, role: user.role });
    setAuthCookie(res, token);

    return res.json({ user, token });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Unable to sign in.' });
  }
});

// Logout
router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

// Current session
router.get('/me', optionalAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user || null });
});

// Forgot password
router.post('/forgot-password', rateLimit(10, 60_000), (req, res) => {
  const cleanEmail = sanitizeEmail(req.body?.email);
  if (!isValidEmail(cleanEmail)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }

  const user = db.prepare('SELECT id, role FROM users WHERE email = ?').get(cleanEmail) as
    | { id: number; role: string }
    | undefined;

  if (!user || user.role === 'ADMIN') {
    return res.json({
      message: 'If an account matches this email, a password reset code has been generated.',
    });
  }

  const resetToken = crypto.randomBytes(4).toString('hex').toUpperCase();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  db.prepare('UPDATE users SET reset_token = ?, reset_expires = ? WHERE id = ?').run(
    resetToken,
    expiresAt,
    user.id
  );

  // In a production mailer this would be emailed; returned here so the password reset flow works end-to-end
  return res.json({
    message: 'Verification reset code generated (valid for 30 minutes).',
    demoResetCode: resetToken,
  });
});

// Reset password
router.post('/reset-password', rateLimit(10, 60_000), async (req, res) => {
  try {
    const cleanEmail = sanitizeEmail(req.body?.email);
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!cleanEmail || !code || newPassword.length < 8) {
      return res.status(400).json({ error: 'Email, reset code, and new password (8+ chars) are required.' });
    }

    const row = db
      .prepare('SELECT id, reset_token, reset_expires FROM users WHERE email = ?')
      .get(cleanEmail) as
      | { id: number; reset_token: string | null; reset_expires: string | null }
      | undefined;

    if (!row || !row.reset_token || row.reset_token !== code) {
      return res.status(400).json({ error: 'Invalid reset code.' });
    }
    if (!row.reset_expires || new Date(row.reset_expires).getTime() < Date.now()) {
      return res.status(400).json({ error: 'Reset code has expired.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    db.prepare(
      'UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?'
    ).run(passwordHash, row.id);

    return res.json({ message: 'Password has been updated. You may now sign in.' });
  } catch {
    return res.status(500).json({ error: 'Failed to reset password.' });
  }
});

// Deactivate or Delete own account
router.post('/account/status', requireAuth, (req: AuthedRequest, res) => {
  const action = req.body?.action;
  const confirmText = typeof req.body?.confirmText === 'string' ? req.body.confirmText.trim() : '';

  if (req.user!.role === 'ADMIN') {
    return res.status(403).json({ error: 'Admin account cannot be self-deleted here.' });
  }

  if (action === 'DEACTIVATE') {
    db.prepare("UPDATE users SET account_status = 'DEACTIVATED' WHERE id = ?").run(req.user!.id);
    clearAuthCookie(res);
    return res.json({ message: 'Profile temporarily deactivated. Sign in anytime to reactivate.' });
  }

  if (action === 'DELETE') {
    if (confirmText !== 'DELETE') {
      return res.status(400).json({ error: 'Please type DELETE to confirm account deletion.' });
    }
    db.prepare("UPDATE users SET account_status = 'DELETED' WHERE id = ?").run(req.user!.id);
    clearAuthCookie(res);
    return res.json({ message: 'Your account and biodata have been permanently closed.' });
  }

  return res.status(400).json({ error: 'Invalid account action.' });
});

// ---- DEDICATED ADMIN AUTHENTICATION ----
function getAdminClaimState() {
  const envPasscode = (process.env.ADMIN_ACCESS_PASSCODE || '').trim();
  const storedHash = db.prepare("SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'").get() as
    | { value: string }
    | undefined;
  const storedEmail = db.prepare("SELECT value FROM app_settings WHERE key = 'admin_email'").get() as
    | { value: string }
    | undefined;

  return {
    envConfigured: envPasscode.length > 0,
    claimed: envPasscode.length > 0 || Boolean(storedHash?.value),
    adminEmail: storedEmail?.value || 'concierge@vivah.com',
  };
}

router.get('/admin/status', (_req, res) => {
  const state = getAdminClaimState();
  res.json({
    claimed: state.claimed,
    envConfigured: state.envConfigured,
  });
});

// One-time atomic bootstrap claim when ADMIN_ACCESS_PASSCODE env var is unset
router.post('/admin/claim', rateLimit(10, 60_000), async (req, res) => {
  try {
    const state = getAdminClaimState();
    if (state.claimed) {
      return res.status(409).json({ error: 'Administrator credentials have already been configured.' });
    }

    const email = sanitizeEmail(req.body?.email) || 'concierge@vivah.com';
    const fullName = typeof req.body?.fullName === 'string' && req.body.fullName.trim()
      ? req.body.fullName.trim()
      : 'Chief Concierge Administrator';
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

    if (passcode.length < 8) {
      return res.status(400).json({ error: 'Administrator passcode must be at least 8 characters.' });
    }

    const hash = await bcrypt.hash(passcode, 10);

    const adminUserId = db.transaction(() => {
      const existingCheck = db
        .prepare("SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'")
        .get();
      if (existingCheck) {
        throw new Error('ALREADY_CLAIMED');
      }

      db.prepare("INSERT INTO app_settings (key, value) VALUES ('admin_passcode_hash', ?)").run(hash);
      db.prepare("INSERT INTO app_settings (key, value) VALUES ('admin_email', ?)").run(email);

      const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'ADMIN'").get() as
        | { id: number }
        | undefined;
      if (existingAdmin) {
        db.prepare('UPDATE users SET email = ?, full_name = ?, password_hash = ? WHERE id = ?').run(
          email,
          fullName,
          hash,
          existingAdmin.id
        );
        return existingAdmin.id;
      } else {
        const result = db
          .prepare(
            `INSERT INTO users (full_name, email, mobile, password_hash, role, gender, dob, terms_accepted)
             VALUES (?, ?, '+91-0000000000', ?, 'ADMIN', 'Admin', '1985-01-01', 1)`
          )
          .run(fullName, email, hash);
        return Number(result.lastInsertRowid);
      }
    })();

    const user = loadUserById(adminUserId)!;
    const token = signSessionToken({ userId: user.id, role: 'ADMIN' });
    setAuthCookie(res, token);

    return res.status(201).json({ user, token });
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
      return res.status(409).json({ error: 'Administrator credentials already claimed.' });
    }
    console.error('Admin claim error:', err);
    return res.status(500).json({ error: 'Unable to configure administrator account.' });
  }
});

// Admin Login (env passcode overrides claimed hash)
router.post('/admin/login', rateLimit(15, 60_000), async (req, res) => {
  try {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const envPasscode = (process.env.ADMIN_ACCESS_PASSCODE || '').trim();
    const storedHashRow = db
      .prepare("SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'")
      .get() as { value: string } | undefined;

    if (!envPasscode && !storedHashRow) {
      return res.status(400).json({ error: 'Administrator account must be claimed first.' });
    }

    let isAuthorized = false;
    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      isAuthorized = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (storedHashRow) {
      isAuthorized = await bcrypt.compare(passcode, storedHashRow.value);
    }

    if (!isAuthorized) {
      return res.status(401).json({ error: 'Invalid administrator passcode.' });
    }

    let adminRow = db.prepare("SELECT id FROM users WHERE role = 'ADMIN'").get() as
      | { id: number }
      | undefined;

    if (!adminRow) {
      const hash = await bcrypt.hash(passcode, 10);
      const result = db
        .prepare(
          `INSERT INTO users (full_name, email, mobile, password_hash, role, gender, dob, terms_accepted)
           VALUES ('Chief Concierge Administrator', 'concierge@vivah.com', '+91-0000000000', ?, 'ADMIN', 'Admin', '1985-01-01', 1)`
        )
        .run(hash);
      adminRow = { id: Number(result.lastInsertRowid) };
    }

    const user = loadUserById(adminRow.id)!;
    const token = signSessionToken({ userId: user.id, role: 'ADMIN' });
    setAuthCookie(res, token);

    return res.json({ user, token });
  } catch (err) {
    console.error('Admin login error:', err);
    return res.status(500).json({ error: 'Administrator sign in failed.' });
  }
});

export default router;
