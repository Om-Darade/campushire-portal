import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { initDatabase, UPLOADS_DIR } from './db.js';
import { seedDatabaseIfEmpty } from './seed.js';
import {
  clearSessionCookie,
  decryptSecret,
  encryptSecret,
  extractToken,
  generateSixDigitOtp,
  hashOtp,
  hashPassword,
  isValidPdfBuffer,
  logAudit,
  safeJsonParse,
  sanitizeUser,
  setSessionCookie,
  signSessionToken,
  validatePasswordStrength,
  verifyPassword,
  verifySessionToken,
} from './security.js';
import { evaluateEligibility } from './eligibility.js';
import {
  getMailerStatus,
  isLocalMailboxEnabled,
  sendOtpEmail,
  verifyAndTestSmtp,
} from './mailer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  try {
    process.loadEnvFile(envPath);
  } catch (err) {
    console.warn('Could not load .env file:', err.message);
  }
}
const PORT = Number(process.env.PORT) || 5000;

const db = await initDatabase();
await seedDatabaseIfEmpty(db);

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5000'],
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function parseDbTimestampMs(val) {
  if (!val) return NaN;
  if (val instanceof Date) return val.getTime();
  const s = String(val);
  if (s.endsWith('Z') || s.includes('T') || s.includes('+')) {
    return new Date(s).getTime();
  }
  return new Date(`${s}Z`).getTime();
}

// Authentication middleware
async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in with your College ID.' });
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }
  const user = await db.get('SELECT * FROM users WHERE id = ?', [payload.userId]);
  if (!user) {
    return res.status(401).json({ error: 'Account no longer exists.' });
  }
  req.user = user;
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: 'Forbidden: insufficient permissions for this action.' });
    }
    next();
  };
}

function formatDriveRow(drive, studentUser = null, application = null, applicantCount = 0) {
  const formatted = {
    ...drive,
    responsibilities: safeJsonParse(drive.responsibilities_json, []),
    skills_required: safeJsonParse(drive.skills_required_json, []),
    selection_rounds: safeJsonParse(drive.selection_rounds_json, []),
    allowed_branches: safeJsonParse(drive.allowed_branches_json, []),
    allow_backlog_history: Boolean(drive.allow_backlog_history),
    allow_already_placed: Boolean(drive.allow_already_placed),
    applicant_count: Number(applicantCount) || 0,
    my_application: application || null,
  };

  if (studentUser && studentUser.role === 'student') {
    formatted.eligibility = evaluateEligibility(studentUser, drive);
  } else {
    formatted.eligibility = null;
  }
  return formatted;
}

function safeCsvCell(value) {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

// ======================= AUTH ROUTES =======================

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const collegeId = String(req.body?.college_id || '').trim().toUpperCase();
  const password = String(req.body?.password || '');

  if (!collegeId || !password) {
    return res.status(400).json({ error: 'College ID and password are required.' });
  }

  const user = await db.get('SELECT * FROM users WHERE college_id = ?', [collegeId]);
  if (!user || !verifyPassword(password, user.password_hash)) {
    await logAudit(db, {
      userId: user?.id || null,
      collegeId,
      action: 'LOGIN_FAILED',
      details: 'Invalid credentials submitted',
      ipAddress: req.ip,
    });
    return res.status(401).json({ error: 'Invalid College ID or password.' });
  }

  const token = signSessionToken({ userId: user.id, role: user.role, collegeId: user.college_id });
  setSessionCookie(res, token, req);

  await logAudit(db, {
    userId: user.id,
    collegeId: user.college_id,
    action: 'LOGIN_SUCCESS',
    details: `Logged in as ${user.role}`,
    ipAddress: req.ip,
  });

  res.json({
    user: sanitizeUser(user),
    token,
  });
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  const {
    college_id,
    password,
    full_name,
    email,
    phone = '',
    department,
    batch_year = 2027,
    cgpa,
    tenth_pct,
    twelfth_pct,
    active_backlogs = 0,
    history_backlogs = 0,
  } = req.body || {};

  const cleanId = String(college_id || '').trim().toUpperCase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(full_name || '').trim();
  const cleanDept = String(department || '').trim().toUpperCase();

  if (!/^[A-Z0-9-]{4,20}$/.test(cleanId)) {
    return res.status(400).json({ error: 'College ID must be 4-20 alphanumeric characters (e.g., 22CS145).' });
  }
  if (!cleanName || cleanName.length < 2) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Valid college email is required.' });
  }
  const allowedDepts = ['CSE', 'IT', 'AI&DS', 'ECE', 'EEE', 'MECH', 'CIVIL'];
  if (!allowedDepts.includes(cleanDept)) {
    return res.status(400).json({ error: `Department must be one of: ${allowedDepts.join(', ')}` });
  }

  const passErr = validatePasswordStrength(password);
  if (passErr) return res.status(400).json({ error: passErr });

  const numCgpa = Number(cgpa);
  const numTenth = Number(tenth_pct);
  const numTwelfth = Number(twelfth_pct);
  const numActive = Math.max(0, parseInt(active_backlogs, 10) || 0);
  const numHistory = Math.max(0, parseInt(history_backlogs, 10) || 0);
  const numBatch = parseInt(batch_year, 10) || 2027;

  if (Number.isNaN(numCgpa) || numCgpa < 0 || numCgpa > 10) {
    return res.status(400).json({ error: 'CGPA must be between 0.0 and 10.0.' });
  }
  if (Number.isNaN(numTenth) || numTenth < 35 || numTenth > 100 || Number.isNaN(numTwelfth) || numTwelfth < 35 || numTwelfth > 100) {
    return res.status(400).json({ error: '10th and 12th percentages must be between 35 and 100.' });
  }

  const existing = await db.get('SELECT id FROM users WHERE college_id = ? OR email = ?', [cleanId, cleanEmail]);
  if (existing) {
    return res.status(409).json({ error: 'An account with this College ID or Email already exists.' });
  }

  const passwordHash = hashPassword(password);
  const result = await db.run(
    `INSERT INTO users (
      college_id, password_hash, role, full_name, email, phone, department, batch_year,
      cgpa, tenth_pct, twelfth_pct, active_backlogs, history_backlogs, is_verified, email_verified
    ) VALUES (?, ?, 'student', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
    [
      cleanId, passwordHash, cleanName, cleanEmail, String(phone).trim(),
      cleanDept, numBatch, numCgpa, numTenth, numTwelfth, numActive, numHistory,
    ]
  );

  const newUser = await db.get('SELECT * FROM users WHERE id = ?', [result.lastInsertRowid]);
  const token = signSessionToken({ userId: newUser.id, role: newUser.role, collegeId: newUser.college_id });
  setSessionCookie(res, token, req);

  let delivery = { mode: 'local_mailbox' };
  let mailWarning = '';
  try {
    delivery = await issueOtpForUser(newUser, 'email_verify');
  } catch (err) {
    mailWarning = err?.message || 'SMTP delivery failed; check TPO SMTP settings.';
    console.error('Registration OTP mail error:', mailWarning);
  }

  await db.run(
    `INSERT INTO notifications (user_id, title, message, type, link_tab)
     VALUES (?, ?, ?, 'info', 'profile')`,
    [
      newUser.id,
      'Verify Email & Upload Resume',
      'Please verify your college email using the 6-digit OTP sent to your inbox, then upload your PDF resume to apply for drives.',
    ]
  );

  await logAudit(db, {
    userId: newUser.id,
    collegeId: newUser.college_id,
    action: 'STUDENT_REGISTERED',
    details: `Registered ${cleanName} (${cleanDept} - Batch ${numBatch}) — OTP via ${delivery.mode}`,
    ipAddress: req.ip,
  });

  res.status(201).json({
    user: sanitizeUser(newUser),
    token,
    deliveryMode: delivery.mode,
    mailWarning,
    localMailboxAvailable: await isLocalMailboxEnabled(db),
  });
});

async function issueOtpForUser(user, purpose) {
  const otp = generateSixDigitOtp();
  const otpHash = hashOtp(otp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  await db.run(`UPDATE otp_tokens SET used = 1 WHERE user_id = ? AND purpose = ? AND used = 0`, [
    user.id,
    purpose,
  ]);
  await db.run(
    `INSERT INTO otp_tokens (user_id, email, purpose, otp_hash, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    [user.id, user.email, purpose, otpHash, expiresAt]
  );

  return sendOtpEmail(db, {
    toEmail: user.email,
    fullName: user.full_name,
    collegeId: user.college_id,
    otp,
    purpose,
  });
}

