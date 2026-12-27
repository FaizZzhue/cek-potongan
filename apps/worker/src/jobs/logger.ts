import type { SafeLogEntry, WorkerLogger } from "./types.js";

export function createConsoleWorkerLogger(): WorkerLogger {
  return {
    log(entry: SafeLogEntry) {
      const line = JSON.stringify({ ts: new Date().toISOString(), ...entry });
      if (entry.level === "error") {
        console.error(line);
      } else {
        console.info(line);
      }
    },
  };
}
