import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';

// Get encryption key - must be exactly 32 bytes for AES-256
function getEncryptionKey(): Buffer {
  const keyString = process.env.ENCRYPTION_KEY;
  
  if (!keyString) {
    throw new Error('ENCRYPTION_KEY environment variable is not set');
  }
  
  // Try to decode as base64
  try {
    const decoded = Buffer.from(keyString, 'base64');
    if (decoded.length === 32) {
      return decoded;
    }
    // If not exactly 32 bytes, pad or truncate
    const key = Buffer.alloc(32);
    decoded.copy(key, 0, 0, Math.min(decoded.length, 32));
    return key;
  } catch (error) {
    // If base64 decode fails, use UTF-8 and pad/truncate to 32 bytes
    const key = Buffer.alloc(32);
    const utf8Buffer = Buffer.from(keyString, 'utf-8');
    utf8Buffer.copy(key, 0, 0, Math.min(utf8Buffer.length, 32));
    return key;
  }
}

const KEY = getEncryptionKey();

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

export function decrypt(encryptedData: string): string {
  const parts = encryptedData.split(':');
  const iv = Buffer.from(parts[0], 'hex');
  const authTag = Buffer.from(parts[1], 'hex');
  const encrypted = parts[2];
  
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  decipher.setAuthTag(authTag);
  
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
}