async function verifyOtpForUser(userId, purpose, otp) {
  const cleanOtp = String(otp || '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, error: 'Please enter a valid 6-digit numeric OTP.' };
  }

  const record = await db.get(
    `SELECT * FROM otp_tokens
     WHERE user_id = ? AND purpose = ? AND used = 0
     ORDER BY id DESC LIMIT 1`,
    [userId, purpose]
  );

  if (!record) {
    return { ok: false, error: 'No active OTP found. Please request a new code.' };
  }
  if (record.attempts >= 5) {
    await db.run('UPDATE otp_tokens SET used = 1 WHERE id = ?', [record.id]);
    return { ok: false, error: 'Too many invalid attempts. Please request a new OTP.' };
  }
  if (new Date(record.expires_at) < new Date()) {
    await db.run('UPDATE otp_tokens SET used = 1 WHERE id = ?', [record.id]);
    return { ok: false, error: 'OTP has expired. Please request a new code.' };
  }

  const submittedBuf = Buffer.from(hashOtp(cleanOtp), 'hex');
  const expectedBuf = Buffer.from(record.otp_hash, 'hex');
  const match = submittedBuf.length === expectedBuf.length && crypto.timingSafeEqual(submittedBuf, expectedBuf);

  if (!match) {
    await db.run('UPDATE otp_tokens SET attempts = attempts + 1 WHERE id = ?', [record.id]);
    const left = Math.max(0, 4 - record.attempts);
    return { ok: false, error: `Incorrect OTP. ${left} attempt(s) remaining.` };
  }

  await db.run('UPDATE otp_tokens SET used = 1 WHERE id = ?', [record.id]);
  return { ok: true };
}

app.post('/api/auth/send-verification-otp', requireAuth, authLimiter, async (req, res) => {
  if (req.user.email_verified) {
    return res.json({ message: 'Your college email is already verified.', alreadyVerified: true });
  }

  const recent = await db.get(
    `SELECT created_at FROM otp_tokens
     WHERE user_id = ? AND purpose = 'email_verify'
     ORDER BY id DESC LIMIT 1`,
    [req.user.id]
  );

  if (recent) {
    const elapsedSec = (Date.now() - parseDbTimestampMs(recent.created_at)) / 1000;
    if (!Number.isNaN(elapsedSec) && elapsedSec < 30) {
      return res.status(429).json({
        error: `Please wait ${Math.ceil(30 - elapsedSec)}s before requesting another code.`,
      });
    }
  }

  let delivery;
  try {
    delivery = await issueOtpForUser(req.user, 'email_verify');
  } catch (err) {
    return res.status(502).json({
      error: `Could not send email via SMTP: ${err?.message || 'Check SMTP credentials in TPO Admin settings.'}`,
    });
  }

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'EMAIL_VERIFICATION_SENT',
    details: `Sent 6-digit verification OTP to ${req.user.email} (${delivery.mode})`,
    ipAddress: req.ip,
  });

  res.json({
    message:
      delivery.mode === 'smtp' || delivery.mode === 'https_api'
        ? `Verification OTP sent via email to ${req.user.email}. Check your inbox (and spam folder).`
        : (await isLocalMailboxEnabled(db))
        ? `Verification OTP generated for ${req.user.email} (Local Mailbox mode).`
        : 'Email delivery is not configured on this server yet. Please ask TPO-ADMIN to connect Brevo API or Gmail HTTPS in Email Settings.',
    deliveryMode: delivery.mode,
    localMailboxAvailable: await isLocalMailboxEnabled(db),
  });
});

