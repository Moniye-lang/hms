import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

globalThis.__vitest_worker__ = {
  config: {
    root: process.cwd(),
  },
  environment: {
    name: 'happy-dom',
  },
};

register(pathToFileURL(path.resolve('./tests/loader.mjs')).href, import.meta.url);

// Polyfill minimal window and storage for node test environment
if (typeof globalThis.window === 'undefined') {
  globalThis.window = globalThis;
}
