export { createDb, type Database, type DatabaseClient } from "./client.js";
export { loadRootEnvIfPresent, resolveSharedTempDir } from "./scripts/env-loader.js";
export { runLocalMigrations } from "./scripts/migrate.js";
export { promoteUserToAdmin } from "./scripts/promote-admin.js";
export { seedIllustrativeRules, type SeedIllustrativeResult } from "./scripts/seed-illustrative-rules.js";
export * from "./schema/index.js";