app.post('/api/auth/verify-email', requireAuth, authLimiter, async (req, res) => {
  if (req.user.email_verified) {
    return res.json({ user: sanitizeUser(req.user), message: 'Email already verified.' });
  }

  const check = await verifyOtpForUser(req.user.id, 'email_verify', req.body?.otp);
  if (!check.ok) {
    return res.status(400).json({ error: check.error });
  }

  await db.run(`UPDATE users SET email_verified = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [req.user.id]);
  const updated = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'EMAIL_VERIFIED',
    details: `Verified college email ${req.user.email}`,
    ipAddress: req.ip,
  });

  res.json({ user: sanitizeUser(updated), message: 'College email verified successfully!' });
});

app.post('/api/auth/forgot-password', authLimiter, async (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  if (!identifier) {
    return res.status(400).json({ error: 'Please enter your College ID or registered email address.' });
  }

  const user = await db.get('SELECT * FROM users WHERE college_id = ? OR LOWER(email) = ?', [
    identifier.toUpperCase(),
    identifier.toLowerCase(),
  ]);

  const localAvail = await isLocalMailboxEnabled(db);
  const statusNow = await getMailerStatus(db);
  let deliveryMode = statusNow.configured ? statusNow.mode : localAvail ? 'local_mailbox' : 'unconfigured';
  if (user) {
    try {
      const delivery = await issueOtpForUser(user, 'password_reset');
      deliveryMode = delivery.mode;
      await logAudit(db, {
        userId: user.id,
        collegeId: user.college_id,
        action: 'PASSWORD_RESET_OTP_SENT',
        details: `Sent password reset OTP to ${user.email} (${delivery.mode})`,
        ipAddress: req.ip,
      });
    } catch (err) {
      return res.status(502).json({
        error: `Could not send email: ${err?.message || 'Check email settings in TPO Admin.'}`,
      });
    }
  }

  res.json({
    message:
      deliveryMode === 'smtp' || deliveryMode === 'https_api'
        ? 'If an account matches that College ID or Email, a 6-digit OTP has been sent to your real email inbox.'
        : localAvail
        ? 'If an account matches that College ID or Email, a 6-digit OTP has been delivered (Local Mailbox mode).'
        : 'Real email delivery is not configured yet on this server. Sign in as TPO-ADMIN -> Email Settings to connect Brevo API or Gmail HTTPS.',
    deliveryMode,
    localMailboxAvailable: localAvail,
  });
});

app.post('/api/auth/reset-password', authLimiter, async (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  const otp = String(req.body?.otp || '').trim();
  const newPassword = String(req.body?.new_password || '');

  if (!identifier) {
    return res.status(400).json({ error: 'College ID or email is required.' });
  }
  const passErr = validatePasswordStrength(newPassword);
  if (passErr) return res.status(400).json({ error: passErr });

  const user = await db.get('SELECT * FROM users WHERE college_id = ? OR LOWER(email) = ?', [
    identifier.toUpperCase(),
    identifier.toLowerCase(),
  ]);
  if (!user) {
    return res.status(400).json({ error: 'Invalid OTP or account details.' });
  }

  const check = await verifyOtpForUser(user.id, 'password_reset', otp);
  if (!check.ok) {
    return res.status(400).json({ error: check.error });
  }

  const newHash = hashPassword(newPassword);
  await db.run(`UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [newHash, user.id]);

  await logAudit(db, {
    userId: user.id,
    collegeId: user.college_id,
    action: 'PASSWORD_RESET_COMPLETED',
    details: 'Password reset via Email OTP',
    ipAddress: req.ip,
  });

  res.json({ message: 'Password reset successfully! You can now sign in with your new password.' });
});

app.get('/api/auth/mailer-status', async (_req, res) => {
  res.json(await getMailerStatus(db));
});

app.get('/api/admin/smtp', requireAuth, requireRole('tpo_admin'), async (_req, res) => {
  const status = await getMailerStatus(db);
  const row = await db.get('SELECT * FROM smtp_settings WHERE id = 1');
  res.json({
    status,
    settings: row
      ? {
          enabled: Boolean(row.enabled),
          provider: row.provider,
          host: row.host,
          port: row.port,
          secure: Boolean(row.secure),
          smtp_user: row.smtp_user,
          has_password: Boolean(row.smtp_pass_enc),
          from_name: row.from_name,
          from_email: row.from_email,
          updated_at: row.updated_at,
        }
      : {
          enabled: false,
          provider: 'gmail',
          host: 'smtp.gmail.com',
          port: 587,
          secure: false,
          smtp_user: '',
          has_password: false,
          from_name: 'CampusHire T&P Cell',
          from_email: '',
        },
  });
});

app.put('/api/admin/smtp', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  const {
    provider = 'gmail',
    host = 'smtp.gmail.com',
    port = 587,
    secure = false,
    smtp_user = '',
    smtp_pass = '',
    from_name = 'CampusHire T&P Cell',
    from_email = '',
    test_email = '',
  } = req.body || {};

  const cleanHost = String(host).trim();
  const cleanUser = String(smtp_user).trim();
  const numPort = Number(port) || 587;
  const isSecure = Boolean(secure) || numPort === 465;
  const isHttpProvider = ['brevo_api', 'resend_api', 'gmail_https'].includes(provider);

  if (provider === 'gmail_https') {
    if (!cleanHost.startsWith('https://')) {
      return res.status(400).json({ error: 'Please enter a valid https:// Google Apps Script Web App URL.' });
    }
  } else if (provider === 'brevo_api' || provider === 'resend_api') {
    if (!String(from_email || cleanUser).trim()) {
      return res.status(400).json({ error: 'Verified Sender Email (From Email) is required.' });
    }
  } else if (!cleanHost || !cleanUser) {
    return res.status(400).json({ error: 'SMTP Host and SMTP Email/Username are required.' });
  }

  const existing = await db.get('SELECT smtp_pass_enc FROM smtp_settings WHERE id = 1');
  let effectivePass = String(smtp_pass || '');
  let passEnc = existing?.smtp_pass_enc || '';

  if (effectivePass) {
    passEnc = encryptSecret(effectivePass);
  } else if (passEnc) {
    effectivePass = decryptSecret(passEnc);
  }

  if (!effectivePass && provider !== 'gmail_https') {
    return res.status(400).json({
      error: isHttpProvider ? 'API Key is required.' : 'SMTP Password / App Password is required.',
    });
  }

  const cleanFromEmail = String(from_email || cleanUser || 'noreply@campushire.app').trim();
  const cleanFromName = String(from_name || 'CampusHire T&P Cell').trim();

  const verifyCfg =
    provider === 'brevo_api' || provider === 'resend_api'
      ? {
          transportType: provider,
          host: provider === 'brevo_api' ? 'api.brevo.com (HTTPS 443)' : 'api.resend.com (HTTPS 443)',
          apiKey: effectivePass,
          fromName: cleanFromName,
          fromEmail: cleanFromEmail,
        }
      : provider === 'gmail_https'
      ? {
          transportType: 'gmail_https',
          host: cleanHost,
          webhookUrl: cleanHost,
          apiKey: effectivePass,
          fromName: cleanFromName,
          fromEmail: cleanFromEmail,
        }
      : {
          transportType: 'smtp',
          host: cleanHost,
          port: numPort,
          secure: isSecure,
          user: cleanUser,
          pass: effectivePass,
          fromName: cleanFromName,
          fromEmail: cleanFromEmail,
        };

  try {
    await verifyAndTestSmtp(verifyCfg, String(test_email || '').trim());
  } catch (err) {
    return res.status(400).json({
      error: `Email verification failed: ${err?.message || 'Check your credentials.'}`,
    });
  }

  const storedHost =
    provider === 'brevo_api'
      ? 'api.brevo.com'
      : provider === 'resend_api'
      ? 'api.resend.com'
      : cleanHost;

  await db.run(
    `INSERT INTO smtp_settings (id, enabled, provider, host, port, secure, smtp_user, smtp_pass_enc, from_name, from_email, updated_at)
     VALUES (1, 1, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(id) DO UPDATE SET
       enabled = 1,
       provider = excluded.provider,
       host = excluded.host,
       port = excluded.port,
       secure = excluded.secure,
       smtp_user = excluded.smtp_user,
       smtp_pass_enc = excluded.smtp_pass_enc,
       from_name = excluded.from_name,
       from_email = excluded.from_email,
       updated_at = CURRENT_TIMESTAMP`,
    [provider, storedHost, isHttpProvider ? 443 : numPort, isHttpProvider || isSecure ? 1 : 0, cleanUser, passEnc, cleanFromName, cleanFromEmail]
  );

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'SMTP_CONFIGURED',
    details: `Configured email delivery (${provider} via ${storedHost})`,
    ipAddress: req.ip,
  });

  res.json({
    message: test_email
      ? `Email verified & saved! Test email sent to ${test_email}.`
      : 'Email delivery verified & saved! Real OTP emails are now active.',
    status: await getMailerStatus(db),
  });
});

