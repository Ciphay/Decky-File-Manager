import { cloneElement, createElement, type ReactElement } from "react";
import { getReactRoot } from "@decky/ui";
import { t } from "../i18n";
import { PluginIcon } from "../Icons";
import { FILE_MANAGER_ROUTE, openFileManagerHome } from "../utils/openFileManager";
import { isGamepadUi } from "../fileDialog/steamEnv";

export const MENU_ITEM_KEY = "decky-file-manager-steam-menu";
const CONTAINER_NAV_ID = "MainNavMenuContainer";
const AFTER_ROUTE = "/steamweb";
const RETRY_MS = 1000;
const WRAP_MARK = "__deckyFileManagerMenu";
const MAX_FIBERS = 20000;
const MAX_ELEMENTS = 8000;
const MAX_CHAIN = 32;

type AnyFn = (...args: any[]) => any;
type Fiber = {
  type?: any;
  alternate?: Fiber | null;
  return?: Fiber | null;
  child?: Fiber | null;
  sibling?: Fiber | null;
  memoizedProps?: any;
  stateNode?: any;
  tag?: number;
};

type WrappedFn = AnyFn & {
  [WRAP_MARK]?: boolean;
  original?: AnyFn;
  active?: boolean;
};

type PatchRecord = {
  fiber: Fiber;
  wrapper: WrappedFn;
};

let enabled = false;
let timer: ReturnType<typeof setInterval> | null = null;
let lastError: string | null = null;
const patchedFibers: PatchRecord[] = [];
const wrapperCache = new WeakMap<AnyFn, WrappedFn>();
const ourWrappers = new Set<WrappedFn>();

export const getMainMenuPinError = () => lastError;

const isClassComponent = (type: unknown): boolean => {
  if (typeof type !== "function") return false;
  const prototype = (type as AnyFn).prototype;
  return Boolean(prototype && typeof prototype === "object" && prototype.isReactComponent);
};

const isOurWrapper = (type: unknown): type is WrappedFn =>
  typeof type === "function" && Boolean((type as WrappedFn)[WRAP_MARK]);

const isActiveWrapper = (type: unknown): type is WrappedFn => isOurWrapper(type) && type.active !== false;

const nextInChain = (type: unknown): unknown => {
  if (typeof type !== "function") return null;
  const wrapped = type as WrappedFn & { __deckyPatch?: { original?: unknown } };
  if (typeof wrapped.original === "function" && wrapped.original !== type) return wrapped.original;
  const deckyOriginal = wrapped.__deckyPatch?.original;
  if (typeof deckyOriginal === "function" && deckyOriginal !== type) return deckyOriginal;
  return null;
};

const findOurWrapperInChain = (type: unknown): WrappedFn | null => {
  const seen = new Set<unknown>();
  let current: unknown = type;
  for (let n = 0; typeof current === "function" && n < MAX_CHAIN; n++) {
    if (seen.has(current)) break;
    seen.add(current);
    if (isOurWrapper(current)) return current;
    current = nextInChain(current);
  }
  return null;
};

const chainHasActiveWrapper = (type: unknown): boolean => {
  const found = findOurWrapperInChain(type);
  return Boolean(found && found.active !== false);
};

const setOurWrappersActive = (active: boolean) => {
  for (const wrapper of ourWrappers) wrapper.active = active;
};

const deactivateChain = (type: unknown) => {
  const seen = new Set<unknown>();
  let current: unknown = type;
  for (let n = 0; typeof current === "function" && n < MAX_CHAIN; n++) {
    if (seen.has(current)) break;
    seen.add(current);
    if (isOurWrapper(current)) current.active = false;
    current = nextInChain(current);
  }
};

const rootFiber = (): Fiber | null => {
  try {
    const root = document.getElementById("root");
    if (root) {
      const fromUi = getReactRoot(root);
      if (fromUi) return fromUi as Fiber;
    }
  } catch {
    /* fall through to a fiber walk */
  }
  try {
    for (const el of Array.from(document.querySelectorAll("*"))) {
      const key = Object.keys(el).find((name) => name.startsWith("__reactFiber") || name.startsWith("__reactContainer"));
      if (!key) continue;
      let fiber = (el as any)[key] as Fiber | undefined;
      for (let n = 0; fiber?.return && n < 1000; n++) fiber = fiber.return;
      if (fiber) return fiber;
    }
  } catch {
    /* Steam UI is unavailable */
  }
  return null;
};

