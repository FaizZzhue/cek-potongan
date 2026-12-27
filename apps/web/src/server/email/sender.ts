import type { EnvRecord } from "../config.js";

export interface AuthEmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly url: string;
  readonly purpose: "verify_email" | "reset_password";
}

export interface EmailSender {
  send(message: AuthEmailMessage): Promise<void>;
  readonly outbox?: AuthEmailMessage[];
}

export function createEmailSender(env: EnvRecord = process.env): EmailSender {
  const nodeEnv = env["NODE_ENV"] ?? "development";

  if (nodeEnv === "test") {
    const outbox: AuthEmailMessage[] = [];
    return {
      outbox,
      async send(message) {
        outbox.push(message);
      },
    };
  }

  if (nodeEnv === "development") {
    return {
      async send(message) {
        console.info(`[DEV EMAIL] purpose=${message.purpose} to=${message.to} url=${message.url}`);
      },
    };
  }

  if (!env["SMTP_URL"]?.trim() && !env["RESEND_API_KEY"]?.trim()) {
    throw new Error("Pengirim email produksi belum dikonfigurasi (set SMTP_URL atau RESEND_API_KEY).");
  }

  return {
    async send() {
      throw new Error("Transport email produksi belum disambungkan ke penyedia SMTP/Resend.");
    },
  };
}
