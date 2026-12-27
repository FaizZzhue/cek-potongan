import { describe, expect, it, vi } from "vitest";
import { createEmailSender } from "../../src/server/email/sender.js";

describe("production email sender (Resend Option A via fetch)", () => {
  it("sends POST /emails to Resend API with Bearer auth and escaped HTML/text", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ id: "em_123" }), { status: 200 }));
    const sender = createEmailSender(
      { NODE_ENV: "production", RESEND_API_KEY: "re_test_key", EMAIL_FROM: "CekPotongan <noreply@cekpotongan.id>" },
      mockFetch,
    );

    await sender.send({
      to: "penjual@toko.id",
      subject: "Verifikasi Email CekPotongan",
      url: "https://cekpotongan.id/verify-email?token=abc&next=/dashboard",
      purpose: "verify_email",
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>)["authorization"]).toBe("Bearer re_test_key");
    const parsed = JSON.parse(String(init?.body)) as { from: string; to: string[]; subject: string; html: string; text: string };
    expect(parsed.from).toBe("CekPotongan <noreply@cekpotongan.id>");
    expect(parsed.to).toEqual(["penjual@toko.id"]);
    expect(parsed.html).toContain("&amp;next=/dashboard");
    expect(parsed.text).toContain("https://cekpotongan.id/verify-email?token=abc&next=/dashboard");
  });

  it("rejects missing EMAIL_FROM and throws without leaking secrets on non-2xx Resend response", async () => {
    expect(() => createEmailSender({ NODE_ENV: "production", RESEND_API_KEY: "re_secret_123" })).toThrow(/EMAIL_FROM/);

    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response("Unauthorized", { status: 401 }));
    const sender = createEmailSender(
      { NODE_ENV: "production", RESEND_API_KEY: "re_secret_123", EMAIL_FROM: "noreply@cekpotongan.id" },
      mockFetch,
    );

    await expect(
      sender.send({ to: "a@b.id", subject: "Reset", url: "https://x/reset-password?token=tok123", purpose: "reset_password" }),
    ).rejects.toThrow("HTTP 401");
  });
});
