import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORAGE_ROOT = process.env.STORAGE_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname;
export const DATA_DIR = path.join(STORAGE_ROOT, 'data');
export const UPLOADS_DIR = path.join(STORAGE_ROOT, 'uploads', 'resumes');
const DB_PATH = path.join(DATA_DIR, 'campus_placement.db');

function convertPlaceholdersToPg(sql) {
  let idx = 0;
  let out = '';
  let inSingleQuote = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      idx += 1;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out.replace(/datetime\('now'\)/gi, 'CURRENT_TIMESTAMP');
}

export async function initDatabase() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  if (process.env.DATABASE_URL) {
    const pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes('localhost') || process.env.DATABASE_URL.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
    });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        college_id TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('student', 'tpo_admin')),
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT DEFAULT '',
        department TEXT NOT NULL,
        batch_year INTEGER NOT NULL,
        cgpa DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        tenth_pct DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        twelfth_pct DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        active_backlogs INTEGER NOT NULL DEFAULT 0,
        history_backlogs INTEGER NOT NULL DEFAULT 0,
        skills_json TEXT NOT NULL DEFAULT '[]',
        bio TEXT DEFAULT '',
        linkedin_url TEXT DEFAULT '',
        github_url TEXT DEFAULT '',
        portfolio_url TEXT DEFAULT '',
        resume_filename TEXT DEFAULT '',
        resume_original_name TEXT DEFAULT '',
        resume_uploaded_at TEXT DEFAULT '',
        is_verified INTEGER NOT NULL DEFAULT 1,
        email_verified INTEGER NOT NULL DEFAULT 1,
        placement_status TEXT NOT NULL DEFAULT 'Unplaced' CHECK(placement_status IN ('Unplaced', 'Placed', 'Dream Placed', 'Opted Out')),
        placed_company TEXT DEFAULT '',
        placed_ctc DOUBLE PRECISION DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS drives (
        id SERIAL PRIMARY KEY,
        company_name TEXT NOT NULL,
        company_logo_color TEXT NOT NULL DEFAULT '#2563eb',
        company_website TEXT DEFAULT '',
        industry TEXT NOT NULL,
        role_title TEXT NOT NULL,
        job_type TEXT NOT NULL CHECK(job_type IN ('Full-Time', 'Intern + PPO', 'Summer Internship')),
        tier TEXT NOT NULL CHECK(tier IN ('Super Dream', 'Dream', 'Core', 'Standard')),
        ctc_lpa DOUBLE PRECISION NOT NULL,
        ctc_breakdown TEXT DEFAULT '',
        stipend_monthly INTEGER DEFAULT 0,
        location TEXT NOT NULL,
        work_mode TEXT NOT NULL DEFAULT 'On-site' CHECK(work_mode IN ('On-site', 'Hybrid', 'Remote')),
        openings INTEGER NOT NULL DEFAULT 1,
        bond_months INTEGER NOT NULL DEFAULT 0,
        bond_details TEXT DEFAULT 'No service bond',
        description TEXT NOT NULL,
        responsibilities_json TEXT NOT NULL DEFAULT '[]',
        skills_required_json TEXT NOT NULL DEFAULT '[]',
        selection_rounds_json TEXT NOT NULL DEFAULT '[]',
        min_cgpa DOUBLE PRECISION NOT NULL DEFAULT 6.0,
        min_tenth DOUBLE PRECISION NOT NULL DEFAULT 60.0,
        min_twelfth DOUBLE PRECISION NOT NULL DEFAULT 60.0,
        max_active_backlogs INTEGER NOT NULL DEFAULT 0,
        allow_backlog_history INTEGER NOT NULL DEFAULT 1,
        allowed_branches_json TEXT NOT NULL DEFAULT '["ALL"]',
        eligible_batch INTEGER NOT NULL DEFAULT 2027,
        allow_already_placed INTEGER NOT NULL DEFAULT 0,
        ppt_datetime TEXT DEFAULT '',
        ppt_venue TEXT DEFAULT '',
        drive_date TEXT NOT NULL,
        application_deadline TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'Upcoming', 'Closed')),
        created_by INTEGER REFERENCES users(id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS applications (
        id SERIAL PRIMARY KEY,
        drive_id INTEGER NOT NULL REFERENCES drives(id) ON DELETE CASCADE,
        student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'Applied' CHECK(status IN (
          'Applied', 'Shortlisted', 'Online Assessment', 'Technical Interview', 'HR Round', 'Selected', 'Rejected', 'Withdrawn'
        )),
        cover_note TEXT DEFAULT '',
        resume_snapshot_name TEXT DEFAULT '',
        current_round TEXT DEFAULT 'Application Submitted',
        next_round_datetime TEXT DEFAULT '',
        next_round_venue TEXT DEFAULT '',
        tpo_remarks TEXT DEFAULT '',
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(drive_id, student_id)
      );

      CREATE TABLE IF NOT EXISTS announcements (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Drive Alert' CHECK(category IN ('Drive Alert', 'Schedule', 'Policy', 'Urgent')),
        target_branch TEXT NOT NULL DEFAULT 'ALL',
        is_pinned INTEGER NOT NULL DEFAULT 0,
        created_by_name TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'info',
        link_tab TEXT DEFAULT 'drives',
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER,
        college_id TEXT,
        action TEXT NOT NULL,
        details TEXT DEFAULT '',
        ip_address TEXT DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS otp_tokens (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        purpose TEXT NOT NULL CHECK(purpose IN ('email_verify', 'password_reset')),
        otp_hash TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        used INTEGER NOT NULL DEFAULT 0,
        expires_at TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS mail_outbox (
        id SERIAL PRIMARY KEY,
        to_email TEXT NOT NULL,
        subject TEXT NOT NULL,
        body_text TEXT NOT NULL,
        body_html TEXT NOT NULL,
        purpose TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS smtp_settings (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        enabled INTEGER NOT NULL DEFAULT 0,
        provider TEXT NOT NULL DEFAULT 'gmail',
        host TEXT NOT NULL DEFAULT 'smtp.gmail.com',
        port INTEGER NOT NULL DEFAULT 587,
        secure INTEGER NOT NULL DEFAULT 0,
        smtp_user TEXT NOT NULL DEFAULT '',
        smtp_pass_enc TEXT NOT NULL DEFAULT '',
        from_name TEXT NOT NULL DEFAULT 'CampusHire T&P Cell',
        from_email TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS resume_files (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        filename TEXT NOT NULL,
        mime_type TEXT NOT NULL DEFAULT 'application/pdf',
        file_data BYTEA NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('Database driver: PostgreSQL (cloud persistent storage)');
    return {
      dialect: 'postgres',
      async get(sql, params = []) {
        const res = await pool.query(convertPlaceholdersToPg(sql), params);
        return res.rows[0] || undefined;
      },
      async all(sql, params = []) {
        const res = await pool.query(convertPlaceholdersToPg(sql), params);
        return res.rows;
      },
      async run(sql, params = []) {
        let pgSql = convertPlaceholdersToPg(sql).trim();
        const isInsert = /^insert\s+into/i.test(pgSql);
        const hasReturning = /\breturning\b/i.test(pgSql);
        const isResumeFiles = /\binsert\s+into\s+resume_files\b/i.test(pgSql);
        if (isInsert && !hasReturning && !isResumeFiles) {
          pgSql += ' RETURNING id';
        }
        const res = await pool.query(pgSql, params);
        return {
          lastInsertRowid: res.rows?.[0]?.id ?? null,
          changes: res.rowCount ?? 0,
        };
      },
    };
  }

  // Local SQLite fallback (lazy import so Postgres-only Node runtimes never require node:sqlite)
  const { DatabaseSync } = await import('node:sqlite');
  const sqlite = new DatabaseSync(DB_PATH);
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA journal_mode = WAL;');

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      college_id TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'tpo_admin')),
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      department TEXT NOT NULL,
      batch_year INTEGER NOT NULL,
      cgpa REAL NOT NULL DEFAULT 0.0,
      tenth_pct REAL NOT NULL DEFAULT 0.0,
      twelfth_pct REAL NOT NULL DEFAULT 0.0,
      active_backlogs INTEGER NOT NULL DEFAULT 0,
      history_backlogs INTEGER NOT NULL DEFAULT 0,
      skills_json TEXT NOT NULL DEFAULT '[]',
      bio TEXT DEFAULT '',
      linkedin_url TEXT DEFAULT '',
      github_url TEXT DEFAULT '',
      portfolio_url TEXT DEFAULT '',
      resume_filename TEXT DEFAULT '',
      resume_original_name TEXT DEFAULT '',
      resume_uploaded_at TEXT DEFAULT '',
      is_verified INTEGER NOT NULL DEFAULT 1,
      email_verified INTEGER NOT NULL DEFAULT 1,
      placement_status TEXT NOT NULL DEFAULT 'Unplaced' CHECK(placement_status IN ('Unplaced', 'Placed', 'Dream Placed', 'Opted Out')),
      placed_company TEXT DEFAULT '',
      placed_ctc REAL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS drives (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL,
      company_logo_color TEXT NOT NULL DEFAULT '#2563eb',
      company_website TEXT DEFAULT '',
      industry TEXT NOT NULL,
      role_title TEXT NOT NULL,
      job_type TEXT NOT NULL CHECK(job_type IN ('Full-Time', 'Intern + PPO', 'Summer Internship')),
      tier TEXT NOT NULL CHECK(tier IN ('Super Dream', 'Dream', 'Core', 'Standard')),
      ctc_lpa REAL NOT NULL,
      ctc_breakdown TEXT DEFAULT '',
      stipend_monthly INTEGER DEFAULT 0,
      location TEXT NOT NULL,
      work_mode TEXT NOT NULL DEFAULT 'On-site' CHECK(work_mode IN ('On-site', 'Hybrid', 'Remote')),
      openings INTEGER NOT NULL DEFAULT 1,
      bond_months INTEGER NOT NULL DEFAULT 0,
      bond_details TEXT DEFAULT 'No service bond',
      description TEXT NOT NULL,
      responsibilities_json TEXT NOT NULL DEFAULT '[]',
      skills_required_json TEXT NOT NULL DEFAULT '[]',
      selection_rounds_json TEXT NOT NULL DEFAULT '[]',
      min_cgpa REAL NOT NULL DEFAULT 6.0,
      min_tenth REAL NOT NULL DEFAULT 60.0,
      min_twelfth REAL NOT NULL DEFAULT 60.0,
      max_active_backlogs INTEGER NOT NULL DEFAULT 0,
      allow_backlog_history INTEGER NOT NULL DEFAULT 1,
      allowed_branches_json TEXT NOT NULL DEFAULT '["ALL"]',
      eligible_batch INTEGER NOT NULL DEFAULT 2027,
      allow_already_placed INTEGER NOT NULL DEFAULT 0,
      ppt_datetime TEXT DEFAULT '',
      ppt_venue TEXT DEFAULT '',
      drive_date TEXT NOT NULL,
      application_deadline TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'Upcoming', 'Closed')),
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      drive_id INTEGER NOT NULL REFERENCES drives(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'Applied' CHECK(status IN (
        'Applied', 'Shortlisted', 'Online Assessment', 'Technical Interview', 'HR Round', 'Selected', 'Rejected', 'Withdrawn'
      )),
      cover_note TEXT DEFAULT '',
      resume_snapshot_name TEXT DEFAULT '',
      current_round TEXT DEFAULT 'Application Submitted',
      next_round_datetime TEXT DEFAULT '',
      next_round_venue TEXT DEFAULT '',
      tpo_remarks TEXT DEFAULT '',
      applied_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(drive_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Drive Alert' CHECK(category IN ('Drive Alert', 'Schedule', 'Policy', 'Urgent')),
      target_branch TEXT NOT NULL DEFAULT 'ALL',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_by_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      link_tab TEXT DEFAULT 'drives',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      college_id TEXT,
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      ip_address TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS otp_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK(purpose IN ('email_verify', 'password_reset')),
      otp_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mail_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      to_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_text TEXT NOT NULL,
      body_html TEXT NOT NULL,
      purpose TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS smtp_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      enabled INTEGER NOT NULL DEFAULT 0,
      provider TEXT NOT NULL DEFAULT 'gmail',
      host TEXT NOT NULL DEFAULT 'smtp.gmail.com',
      port INTEGER NOT NULL DEFAULT 587,
      secure INTEGER NOT NULL DEFAULT 0,
      smtp_user TEXT NOT NULL DEFAULT '',
      smtp_pass_enc TEXT NOT NULL DEFAULT '',
      from_name TEXT NOT NULL DEFAULT 'CampusHire T&P Cell',
      from_email TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resume_files (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'application/pdf',
      file_data BLOB NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const cols = sqlite.prepare('PRAGMA table_info(users)').all();
  if (!cols.some((c) => c.name === 'email_verified')) {
    sqlite.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1;');
  }

  console.log('Database driver: SQLite (local storage)');
  return {
    dialect: 'sqlite',
    async get(sql, params = []) {
      return sqlite.prepare(sql).get(...params);
    },
    async all(sql, params = []) {
      return sqlite.prepare(sql).all(...params);
    },
    async run(sql, params = []) {
      const info = sqlite.prepare(sql).run(...params);
      return {
        lastInsertRowid: info.lastInsertRowid,
        changes: info.changes,
      };
    },
  };
}
