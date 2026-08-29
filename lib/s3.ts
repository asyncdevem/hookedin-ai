import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

// Initialize S3 client for Prisma Object Store
const s3Client = new S3Client({
  endpoint: process.env.S3_ENDPOINT!,
  region: process.env.S3_REGION || 'auto',
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true, // Required for S3-compatible storage
});

const BUCKET_NAME = process.env.S3_BUCKET!;

/**
 * Upload a file to S3-compatible storage (Prisma Object Store)
 * @param file - File buffer or stream
 * @param key - Unique file key/path (e.g., 'posts/uuid-filename.jpg')
 * @param contentType - MIME type (e.g., 'image/jpeg')
 * @returns Public URL of the uploaded file
 */
export async function uploadToS3(
  file: Buffer,
  key: string,
  contentType: string
): Promise<string> {
  try {
    console.log('[S3] Starting upload:', {
      bucket: BUCKET_NAME,
      key,
      contentType,
      fileSize: file.length,
      endpoint: process.env.S3_ENDPOINT,
    });

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: file,
      ContentType: contentType,
      // Make the object publicly readable
      // ACL: 'public-read', // Not supported by all S3-compatible services
    });

    const result = await s3Client.send(command);
    console.log('[S3] Upload command result:', result);

    // Construct public URL
    // Format: https://endpoint/bucket/key
    const publicUrl = `${process.env.S3_ENDPOINT}/${BUCKET_NAME}/${key}`;
    
    console.log('[S3] ✅ Upload successful:', publicUrl);
    return publicUrl;
  } catch (error) {
    console.error('[S3] ❌ Upload error:', error);
    console.error('[S3] Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      name: error instanceof Error ? error.name : undefined,
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw new Error(`Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Delete a file from S3
 * @param key - File key/path to delete
 */
export async function deleteFromS3(key: string): Promise<void> {
  try {
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    await s3Client.send(command);
  } catch (error) {
    console.error('[S3] Delete error:', error);
    throw new Error(`Failed to delete file: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Generate a unique file key with timestamp and random string
 * @param filename - Original filename
 * @returns Unique key for S3 storage
 */
export function generateFileKey(filename: string): string {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 15);
  const extension = filename.split('.').pop();
  return `posts/${timestamp}-${randomString}.${extension}`;
}

