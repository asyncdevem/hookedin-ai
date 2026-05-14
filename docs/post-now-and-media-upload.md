# Post Now & Media Upload Features

## Overview

HookedIn now supports **Post Now** (immediate posting to LinkedIn) and **Media Upload** (images, videos, documents) features. These features allow users to:

1. Post immediately to LinkedIn without scheduling
2. Attach media (images, videos, documents) to posts
3. Preview posts with media before posting
4. Post to personal profile or organization pages

## Features

### 1. Post Now

Post immediately to LinkedIn without scheduling.

**Benefits**:
- Instant posting for time-sensitive content
- No waiting for scheduler
- Real-time engagement
- Quick sharing of breaking news or updates

**Requirements**:
- Pro subscription or higher
- LinkedIn account connected
- Valid LinkedIn access token

### 2. Media Upload

Attach media to LinkedIn posts.

**Supported Media Types**:

| Type | Formats | Max Size | Use Cases |
|------|---------|----------|-----------|
| **Images** | JPEG, PNG, GIF | 10 MB | Infographics, screenshots, photos |
| **Videos** | MP4, MOV, AVI | 100 MB | Tutorials, demos, presentations |
| **Documents** | PDF, DOC, DOCX | 10 MB | Whitepapers, reports, guides |

**Features**:
- Drag & drop upload
- File type validation
- Size validation
- Preview before posting
- Media metadata (title, description)

### 3. Organization Posting

Post to LinkedIn organization pages you admin.

**Features**:
- Select organization from dropdown
- Post as personal or organization
- Organization indicator in preview
- Scheduled posts support organizations

## Database Schema

### Updated Models

#### ScheduledPost Model

```prisma
model ScheduledPost {
  // ... existing fields
  
  // Media attachments
  hasMedia        Boolean  @default(false)
  mediaType       String?  // image, video, document, article
  mediaUrl        String?  @db.Text
  mediaTitle      String?
  mediaDescription String? @db.Text
  mediaThumbnail  String?  @db.Text // For videos
}
```

#### Post Model

```prisma
model Post {
  // ... existing fields
  
  // Media attachments
  hasMedia          Boolean  @default(false)
  mediaType         String?
  mediaUrl          String?  @db.Text
  mediaTitle        String?
  mediaDescription  String?  @db.Text
  mediaThumbnail    String?  @db.Text
}
```

## API Endpoints

### 1. POST /api/media/upload

Upload media files for LinkedIn posts.

**Request**:
```typescript
// FormData
{
  file: File,           // The media file
  mediaType: string,    // 'image', 'video', or 'document'
}
```

**Response**:
```json
{
  "success": true,
  "media": {
    "type": "image",
    "url": "data:image/jpeg;base64,...",
    "filename": "photo.jpg",
    "size": 1024000,
    "mimeType": "image/jpeg"
  }
}
```

**Validation**:
- File size limits enforced
- File type validation
- Supported formats only

**Example**:
```typescript
const formData = new FormData();
formData.append('file', file);
formData.append('mediaType', 'image');

const response = await fetch('/api/media/upload', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
  },
  body: formData,
});
```

### 2. POST /api/linkedin/post (Updated)

Post immediately to LinkedIn with optional media.

**Request**:
```json
{
  "content": "Post content here",
  "visibility": "PUBLIC",
  "media": {
    "type": "image",
    "url": "https://...",
    "title": "Image title",
    "description": "Image description"
  },
  "postAsPage": false,
  "organizationId": "urn:li:organization:123456"
}
```

**Response**:
```json
{
  "success": true,
  "postId": "urn:li:share:123456789",
  "message": "Successfully posted to LinkedIn"
}
```

**Features**:
- Text-only posts
- Posts with media (article links for now)
- Personal or organization posting
- Visibility control (PUBLIC, CONNECTIONS)

### 3. POST /api/schedule/create (Updated)

Schedule posts with media support.

**Request**:
```json
{
  "postContent": "Scheduled post content",
  "scheduledFor": "2026-05-15T10:00:00Z",
  "postAsPage": false,
  "organizationId": null,
  "organizationName": null,
  "media": {
    "type": "image",
    "url": "data:image/jpeg;base64,...",
    "title": "Image title",
    "description": "Image description",
    "thumbnail": "data:image/jpeg;base64,..."
  }
}
```

**Response**:
```json
{
  "success": true,
  "scheduledPost": {
    "id": "uuid",
    "postContent": "...",
    "scheduledFor": "2026-05-15T10:00:00Z",
    "status": "pending",
    "createdAt": "2026-05-12T12:00:00Z"
  },
  "message": "Post scheduled successfully"
}
```

## Frontend Integration

### Media Upload Component

```typescript
import { useState } from 'react';

function MediaUpload({ onUpload }: { onUpload: (media: any) => void }) {
  const [uploading, setUploading] = useState(false);
  
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploading(true);
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('mediaType', getMediaType(file.type));
    
    try {
      const response = await fetch('/api/media/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: formData,
      });
      
      const data = await response.json();
      
      if (data.success) {
        onUpload(data.media);
      }
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };
  
  return (
    <div>
      <input
        type="file"
        accept="image/*,video/*,.pdf,.doc,.docx"
        onChange={handleFileChange}
        disabled={uploading}
      />
      {uploading && <p>Uploading...</p>}
    </div>
  );
}
```