const findFiber = (root: Fiber | null, pred: (fiber: Fiber) => boolean): Fiber | null => {
  if (!root) return null;
  let n = 0;
  const stack: Fiber[] = [root];
  while (stack.length) {
    const fiber = stack.pop();
    if (!fiber || n++ > MAX_FIBERS) continue;
    try {
      if (pred(fiber)) return fiber;
    } catch {
      /* skip a single bad node */
    }
    if (fiber.child) stack.push(fiber.child);
    if (fiber.sibling) stack.push(fiber.sibling);
  }
  return null;
};

const deepFind = (node: unknown, pred: (value: any) => boolean): any => {
  let n = 0;
  const seen = new Set<unknown>();
  const stack: unknown[] = [node];
  while (stack.length) {
    const current = stack.pop();
    if (current == null || n++ > MAX_ELEMENTS) continue;
    try {
      if (pred(current)) return current;
    } catch {
      /* skip */
    }
    if (Array.isArray(current)) {
      for (const child of current) stack.push(child);
      continue;
    }
    if (typeof current === "object") {
      if (seen.has(current)) continue;
      seen.add(current);
      const props = (current as { props?: { children?: unknown } }).props;
      if (props && props.children != null) stack.push(props.children);
    }
  }
  return null;
};

const isMenuItem = (value: any): boolean =>
  Boolean(
    value &&
      typeof value === "object" &&
      value.props &&
      typeof value.props.route === "string" &&
      value.props.label != null &&
      value.type &&
      typeof value.type !== "string",
  );

const isOurItem = (value: any): boolean =>
  value?.key === MENU_ITEM_KEY || value?.props?.route === FILE_MANAGER_ROUTE;

const findItemsArray = (tree: unknown): any[] | null => {
  const found = deepFind(tree, (node) => Array.isArray(node) && node.some(isMenuItem));
  return Array.isArray(found) ? found : null;
};

const stripOurItems = (items: any[]) => {
  for (let index = items.length - 1; index >= 0; index--) {
    if (isOurItem(items[index])) items.splice(index, 1);
  }
};

const injectItem = (tree: unknown) => {
  const items = findItemsArray(tree);
  if (!items) return false;
  const existing = items.filter(isOurItem);
  if (!enabled) {
    if (existing.length) stripOurItems(items);
    return true;
  }
  if (existing.length > 1) {
    let kept = false;
    for (let index = items.length - 1; index >= 0; index--) {
      if (!isOurItem(items[index])) continue;
      if (kept) items.splice(index, 1);
      else kept = true;
    }
    return true;
  }
  if (existing.length === 1) return true;

  const template = items.find(isMenuItem) as ReactElement | undefined;
  if (!template) return false;

  const item = cloneElement(template, {
    key: MENU_ITEM_KEY,
    route: FILE_MANAGER_ROUTE,
    label: t("panel.file_manager"),
    icon: createElement(PluginIcon),
    onActivate: openFileManagerHome,
  } as any);

  const after = items.findIndex((entry) => entry?.props?.route === AFTER_ROUTE);
  if (after >= 0) items.splice(after + 1, 0, item);
  else items.push(item);
  return true;
};

const wrapperFor = (original: AnyFn): WrappedFn => {
  if (isClassComponent(original)) return original as WrappedFn;
  const cached = wrapperCache.get(original);
  if (cached) {
    cached.active = enabled;
    return cached;
  }

  const wrapped: WrappedFn = function (this: unknown, ...args: any[]) {
    const ret = original.apply(this, args);
    if (ret == null) return ret;
    try {
      if (!wrapped.active || !enabled) {
        injectItem(ret);
        return ret;
      }
      if (!injectItem(ret)) {
        lastError = "Steam menu items were not found";
        return ret;
      }
      lastError = null;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      console.warn("Decky File Manager: Steam menu injection failed", error);
    }
    return ret;
  };
  wrapped[WRAP_MARK] = true;
  wrapped.original = original;
  wrapped.active = true;
  Object.defineProperty(wrapped, "name", { value: original.name || "DeckyFileManagerMenu" });
  wrapperCache.set(original, wrapped);
  ourWrappers.add(wrapped);
  return wrapped;
};

const rememberPatch = (fiber: Fiber, wrapper: WrappedFn) => {
  const existing = patchedFibers.find((entry) => entry.fiber === fiber);
  if (existing) {
    existing.wrapper = wrapper;
    return;
  }
  patchedFibers.push({ fiber, wrapper });
};

