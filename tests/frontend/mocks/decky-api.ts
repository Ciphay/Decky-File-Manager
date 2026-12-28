import { vi } from "vitest";

export const callable = <_A extends any[] = any[], _R = any>(_name: string) => (..._args: any[]) => Promise.resolve({});
export const toaster = { toast: vi.fn() };
export const routerHook = { addRoute: vi.fn(), removeRoute: vi.fn() };
export const useQuickAccessVisible = vi.fn(() => false);
export const definePlugin = (fn: (...args: any[]) => any) => fn;
