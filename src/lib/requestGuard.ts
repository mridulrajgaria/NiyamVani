/**
 * Defensive request-body and file-signature verification helpers.
 */

export type JsonReadResult =
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; error: string };

/**
 * Reads a JSON request body with a hard streaming byte limit so chunked or
 * spoofed Content-Length requests cannot exhaust server memory, and converts
 * malformed JSON into HTTP 400 instead of HTTP 500.
 */
export async function readJsonWithLimit(
  req: Request,
  maxBytes: number
): Promise<JsonReadResult> {
  const declared = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, status: 413, error: "Request payload too large (max 8 MB)." };
  }

  if (!req.body) {
    return { ok: false, status: 400, error: "Request body is empty." };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413, error: "Request payload too large (max 8 MB)." };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: "Unable to read request body." };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text = "";
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(merged);
  } catch {
    return { ok: false, status: 400, error: "Request body must be valid UTF-8." };
  }

  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, error: "Malformed JSON payload." };
  }
}

/**
 * Verifies decoded leading magic bytes match the declared upload MIME type.
 * Returns null when valid, or a user-facing error message when mismatched.
 */
export function verifyFileMagicBytes(
  base64Data: string,
  cleanMime: string
): string | null {
  if (!base64Data) return null; // text-only payloads handled separately
  // Decode only the first 16 bytes (24 base64 chars)
  const prefix = base64Data.slice(0, 24).replace(/\s+/g, "");
  let bytes: Buffer;
  try {
    bytes = Buffer.from(prefix, "base64");
  } catch {
    return "Invalid base64 file encoding.";
  }
  if (bytes.length < 4) return null;

  if (cleanMime === "application/pdf") {
    const sig = bytes.subarray(0, 5).toString("ascii");
    return sig.startsWith("%PDF-")
      ? null
      : "File contents do not match a valid PDF document.";
  }

  if (cleanMime === "image/png") {
    const ok =
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47;
    return ok ? null : "File contents do not match a valid PNG image.";
  }

  if (cleanMime === "image/jpeg" || cleanMime === "image/jpg") {
    const ok = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    return ok ? null : "File contents do not match a valid JPEG image.";
  }

  if (cleanMime === "image/webp") {
    const riff = bytes.subarray(0, 4).toString("ascii") === "RIFF";
    const webp = bytes.length >= 12 && bytes.subarray(8, 12).toString("ascii") === "WEBP";
    return riff && webp ? null : "File contents do not match a valid WebP image.";
  }

  if (cleanMime === "text/plain" || cleanMime === "text/csv") {
    // Reject obvious binary executables disguised as .txt/.csv
    const isExe = bytes[0] === 0x4d && bytes[1] === 0x5a; // MZ
    const isElf =
      bytes[0] === 0x7f &&
      bytes[1] === 0x45 &&
      bytes[2] === 0x4c &&
      bytes[3] === 0x46;
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // PK
    if (isExe || isElf || isZip) {
      return "Binary or executable contents are not allowed as text/CSV uploads.";
    }
  }

  return null;
}

export function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