app.delete('/api/admin/smtp', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  await db.run(`UPDATE smtp_settings SET enabled = 0, updated_at = CURRENT_TIMESTAMP WHERE id = 1`);
  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'SMTP_DISABLED',
    details: 'Reverted to local mailbox preview mode',
    ipAddress: req.ip,
  });
  res.json({ message: 'SMTP disabled.', status: await getMailerStatus(db) });
});

app.get('/api/dev/mailbox', async (req, res) => {
  if (!(await isLocalMailboxEnabled(db))) {
    return res.status(404).json({ error: 'Local webmail preview is disabled when real SMTP is active.' });
  }
  const emailFilter = String(req.query?.email || '').trim().toLowerCase();
  const messages = emailFilter
    ? await db.all('SELECT * FROM mail_outbox WHERE LOWER(to_email) = ? ORDER BY id DESC LIMIT 10', [emailFilter])
    : await db.all('SELECT * FROM mail_outbox ORDER BY id DESC LIMIT 12');
  res.json({ messages });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.post('/api/auth/change-password', requireAuth, async (req, res) => {
  const { current_password, new_password } = req.body || {};
  if (!verifyPassword(String(current_password || ''), req.user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  const passErr = validatePasswordStrength(new_password);
  if (passErr) return res.status(400).json({ error: passErr });

  const newHash = hashPassword(new_password);
  await db.run(`UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [newHash, req.user.id]);

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'PASSWORD_CHANGED',
    details: 'User changed account password',
    ipAddress: req.ip,
  });

  res.json({ message: 'Password updated successfully.' });
});

// ======================= PROFILE & RESUME =======================

app.put('/api/profile', requireAuth, async (req, res) => {
  const { phone = '', skills = [], bio = '', linkedin_url = '', github_url = '', portfolio_url = '' } = req.body || {};
  const cleanSkills = Array.isArray(skills)
    ? skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 20)
    : [];

  const sanitizeUrl = (u) => {
    const val = String(u || '').trim();
    if (!val) return '';
    if (!/^https?:\/\//i.test(val)) return '';
    return val.slice(0, 300);
  };

  await db.run(
    `UPDATE users
     SET phone = ?, skills_json = ?, bio = ?, linkedin_url = ?, github_url = ?, portfolio_url = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      String(phone).trim().slice(0, 30),
      JSON.stringify(cleanSkills),
      String(bio).trim().slice(0, 800),
      sanitizeUrl(linkedin_url),
      sanitizeUrl(github_url),
      sanitizeUrl(portfolio_url),
      req.user.id,
    ]
  );

  const updated = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: sanitizeUser(updated) });
});

app.post('/api/profile/resume', requireAuth, upload.single('resume'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select a PDF file to upload.' });
  }
  if (!isValidPdfBuffer(req.file.buffer)) {
    return res.status(400).json({ error: 'Invalid file format. Only genuine PDF documents (.pdf) are accepted.' });
  }

  const safeExt = '.pdf';
  const storedFilename = `resume_${req.user.id}_${crypto.randomBytes(8).toString('hex')}${safeExt}`;
  const originalName = path.basename(req.file.originalname || 'resume.pdf').replace(/[^\w.\-() ]+/g, '_');
  const nowIso = new Date().toISOString();

  // Save in database for stateless cloud persistence (Neon/Supabase/Render)
  await db.run(
    `INSERT INTO resume_files (user_id, filename, mime_type, file_data, updated_at)
     VALUES (?, ?, 'application/pdf', ?, CURRENT_TIMESTAMP)
     ON CONFLICT(user_id) DO UPDATE SET
       filename = excluded.filename,
       mime_type = excluded.mime_type,
       file_data = excluded.file_data,
       updated_at = CURRENT_TIMESTAMP`,
    [req.user.id, originalName, req.file.buffer]
  );

  // Also cache locally when filesystem is writable
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOADS_DIR, storedFilename), req.file.buffer);
    if (req.user.resume_filename) {
      const oldPath = path.join(UPLOADS_DIR, path.basename(req.user.resume_filename));
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }
  } catch { /* ignore if read-only container fs */ }

  await db.run(
    `UPDATE users
     SET resume_filename = ?, resume_original_name = ?, resume_uploaded_at = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [storedFilename, originalName, nowIso, req.user.id]
  );

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'RESUME_UPLOADED',
    details: `Uploaded ${originalName} (${Math.round(req.file.size / 1024)} KB)`,
    ipAddress: req.ip,
  });

  const updated = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: sanitizeUser(updated), message: 'Resume uploaded successfully.' });
});

app.get('/api/resumes/:userId', requireAuth, async (req, res) => {
  const targetUserId = parseInt(req.params.userId, 10);
  if (req.user.role !== 'tpo_admin' && req.user.id !== targetUserId) {
    return res.status(403).json({ error: 'Forbidden: you cannot access another student’s resume.' });
  }
  const targetUser = await db.get(
    'SELECT id, full_name, resume_filename, resume_original_name FROM users WHERE id = ?',
    [targetUserId]
  );
  if (!targetUser || !targetUser.resume_filename) {
    return res.status(404).json({ error: 'Resume not found for this student.' });
  }

  // Prefer database-stored PDF bytes (persistent across Render restarts)
  const dbFile = await db.get('SELECT filename, mime_type, file_data FROM resume_files WHERE user_id = ?', [targetUserId]);
  if (dbFile?.file_data) {
    res.setHeader('Content-Type', dbFile.mime_type || 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${targetUser.resume_original_name || dbFile.filename || 'resume.pdf'}"`
    );
    return res.send(Buffer.from(dbFile.file_data));
  }

  // Fallback to local uploads folder for legacy local files
  const safeName = path.basename(targetUser.resume_filename);
  const filePath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Resume file is missing on server.' });
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${targetUser.resume_original_name || 'resume.pdf'}"`);
  res.sendFile(safeName, { root: UPLOADS_DIR, dotfiles: 'allow' });
});

