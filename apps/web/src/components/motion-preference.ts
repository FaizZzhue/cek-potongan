export const MOTION_STORAGE_KEY = "cek-potongan-motion-paused";

export function readStoredMotionPaused(storage: Pick<Storage, "getItem"> | null | undefined): boolean {
  try {
    return storage?.getItem(MOTION_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeStoredMotionPaused(storage: Pick<Storage, "setItem"> | null | undefined, paused: boolean): void {
  try {
    storage?.setItem(MOTION_STORAGE_KEY, paused ? "true" : "false");
  } catch {
    // Ignore restricted storage environments.
  }
}
