import { afterEach, beforeEach, vi } from "vitest";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

if (!(globalThis as any).CSS) (globalThis as any).CSS = {};
if (!(globalThis as any).CSS.escape) (globalThis as any).CSS.escape = (value: string) => value.replace(/["\\]/g, "\\$&");

beforeEach(() => {
  (window as any).SteamClient = undefined;
  (window as any).SteamUIStore = undefined;
  (globalThis as any).__TEST_REACT_ROOT__ = null;
});

afterEach(() => {
  vi.useRealTimers();
  (globalThis as any).__TEST_REACT_ROOT__ = null;
});
