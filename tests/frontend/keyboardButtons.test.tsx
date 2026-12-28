import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useKeyboardButtons } from "../../src/hooks/useKeyboardButtons";

const CANCEL = 2;
const OPTIONS = 4;
const KEYBOARD = 2;
const GAMEPAD = 1;
const event = (button: number, source = KEYBOARD, is_repeat = false) => ({ detail: { button, source, is_repeat } });

const setup = (overrides: { hasDialog?: boolean; typing?: boolean } = {}) => {
  const handlers = {
    hasDialog: overrides.hasDialog ?? false,
    isTypingPath: () => overrides.typing ?? false,
    leavePathInput: vi.fn(),
    openContextMenu: vi.fn(),
    goBack: vi.fn(),
    exitPlugin: vi.fn(),
  };
  const { result, unmount } = renderHook(() => useKeyboardButtons(handlers));
  const down = (...args: Parameters<typeof event>) => act(() => result.current.onButtonDown(event(...args)));
  const up = (...args: Parameters<typeof event>) => act(() => result.current.onButtonUp(event(...args)));
  return { handlers, down, up, unmount };
};

describe("keyboard buttons", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("opens the options menu with F4", () => {
    const { handlers, down, up } = setup();
    down(OPTIONS);
    up(OPTIONS);
    expect(handlers.openContextMenu).toHaveBeenCalledTimes(1);
  });

  it("goes back with a short Esc", () => {
    const { handlers, down, up } = setup();
    down(CANCEL);
    vi.advanceTimersByTime(100);
    up(CANCEL);
    vi.advanceTimersByTime(1000);
    expect(handlers.goBack).toHaveBeenCalledTimes(1);
    expect(handlers.exitPlugin).not.toHaveBeenCalled();
  });

  it("leaves the plugin once when Esc is held", () => {
    const { handlers, down, up } = setup();
    down(CANCEL);
    down(CANCEL, KEYBOARD, true);
    vi.advanceTimersByTime(1000);
    up(CANCEL);
    expect(handlers.exitPlugin).toHaveBeenCalledTimes(1);
    expect(handlers.goBack).not.toHaveBeenCalled();
  });

  it("ignores the controller, which has its own handler", () => {
    const { handlers, down, up } = setup();
    down(OPTIONS, GAMEPAD);
    down(CANCEL, GAMEPAD);
    vi.advanceTimersByTime(1000);
    up(CANCEL, GAMEPAD);
    expect(handlers.openContextMenu).not.toHaveBeenCalled();
    expect(handlers.goBack).not.toHaveBeenCalled();
    expect(handlers.exitPlugin).not.toHaveBeenCalled();
  });

  it("does not go back when only the release arrives, as after Esc closes a menu", () => {
    const { handlers, up } = setup();
    up(CANCEL);
    expect(handlers.goBack).not.toHaveBeenCalled();
  });

  it("only leaves the path field while typing", () => {
    const { handlers, down, up } = setup({ typing: true });
    down(OPTIONS);
    down(CANCEL);
    vi.advanceTimersByTime(1000);
    up(CANCEL);
    expect(handlers.leavePathInput).toHaveBeenCalledTimes(1);
    expect(handlers.openContextMenu).not.toHaveBeenCalled();
    expect(handlers.goBack).not.toHaveBeenCalled();
    expect(handlers.exitPlugin).not.toHaveBeenCalled();
  });

  it("does nothing behind a dialog", () => {
    const { handlers, down, up } = setup({ hasDialog: true });
    down(OPTIONS);
    down(CANCEL);
    vi.advanceTimersByTime(1000);
    up(CANCEL);
    expect(handlers.openContextMenu).not.toHaveBeenCalled();
    expect(handlers.goBack).not.toHaveBeenCalled();
    expect(handlers.exitPlugin).not.toHaveBeenCalled();
  });

  it("does not exit after unmounting", () => {
    const { handlers, down, unmount } = setup();
    down(CANCEL);
    unmount();
    vi.advanceTimersByTime(1000);
    expect(handlers.exitPlugin).not.toHaveBeenCalled();
  });
});
