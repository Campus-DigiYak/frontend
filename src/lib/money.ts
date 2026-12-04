/**
 * Formats integer pesewas into Ghana Cedis display string (e.g., 1250 -> "GHS 12.50").
 * Negative amounts are formatted as "-GHS 10.00".
 */
export function formatPesewas(pesewas: number): string {
  const safe = Number.isFinite(pesewas) ? Math.round(pesewas) : 0;
  const formatted = (Math.abs(safe) / 100).toFixed(2);
  return safe < 0 ? `-GHS ${formatted}` : `GHS ${formatted}`;
}

/**
 * Calculates the 85% Runner / 15% Digiyak platform split in integer pesewas.
 */
export function calculateSplit(totalFeePesewas: number): {
  totalPesewas: number;
  runnerPayoutPesewas: number;
  platformCutPesewas: number;
} {
  const safe = Math.max(0, Math.round(Number.isFinite(totalFeePesewas) ? totalFeePesewas : 0));
  const platformCutPesewas = Math.round(safe * 0.15);
  const runnerPayoutPesewas = safe - platformCutPesewas;
  return {
    totalPesewas: safe,
    runnerPayoutPesewas,
    platformCutPesewas,
  };
}

/**
 * Normalizes a Ghana phone number into 233XXXXXXXXX format.
 * Accepts "0241234567", "+233241234567", "233241234567", "024-123-4567", etc.
 */
export function toGhanaMsisdn(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("233") && digits.length >= 12) {
    return digits.slice(0, 12);
  }
  if (digits.startsWith("0") && digits.length >= 10) {
    return `233${digits.slice(1, 10)}`;
  }
  if (digits.length === 9 && /^[235]/.test(digits)) {
    return `233${digits}`;
  }
  return digits;
}

/**
 * Validates whether a phone string normalizes to a valid 12-digit Ghana MSISDN (233XXXXXXXXX).
 */
export function isValidGhanaMsisdn(input: string): boolean {
  const msisdn = toGhanaMsisdn(input);
  return /^233[235][0-9]{8}$/.test(msisdn);
}

export const isValidGhanaPhone = isValidGhanaMsisdn;

/**
 * Anti-ghosting guard: users with 2+ no-shows or allow_postpaid=false are restricted to prepaid MoMo.
 */
export function isPostpaidAllowed(noShowCount: number, allowPostpaid: boolean): boolean {
  return allowPostpaid && noShowCount < 2;
}

/**
 * Runner cash-run guard: runners exceeding the -GHS 10.00 (-1000 pesewas) float cap are blocked from cash runs.
 */
export function isCashRunAllowed(
  cashFloatPesewas: number,
  cashRunsSuspended = false,
  creditLimitPesewas = 1000
): boolean {
  if (cashRunsSuspended) return false;
  return cashFloatPesewas > -Math.abs(creditLimitPesewas);
}
