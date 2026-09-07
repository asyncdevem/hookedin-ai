# OG Assets - S3 Public Access Fix

## Problem
Generated OG assets were not displaying in the modal. The images were successfully uploaded to S3 (Prisma Object Store), but they were not publicly accessible, resulting in broken image links.

## Root Cause
The S3 `PutObjectCommand` was uploading images without setting the `ACL` (Access Control List), which defaults to private access on Prisma Object Store.

## Solution
Added `ACL: 'public-read'` to the S3 upload command to make images publicly accessible.

### Code Change

**File**: `d:\hookedin\app\api\og-assets\create\route.ts`

```typescript
// Before
await s3Client.send(
  new PutObjectCommand({
    Bucket: process.env.S3_BUCKET!,
    Key: fileName,
    Body: Buffer.from(imageBuffer),
    ContentType: 'image/png',
  })
);

// After
await s3Client.send(
  new PutObjectCommand({
    Bucket: process.env.S3_BUCKET!,
    Key: fileName,
    Body: Buffer.from(imageBuffer),
    ContentType: 'image/png',
    ACL: 'public-read', // Make publicly accessible
  })
);
```

## Result
✅ New OG assets are now publicly accessible via their S3 URLs  
✅ Images display correctly in the OGAssetModal  
✅ LinkedIn can access images when posts are published with media

## Note
Existing assets uploaded before this fix will still have broken images. Users will need to regenerate them to get publicly accessible versions.

## Alternative Solutions Considered

1. **Signed URLs**: Generate temporary signed URLs for each image access
   - ❌ More complex, requires expiration handling
   - ❌ URLs expire, causing broken images

2. **Bucket-level Public Policy**: Make entire bucket public
   - ❌ Security risk for other files
   - ❌ All-or-nothing approach

3. **CDN/Proxy**: Serve images through application proxy
   - ❌ Adds latency
   - ❌ Increases server load

4. **ACL per Object** (CHOSEN): Set public read on upload
   - ✅ Simple and direct
   - ✅ No performance impact
   - ✅ Fine-grained control per object

## Date
September 3, 2026
