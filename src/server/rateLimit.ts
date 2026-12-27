const buckets = new Map<string, number[]>();

interface LockoutEntry {
  failures: number;
  lockedUntil: number;
}

const loginLockouts = new Map<string, LockoutEntry>();
const MAX_LOGIN_FAILURES = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const timestamps = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    buckets.set(key, timestamps);
    return { allowed: false, remaining: 0 };
  }
  timestamps.push(now);
  buckets.set(key, timestamps);
  return { allowed: true, remaining: maxRequests - timestamps.length };
}

export function checkLoginLockout(username: string): {
  locked: boolean;
  retryAfterSeconds: number;
} {
  const key = username.trim().toLowerCase();
  if (!key) return { locked: false, retryAfterSeconds: 0 };
  const entry = loginLockouts.get(key);
  if (!entry) return { locked: false, retryAfterSeconds: 0 };
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    loginLockouts.delete(key);
  }
  return { locked: false, retryAfterSeconds: 0 };
}

export function recordFailedLogin(username: string): {
  lockedNow: boolean;
  remainingAttempts: number;
} {
  const key = username.trim().toLowerCase();
  if (!key) return { lockedNow: false, remainingAttempts: MAX_LOGIN_FAILURES };
  const prev = loginLockouts.get(key) || { failures: 0, lockedUntil: 0 };
  const failures = prev.failures + 1;
  if (failures >= MAX_LOGIN_FAILURES) {
    loginLockouts.set(key, {
      failures,
      lockedUntil: Date.now() + LOCKOUT_DURATION_MS,
    });
    return { lockedNow: true, remainingAttempts: 0 };
  }
  loginLockouts.set(key, { failures, lockedUntil: 0 });
  return { lockedNow: false, remainingAttempts: MAX_LOGIN_FAILURES - failures };
}

export function clearLoginFailures(username: string): void {
  const key = username.trim().toLowerCase();
  if (key) loginLockouts.delete(key);
}

export function resetRateLimitsForTest() {
  buckets.clear();
  loginLockouts.clear();
}
