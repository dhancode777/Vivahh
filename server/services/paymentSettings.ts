import { db } from '../db';
import {
  DEFAULT_LISTING_FEE_INR,
  DEFAULT_PAYMENT_INSTRUCTIONS,
  normalizeListingFee,
} from '../../src/utils/paymentHelpers';
import type { PaymentConfig } from '../../src/types/matrimonial';

const FEE_KEY = 'listing_fee_inr';
const INSTRUCTIONS_KEY = 'payment_instructions';

export function getListingFeeConfig(): PaymentConfig {
  const feeRow = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(FEE_KEY) as
    | { value: string }
    | undefined;
  const noteRow = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(INSTRUCTIONS_KEY) as
    | { value: string }
    | undefined;

  const parsedFee = feeRow ? normalizeListingFee(feeRow.value) : { valid: true, feeInr: DEFAULT_LISTING_FEE_INR };
  return {
    feeInr: parsedFee.valid ? parsedFee.feeInr : DEFAULT_LISTING_FEE_INR,
    instructions:
      noteRow && noteRow.value.trim() ? noteRow.value.trim() : DEFAULT_PAYMENT_INSTRUCTIONS,
  };
}

export function setListingFeeConfig(feeInr: number, instructions?: string): PaymentConfig {
  const check = normalizeListingFee(feeInr);
  if (!check.valid) {
    throw new Error(check.error || 'Invalid listing fee');
  }

  db.prepare(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(FEE_KEY, String(check.feeInr));

  if (typeof instructions === 'string') {
    const cleanNote = instructions.trim().slice(0, 280) || DEFAULT_PAYMENT_INSTRUCTIONS;
    db.prepare(
      `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    ).run(INSTRUCTIONS_KEY, cleanNote);
  }

  return getListingFeeConfig();
}
