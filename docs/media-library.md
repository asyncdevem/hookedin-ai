# Media Library System

## Overview

HookedIn includes a comprehensive media library system for storing and managing images, videos, and documents that can be attached to LinkedIn posts. The system supports file uploads to AWS S3, metadata management, and integration with the post creation workflow.

---

## Features

### Core Features
- ✅ **Multiple File Types** - Images (jpg, png, gif), videos (mp4, mov), documents (pdf)
- ✅ **AWS S3 Storage** - Secure cloud storage with CDN delivery
- ✅ **Metadata Management** - Filename, type, size, dimensions, alt text, tags
- ✅ **Thumbnail Generation** - Preview images for quick selection
- ✅ **Tagging System** - Organize media with searchable tags
- ✅ **Search & Filter** - Find media by type, tags, or date
- ✅ **Post Integration** - Attach media to LinkedIn posts
- ✅ **User Isolation** - Each user's media library is private

---

## Database Schema

### `media_library` Table

```prisma
model media_library {
  id            String   @id
  user_id       String
  file_name     String
  file_type     String   // 'image', 'video', 'document'
  file_size     Int      // Bytes
  file_url      String   // S3 URL
  mime_type     String   // 'image/jpeg', 'video/mp4', etc.
  width         Int?     // For images/videos
  height        Int?     // For images/videos
  thumbnail_url String?  // S3 URL for thumbnail
  description   String?
  alt_text      String?  // Accessibility text for images
  tags          String[] // Array of tags
  created_at    DateTime @default(now())
  updated_at    DateTime @updatedAt
  users         users    @relation(fields: [user_id], references: [id], onDelete: Cascade)

  @@index([user_id, created_at(sort: Desc)])
  @@index([user_id])
  @@index([user_id, file_type])
  @@index([tags], type: Gin) // Full-text search on tags
}
```

---

## AWS S3 Configuration

### Bucket Structure
```
hookedin-media/
├── user-{user-id}/
│   ├── images/
│   │   ├── original/
│   │   │   └── {filename}-{timestamp}.jpg
│   │   └── thumbnails/
│   │       └── {filename}-{timestamp}-thumb.jpg
│   ├── videos/
│   │   └── {filename}-{timestamp}.mp4
│   └── documents/
│       └── {filename}-{timestamp}.pdf
```

### Environment Variables
```bash
# AWS Credentials
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_S3_BUCKET=hookedin-media

# Optional: CloudFront CDN
AWS_CLOUDFRONT_URL=https://d1234567890.cloudfront.net
```

