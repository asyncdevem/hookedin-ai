import { lookup } from 'node:dns/promises';
import https from 'node:https';
import { isIP } from 'node:net';
import { fileTypeFromBuffer } from 'file-type';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

function isPublicIPv4(address: string): boolean {
  const parts = address.split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b, c] = parts;
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 2 && c === 0) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224
  );
}

async function fetchPublicHttpsImage(value: string): Promise<Buffer> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid image URL.');
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.hash ||
    (url.port && url.port !== '443') ||
    isIP(url.hostname) === 6
  ) {
    throw new Error('Image URLs must use HTTPS on the standard port and must not contain credentials or fragments.');
  }

  const addresses = isIP(url.hostname) === 4
    ? [{ address: url.hostname, family: 4 }]
    : await lookup(url.hostname, { all: true, verbatim: true });
  const ipv4Addresses = addresses.filter(({ family }) => family === 4);
  if (!ipv4Addresses.length || ipv4Addresses.some(({ address }) => !isPublicIPv4(address))) {
    throw new Error('Image URL must resolve only to public IPv4 addresses.');
  }
  const address = ipv4Addresses[0].address;

  return new Promise<Buffer>((resolve, reject) => {
    const request = https.request({
      hostname: address,
      port: 443,
      path: `${url.pathname}${url.search}`,
      method: 'GET',
      headers: { Host: url.host, Accept: 'image/jpeg,image/png,image/gif,image/webp' },
      ...(isIP(url.hostname) === 0 ? { servername: url.hostname } : {}),
    }, (response) => {
      response.on('error', reject);
      const contentType = response.headers['content-type']?.split(';')[0].trim().toLowerCase();
      const contentLength = Number(response.headers['content-length'] || 0);
      if (response.statusCode !== 200 || contentLength > MAX_IMAGE_BYTES || (contentType && !ALLOWED_IMAGE_TYPES.has(contentType))) {
        request.destroy(new Error('Image URL returned an unsupported response.'));
        reject(new Error('Image URL must return a supported image of 5 MB or less.'));
        return;
      }

      const chunks: Buffer[] = [];
      let size = 0;
      response.on('data', (chunk: Buffer | Uint8Array) => {
        const buffer = Buffer.from(chunk);
        size += buffer.byteLength;
        if (size > MAX_IMAGE_BYTES) {
          request.destroy(new Error('Image too large.'));
          reject(new Error('Image must be 5 MB or smaller.'));
          return;
        }
        chunks.push(buffer);
      });
      response.on('end', () => resolve(Buffer.concat(chunks)));
    });
    request.setTimeout(10_000, () => request.destroy(new Error('Image request timed out.')));
    request.on('error', reject);
    request.end();
  });
}

export async function validateBlogImage(bytes: Uint8Array): Promise<string> {
  if (!bytes.byteLength || bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Image must be between 1 byte and 5 MB.');
  }
  const detected = await fileTypeFromBuffer(bytes);
  if (!detected || !ALLOWED_IMAGE_TYPES.has(detected.mime)) {
    throw new Error('Image must be a valid JPEG, PNG, GIF, or WebP file.');
  }
  return detected.mime;
}

export async function readBlogCoverImage(input: { data?: string; url?: string }): Promise<{
  bytes: Uint8Array<ArrayBuffer>;
  imageType: string;
}> {
  let bytes: Buffer;
  let declaredType: string | undefined;

  if (input.data) {
    const match = /^data:(image\/(?:jpeg|png|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/i.exec(input.data);
    const encoded = match ? match[2] : input.data;
    declaredType = match?.[1].toLowerCase();
    if (encoded.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4) throw new Error('Image must be 5 MB or smaller.');
    bytes = Buffer.from(encoded, 'base64');
    if (!bytes.length || bytes.byteLength > MAX_IMAGE_BYTES || bytes.toString('base64').replace(/=+$/, '') !== encoded.replace(/=+$/, '')) {
      throw new Error('Image data must be valid base64 and no larger than 5 MB.');
    }
  } else if (input.url) {
    bytes = await fetchPublicHttpsImage(input.url);
  } else {
    throw new Error('An image URL or base64 image is required.');
  }

  const imageType = await validateBlogImage(bytes);
  if (declaredType && imageType !== declaredType) {
    throw new Error('Image must be a valid JPEG, PNG, GIF, or WebP file.');
  }
  return { bytes: new Uint8Array(bytes), imageType };
}
