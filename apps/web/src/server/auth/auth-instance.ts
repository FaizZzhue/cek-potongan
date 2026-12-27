import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { accounts, sessions, users, verifications, type Database } from "@cek-potongan/db";
import type { EmailSender } from "../email/sender.js";

export interface CreateAppAuthOptions {
  readonly db: Database;
  readonly emailSender: EmailSender;
  readonly baseURL: string;
  readonly secret: string;
  readonly isProduction: boolean;
}

export function createAppAuth(options: CreateAppAuthOptions) {
  return betterAuth({
    appName: "CekPotongan",
    baseURL: options.baseURL,
    secret: options.secret,
    trustedOrigins: [new URL(options.baseURL).origin],
    database: drizzleAdapter(options.db, {
      provider: "pg",
      usePlural: true,
      schema: { users, sessions, accounts, verifications },
    }),
    advanced: {
      database: { generateId: "uuid" },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: options.isProduction,
        path: "/",
      },
    },
    verification: {
      storeIdentifier: "hashed",
    },
    user: {
      additionalFields: {
        role: { type: "string", defaultValue: "seller", input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, token }) {
        const resetUrl = `${options.baseURL}/reset-password?token=${encodeURIComponent(token)}`;
        await options.emailSender.send({
          to: user.email,
          subject: "Atur Ulang Kata Sandi CekPotongan",
          url: resetUrl,
          purpose: "reset_password",
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      async sendVerificationEmail({ user, token }) {
        const verifyUrl = `${options.baseURL}/verify-email?token=${encodeURIComponent(token)}`;
        await options.emailSender.send({
          to: user.email,
          subject: "Verifikasi Email CekPotongan",
          url: verifyUrl,
          purpose: "verify_email",
        });
      },
    },
  });
}

export type AppAuth = ReturnType<typeof createAppAuth>;
