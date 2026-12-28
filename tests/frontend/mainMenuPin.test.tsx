import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FILE_MANAGER_ROUTE } from "../../src/utils/openFileManager";

type Fiber = {
  type?: any;
  alternate?: Fiber | null;
  return?: Fiber | null;
  child?: Fiber | null;
  sibling?: Fiber | null;
  memoizedProps?: any;
  stateNode?: any;
};

type MenuApi = typeof import("../../src/steamMenus/mainMenuPin");
type RouterMock = typeof import("./mocks/decky-ui")["Router"];

const WRAP_MARK = "__deckyFileManagerMenu";

function MenuItem(_props: { route: string; label: string; onActivate?: () => void }) {
  return null;
}

const nativeActivate = vi.fn();

function InnerMenu(_props: { loggedIn: boolean; menuOpen: boolean }) {
  const items = [
    createElement(MenuItem, { key: "library", route: "/library", label: "Library", onActivate: nativeActivate }),
    createElement(MenuItem, { key: "steamweb", route: "/steamweb", label: "Store", onActivate: nativeActivate }),
    createElement(MenuItem, { key: "settings", route: "/settings", label: "Settings", onActivate: nativeActivate }),
  ];
  return createElement("div", { "data-menu": true }, items);
}

function ParentMenu(props: { children?: unknown }) {
  return createElement("div", { navID: "MainNavMenuContainer" }, props.children as any);
}

type Tree = {
  root: Fiber;
  parent: Fiber;
  container: Fiber;
  inner: Fiber;
  ancestorUpdate: ReturnType<typeof vi.fn>;
};

const makeTree = (): Tree => {
  const ancestorUpdate = vi.fn();
  const inner: Fiber = {
    type: InnerMenu,
    memoizedProps: { loggedIn: true, menuOpen: true },
    stateNode: null,
  };
  const container: Fiber = {
    type: "div",
    memoizedProps: { navID: "MainNavMenuContainer" },
    child: inner,
    stateNode: { forceUpdate: ancestorUpdate },
  };
  const parent: Fiber = {
    type: ParentMenu,
    memoizedProps: {},
    child: container,
    stateNode: { forceUpdate: ancestorUpdate },
  };
  const root: Fiber = { type: "div", child: parent, stateNode: { forceUpdate: ancestorUpdate } };
  inner.return = container;
  container.return = parent;
  parent.return = root;
  return { root, parent, container, inner, ancestorUpdate };
};

const mountTree = (tree: Tree) => {
  document.body.innerHTML = `<div id="root"></div>`;
  (globalThis as any).__TEST_REACT_ROOT__ = tree.root;
};

const renderInner = (tree: Tree) => tree.inner.type({ loggedIn: true, menuOpen: true });

const itemsOf = (rendered: any): any[] => rendered.props.children;

const routesOf = (rendered: any): string[] => itemsOf(rendered).map((item) => item.props.route);

const ourItems = (rendered: any) => itemsOf(rendered).filter((item) => item.key === "decky-file-manager-steam-menu" || item.props.route === FILE_MANAGER_ROUTE);

const wrapForeign = (fiber: Fiber, mark: string, extraItem?: { key: string; route: string; label: string }) => {
  const original = fiber.type;
  const wrapped = function (this: unknown, ...args: any[]) {
    const ret = original.apply(this, args);
    if (extraItem && ret?.props?.children && Array.isArray(ret.props.children)) {
      const items = ret.props.children;
      if (!items.some((item: any) => item?.key === extraItem.key)) {
        items.splice(1, 0, createElement(MenuItem, extraItem));
      }
    }
    return ret;
  };
  (wrapped as any)[mark] = true;
  (wrapped as any).original = original;
  fiber.type = wrapped;
  return wrapped;
};

const loadApi = async (): Promise<MenuApi> => import("../../src/steamMenus/mainMenuPin");