### Post Now Button

```typescript
async function postNow(content: string, media?: any) {
  const response = await fetch('/api/linkedin/post', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({
      content,
      visibility: 'PUBLIC',
      media,
      postAsPage: false,
    }),
  });
  
  const data = await response.json();
  
  if (data.success) {
    alert('Posted successfully!');
  }
}
```

### Media Preview

```typescript
function MediaPreview({ media }: { media: any }) {
  if (!media) return null;
  
  return (
    <div className="media-preview">
      {media.type === 'image' && (
        <img src={media.url} alt={media.title} />
      )}
      {media.type === 'video' && (
        <video src={media.url} controls />
      )}
      {media.type === 'document' && (
        <div className="document-preview">
          <span>📄 {media.filename}</span>
        </div>
      )}
      {media.title && <h4>{media.title}</h4>}
      {media.description && <p>{media.description}</p>}
    </div>
  );
}
```

## LinkedIn API Integration

### Media Upload Flow

LinkedIn requires a multi-step process for media uploads:

1. **Register Upload** - Get upload URL from LinkedIn
2. **Upload Media** - Upload file to LinkedIn's servers
3. **Create Post** - Reference uploaded media in post

**Current Implementation**:
- Article links (URLs) - ✅ Implemented
- Image upload - 🚧 Requires LinkedIn Media Upload API
- Video upload - 🚧 Requires LinkedIn Video Upload API
- Document upload - 🚧 Requires LinkedIn Document Upload API

### Article Link Sharing (Current)

```typescript
const postPayload = {
  author: authorUrn,
  lifecycleState: 'PUBLISHED',
  specificContent: {
    'com.linkedin.ugc.ShareContent': {
      shareCommentary: {
        text: content,
      },
      shareMediaCategory: 'ARTICLE',
      media: [
        {
          status: 'READY',
          description: {
            text: media.description || '',
          },
          originalUrl: media.url,
          title: {
            text: media.title || '',
          },
        },
      ],
    },
  },
  visibility: {
    'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
  },
};
```

### Image Upload (Future)

```typescript
// Step 1: Register upload
const registerResponse = await fetch(
  'https://api.linkedin.com/v2/assets?action=registerUpload',
  {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
        owner: authorUrn,
        serviceRelationships: [
          {
            relationshipType: 'OWNER',
            identifier: 'urn:li:userGeneratedContent',
          },
        ],
      },
    }),
  }
);

const { value } = await registerResponse.json();
const uploadUrl = value.uploadMechanism['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'].uploadUrl;
const asset = value.asset;

// Step 2: Upload file
await fetch(uploadUrl, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
  },
  body: fileBuffer,
});

// Step 3: Create post with media
const postPayload = {
  author: authorUrn,
  lifecycleState: 'PUBLISHED',
  specificContent: {
    'com.linkedin.ugc.ShareContent': {
      shareCommentary: {
        text: content,
      },
      shareMediaCategory: 'IMAGE',
      media: [
        {
          status: 'READY',
          media: asset,
        },
      ],
    },
  },
  visibility: {
    'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
  },
};
```

## Storage Options

### Current: Base64 Encoding

**Pros**:
- No external dependencies
- Simple implementation
- Works immediately

**Cons**:
- Large database storage
- Slow for large files
- Not scalable

### Recommended: Cloud Storage

**Options**:

1. **AWS S3**
   - Scalable
   - CDN integration
   - Cost-effective
   - Industry standard

2. **Cloudinary**
   - Image/video optimization
   - Automatic transformations
   - CDN included
   - Easy integration

3. **Vercel Blob**
   - Integrated with Vercel
   - Simple API
   - Automatic CDN
   - Good for Next.js apps

**Implementation Example (Cloudinary)**:

```typescript
import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Upload to Cloudinary
const result = await cloudinary.uploader.upload(file.path, {
  folder: 'hookedin/media',
  resource_type: 'auto',
});

// Store URL in database
const mediaUrl = result.secure_url;
```

## UI/UX Considerations

### Post Now Button

**Placement**:
- Dashboard (quick post)
- Generate page (post generated content)
- Draft modal (post saved draft)
- Schedule modal (post now instead of scheduling)

**States**:
- Default: "Post Now"
- Loading: "Posting..." (with spinner)
- Success: "Posted!" (with checkmark)
- Error: "Failed" (with retry option)

### Media Upload

**Drag & Drop**:
- Visual drop zone
- File type indicators
- Size limits shown
- Progress bar during upload

**Preview**:
- Thumbnail for images
- Play button for videos
- File icon for documents
- Edit/remove options

**Validation**:
- Real-time file type check
- Size validation before upload
- Clear error messages
- Suggested fixes

## Best Practices

