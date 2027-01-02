import type { ApiErrorBody, ApiResult, AuditResultsResponse, DiscountSkuInput, FeeRuleItem, HealthResponse, MappingMetadata, ShopProfileResponse, UploadSummary } from "@/types/api";

async function requestJson<T>(url: string, init?: RequestInit, fallbackError = "Permintaan gagal."): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, { credentials: "include", ...init });
    const body = (await res.json().catch(() => ({}))) as T & ApiErrorBody;
    if (!res.ok) {
      return { ok: false, status: res.status, errorMessage: body.error?.message ?? fallbackError };
    }
    return { ok: true, status: res.status, data: body };
  } catch {
    return { ok: false, status: 0, errorMessage: "Gagal terhubung ke server." };
  }
}

function jsonInit(method: string, payload?: unknown): RequestInit {
  if (payload === undefined) return { method };
  return { method, headers: { "content-type": "application/json" }, body: JSON.stringify(payload) };
}

export function fetchHealth(): Promise<ApiResult<HealthResponse>> {
  return requestJson<HealthResponse>("/api/v1/health", { method: "GET" }, "Gagal memeriksa status server.");
}

export function fetchCurrentSession(): Promise<ApiResult<{ user?: { id: string } }>> {
  return requestJson<{ user?: { id: string } }>("/api/v1/auth/me", { method: "GET" });
}

export function loginUser(email: string, password: string): Promise<ApiResult<{ message?: string }>> {
  return requestJson("/api/v1/auth/login", jsonInit("POST", { email, password }), "Gagal masuk. Periksa kembali data Anda.");
}

export function registerUser(name: string, email: string, password: string): Promise<ApiResult<{ message?: string }>> {
  return requestJson("/api/v1/auth/register", jsonInit("POST", { name, email, password }), "Pendaftaran gagal.");
}

export function logoutUser(): Promise<ApiResult<{ message?: string }>> {
  return requestJson("/api/v1/auth/logout", { method: "POST" }, "Gagal keluar.");
}

export function verifyEmailToken(token: string): Promise<ApiResult<{ message?: string }>> {
  return requestJson("/api/v1/auth/verify-email", jsonInit("POST", { token }), "Token verifikasi tidak valid atau kedaluwarsa.");
}

export function resendVerificationEmail(email: string): Promise<ApiResult<{ message?: string }>> {
  return requestJson("/api/v1/auth/resend-verification", jsonInit("POST", { email }), "Gagal mengirim ulang.");
}

export function requestPasswordReset(email: string): Promise<ApiResult<{ message?: string }>> {
  return requestJson("/api/v1/auth/reset", jsonInit("POST", { email }), "Permintaan gagal.");
}

export function confirmPasswordReset(token: string, newPassword: string): Promise<ApiResult<{ message?: string }>> {
  return requestJson("/api/v1/auth/reset/confirm", jsonInit("POST", { token, newPassword }), "Gagal memperbarui kata sandi.");
}

export function deleteAccount(password: string): Promise<ApiResult<{ message?: string }>> {
  return requestJson("/api/v1/account", jsonInit("DELETE", { password }), "Gagal menghapus akun.");
}

export function fetchShopProfile(): Promise<ApiResult<ShopProfileResponse>> {
  return requestJson<ShopProfileResponse>("/api/v1/shops", { method: "GET" }, "Gagal memuat profil toko.");
}

export function saveShopProfile(
  shopId: string | null,
  payload: { platform: string; category: string; discountSkus: readonly DiscountSkuInput[] },
): Promise<ApiResult<{ shop?: { id: string } }>> {
  const url = shopId ? `/api/v1/shops/${shopId}` : "/api/v1/shops";
  return requestJson(url, jsonInit(shopId ? "PATCH" : "POST", payload), "Gagal menyimpan profil toko.");
}

export function fetchShopUploads(shopId: string): Promise<ApiResult<{ uploads: readonly UploadSummary[] }>> {
  return requestJson(`/api/v1/shops/${shopId}/uploads`, { method: "GET" }, "Gagal memuat riwayat unggahan.");
}

export function uploadReportFile(shopId: string, file: File): Promise<ApiResult<{ uploadId?: string }>> {
  const formData = new FormData();
  formData.append("file", file);
  return requestJson(`/api/v1/shops/${shopId}/uploads`, { method: "POST", body: formData }, "Unggahan gagal.");
}

export function fetchUploadMapping(uploadId: string): Promise<ApiResult<MappingMetadata>> {
  return requestJson(`/api/v1/uploads/${uploadId}/mapping`, { method: "GET" }, "Gagal memuat informasi pemetaan kolom.");
}

export function saveUploadMapping(
  uploadId: string,
  payload: { format: string; saveForReuse: boolean; mapping: Record<string, string> },
): Promise<ApiResult<{ status?: string }>> {
  return requestJson(`/api/v1/uploads/${uploadId}/mapping`, jsonInit("PUT", payload), "Gagal menyimpan pemetaan kolom.");
}

export function triggerReAudit(uploadId: string): Promise<ApiResult<{ auditId?: string }>> {
  return requestJson(`/api/v1/uploads/${uploadId}/audits`, { method: "POST" }, "Gagal memulai audit ulang.");
}

export function deleteUpload(uploadId: string): Promise<ApiResult<{ deleted?: boolean }>> {
  return requestJson(`/api/v1/uploads/${uploadId}`, { method: "DELETE" }, "Gagal menghapus unggahan.");
}

export function fetchAuditResults(auditId: string, params: { page: number; limit: number; status?: string }): Promise<ApiResult<AuditResultsResponse>> {
  const qs = new URLSearchParams({ page: String(params.page), limit: String(params.limit) });
  if (params.status) qs.set("status", params.status);
  return requestJson<AuditResultsResponse>(`/api/v1/audits/${auditId}/results?${qs.toString()}`, { method: "GET" }, "Gagal memuat hasil audit.");
}

export async function exportAuditReport(auditId: string, format: "csv" | "pdf", resultIds?: readonly string[]): Promise<ApiResult<Blob>> {
  try {
    const payload = resultIds && resultIds.length > 0 ? { format, resultIds } : { format };
    const res = await fetch(`/api/v1/audits/${auditId}/exports`, { ...jsonInit("POST", payload), credentials: "include" });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as ApiErrorBody;
      return { ok: false, status: res.status, errorMessage: body.error?.message ?? `Unduh ${format.toUpperCase()} gagal.` };
    }
    return { ok: true, status: res.status, data: await res.blob() };
  } catch {
    return { ok: false, status: 0, errorMessage: "Gagal mengunduh file ekspor." };
  }
}

export function fetchAdminFeeRules(): Promise<ApiResult<{ rules?: readonly FeeRuleItem[] }>> {
  return requestJson("/api/v1/admin/fee-rules", { method: "GET" }, "Akses ditolak atau gagal memuat aturan.");
}
