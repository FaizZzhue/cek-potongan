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

function buildEmailText(message: AuthEmailMessage): string {
  const action = message.purpose === "verify_email" ? "verifikasi email" : "reset kata sandi";
  return `Halo,\n\nSilakan buka tautan berikut untuk ${action} akun CekPotongan Anda:\n${message.url}\n\nAbaikan email ini jika Anda tidak merasa memintanya.`;
}

function buildEmailHtml(message: AuthEmailMessage): string {
  const action = message.purpose === "verify_email" ? "Verifikasi Email" : "Reset Kata Sandi";
  const escapedUrl = message.url.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
  return `<p>Halo,</p><p>Silakan klik tautan berikut untuk ${action.toLowerCase()} akun CekPotongan Anda:</p><p><a href="${escapedUrl}">${action}</a></p><p>Abaikan email ini jika Anda tidak merasa memintanya.</p>`;
}

export function createEmailSender(env: EnvRecord = process.env, fetchImpl: typeof fetch = fetch): EmailSender {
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

  const resendApiKey = env["RESEND_API_KEY"]?.trim();
  if (resendApiKey) {
    const from = env["EMAIL_FROM"]?.trim();
    if (!from) {
      throw new Error("EMAIL_FROM wajib dikonfigurasi saat memakai RESEND_API_KEY di produksi.");
    }
    const baseUrl = (env["RESEND_API_BASE_URL"]?.trim() || "https://api.resend.com").replace(/\/+$/, "");
    return {
      async send(message) {
        const res = await fetchImpl(`${baseUrl}/emails`, {
          method: "POST",
          headers: {
            authorization: `Bearer ${resendApiKey}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: [message.to],
            subject: message.subject,
            text: buildEmailText(message),
            html: buildEmailHtml(message),
          }),
        });
        if (!res.ok) {
          throw new Error(`Pengiriman email Resend gagal dengan status HTTP ${res.status}.`);
        }
      },
    };
  }

  if (!env["SMTP_URL"]?.trim()) {
    throw new Error("Pengirim email produksi belum dikonfigurasi (set RESEND_API_KEY dan EMAIL_FROM).");
  }

  return {
    async send() {
      throw new Error("Transport SMTP belum diaktifkan; gunakan RESEND_API_KEY dan EMAIL_FROM.");
    },
  };
}