// ======================= DASHBOARD SUMMARY =======================

app.get('/api/dashboard/summary', requireAuth, async (req, res) => {
  const drives = await db.all('SELECT * FROM drives ORDER BY drive_date ASC');
  const announcements = await db.all('SELECT * FROM announcements ORDER BY is_pinned DESC, created_at DESC LIMIT 6');

  if (req.user.role === 'student') {
    const myApps = await db.all(
      `SELECT a.*, d.company_name, d.role_title, d.ctc_lpa, d.tier, d.drive_date, d.company_logo_color
       FROM applications a
       JOIN drives d ON d.id = a.drive_id
       WHERE a.student_id = ?
       ORDER BY a.updated_at DESC`,
      [req.user.id]
    );

    const openDrives = drives.filter((d) => d.status === 'Open');
    const eligibleOpenDrives = openDrives.filter((d) => evaluateEligibility(req.user, d).eligible);
    const activeApps = myApps.filter((a) => !['Rejected', 'Withdrawn'].includes(a.status));
    const shortlistedOrSelected = myApps.filter((a) =>
      ['Shortlisted', 'Online Assessment', 'Technical Interview', 'HR Round', 'Selected'].includes(a.status)
    );

    const upcomingEvents = [];
    for (const appItem of activeApps) {
      if (appItem.next_round_datetime) {
        upcomingEvents.push({
          id: `app-${appItem.id}`,
          title: `${appItem.company_name} — ${appItem.current_round}`,
          subtitle: appItem.next_round_venue || 'Check portal',
          datetime: appItem.next_round_datetime,
          kind: 'Interview / Round',
          status: appItem.status,
        });
      }
    }
    for (const d of eligibleOpenDrives) {
      if (d.ppt_datetime && new Date(d.ppt_datetime) > new Date()) {
        upcomingEvents.push({
          id: `ppt-${d.id}`,
          title: `${d.company_name} Pre-Placement Talk`,
          subtitle: `${d.role_title} • ${d.ppt_venue || 'Auditorium'}`,
          datetime: d.ppt_datetime,
          kind: 'PPT Briefing',
          status: 'Open',
        });
      }
    }
    upcomingEvents.sort((a, b) => new Date(a.datetime) - new Date(b.datetime));

    return res.json({
      role: 'student',
      kpis: {
        eligibleDrivesCount: eligibleOpenDrives.length,
        totalOpenDrives: openDrives.length,
        appliedCount: activeApps.length,
        shortlistedCount: shortlistedOrSelected.length,
        offersCount: myApps.filter((a) => a.status === 'Selected').length,
      },
      upcomingEvents: upcomingEvents.slice(0, 6),
      announcements,
      recentApplications: myApps.slice(0, 4),
    });
  }

  const students = await db.all(`SELECT * FROM users WHERE role = 'student'`);
  const placedStudents = students.filter((s) => s.placement_status === 'Placed' || s.placement_status === 'Dream Placed');
  const applications = await db.all('SELECT * FROM applications');
  const ctcValues = placedStudents.map((s) => Number(s.placed_ctc)).filter((n) => n > 0);
  const highestCtc = ctcValues.length ? Math.max(...ctcValues) : Math.max(...drives.map((d) => Number(d.ctc_lpa)), 0);
  const avgCtc = ctcValues.length ? +(ctcValues.reduce((a, b) => a + b, 0) / ctcValues.length).toFixed(2) : 0;

  const branchMap = {};
  for (const s of students) {
    if (!branchMap[s.department]) {
      branchMap[s.department] = { branch: s.department, total: 0, placed: 0 };
    }
    branchMap[s.department].total += 1;
    if (s.placement_status === 'Placed' || s.placement_status === 'Dream Placed') {
      branchMap[s.department].placed += 1;
    }
  }

  const tierMap = {};
  for (const d of drives) {
    tierMap[d.tier] = (tierMap[d.tier] || 0) + 1;
  }

  res.json({
    role: 'tpo_admin',
    kpis: {
      totalStudents: students.length,
      placedStudents: placedStudents.length,
      placementRate: students.length ? Math.round((placedStudents.length / students.length) * 100) : 0,
      activeDrives: drives.filter((d) => d.status === 'Open').length,
      totalDrives: drives.length,
      totalApplications: applications.filter((a) => a.status !== 'Withdrawn').length,
      highestCtc,
      avgCtc,
    },
    branchStats: Object.values(branchMap),
    tierStats: Object.entries(tierMap).map(([tier, count]) => ({ tier, count })),
    announcements,
  });
});

// ======================= DRIVES ROUTES =======================

app.get('/api/drives', requireAuth, async (req, res) => {
  const drives = await db.all(`
    SELECT * FROM drives
    ORDER BY
      CASE status WHEN 'Open' THEN 1 WHEN 'Upcoming' THEN 2 ELSE 3 END,
      ctc_lpa DESC
  `);

  const countRows = await db.all(`
    SELECT drive_id, COUNT(*) AS cnt FROM applications WHERE status != 'Withdrawn' GROUP BY drive_id
  `);
  const countMap = Object.fromEntries(countRows.map((r) => [r.drive_id, Number(r.cnt)]));

  let myAppMap = {};
  if (req.user.role === 'student') {
    const myApps = await db.all('SELECT * FROM applications WHERE student_id = ?', [req.user.id]);
    myAppMap = Object.fromEntries(myApps.map((a) => [a.drive_id, a]));
  }

  const enriched = drives.map((d) =>
    formatDriveRow(d, req.user, myAppMap[d.id] || null, countMap[d.id] || 0)
  );
  res.json({ drives: enriched });
});

