import { Router } from "@decky/ui";
import { setSelectionIntent } from "./launchIntent";

export const FILE_MANAGER_ROUTE = "/steam-os-file-manager";
export const DEFAULT_MANAGER_PATH = "~";

export const fileManagerHomeUrl = () =>
  `${FILE_MANAGER_ROUTE}?path=${encodeURIComponent(DEFAULT_MANAGER_PATH)}&mode=normal`;

export const openFileManagerHome = () => {
  setSelectionIntent(null);
  Router.CloseSideMenus?.();
  Router.Navigate?.(fileManagerHomeUrl());
};
