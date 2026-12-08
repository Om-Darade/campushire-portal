import nodemailer from 'nodemailer';
import { decryptSecret } from './security.js';

export async function getActiveSmtpConfig(db) {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT || 587);
    return {
      source: 'env',
      provider: process.env.SMTP_HOST.includes('gmail') ? 'gmail' : 'custom',
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
      fromName: process.env.SMTP_FROM_NAME || 'CampusHire T&P Cell',
      fromEmail: process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER,
    };
  }

  if (!db) return null;
  const row = await db.get('SELECT * FROM smtp_settings WHERE id = 1');
  if (!row || !row.enabled || !row.host || !row.smtp_user || !row.smtp_pass_enc) {
    return null;
  }

  const pass = decryptSecret(row.smtp_pass_enc);
  if (!pass) return null;

  return {
    source: 'db',
    provider: row.provider,
    host: row.host,
    port: Number(row.port || 587),
    secure: Boolean(row.secure) || Number(row.port) === 465,
    user: row.smtp_user,
    pass,
    fromName: row.from_name || 'CampusHire T&P Cell',
    fromEmail: row.from_email || row.smtp_user,
  };
}

export async function getMailerStatus(db) {
  const cfg = await getActiveSmtpConfig(db);
  if (cfg) {
    return {
      configured: true,
      mode: 'smtp',
      provider: cfg.provider,
      host: cfg.host,
      fromEmail: cfg.fromEmail,
      source: cfg.source,
    };
  }
  return {
    configured: false,
    mode: 'local_mailbox',
    provider: null,
    host: null,
    fromEmail: null,
    source: null,
  };
}

export async function isLocalMailboxEnabled(db) {
  const cfg = await getActiveSmtpConfig(db);
  return !cfg && process.env.NODE_ENV !== 'production';
}

function createTransporter(cfg) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 12000,
    greetingTimeout: 12000,
  });
}

export async function verifyAndTestSmtp(cfg, testRecipient) {
  const transporter = createTransporter(cfg);
  await transporter.verify();

  if (testRecipient) {
    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.fromEmail}>`,
      to: testRecipient,
      subject: 'CampusHire SMTP Connected — Real Email Test',
      text: `Success! Your CampusHire Placement Portal is now connected to ${cfg.host} and delivering real OTP & notification emails via Nodemailer.`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;">
          <span style="display:inline-block;padding:6px 12px;background:#059669;color:#fff;border-radius:8px;font-weight:700;font-size:13px;">CampusHire Mailer Active</span>
          <h2 style="margin:14px 0 8px;color:#0f172a;font-size:20px;">Real SMTP Email Connected!</h2>
          <p style="color:#475569;font-size:14px;line-height:1.6;">
            Your CampusHire Training &amp; Placement Portal is now delivering real verification &amp; password-reset OTP emails through <strong>${cfg.host}</strong>.
          </p>
        </div>
      `,
    });
  }
}

export async function sendOtpEmail(db, { toEmail, fullName, collegeId, otp, purpose }) {
  const isVerify = purpose === 'email_verify';
  const subject = isVerify
    ? `CampusHire Email Verification Code: ${otp}`
    : `CampusHire Password Reset OTP: ${otp}`;

  const heading = isVerify ? 'Verify Your College Email' : 'Reset Your CampusHire Password';
  const intro = isVerify
    ? `Welcome to CampusHire! Enter the 6-digit verification code below to verify your official institute email address for College ID <strong>${collegeId}</strong>.`
    : `We received a password reset request for your CampusHire account (<strong>${collegeId}</strong>). Enter the 6-digit OTP below to choose a new password.`;

  const bodyText = `${heading}\n\nHello ${fullName},\n\nYour 6-digit OTP code is: ${otp}\nThis code expires in 10 minutes.\n\nIf you did not request this, please ignore this email or contact the Training & Placement Cell.`;

  const bodyHtml = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;">
      <div style="margin-bottom:16px;">
        <span style="display:inline-block;padding:6px 12px;background:#2563eb;color:#fff;border-radius:8px;font-weight:700;font-size:13px;">CampusHire T&amp;P Cell</span>
      </div>
      <h2 style="margin:0 0 10px;color:#0f172a;font-size:20px;">${heading}</h2>
      <p style="color:#475569;font-size:14px;line-height:1.6;">Hello ${fullName},</p>
      <p style="color:#475569;font-size:14px;line-height:1.6;">${intro}</p>
      <div style="margin:22px 0;padding:18px;text-align:center;background:#f8fafc;border:1px dashed #94a3b8;border-radius:12px;">
        <span style="font-family:monospace;font-size:30px;font-weight:800;letter-spacing:8px;color:#1d4ed8;">${otp}</span>
        <p style="margin:8px 0 0;color:#64748b;font-size:12px;">Valid for 10 minutes • Do not share this code</p>
      </div>
      <p style="color:#94a3b8;font-size:12px;">If you did not request this, please ignore this message.</p>
    </div>
  `;

  const cfg = await getActiveSmtpConfig(db);
  if (cfg) {
    const transporter = createTransporter(cfg);
    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.fromEmail}>`,
      to: toEmail,
      subject,
      text: bodyText,
      html: bodyHtml,
    });
    return { mode: 'smtp', host: cfg.host };
  }

  await db.run(
    `INSERT INTO mail_outbox (to_email, subject, body_text, body_html, purpose)
     VALUES (?, ?, ?, ?, ?)`,
    [toEmail, subject, bodyText, bodyHtml, purpose]
  );

  return { mode: 'local_mailbox' };
}
