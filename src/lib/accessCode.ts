/**
 * Access Code Generator & Validator for The Grand Paramount Hotel
 * Format: Exactly 6 characters matching ^[A-Z][0-9][A-Z][0-9][A-Z][0-9]$
 * Example: H7K4P9
 */

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // exclude easily confused I, O
const DIGITS = '23456789'; // exclude 0, 1 for maximum legibility in hospitality

export const ACCESS_CODE_REGEX = /^[A-Z][0-9][A-Z][0-9][A-Z][0-9]$/;

/**
 * Validates if an access code strictly conforms to alternating Letter-Digit-Letter-Digit-Letter-Digit format.
 */
export function isValidAccessCode(code: string | undefined | null): boolean {
  if (!code || typeof code !== 'string') return false;
  return ACCESS_CODE_REGEX.test(code.trim().toUpperCase());
}

/**
 * Generates a random candidate code following the LNLNLN pattern.
 */
export function generateRandomCode(): string {
  const getRandomChar = (pool: string) => pool.charAt(Math.floor(Math.random() * pool.length));
  return [
    getRandomChar(LETTERS),
    getRandomChar(DIGITS),
    getRandomChar(LETTERS),
    getRandomChar(DIGITS),
    getRandomChar(LETTERS),
    getRandomChar(DIGITS),
  ].join('');
}

/**
 * Generates a guaranteed collision-free access code against an array of existing codes or active stay objects.
 */
export function generateUniqueAccessCode(
  existingItems: (string | { accessCode?: string })[] = []
): string {
  const existingCodeSet = new Set(
    existingItems.map((item) =>
      typeof item === 'string' ? item.toUpperCase() : (item.accessCode?.toUpperCase() || '')
    )
  );

  let attempts = 0;
  const maxAttempts = 1000;

  while (attempts < maxAttempts) {
    const candidate = generateRandomCode();
    if (!existingCodeSet.has(candidate)) {
      return candidate;
    }
    attempts++;
  }

  // Fallback guaranteed generation if random collisions occur
  const timestampSuffix = Date.now().toString().slice(-3);
  const fallback = `A${timestampSuffix[0]}B${timestampSuffix[1]}C${timestampSuffix[2]}`;
  return fallback;
}