app.get('/api/drives/:id', requireAuth, async (req, res) => {
  const drive = await db.get('SELECT * FROM drives WHERE id = ?', [req.params.id]);
  if (!drive) return res.status(404).json({ error: 'Drive not found.' });

  const countRow = await db.get(
    `SELECT COUNT(*) AS cnt FROM applications WHERE drive_id = ? AND status != 'Withdrawn'`,
    [drive.id]
  );
  const myApp = req.user.role === 'student'
    ? await db.get('SELECT * FROM applications WHERE drive_id = ? AND student_id = ?', [drive.id, req.user.id])
    : null;

  res.json({ drive: formatDriveRow(drive, req.user, myApp, countRow?.cnt || 0) });
});

app.post('/api/drives', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  const body = req.body || {};
  const requiredFields = ['company_name', 'industry', 'role_title', 'job_type', 'tier', 'ctc_lpa', 'location', 'description', 'drive_date', 'application_deadline'];
  for (const f of requiredFields) {
    if (body[f] === undefined || body[f] === null || String(body[f]).trim() === '') {
      return res.status(400).json({ error: `Field "${f}" is required.` });
    }
  }

  const allowedBranches = Array.isArray(body.allowed_branches) && body.allowed_branches.length
    ? body.allowed_branches
    : ['ALL'];
  const responsibilities = Array.isArray(body.responsibilities) ? body.responsibilities : [];
  const skills = Array.isArray(body.skills_required) ? body.skills_required : [];
  const rounds = Array.isArray(body.selection_rounds) && body.selection_rounds.length
    ? body.selection_rounds
    : ['Resume Screening', 'Online Assessment', 'Technical Interview', 'HR Round'];

  const result = await db.run(
    `INSERT INTO drives (
      company_name, company_logo_color, company_website, industry, role_title,
      job_type, tier, ctc_lpa, ctc_breakdown, stipend_monthly, location, work_mode,
      openings, bond_months, bond_details, description, responsibilities_json,
      skills_required_json, selection_rounds_json, min_cgpa, min_tenth, min_twelfth,
      max_active_backlogs, allow_backlog_history, allowed_branches_json, eligible_batch,
      allow_already_placed, ppt_datetime, ppt_venue, drive_date, application_deadline,
      status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      String(body.company_name).trim(),
      String(body.company_logo_color || '#2563eb'),
      String(body.company_website || '').trim(),
      String(body.industry).trim(),
      String(body.role_title).trim(),
      body.job_type,
      body.tier,
      Number(body.ctc_lpa),
      String(body.ctc_breakdown || `CTC ${body.ctc_lpa} LPA`),
      Number(body.stipend_monthly || 0),
      String(body.location).trim(),
      body.work_mode || 'On-site',
      Math.max(1, parseInt(body.openings, 10) || 1),
      Math.max(0, parseInt(body.bond_months, 10) || 0),
      String(body.bond_details || 'No service bond'),
      String(body.description).trim(),
      JSON.stringify(responsibilities),
      JSON.stringify(skills),
      JSON.stringify(rounds),
      Number(body.min_cgpa ?? 6.0),
      Number(body.min_tenth ?? 60.0),
      Number(body.min_twelfth ?? 60.0),
      Math.max(0, parseInt(body.max_active_backlogs, 10) || 0),
      body.allow_backlog_history ? 1 : 0,
      JSON.stringify(allowedBranches),
      parseInt(body.eligible_batch, 10) || 2027,
      body.allow_already_placed ? 1 : 0,
      String(body.ppt_datetime || ''),
      String(body.ppt_venue || ''),
      String(body.drive_date),
      String(body.application_deadline),
      body.status || 'Open',
      req.user.id,
    ]
  );

  const created = await db.get('SELECT * FROM drives WHERE id = ?', [result.lastInsertRowid]);

  if (created.status === 'Open') {
    const students = await db.all(`SELECT * FROM users WHERE role = 'student'`);
    for (const s of students) {
      if (evaluateEligibility(s, created).eligible) {
        await db.run(
          `INSERT INTO notifications (user_id, title, message, type, link_tab)
           VALUES (?, ?, ?, 'info', 'drives')`,
          [
            s.id,
            `New Eligible Drive: ${created.company_name}`,
            `${created.role_title} (${created.ctc_lpa} LPA) is open for applications.`,
          ]
        );
      }
    }
  }

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'DRIVE_CREATED',
    details: `Published drive ${created.company_name} — ${created.role_title} (${created.ctc_lpa} LPA)`,
    ipAddress: req.ip,
  });

  res.status(201).json({ drive: formatDriveRow(created, req.user, null, 0) });
});

app.patch('/api/drives/:id/status', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  const { status } = req.body || {};
  if (!['Open', 'Upcoming', 'Closed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid drive status.' });
  }
  const drive = await db.get('SELECT * FROM drives WHERE id = ?', [req.params.id]);
  if (!drive) return res.status(404).json({ error: 'Drive not found.' });

  await db.run('UPDATE drives SET status = ? WHERE id = ?', [status, drive.id]);
  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'DRIVE_STATUS_UPDATED',
    details: `${drive.company_name} (${drive.role_title}) set to ${status}`,
    ipAddress: req.ip,
  });

  const updated = await db.get('SELECT * FROM drives WHERE id = ?', [drive.id]);
  res.json({ drive: formatDriveRow(updated, req.user, null, 0) });
});

// ======================= APPLICATIONS ROUTES =======================

app.get('/api/applications/mine', requireAuth, requireRole('student'), async (req, res) => {
  const apps = await db.all(
    `SELECT
      a.*,
      d.company_name, d.company_logo_color, d.role_title, d.job_type, d.tier,
      d.ctc_lpa, d.location, d.work_mode, d.drive_date, d.application_deadline,
      d.selection_rounds_json, d.status AS drive_status
    FROM applications a
    JOIN drives d ON d.id = a.drive_id
    WHERE a.student_id = ?
    ORDER BY a.updated_at DESC`,
    [req.user.id]
  );

  const formatted = apps.map((a) => ({
    ...a,
    selection_rounds: safeJsonParse(a.selection_rounds_json, []),
  }));
  res.json({ applications: formatted });
});

app.post('/api/applications', requireAuth, requireRole('student'), async (req, res) => {
  const driveId = parseInt(req.body?.drive_id, 10);
  const coverNote = String(req.body?.cover_note || '').trim().slice(0, 1000);
  const confirmedTerms = Boolean(req.body?.confirmed_terms);

  if (!driveId) return res.status(400).json({ error: 'drive_id is required.' });
  if (!confirmedTerms) {
    return res.status(400).json({ error: 'You must confirm placement policy & drive terms before applying.' });
  }

  const drive = await db.get('SELECT * FROM drives WHERE id = ?', [driveId]);
  if (!drive) return res.status(404).json({ error: 'Campus drive not found.' });

  if (!req.user.email_verified) {
    return res.status(403).json({
      error: 'Please verify your college email via OTP before applying to campus drives.',
    });
  }

  if (!req.user.resume_filename) {
    return res.status(400).json({ error: 'Please upload your PDF resume in My Profile before applying.' });
  }

  const eligibility = evaluateEligibility(req.user, drive);
  if (!eligibility.eligible) {
    await logAudit(db, {
      userId: req.user.id,
      collegeId: req.user.college_id,
      action: 'INELIGIBLE_APPLY_BLOCKED',
      details: `Blocked ineligible application to ${drive.company_name}: ${eligibility.failedReasons.join('; ')}`,
      ipAddress: req.ip,
    });
    return res.status(403).json({
      error: `Eligibility criteria not met: ${eligibility.failedReasons[0]}`,
      failedReasons: eligibility.failedReasons,
    });
  }

  const existing = await db.get('SELECT * FROM applications WHERE drive_id = ? AND student_id = ?', [
    drive.id,
    req.user.id,
  ]);
  if (existing && existing.status !== 'Withdrawn') {
    return res.status(409).json({ error: 'You have already applied to this campus drive.' });
  }

  let appId;
  if (existing && existing.status === 'Withdrawn') {
    await db.run(
      `UPDATE applications
       SET status = 'Applied', cover_note = ?, resume_snapshot_name = ?, current_round = 'Application Submitted',
           applied_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [coverNote, req.user.resume_original_name, existing.id]
    );
    appId = existing.id;
  } else {
    const insertRes = await db.run(
      `INSERT INTO applications (drive_id, student_id, status, cover_note, resume_snapshot_name, current_round)
       VALUES (?, ?, 'Applied', ?, ?, 'Application Submitted')`,
      [drive.id, req.user.id, coverNote, req.user.resume_original_name]
    );
    appId = insertRes.lastInsertRowid;
  }

  await db.run(
    `INSERT INTO notifications (user_id, title, message, type, link_tab)
     VALUES (?, ?, ?, 'success', 'applications')`,
    [
      req.user.id,
      `Application Submitted: ${drive.company_name}`,
      `Your application for ${drive.role_title} has been locked with resume "${req.user.resume_original_name}".`,
    ]
  );

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'APPLICATION_SUBMITTED',
    details: `Applied to ${drive.company_name} — ${drive.role_title}`,
    ipAddress: req.ip,
  });

  const created = await db.get('SELECT * FROM applications WHERE id = ?', [appId]);
  res.status(201).json({ application: created, message: 'Application submitted successfully!' });
});

