import type { PaymentMethod, PaymentStatus } from '../types/matrimonial';

export const DEFAULT_LISTING_FEE_INR = 999;
export const MIN_LISTING_FEE_INR = 0;
export const MAX_LISTING_FEE_INR = 100000;
export const DEFAULT_PAYMENT_INSTRUCTIONS =
  'One-time verification and editorial listing fee. Once payment completes, your biodata immediately proceeds to administrator review.';

export function normalizeListingFee(raw: unknown): { valid: boolean; feeInr: number; error?: string } {
  if (raw === '' || raw === null || raw === undefined) {
    return { valid: false, feeInr: DEFAULT_LISTING_FEE_INR, error: 'Please enter a valid fee amount in INR.' };
  }
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return { valid: false, feeInr: DEFAULT_LISTING_FEE_INR, error: 'Fee must be a whole number in INR.' };
  }
  if (num < MIN_LISTING_FEE_INR || num > MAX_LISTING_FEE_INR) {
    return {
      valid: false,
      feeInr: DEFAULT_LISTING_FEE_INR,
      error: `Fee must be between ₹${MIN_LISTING_FEE_INR} and ₹${MAX_LISTING_FEE_INR.toLocaleString('en-IN')}.`,
    };
  }
  return { valid: true, feeInr: num };
}

export function stepListingFee(current: number, delta: number): number {
  const safeCurrent = Number.isFinite(current) ? Math.round(current) : DEFAULT_LISTING_FEE_INR;
  return Math.max(MIN_LISTING_FEE_INR, Math.min(MAX_LISTING_FEE_INR, safeCurrent + delta));
}

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function validatePaymentSubmission(
  method: unknown,
  detail: unknown
): { valid: boolean; method: PaymentMethod; cleanDetail: string; error?: string } {
  const normalizedMethod: PaymentMethod =
    method === 'UPI' || method === 'CARD' || method === 'NETBANKING' ? method : 'UPI';

  if (method !== 'UPI' && method !== 'CARD' && method !== 'NETBANKING') {
    return {
      valid: false,
      method: 'UPI',
      cleanDetail: '',
      error: 'Please select a valid payment method (UPI, Card, or NetBanking).',
    };
  }

  const trimmed = typeof detail === 'string' ? detail.trim() : '';

  if (normalizedMethod === 'UPI') {
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(trimmed)) {
      return {
        valid: false,
        method: normalizedMethod,
        cleanDetail: trimmed,
        error: 'Please enter a valid UPI ID (for example, name@upi).',
      };
    }
    return { valid: true, method: normalizedMethod, cleanDetail: trimmed };
  }

  if (normalizedMethod === 'CARD') {
    if (trimmed.length < 3 || trimmed.length > 60) {
      return {
        valid: false,
        method: normalizedMethod,
        cleanDetail: trimmed,
        error: 'Please enter the cardholder name and last 4 digits (e.g., Aarav · 4242).',
      };
    }
    return { valid: true, method: normalizedMethod, cleanDetail: trimmed };
  }

  if (trimmed.length < 2 || trimmed.length > 60) {
    return {
      valid: false,
      method: normalizedMethod,
      cleanDetail: trimmed,
      error: 'Please select or enter your bank name for NetBanking.',
    };
  }
  return { valid: true, method: normalizedMethod, cleanDetail: trimmed };
}

export function requiresStep8Payment(
  feeInr: number,
  paymentStatus?: PaymentStatus | null
): boolean {
  return feeInr > 0 && paymentStatus !== 'PAID';
}