### S3 Permissions (IAM Policy)
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::hookedin-media/*",
        "arn:aws:s3:::hookedin-media"
      ]
    }
  ]
}
```

---

## API Endpoints

### `GET /api/media/library`
**Description:** Get user's media library

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Query Params:**
- `type` (optional): Filter by type ('image', 'video', 'document')
- `tags` (optional): Filter by tags (comma-separated)
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)

**Response:**
```json
{
  "media": [
    {
      "id": "media-id",
      "file_name": "linkedin-post-image.jpg",
      "file_type": "image",
      "file_size": 245678,
      "file_url": "https://hookedin-media.s3.amazonaws.com/user-123/images/original/...",
      "mime_type": "image/jpeg",
      "width": 1920,
      "height": 1080,
      "thumbnail_url": "https://hookedin-media.s3.amazonaws.com/user-123/images/thumbnails/...",
      "description": "Product launch graphic",
      "alt_text": "New product announcement",
      "tags": ["marketing", "product"],
      "created_at": "2025-01-01T00:00:00.000Z"
    }
  ],
  "pagination": {
    "total": 45,
    "page": 1,
    "limit": 20,
    "pages": 3
  }
}
```

---

### `POST /api/media/upload`
**Description:** Upload new media file

**Headers:**
```
Authorization: Bearer <jwt-token>
Content-Type: multipart/form-data
```

**Request Body (FormData):**
```javascript
{
  file: File,                    // Required
  description: string,           // Optional
  alt_text: string,             // Optional
  tags: string[]                // Optional
}
```

**Response:**
```json
{
  "message": "File uploaded successfully",
  "media": {
    "id": "new-media-id",
    "file_url": "https://...",
    "thumbnail_url": "https://..."
  }
}
```

**Validation:**
- **File size:** Max 10MB for images, 100MB for videos, 5MB for documents
- **File types:** jpg, png, gif, mp4, mov, avi, pdf
- **MIME type:** Verified server-side

**Error Codes:**
- `400` - Invalid file type or size exceeded
- `401` - Unauthorized
- `413` - Payload too large
- `500` - Upload failed

---

### `PATCH /api/media/library/[id]`
**Description:** Update media metadata

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Request Body:**
```json
{
  "description": "Updated description",
  "alt_text": "Updated alt text",
  "tags": ["new", "tags"]
}
```

**Response:**
```json
{
  "message": "Media updated successfully"
}
```

---

### `DELETE /api/media/library/[id]`
**Description:** Delete media file

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Response:**
```json
{
  "message": "Media deleted successfully"
}
```

**Actions:**
1. Delete file from S3
2. Delete thumbnail from S3 (if exists)
3. Delete database record

---

## Frontend Components

### `/media` - Media Library Page

**Features:**
- Grid view with thumbnails
- File type filters (All, Images, Videos, Documents)
- Search by tags
- Upload button
- Select media for posts
- Metadata editor
- Delete confirmation

**UI Layout:**
```
┌─────────────────────────────────────┐
│  Media Library                      │
│  [Upload] [All▼] [Search...]       │
└─────────────────────────────────────┘
┌─────────────────────────────────────┐
│  ┌───┐ ┌───┐ ┌───┐ ┌───┐          │
│  │img│ │img│ │vid│ │pdf│          │
│  └───┘ └───┘ └───┘ └───┘          │
│  ┌───┐ ┌───┐ ┌───┐                │
│  │img│ │img│ │vid│                │
│  └───┘ └───┘ └───┘                │
└─────────────────────────────────────┘
```

---

### `MediaUpload` Component

```typescript
<MediaUpload
  onUploadComplete={(media) => {
    // Handle successful upload
    console.log('Uploaded:', media);
  }}
  accept="image/*,video/*,.pdf"
  maxSize={10485760} // 10MB
/>
```

**Features:**
- Drag & drop support
- File type validation
- Size validation
- Progress indicator
- Preview before upload
- Metadata input (description, alt text, tags)

---

### `MediaPicker` Component

```typescript
<MediaPicker
  onSelect={(media) => {
    // Handle media selection for post
    setSelectedMedia(media);
  }}
  fileType="image" // Optional filter
/>
```

**Used In:**
- Post creation (`/generate`)
- Post scheduling (`/schedule`)
- Draft editing

---

## File Upload Process

### Client-Side Flow
1. User selects file (drag & drop or file picker)
2. Client validates file type and size
3. Preview generated (for images)
4. User adds metadata (description, alt text, tags)
5. File sent via FormData to `/api/media/upload`
6. Progress indicator shows upload status
7. Success: Media appears in library
8. Error: User notified with specific error message

### Server-Side Flow
1. Authenticate user via JWT
2. Validate file type and size
3. Generate unique filename: `{original}-{timestamp}.{ext}`
4. Upload to S3 using AWS SDK
5. Generate thumbnail (for images):
   - Resize to 300x300
   - Upload thumbnail to S3
6. Extract metadata:
   - Image: Width, height using `sharp`
   - Video: Duration, dimensions using `ffmpeg` (future)
7. Create database record
8. Return media object with URLs

---

## Thumbnail Generation

### For Images
```typescript
import sharp from 'sharp';

const thumbnail = await sharp(buffer)
  .resize(300, 300, { fit: 'cover' })
  .jpeg({ quality: 80 })
  .toBuffer();

await s3.upload({
  Bucket: AWS_S3_BUCKET,
  Key: `${userId}/images/thumbnails/${filename}`,
  Body: thumbnail,
  ContentType: 'image/jpeg'
});
```

### For Videos
- Extract first frame using `ffmpeg`
- Resize to 300x300
- Upload as thumbnail (future enhancement)

### For Documents
- Use generic PDF icon
- No thumbnail generation

---

## LinkedIn Integration

### Attaching Media to Posts

When creating or scheduling a post:

```typescript
// User selects media from library
const selectedMedia = await fetch('/api/media/library/media-id');

// Post creation includes media reference
const post = await fetch('/api/linkedin/post', {
  method: 'POST',
  body: JSON.stringify({
    content: 'Post text...',
    media: {
      url: selectedMedia.file_url,
      type: selectedMedia.file_type,
      title: selectedMedia.description,
      description: selectedMedia.alt_text
    }
  })
});
```

**LinkedIn API Integration:**
- Images: Uploaded as native images
- Videos: Uploaded as native videos (future)
- Documents: Shared as document links (future)
- Articles: Shared as article previews (future)

---

## Tagging System

### Tag Structure
- Tags are case-insensitive
- Multiple tags per media item
- Searchable using PostgreSQL GIN index
- Auto-suggestions based on user's existing tags

### Common Tag Examples
- Content type: `product`, `announcement`, `tutorial`
- Topics: `marketing`, `sales`, `tech`, `leadership`
- Campaigns: `q1-2025`, `launch-campaign`
- Status: `approved`, `draft`, `archived`

### Tag Search Query
```sql
SELECT * FROM media_library
WHERE user_id = 'user-123'
  AND tags @> ARRAY['marketing', 'product']
ORDER BY created_at DESC;
```

---

## Storage Costs & Optimization

### S3 Storage Costs (Estimated)
- Standard Storage: $0.023 per GB/month
- 1000 images (~5MB each): ~$0.12/month
- 100 videos (~50MB each): ~$1.15/month

### Optimization Strategies
1. **Image Compression:**
   - Compress uploads before storing
   - Use WebP format (future)
   - Progressive JPEGs

2. **Lifecycle Policies:**
   - Move old files to S3 Glacier after 1 year
   - Delete thumbnails for deleted media

3. **CDN Caching:**
   - Use CloudFront for faster delivery
   - Cache headers: `max-age=31536000` (1 year)

4. **Cleanup:**
   - Monthly job to remove orphaned files
   - Identify unused media (never attached to posts)

---

## Security

### Access Control
- User can only access their own media
- URLs are public but unguessable (long random paths)
- Signed URLs for temporary access (future)

### File Validation
- MIME type verification (not just extension)
- Magic number checking for file type
- Virus scanning (future with ClamAV)

### S3 Bucket Policy
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": "arn:aws:s3:::hookedin-media/*",
      "Condition": {
        "Bool": {
          "aws:SecureTransport": "false"
        }
      }
    }
  ]
}
```

---

## Common Issues & Solutions

### Issue: Upload fails with 413 error
**Solution:**
- File exceeds max size limit
- Check file size before upload
- Compress large images/videos

### Issue: Thumbnail not generating
**Solution:**
- Verify `sharp` library installed
- Check file is valid image format
- Ensure sufficient server memory

### Issue: S3 access denied
**Solution:**
- Verify AWS credentials in environment
- Check IAM policy includes required permissions
- Ensure bucket name is correct

### Issue: Slow upload speeds
**Solution:**
- Use CloudFront for uploads (future)
- Compress files before upload
- Show progress indicator to user

---

## Future Enhancements

- [ ] **Video Transcoding** - Convert videos to optimal formats
- [ ] **Image Editing** - Crop, rotate, filters in-app
- [ ] **Bulk Upload** - Upload multiple files at once
- [ ] **Folders** - Organize media into folders
- [ ] **Sharing** - Share media between team members (team plans)
- [ ] **External URLs** - Import from URL instead of upload
- [ ] **AI Image Generation** - Generate images with DALL-E/Midjourney
- [ ] **GIF Support** - Better GIF handling and optimization
- [ ] **Video Thumbnails** - Auto-generate from first frame
- [ ] **Usage Tracking** - Track which posts use which media
- [ ] **Duplicate Detection** - Prevent uploading same file twice
- [ ] **OCR** - Extract text from images for search

---

**Last Updated:** January 2025  
**Status:** ✅ Production  
**Version:** 1.0
