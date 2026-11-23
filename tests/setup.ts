/**
 * Vitest Global Setup & Polyfills
 * Path: tests/setup.ts
 */
import { beforeEach, afterEach, vi } from 'vitest';

// In-Memory Web Storage Polyfill
class MemoryStorage implements Storage {
  private store: Map<string, string> = new Map();

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  key(index: number): string | null {
    const keys = Array.from(this.store.keys());
    return keys[index] || null;
  }

  get length(): number {
    return this.store.size;
  }
}

// Polyfill window & globalThis localStorage and sessionStorage
const memoryLocalStorage = new MemoryStorage();
const memorySessionStorage = new MemoryStorage();

if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'localStorage', {
    value: memoryLocalStorage,
    writable: true,
  });
  Object.defineProperty(window, 'sessionStorage', {
    value: memorySessionStorage,
    writable: true,
  });

  // Polyfill matchMedia for UI component tests
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }

  // Polyfill window.scrollTo & alert
  if (!window.scrollTo) {
    window.scrollTo = vi.fn();
  }
  if (!window.alert) {
    window.alert = vi.fn();
  }
}

// Ensure globalThis has localStorage in Node contexts
if (typeof globalThis !== 'undefined') {
  (globalThis as any).localStorage = memoryLocalStorage;
  (globalThis as any).sessionStorage = memorySessionStorage;
}

// Global cleanup hooks
beforeEach(async () => {
  memoryLocalStorage.clear();
  memorySessionStorage.clear();
  vi.clearAllMocks();

  // Dynamically reset Zustand store if already loaded
  try {
    const storeModule = await import('@/store');
    const store = (storeModule as any).useHotelStore || (storeModule as any).default;
    if (store && typeof store.getState === 'function') {
      const state = store.getState();
      if (typeof state.resetDemoData === 'function') {
        state.resetDemoData();
      }
    }
  } catch {
    // Store module may not be imported yet in early unit tests
  }
});

afterEach(() => {
  vi.restoreAllMocks();
});