app.post('/api/applications/:id/withdraw', requireAuth, requireRole('student'), async (req, res) => {
  const appRow = await db.get(
    `SELECT a.*, d.company_name, d.application_deadline
     FROM applications a JOIN drives d ON d.id = a.drive_id
     WHERE a.id = ? AND a.student_id = ?`,
    [req.params.id, req.user.id]
  );

  if (!appRow) return res.status(404).json({ error: 'Application not found.' });
  if (appRow.status !== 'Applied') {
    return res.status(400).json({ error: 'Cannot withdraw after shortlisting or assessment stages have begun.' });
  }
  if (new Date(appRow.application_deadline) < new Date()) {
    return res.status(400).json({ error: 'Application deadline has passed; withdrawal is closed.' });
  }

  await db.run(
    `UPDATE applications SET status = 'Withdrawn', current_round = 'Withdrawn by Student', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [appRow.id]
  );

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'APPLICATION_WITHDRAWN',
    details: `Withdrew application from ${appRow.company_name}`,
    ipAddress: req.ip,
  });

  res.json({ ok: true, message: 'Application withdrawn.' });
});

// ======================= ADMIN APPLICANT & STUDENT MANAGEMENT =======================

app.get('/api/admin/drives/:driveId/applicants', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  const drive = await db.get('SELECT * FROM drives WHERE id = ?', [req.params.driveId]);
  if (!drive) return res.status(404).json({ error: 'Drive not found.' });

  const applicants = await db.all(
    `SELECT
      a.*,
      u.college_id, u.full_name, u.email, u.phone, u.department, u.batch_year,
      u.cgpa, u.tenth_pct, u.twelfth_pct, u.active_backlogs, u.placement_status,
      u.resume_filename, u.resume_original_name, u.skills_json, u.is_verified
    FROM applications a
    JOIN users u ON u.id = a.student_id
    WHERE a.drive_id = ?
    ORDER BY a.applied_at DESC`,
    [drive.id]
  );

  res.json({
    drive: formatDriveRow(drive),
    applicants: applicants.map((r) => ({
      ...r,
      skills: safeJsonParse(r.skills_json, []),
      is_verified: Boolean(r.is_verified),
      has_resume: Boolean(r.resume_filename),
    })),
  });
});

app.patch('/api/admin/applications/:id', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  const allowedStatuses = ['Applied', 'Shortlisted', 'Online Assessment', 'Technical Interview', 'HR Round', 'Selected', 'Rejected'];
  const { status, current_round, next_round_datetime = '', next_round_venue = '', tpo_remarks = '' } = req.body || {};

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid application status.' });
  }

  const appRow = await db.get(
    `SELECT a.*, d.company_name, d.role_title, d.ctc_lpa, d.tier, u.college_id AS student_college_id, u.full_name AS student_name
     FROM applications a
     JOIN drives d ON d.id = a.drive_id
     JOIN users u ON u.id = a.student_id
     WHERE a.id = ?`,
    [req.params.id]
  );

  if (!appRow) return res.status(404).json({ error: 'Application not found.' });

  await db.run(
    `UPDATE applications
     SET status = ?, current_round = ?, next_round_datetime = ?, next_round_venue = ?, tpo_remarks = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      status,
      String(current_round || status).trim(),
      String(next_round_datetime).trim(),
      String(next_round_venue).trim(),
      String(tpo_remarks).trim(),
      appRow.id,
    ]
  );

  if (status === 'Selected') {
    const newPlacement = appRow.tier === 'Super Dream' || appRow.tier === 'Dream' ? 'Dream Placed' : 'Placed';
    await db.run(
      `UPDATE users
       SET placement_status = ?, placed_company = ?, placed_ctc = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [newPlacement, appRow.company_name, appRow.ctc_lpa, appRow.student_id]
    );
  }

  await db.run(
    `INSERT INTO notifications (user_id, title, message, type, link_tab)
     VALUES (?, ?, ?, ?, 'applications')`,
    [
      appRow.student_id,
      `${appRow.company_name}: Status Updated to ${status}`,
      tpo_remarks
        ? `${current_round || status} — ${tpo_remarks}`
        : `Your application for ${appRow.role_title} moved to "${current_round || status}".`,
      status === 'Selected' ? 'success' : status === 'Rejected' ? 'warning' : 'info',
    ]
  );

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'APPLICATION_STAGE_UPDATED',
    details: `${appRow.student_college_id} (${appRow.company_name}) -> ${status}`,
    ipAddress: req.ip,
  });

  const updated = await db.get('SELECT * FROM applications WHERE id = ?', [appRow.id]);
  res.json({ application: updated });
});

app.get('/api/admin/drives/:driveId/export', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  const drive = await db.get('SELECT * FROM drives WHERE id = ?', [req.params.driveId]);
  if (!drive) return res.status(404).json({ error: 'Drive not found.' });

  const rows = await db.all(
    `SELECT u.college_id, u.full_name, u.email, u.phone, u.department, u.batch_year,
            u.cgpa, u.tenth_pct, u.twelfth_pct, u.active_backlogs, a.status, a.current_round, a.applied_at
     FROM applications a
     JOIN users u ON u.id = a.student_id
     WHERE a.drive_id = ? AND a.status != 'Withdrawn'
     ORDER BY u.cgpa DESC`,
    [drive.id]
  );

  const headers = ['College ID', 'Full Name', 'Email', 'Phone', 'Branch', 'Batch', 'CGPA', '10th %', '12th %', 'Active Backlogs', 'Stage', 'Current Round', 'Applied At'];
  const csvLines = [
    headers.map(safeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.college_id, r.full_name, r.email, r.phone, r.department, r.batch_year,
        r.cgpa, r.tenth_pct, r.twelfth_pct, r.active_backlogs, r.status, r.current_round, r.applied_at,
      ].map(safeCsvCell).join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${drive.company_name.replace(/\W+/g, '_')}_Applicants.csv"`);
  res.send(csvLines.join('\n'));
});

