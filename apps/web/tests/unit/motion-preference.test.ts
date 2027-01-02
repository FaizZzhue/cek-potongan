import { describe, expect, it } from "vitest";
import { MOTION_STORAGE_KEY, readStoredMotionPaused, writeStoredMotionPaused } from "../../src/components/motion-preference.js";

describe("motion pause preference persistence", () => {
  it("defaults to false and persists paused state across reads", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    };

    expect(readStoredMotionPaused(storage)).toBe(false);
    writeStoredMotionPaused(storage, true);
    expect(store.get(MOTION_STORAGE_KEY)).toBe("true");
    expect(readStoredMotionPaused(storage)).toBe(true);

    writeStoredMotionPaused(storage, false);
    expect(readStoredMotionPaused(storage)).toBe(false);
  });
});