const syncAlternate = (fiber: Fiber, previous: unknown, wrapper: WrappedFn) => {
  const alternate = fiber.alternate;
  if (!alternate) return;
  if (alternate.type === previous || alternate.type === wrapper || alternate.type == null) {
    alternate.type = wrapper;
  }
};

const patchFiber = (fiber: Fiber | null) => {
  if (!fiber || typeof fiber.type !== "function" || isClassComponent(fiber.type)) return;
  const current = fiber.type as AnyFn;
  const existing = findOurWrapperInChain(current);
  if (existing) {
    existing.active = enabled;
    rememberPatch(fiber, existing);
    if (isActiveWrapper(current) || chainHasActiveWrapper(current)) return;
  }
  if (chainHasActiveWrapper(current) || isActiveWrapper(current)) {
    rememberPatch(fiber, findOurWrapperInChain(current) ?? (current as WrappedFn));
    return;
  }
  const wrapped = wrapperFor(current);
  if (wrapped === current) return;
  fiber.type = wrapped;
  syncAlternate(fiber, current, wrapped);
  rememberPatch(fiber, wrapped);
};

const isInnerMenuFiber = (fiber: Fiber): boolean => {
  const props = fiber?.memoizedProps;
  return Boolean(
    props &&
      props.loggedIn !== undefined &&
      props.menuOpen !== undefined &&
      typeof fiber.type === "function" &&
      !isClassComponent(fiber.type),
  );
};

const isLegacyMenuFiber = (fiber: Fiber): boolean => {
  const props = fiber?.memoizedProps;
  return Boolean(
    props &&
      props.bLoggedIn !== undefined &&
      props.open !== undefined &&
      "popup" in props &&
      typeof fiber.type === "function" &&
      !isClassComponent(fiber.type),
  );
};

const findMenuContainer = (): Fiber | null => {
  const root = rootFiber();
  if (!root) return null;
  return findFiber(root, (fiber) => fiber?.memoizedProps?.navID === CONTAINER_NAV_ID);
};

const findMenuHost = (): Fiber | null => {
  const container = findMenuContainer();
  if (!container) return null;

  // Steam builds the rows in the inner loggedIn/menuOpen renderer. The parent
  // does not receive that array, and other plugins already wrap the parent.
  const inner = findFiber(container, isInnerMenuFiber);
  if (inner) return inner;
  return findFiber(container, isLegacyMenuFiber);
};

const tryPatch = () => {
  if (!enabled) return;
  if (typeof document === "undefined") return;
  if ((window as any).SteamUIStore && !isGamepadUi()) return;
  try {
    const container = findMenuContainer();
    if (!container) {
      lastError = "Steam menu container was not found";
      return;
    }
    const host = findMenuHost();
    if (!host) {
      lastError = "Steam menu renderer was not found";
      return;
    }
    patchFiber(host);
    if (chainHasActiveWrapper(host.type) || isActiveWrapper(host.type)) lastError = null;
    else lastError = "Steam menu renderer could not be patched";
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
    console.warn("Decky File Manager: could not patch the Steam menu", error);
  }
};

const restoreFiber = (fiber: Fiber | null | undefined) => {
  if (!fiber) return;
  try {
    deactivateChain(fiber.type);
    if (isOurWrapper(fiber.type) && typeof fiber.type.original === "function") {
      fiber.type = fiber.type.original;
    }
    const alternate = fiber.alternate;
    if (!alternate) return;
    deactivateChain(alternate.type);
    if (isOurWrapper(alternate.type) && typeof alternate.type.original === "function") {
      alternate.type = alternate.type.original;
    }
  } catch {
    /* fiber may already be gone */
  }
};

const restorePatches = () => {
  setOurWrappersActive(false);
  for (const { fiber } of patchedFibers) restoreFiber(fiber);
  patchedFibers.length = 0;
};

export function enableMainMenuPin(): void {
  enabled = true;
  lastError = null;
  setOurWrappersActive(true);
  if (!timer) timer = setInterval(tryPatch, RETRY_MS);
  tryPatch();
}

export function disableMainMenuPin(): void {
  enabled = false;
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  try {
    const host = findMenuHost();
    restorePatches();
    restoreFiber(host);
  } catch (error) {
    console.warn("Decky File Manager: could not remove the Steam menu entry", error);
    restorePatches();
  }
  lastError = null;
}

export function syncMainMenuPin(pinned: boolean): void {
  if (pinned) enableMainMenuPin();
  else disableMainMenuPin();
}