describe("main menu pin coexistence", () => {
  let api: MenuApi;
  let tree: Tree;
  let Router: RouterMock;

  beforeEach(async () => {
    vi.resetModules();
    nativeActivate.mockReset();
    ({ Router } = await import("./mocks/decky-ui"));
    api = await loadApi();
    tree = makeTree();
    mountTree(tree);
  });

  afterEach(() => {
    api.disableMainMenuPin();
    document.body.innerHTML = "";
  });

  it("injects one File Manager item after Store and keeps native navigation props", () => {
    api.enableMainMenuPin();
    const rendered = renderInner(tree);
    expect(routesOf(rendered)).toEqual(["/library", "/steamweb", FILE_MANAGER_ROUTE, "/settings"]);
    expect(ourItems(rendered)).toHaveLength(1);
    const item = ourItems(rendered)[0];
    expect(item.props.label).toBe("File Manager");
    expect(item.props.onActivate).toEqual(expect.any(Function));
    item.props.onActivate();
    expect(Router.CloseSideMenus).toHaveBeenCalled();
    expect(Router.Navigate).toHaveBeenCalledWith(`${FILE_MANAGER_ROUTE}?path=${encodeURIComponent("~")}&mode=normal`);
    expect(itemsOf(rendered)[0].props.onActivate).toBe(nativeActivate);
  });

  it("does not wrap the parent menu or call ancestor forceUpdate", () => {
    const parentType = tree.parent.type;
    const containerType = tree.container.type;
    api.enableMainMenuPin();
    expect(tree.parent.type).toBe(parentType);
    expect(tree.container.type).toBe(containerType);
    expect(tree.inner.type).not.toBe(InnerMenu);
    expect(tree.inner.type[WRAP_MARK]).toBe(true);
    expect(tree.ancestorUpdate).not.toHaveBeenCalled();
  });

  it("keeps a healthy wrapper across the recovery poll", () => {
    vi.useFakeTimers();
    api.enableMainMenuPin();
    const installed = tree.inner.type;
    vi.advanceTimersByTime(3000);
    expect(tree.inner.type).toBe(installed);
    expect(ourItems(renderInner(tree))).toHaveLength(1);
  });

  it("composes when File Manager loads before other menu plugins", () => {
    api.enableMainMenuPin();
    const steamcord = wrapForeign(tree.parent, "__necroSteamMenuV1");
    const deckdepot = wrapForeign(tree.parent, "__deckdepotMainMenuWrapper");
    const foreignInner = wrapForeign(tree.inner, "__foreignInnerMenu", { key: "foreign-menu", route: "/foreign", label: "Foreign" });

    expect(tree.parent.type).toBe(deckdepot);
    expect(deckdepot.original).toBe(steamcord);
    expect(tree.inner.type).toBe(foreignInner);

    const parentRendered = tree.parent.type({});
    expect(parentRendered).toBeTruthy();
    const rendered = renderInner(tree);
    expect(routesOf(rendered)).toContain("/foreign");
    expect(routesOf(rendered)).toContain(FILE_MANAGER_ROUTE);
    expect(ourItems(rendered)).toHaveLength(1);
  });

  it("composes when other menu plugins load before File Manager", () => {
    wrapForeign(tree.parent, "__necroSteamMenuV1");
    wrapForeign(tree.parent, "__deckdepotMainMenuWrapper");
    const foreignInner = wrapForeign(tree.inner, "__foreignInnerMenu", { key: "foreign-menu", route: "/foreign", label: "Foreign" });
    const parentType = tree.parent.type;

    api.enableMainMenuPin();

    expect(tree.parent.type).toBe(parentType);
    expect(tree.inner.type).not.toBe(foreignInner);
    expect(tree.inner.type.original).toBe(foreignInner);
    const rendered = renderInner(tree);
    expect(routesOf(rendered)).toEqual(["/library", "/foreign", "/steamweb", FILE_MANAGER_ROUTE, "/settings"]);
  });

  it("leaves a foreign wrapper installed after File Manager and does not rewrite it on poll", () => {
    vi.useFakeTimers();
    api.enableMainMenuPin();
    const foreignInner = wrapForeign(tree.inner, "__foreignInnerMenu", { key: "foreign-menu", route: "/foreign", label: "Foreign" });
    vi.advanceTimersByTime(2000);
    expect(tree.inner.type).toBe(foreignInner);
    const rendered = renderInner(tree);
    expect(routesOf(rendered)).toContain("/foreign");
    expect(ourItems(rendered)).toHaveLength(1);
  });

  it("removes only the File Manager item when a foreign wrapper sits on top", () => {
    api.enableMainMenuPin();
    const foreignInner = wrapForeign(tree.inner, "__foreignInnerMenu", { key: "foreign-menu", route: "/foreign", label: "Foreign" });
    api.disableMainMenuPin();
    expect(tree.inner.type).toBe(foreignInner);
    const rendered = renderInner(tree);
    expect(routesOf(rendered)).toContain("/foreign");
    expect(ourItems(rendered)).toHaveLength(0);
  });

  it("restores the native inner renderer when File Manager is the current wrapper", () => {
    api.enableMainMenuPin();
    api.disableMainMenuPin();
    expect(tree.inner.type).toBe(InnerMenu);
    expect(routesOf(renderInner(tree))).toEqual(["/library", "/steamweb", "/settings"]);
  });

  it("recovers after a remount without rewriting a still-healthy patch", () => {
    vi.useFakeTimers();
    api.enableMainMenuPin();
    const healthy = tree.inner.type;
    vi.advanceTimersByTime(1000);
    expect(tree.inner.type).toBe(healthy);

    const remounted: Fiber = {
      type: InnerMenu,
      memoizedProps: { loggedIn: true, menuOpen: true },
      return: tree.container,
    };
    tree.container.child = remounted;
    tree.inner = remounted;
    vi.advanceTimersByTime(1000);
    expect(tree.inner.type).not.toBe(InnerMenu);
    expect(tree.inner.type[WRAP_MARK]).toBe(true);
    expect(ourItems(renderInner(tree))).toHaveLength(1);
    expect(tree.parent.type).toBe(ParentMenu);
  });

  it("survives disable and enable without duplicating the item", () => {
    api.enableMainMenuPin();
    api.disableMainMenuPin();
    api.enableMainMenuPin();
    api.enableMainMenuPin();
    const rendered = renderInner(tree);
    expect(ourItems(rendered)).toHaveLength(1);
    renderInner(tree);
    expect(ourItems(renderInner(tree))).toHaveLength(1);
  });

  it("does not wrap the parent when the inner renderer is missing", () => {
    tree.container.child = null;
    const parentType = tree.parent.type;
    const containerType = tree.container.type;
    api.enableMainMenuPin();
    expect(tree.parent.type).toBe(parentType);
    expect(tree.container.type).toBe(containerType);
    expect(api.getMainMenuPinError()).toBe("Steam menu renderer was not found");
  });

  it("fails gracefully when the rendered menu has no item array", () => {
    tree.inner.type = function BrokenMenu() {
      return createElement("div", null, "no items");
    };
    api.enableMainMenuPin();
    renderInner(tree);
    expect(api.getMainMenuPinError()).toBe("Steam menu items were not found");
    expect(tree.parent.type).toBe(ParentMenu);
  });

  it("patches the legacy inner renderer and still leaves the parent alone", () => {
    tree.inner.memoizedProps = { bLoggedIn: true, open: true, popup: null };
    tree.inner.type = function LegacyMenu(_props: { bLoggedIn: boolean; open: boolean; popup: null }) {
      return InnerMenu({ loggedIn: true, menuOpen: true });
    };
    const legacy = tree.inner.type;
    const parentType = tree.parent.type;
    api.enableMainMenuPin();
    expect(tree.parent.type).toBe(parentType);
    expect(tree.inner.type).not.toBe(legacy);
    expect(ourItems(tree.inner.type({ bLoggedIn: true, open: true, popup: null }))).toHaveLength(1);
  });
});