app.get('/api/admin/students', requireAuth, requireRole('tpo_admin'), async (_req, res) => {
  const students = await db.all(`SELECT * FROM users WHERE role = 'student' ORDER BY college_id ASC`);
  res.json({ students: students.map(sanitizeUser) });
});

app.patch('/api/admin/students/:id', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  const student = await db.get(`SELECT * FROM users WHERE id = ? AND role = 'student'`, [req.params.id]);
  if (!student) return res.status(404).json({ error: 'Student not found.' });

  const { cgpa, active_backlogs, is_verified, placement_status, placed_company = '', placed_ctc = 0 } = req.body || {};

  const nextCgpa = cgpa !== undefined ? Number(cgpa) : student.cgpa;
  const nextBacklogs = active_backlogs !== undefined ? Math.max(0, parseInt(active_backlogs, 10) || 0) : student.active_backlogs;
  const nextVerified = is_verified !== undefined ? (is_verified ? 1 : 0) : student.is_verified;
  const nextPlacement = placement_status || student.placement_status;

  await db.run(
    `UPDATE users
     SET cgpa = ?, active_backlogs = ?, is_verified = ?, placement_status = ?, placed_company = ?, placed_ctc = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [nextCgpa, nextBacklogs, nextVerified, nextPlacement, String(placed_company), Number(placed_ctc) || 0, student.id]
  );

  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'STUDENT_RECORD_VERIFIED',
    details: `Updated academic/placement record for ${student.college_id} (CGPA ${nextCgpa}, Verified: ${Boolean(nextVerified)})`,
    ipAddress: req.ip,
  });

  const updated = await db.get('SELECT * FROM users WHERE id = ?', [student.id]);
  res.json({ student: sanitizeUser(updated) });
});

// ======================= ANNOUNCEMENTS, NOTIFICATIONS & AUDIT =======================

app.get('/api/announcements', requireAuth, async (_req, res) => {
  const rows = await db.all('SELECT * FROM announcements ORDER BY is_pinned DESC, created_at DESC');
  res.json({ announcements: rows });
});

app.post('/api/announcements', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  const { title, content, category = 'Drive Alert', target_branch = 'ALL', is_pinned = false } = req.body || {};
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required.' });
  }
  const result = await db.run(
    `INSERT INTO announcements (title, content, category, target_branch, is_pinned, created_by_name)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [String(title).trim(), String(content).trim(), category, String(target_branch).trim(), is_pinned ? 1 : 0, req.user.full_name]
  );

  const created = await db.get('SELECT * FROM announcements WHERE id = ?', [result.lastInsertRowid]);
  await logAudit(db, {
    userId: req.user.id,
    collegeId: req.user.college_id,
    action: 'ANNOUNCEMENT_PUBLISHED',
    details: `Posted notice: ${created.title}`,
    ipAddress: req.ip,
  });

  res.status(201).json({ announcement: created });
});

app.delete('/api/announcements/:id', requireAuth, requireRole('tpo_admin'), async (req, res) => {
  await db.run('DELETE FROM announcements WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/notifications', requireAuth, async (req, res) => {
  const rows = await db.all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30', [req.user.id]);
  res.json({ notifications: rows });
});

app.post('/api/notifications/read-all', requireAuth, async (req, res) => {
  await db.run('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
  res.json({ ok: true });
});

app.patch('/api/notifications/:id/read', requireAuth, async (req, res) => {
  await db.run('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ ok: true });
});

app.get('/api/admin/audit-logs', requireAuth, requireRole('tpo_admin'), async (_req, res) => {
  const logs = await db.all('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100');
  res.json({ logs });
});

app.get('/api/health', async (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CampusHire Placement Portal API',
    database: db.dialect,
  });
});

// Serve built frontend in production if present
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { dotfiles: 'allow' }));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile('index.html', { root: clientDist, dotfiles: 'allow' });
  });
}

app.use((err, _req, res, _next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Resume file exceeds 5 MB limit.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`CampusHire server running on http://localhost:${PORT}`);
});
