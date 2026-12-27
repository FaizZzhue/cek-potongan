import { MAX_FILE_SIZE_BYTES } from "@cek-potongan/worker";

const MULTIPART_OVERHEAD_BYTES = 256 * 1024;
export const MAX_UPLOAD_BODY_BYTES = MAX_FILE_SIZE_BYTES + MULTIPART_OVERHEAD_BYTES;

export type BoundedUploadResult =
  | { readonly ok: true; readonly fileName: string; readonly buffer: Uint8Array }
  | { readonly ok: false; readonly status: number; readonly code: string; readonly message: string };

export async function readBoundedUploadedFile(request: Request, maxBodyBytes = MAX_UPLOAD_BODY_BYTES): Promise<BoundedUploadResult> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return { ok: false, status: 400, code: "VALIDATION_ERROR", message: "Gunakan multipart/form-data untuk mengunggah file." };
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBodyBytes) {
      return { ok: false, status: 413, code: "FILE_TOO_LARGE", message: "Ukuran file melebihi batas maksimal 10 MB." };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, code: "INVALID_FILE", message: "Isi unggahan kosong." };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBodyBytes) {
        await reader.cancel("Upload exceeded 10 MB limit");
        return { ok: false, status: 413, code: "FILE_TOO_LARGE", message: "Ukuran file melebihi batas maksimal 10 MB." };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = Buffer.concat(chunks, totalBytes);
  const boundedReq = new Request("http://internal/upload", { method: "POST", headers: { "content-type": contentType }, body: merged });
  let form: FormData;
  try {
    form = await boundedReq.formData();
  } catch {
    return { ok: false, status: 400, code: "INVALID_FILE", message: "Format multipart/form-data tidak valid." };
  }

  const fileEntry = form.get("file");
  if (!fileEntry || typeof fileEntry === "string") {
    return { ok: false, status: 400, code: "INVALID_FILE", message: 'Field "file" wajib disertakan.' };
  }

  const fileBytes = new Uint8Array(await fileEntry.arrayBuffer());
  if (fileBytes.byteLength > MAX_FILE_SIZE_BYTES) {
    return { ok: false, status: 413, code: "FILE_TOO_LARGE", message: "Ukuran file melebihi batas maksimal 10 MB." };
  }

  return { ok: true, fileName: fileEntry.name || "upload", buffer: fileBytes };
}
