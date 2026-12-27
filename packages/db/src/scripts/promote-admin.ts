import { sql } from "drizzle-orm";
import { createDb } from "../client.js";
import { auditLogs, users } from "../schema/index.js";

export async function promoteUserToAdmin(databaseUrl: string, email: string): Promise<{ userId: string; email: string }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) throw new Error("Email wajib diisi.");

  const client = createDb(databaseUrl);
  try {
    return await client.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(users)
        .set({ role: "admin", updatedAt: new Date() })
        .where(sql`lower(${users.email}) = ${normalized}`)
        .returning({ id: users.id, email: users.email });

      if (!updated) throw new Error("Pengguna dengan email tersebut tidak ditemukan.");
      await tx.insert(auditLogs).values({ userId: updated.id, action: "admin_promoted" });
      return { userId: updated.id, email: updated.email };
    });
  } finally {
    await client.close();
  }
}

const isCliEntry = process.argv[1]?.endsWith("promote-admin.ts") || process.argv[1]?.endsWith("promote-admin.js");
if (isCliEntry) {
  const targetEmail = process.argv[2];
  const dbUrl = process.env["DATABASE_URL"];
  if (!dbUrl || !targetEmail) {
    console.error("Usage: DATABASE_URL=... tsx packages/db/src/scripts/promote-admin.ts <email>");
    process.exit(1);
  }
  promoteUserToAdmin(dbUrl, targetEmail)
    .then((res) => console.info(`Promoted user ${res.userId} to admin.`))
    .catch((err: unknown) => {
      console.error(err instanceof Error ? err.message : "Failed to promote admin.");
      process.exit(1);
    });
}
