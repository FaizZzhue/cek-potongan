import { and, eq } from "drizzle-orm";
import { shops, type Database } from "@cek-potongan/db";
import type { AppAuth } from "./auth-instance.js";

export interface AuthenticatedSession {
  readonly userId: string;
  readonly email: string;
  readonly name: string;
  readonly role: "seller" | "admin";
  readonly emailVerified: boolean;
}

export async function getAuthenticatedSession(auth: AppAuth, headers: Headers): Promise<AuthenticatedSession | null> {
  const result = await auth.api.getSession({ headers });
  if (!result?.user || !result.user.emailVerified) return null;

  const rawRole = (result.user as { role?: string }).role;
  const role: "seller" | "admin" = rawRole === "admin" ? "admin" : "seller";
  return {
    userId: result.user.id,
    email: result.user.email,
    name: result.user.name,
    role,
    emailVerified: result.user.emailVerified,
  };
}

export async function findOwnedShop(db: Database, userId: string, shopId: string) {
  const [shop] = await db.select().from(shops).where(and(eq(shops.id, shopId), eq(shops.userId, userId)));
  return shop ?? null;
}
