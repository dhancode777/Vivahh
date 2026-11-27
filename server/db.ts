import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, 'aurelia.db');
export const UPLOADS_DIR = UPLOAD_DIR;

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('BRIDE', 'GROOM', 'ADMIN')),
      gender TEXT NOT NULL,
      dob TEXT NOT NULL,
      terms_accepted INTEGER NOT NULL DEFAULT 1,
      account_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(account_status IN ('ACTIVE', 'SUSPENDED', 'DEACTIVATED', 'DELETED')),
      reset_token TEXT,
      reset_expires TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

    CREATE TABLE IF NOT EXISTS biodata_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      is_demo INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CORRECTIONS_NEEDED')),
      rejection_reason TEXT,
      verified INTEGER NOT NULL DEFAULT 0,
      featured INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      completion_pct INTEGER NOT NULL DEFAULT 0,
      hide_contact INTEGER NOT NULL DEFAULT 1,
      photo_visibility TEXT NOT NULL DEFAULT 'PUBLIC' CHECK(photo_visibility IN ('PUBLIC', 'CONNECTIONS', 'PRIVATE')),

      full_name TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT 'Bride',
      dob TEXT NOT NULL DEFAULT '',
      age INTEGER NOT NULL DEFAULT 0,
      height TEXT NOT NULL DEFAULT '',
      height_inches INTEGER NOT NULL DEFAULT 0,
      weight TEXT DEFAULT '',
      marital_status TEXT NOT NULL DEFAULT 'Never Married',
      mother_tongue TEXT NOT NULL DEFAULT '',
      managed_by TEXT NOT NULL DEFAULT 'Self',

      religion TEXT NOT NULL DEFAULT '',
      community TEXT NOT NULL DEFAULT '',
      sub_community TEXT DEFAULT '',
      about TEXT NOT NULL DEFAULT '',
      personality TEXT NOT NULL DEFAULT '',
      hobbies_json TEXT NOT NULL DEFAULT '[]',

      education TEXT NOT NULL DEFAULT '',
      college TEXT NOT NULL DEFAULT '',
      occupation TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      annual_income TEXT NOT NULL DEFAULT '',
      work_location TEXT NOT NULL DEFAULT '',

      father_name TEXT NOT NULL DEFAULT '',
      father_occupation TEXT NOT NULL DEFAULT '',
      mother_name TEXT NOT NULL DEFAULT '',
      mother_occupation TEXT NOT NULL DEFAULT '',
      brothers INTEGER NOT NULL DEFAULT 0,
      sisters INTEGER NOT NULL DEFAULT 0,
      family_type TEXT NOT NULL DEFAULT 'Nuclear',
      family_values TEXT NOT NULL DEFAULT 'Moderate',
      family_location TEXT NOT NULL DEFAULT '',

      diet TEXT NOT NULL DEFAULT 'Vegetarian',
      smoking TEXT NOT NULL DEFAULT 'No',
      drinking TEXT NOT NULL DEFAULT 'Never',
      languages_known_json TEXT NOT NULL DEFAULT '[]',
      lifestyle_notes TEXT DEFAULT '',

      pref_age_min INTEGER NOT NULL DEFAULT 24,
      pref_age_max INTEGER NOT NULL DEFAULT 35,
      pref_height_min TEXT NOT NULL DEFAULT '5''2"',
      pref_height_max TEXT NOT NULL DEFAULT '6''2"',
      pref_education TEXT NOT NULL DEFAULT '',
      pref_occupation TEXT NOT NULL DEFAULT '',
      pref_location TEXT NOT NULL DEFAULT '',
      pref_religion TEXT NOT NULL DEFAULT '',
      pref_expectations TEXT NOT NULL DEFAULT '',

      primary_photo TEXT NOT NULL DEFAULT '',
      photos_json TEXT NOT NULL DEFAULT '[]',

      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_profiles_status_gender ON biodata_profiles(status, gender);
    CREATE INDEX IF NOT EXISTS idx_profiles_religion ON biodata_profiles(religion);
    CREATE INDEX IF NOT EXISTS idx_profiles_location ON biodata_profiles(work_location);

    CREATE TABLE IF NOT EXISTS interests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_profile_id INTEGER NOT NULL REFERENCES biodata_profiles(id) ON DELETE CASCADE,
      receiver_profile_id INTEGER NOT NULL REFERENCES biodata_profiles(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
      message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(sender_profile_id, receiver_profile_id)
    );

    CREATE TABLE IF NOT EXISTS shortlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      profile_id INTEGER NOT NULL REFERENCES biodata_profiles(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, profile_id)
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_a_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_b_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_a_id, user_b_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'INFO',
      is_read INTEGER NOT NULL DEFAULT 0,
      link TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profile_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_profile_id INTEGER NOT NULL REFERENCES biodata_profiles(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN', 'REVIEWED', 'RESOLVED')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS success_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      couple_names TEXT NOT NULL,
      location TEXT NOT NULL,
      wedding_date TEXT NOT NULL,
      story TEXT NOT NULL,
      quote TEXT NOT NULL,
      image_url TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS website_content (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS support_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'NEW' CHECK(status IN ('NEW', 'REPLIED', 'CLOSED')),
      admin_reply TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      profile_id INTEGER NOT NULL REFERENCES biodata_profiles(id) ON DELETE CASCADE,
      amount_inr INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('UPI', 'CARD', 'NETBANKING')),
      payment_ref TEXT NOT NULL UNIQUE,
      payer_detail TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PAID' CHECK(status IN ('PAID')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);
    CREATE INDEX IF NOT EXISTS idx_payments_profile_id ON payments(profile_id);
  `);

  const profileCols = db.prepare('PRAGMA table_info(biodata_profiles)').all() as Array<{ name: string }>;
  const existingCols = new Set(profileCols.map((c) => c.name));
  if (!existingCols.has('payment_status')) {
    db.exec("ALTER TABLE biodata_profiles ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'UNPAID'");
  }
  if (!existingCols.has('payment_amount')) {
    db.exec('ALTER TABLE biodata_profiles ADD COLUMN payment_amount INTEGER NOT NULL DEFAULT 0');
  }
  if (!existingCols.has('payment_ref')) {
    db.exec("ALTER TABLE biodata_profiles ADD COLUMN payment_ref TEXT DEFAULT ''");
  }
  if (!existingCols.has('paid_at')) {
    db.exec('ALTER TABLE biodata_profiles ADD COLUMN paid_at TEXT');
  }
}