### 1. File Size Optimization

```typescript
// Compress images before upload
import imageCompression from 'browser-image-compression';

const options = {
  maxSizeMB: 1,
  maxWidthOrHeight: 1920,
  useWebWorker: true,
};

const compressedFile = await imageCompression(file, options);
```

### 2. Error Handling

```typescript
try {
  const response = await postNow(content, media);
  if (!response.success) {
    // Show user-friendly error
    showError(response.error);
  }
} catch (error) {
  // Network error or unexpected issue
  showError('Failed to post. Please try again.');
}
```

### 3. User Feedback

```typescript
// Show progress during upload
const [uploadProgress, setUploadProgress] = useState(0);

// Show success message
toast.success('Posted successfully!');

// Show error with retry option
toast.error('Failed to post', {
  action: {
    label: 'Retry',
    onClick: () => retryPost(),
  },
});
```

### 4. Accessibility

```typescript
// Alt text for images
<img src={media.url} alt={media.title || 'Post image'} />

// Keyboard navigation
<button
  onClick={handlePostNow}
  onKeyDown={(e) => e.key === 'Enter' && handlePostNow()}
  aria-label="Post now to LinkedIn"
>
  Post Now
</button>

// Screen reader announcements
<div role="status" aria-live="polite">
  {posting && 'Posting to LinkedIn...'}
  {posted && 'Successfully posted to LinkedIn'}
</div>
```

## Testing

### Manual Testing Checklist

- [ ] Upload image (JPEG, PNG, GIF)
- [ ] Upload video (MP4, MOV)
- [ ] Upload document (PDF, DOC, DOCX)
- [ ] Post now with text only
- [ ] Post now with image
- [ ] Post now with video
- [ ] Post now with document
- [ ] Post to personal profile
- [ ] Post to organization page
- [ ] Schedule post with media
- [ ] Preview post with media
- [ ] Edit media before posting
- [ ] Remove media from post
- [ ] Handle upload errors
- [ ] Handle posting errors
- [ ] Verify LinkedIn post appears correctly

### Automated Testing

```typescript
describe('Media Upload', () => {
  it('should upload image successfully', async () => {
    const file = new File(['image'], 'test.jpg', { type: 'image/jpeg' });
    const formData = new FormData();
    formData.append('file', file);
    formData.append('mediaType', 'image');
    
    const response = await fetch('/api/media/upload', {
      method: 'POST',
      body: formData,
    });
    
    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.media.type).toBe('image');
  });
  
  it('should reject oversized files', async () => {
    const largeFile = new File([new ArrayBuffer(20 * 1024 * 1024)], 'large.jpg', {
      type: 'image/jpeg',
    });
    
    const formData = new FormData();
    formData.append('file', largeFile);
    formData.append('mediaType', 'image');
    
    const response = await fetch('/api/media/upload', {
      method: 'POST',
      body: formData,
    });
    
    expect(response.status).toBe(400);
  });
});
```

## Future Enhancements

### Phase 1: Full Media Upload (Next)
- [ ] Implement LinkedIn Image Upload API
- [ ] Implement LinkedIn Video Upload API
- [ ] Implement LinkedIn Document Upload API
- [ ] Add cloud storage integration (Cloudinary/S3)
- [ ] Image compression and optimization
- [ ] Video transcoding

### Phase 2: Advanced Features
- [ ] Multiple images per post (carousel)
- [ ] Video thumbnails
- [ ] GIF support
- [ ] Image editing (crop, filter, text)
- [ ] Video trimming
- [ ] Subtitle generation for videos

### Phase 3: Analytics
- [ ] Track media engagement
- [ ] Media performance metrics
- [ ] A/B testing with/without media
- [ ] Optimal media types per audience

## Troubleshooting

### Upload Fails

**Issue**: File upload returns 400 error

**Solutions**:
1. Check file size (max 10MB for images, 100MB for videos)
2. Verify file type is supported
3. Ensure file is not corrupted
4. Try compressing the file

### Post Fails

**Issue**: Post to LinkedIn returns error

**Solutions**:
1. Check LinkedIn token is valid
2. Verify user has posting permissions
3. Check media URL is accessible
4. Ensure content meets LinkedIn guidelines

### Media Not Showing

**Issue**: Media doesn't appear in LinkedIn post

**Solutions**:
1. Verify media URL is publicly accessible
2. Check media format is supported by LinkedIn
3. Ensure media uploaded successfully
4. Try posting without media first

## Related Documentation

- [LinkedIn Share API](https://docs.microsoft.com/en-us/linkedin/marketing/integrations/community-management/shares/share-api)
- [LinkedIn Media Upload](https://docs.microsoft.com/en-us/linkedin/marketing/integrations/community-management/shares/images-videos-documents)
- [LinkedIn Organization Pages](./linkedin-organization-pages.md)
- [Scheduling System](../SCHEDULING.md)

---

**Last Updated**: May 12, 2026  
**Version**: 1.0  
**Status**: Beta (Article links working, full media upload coming soon)  
**Build**: ✅ Passing
