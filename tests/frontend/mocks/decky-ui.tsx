import { vi } from "vitest";

export const getReactRoot = vi.fn((_root?: unknown) => (globalThis as any).__TEST_REACT_ROOT__ ?? null);

export const Router = {
  CloseSideMenus: vi.fn(),
  Navigate: vi.fn(),
  NavigateBack: vi.fn(),
};
export const Navigation = { NavigateBack: vi.fn() };
