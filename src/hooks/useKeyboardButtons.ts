import { useCallback, useEffect, useRef } from "react";
import { LONG_PRESS_MS } from "./useGamepadButtons";

const SOURCE_KEYBOARD = 2;
const BUTTON_CANCEL = 2;
const BUTTON_OPTIONS = 4;

type ButtonEvent = { detail?: { button: number; source: number; is_repeat?: boolean } };

export type KeyboardHandlers = {
  hasDialog: boolean;
  isTypingPath: () => boolean;
  leavePathInput: () => void;
  openContextMenu: () => void;
  goBack: () => void;
  exitPlugin: () => void;
};

export function useKeyboardButtons(handlers: KeyboardHandlers) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const pressed = useRef(false);
  const timer = useRef<number | null>(null);

  const release = useCallback(() => {
    pressed.current = false;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => release, [release]);

  const onButtonDown = useCallback((event: ButtonEvent) => {
    const { detail } = event;
    if (detail?.source !== SOURCE_KEYBOARD || detail.is_repeat) return;
    const h = latest.current;

    if (detail.button === BUTTON_OPTIONS) {
      if (!h.hasDialog && !h.isTypingPath()) h.openContextMenu();
      return;
    }
    if (detail.button !== BUTTON_CANCEL) return;

    release();
    if (h.hasDialog) return;
    if (h.isTypingPath()) {
      h.leavePathInput();
      return;
    }
    pressed.current = true;
    timer.current = window.setTimeout(() => {
      release();
      latest.current.exitPlugin();
    }, LONG_PRESS_MS);
  }, [release]);

  const onButtonUp = useCallback((event: ButtonEvent) => {
    const { detail } = event;
    if (detail?.source !== SOURCE_KEYBOARD || detail.button !== BUTTON_CANCEL || !pressed.current) return;
    release();
    if (!latest.current.hasDialog) latest.current.goBack();
  }, [release]);

  return { onButtonDown, onButtonUp };
}
