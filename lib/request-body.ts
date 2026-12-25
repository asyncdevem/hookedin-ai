import { NextRequest } from 'next/server';

export class RequestBodyTooLargeError extends Error {
  constructor() {
    super('Request body too large.');
    this.name = 'RequestBodyTooLargeError';
  }
}

export async function readLimitedBytes(req: NextRequest, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  const declaredLength = Number(req.headers.get('content-length') || 0);
  if (declaredLength > maxBytes) throw new RequestBodyTooLargeError();

  const reader = req.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new RequestBodyTooLargeError();
    }
    chunks.push(value);
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function readLimitedBody(req: NextRequest, maxBytes: number): Promise<string> {
  return new TextDecoder().decode(await readLimitedBytes(req, maxBytes));
}

export async function readLimitedFormData(req: NextRequest, maxBytes: number): Promise<FormData> {
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'multipart/form-data') {
    throw new Error('Expected multipart form data.');
  }
  const body = await readLimitedBytes(req, maxBytes);
  const headers = new Headers(req.headers);
  headers.delete('content-length');
  headers.delete('transfer-encoding');
  const parseRequest = new Request(req.url, { method: req.method, headers, body });
  return parseRequest.formData();
}

export function parseJsonObjectBody(body: string): Record<string, unknown> {
  const value: unknown = JSON.parse(body);
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new SyntaxError('Expected a JSON object.');
  }
  return value as Record<string, unknown>;
}

export function parseUniqueFormBody(body: string): Record<string, string> {
  const params = new URLSearchParams(body);
  const result: Record<string, string> = {};
  for (const [key, value] of params) {
    if (Object.prototype.hasOwnProperty.call(result, key)) throw new Error('Duplicate form parameter.');
    result[key] = value;
  }
  return result;
}
