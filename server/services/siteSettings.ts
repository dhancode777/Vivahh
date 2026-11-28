import { db } from '../db';

const FALLING_ROSES_SETTING_KEY = 'falling_roses_enabled';

export function isFallingRosesEnabled(): boolean {
  const row = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(FALLING_ROSES_SETTING_KEY) as { value: string } | undefined;
  return row ? row.value === 'true' : true;
}

export function setFallingRosesEnabled(enabled: boolean): boolean {
  db.prepare(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(FALLING_ROSES_SETTING_KEY, enabled ? 'true' : 'false');
  return enabled;
}
