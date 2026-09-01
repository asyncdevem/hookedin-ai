# Blog & Content Management System

## Overview

HookedIn includes a complete blog and content management system (CMS) for publishing articles, documentation, and marketing content. The system supports Markdown content, cover images, SEO-friendly slugs, and admin controls for content moderation.

---

## Features

### Core Features
- ✅ **Markdown Support** - Write blog posts in Markdown with rich formatting
- ✅ **Cover Images** - Upload and store cover images in database
- ✅ **SEO-Friendly URLs** - Auto-generated slugs from titles
- ✅ **Draft/Publish** - Save drafts and publish when ready
- ✅ **Admin Controls** - Create, edit, and delete blogs
- ✅ **Public Listing** - View all published blogs on `/blog`
- ✅ **Individual Pages** - Each blog gets its own page at `/blog/[slug]`

### Admin Features
- Create new blog posts with rich editor
- Edit existing blog posts
- Upload cover images
- Publish/unpublish blogs
- Delete blogs
- Preview before publishing

---

## Database Schema

### `blogs` Table

```prisma
model blogs {
  id          String   @id
  title       String
  slug        String   @unique
  excerpt     String   // Short description for listings
  content     String   // Full Markdown content
  cover_image Bytes?   // Image stored as binary
  image_type  String?  // MIME type (image/jpeg, image/png)
  author_id   String
  published   Boolean  @default(false)
  created_at  DateTime @default(now())
  updated_at  DateTime
  users       users    @relation(fields: [author_id], references: [id], onDelete: Cascade)

  @@index([published])
  @@index([slug])
}
```

**Relationships:**
- `author_id` → `users.id` - Blog author (admin user)
- Cascade delete: If user deleted, their blogs are deleted

---

## API Endpoints

### Public Blog Routes

#### `GET /api/blogs`
**Description:** Get all published blogs

**Response:**
```json
{
  "blogs": [
    {
      "id": "blog-id",
      "title": "10 Tips for Better LinkedIn Posts",
      "slug": "10-tips-better-linkedin-posts",
      "excerpt": "Master LinkedIn content creation...",
      "author_id": "admin-id",
      "published": true,
      "created_at": "2025-01-01T00:00:00.000Z",
      "updated_at": "2025-01-02T00:00:00.000Z"
    }
  ]
}
```

**Note:** Only returns published blogs. Cover image binary data excluded.

---

#### `GET /api/blogs/[slug]`
**Description:** Get single blog by slug

**Response:**
```json
{
  "blog": {
    "id": "blog-id",
    "title": "10 Tips for Better LinkedIn Posts",
    "slug": "10-tips-better-linkedin-posts",
    "excerpt": "Master LinkedIn content creation...",
    "content": "# Introduction\n\nLinkedIn is...",
    "author_id": "admin-id",
    "published": true,
    "created_at": "2025-01-01T00:00:00.000Z",
    "updated_at": "2025-01-02T00:00:00.000Z"
  }
}
```

**Error Codes:**
- `404` - Blog not found or not published

---

#### `GET /api/blogs/[slug]/image`
**Description:** Get blog cover image

**Response:** Binary image data with correct `Content-Type` header

**Error Codes:**
- `404` - Image not found

**Example Usage:**
```html
<img src="/api/blogs/10-tips-better-linkedin-posts/image" alt="Cover" />
```

---

### Admin Blog Routes

All admin routes require authentication and admin role.

#### `GET /api/admin/blogs`
**Description:** Get all blogs (including drafts) for admin

**Headers:**
```
Authorization: Bearer <admin-jwt-token>
```

**Response:**
```json
{
  "blogs": [
    {
      "id": "blog-id",
      "title": "Draft Blog Post",
      "slug": "draft-blog-post",
      "excerpt": "This is a draft...",
      "published": false,
      "created_at": "2025-01-01T00:00:00.000Z",
      "updated_at": "2025-01-02T00:00:00.000Z"
    }
  ]
}
```

---

#### `POST /api/admin/blogs`
**Description:** Create new blog

**Headers:**
```
Authorization: Bearer <admin-jwt-token>
Content-Type: multipart/form-data
```

**Request Body (FormData):**
```javascript
{
  title: "Blog Title",
  slug: "blog-title", // Auto-generated if not provided
  excerpt: "Short description...",
  content: "# Full Markdown content...",
  published: "true", // or "false"
  coverImage: File // Optional image file
}
```

**Response:**
```json
{
  "message": "Blog created successfully",
  "blog": {
    "id": "new-blog-id",
    "slug": "blog-title"
  }
}
```

**Validation:**
- Title: Required, min 3 characters
- Slug: Auto-generated from title if not provided, must be unique
- Excerpt: Required, min 10 characters
- Content: Required, min 50 characters
- Cover Image: Optional, max 5MB, jpg/png only

---

#### `PATCH /api/admin/blogs/[id]`
**Description:** Update existing blog

**Headers:**
```
Authorization: Bearer <admin-jwt-token>
Content-Type: multipart/form-data
```

**Request Body (FormData):**
```javascript
{
  title: "Updated Title", // Optional
  excerpt: "Updated excerpt...", // Optional
  content: "# Updated content...", // Optional
  published: "true", // Optional
  coverImage: File // Optional - replaces existing image
}
```

**Response:**
```json
{
  "message": "Blog updated successfully"
}
```

**Error Codes:**
- `404` - Blog not found

---

#### `DELETE /api/admin/blogs/[id]`
**Description:** Delete blog

**Headers:**
```
Authorization: Bearer <admin-jwt-token>
```

**Response:**
```json
{
  "message": "Blog deleted successfully"
}
```

**Error Codes:**
- `404` - Blog not found

---

## Frontend Pages

### Public Pages

#### `/blog` - Blog Listing Page
**Features:**
- Grid/list of all published blogs
- Cover image thumbnails
- Title, excerpt, and date
- Click to view full blog
- SEO-optimized meta tags

**Example Code:**
```typescript
const blogs = await fetch('/api/blogs').then(r => r.json());

return (
  <div className="blog-grid">
    {blogs.map(blog => (
      <BlogCard key={blog.id} blog={blog} />
    ))}
  </div>
);
```

---

#### `/blog/[slug]` - Individual Blog Page
**Features:**
- Full Markdown rendering
- Cover image display
- Author information
- Publish date
- Sharing buttons (future)
- Related posts (future)

**Markdown Rendering:**
Uses `react-markdown` for rendering:
```typescript
import ReactMarkdown from 'react-markdown';

<ReactMarkdown>{blog.content}</ReactMarkdown>
```

---

### Admin Pages

#### `/admin/blogs` - Blog Management Dashboard
**Features:**
- Table view of all blogs (drafts + published)
- Create, edit, delete actions
- Publish/unpublish toggle
- Search and filters
- Pagination

**Columns:**
- Title
- Status (Published/Draft)
- Author
- Created Date
- Actions (Edit/Delete)

---

#### `/admin/blogs/create` - Create New Blog
**Features:**
- Rich text editor for Markdown
- Live preview
- Cover image upload with preview
- Slug auto-generation
- Save as draft or publish
- Form validation

**Editor Features:**
- Markdown syntax highlighting
- Formatting toolbar
- Preview toggle
- Auto-save drafts (future)

---

#### `/admin/blogs/edit/[id]` - Edit Existing Blog
**Features:**
- Same as create page
- Pre-populated with existing data
- Update cover image (optional)
- Publish/unpublish toggle
- Delete button

---

## Slug Generation

### Auto-Generation Algorithm
```typescript
function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-')      // Replace spaces with hyphens
    .replace(/-+/g, '-');      // Replace multiple hyphens with single
}
```

**Examples:**
- "10 Tips for Better LinkedIn Posts" → `10-tips-better-linkedin-posts`
- "How to Use HookedIn's AI Features!" → `how-to-use-hookedins-ai-features`

**Uniqueness:**
- System checks for existing slugs
- If duplicate, appends `-1`, `-2`, etc.
- Example: `my-blog-post`, `my-blog-post-1`

---

## Cover Image Handling

### Upload Process
1. User selects image file (jpg/png)
2. Client validates size (max 5MB)
3. Image sent as FormData with multipart/form-data
4. Server validates file type and size
5. Image read as binary buffer
6. Stored directly in database as `Bytes`
7. MIME type stored in `image_type` field

### Display Process
1. Client requests `/api/blogs/[slug]/image`
2. Server queries database for image data
3. Response sent with correct `Content-Type` header
4. Browser renders image

**Optimization:**
- Images compressed on client before upload (future)
- Lazy loading for blog listings
- CDN caching headers

---

## Markdown Support

### Supported Syntax

**Headings:**
```markdown
# H1
## H2
### H3
```

**Formatting:**
```markdown
**bold**
*italic*
`code`
```

**Lists:**
```markdown
- Bullet point
1. Numbered item
```

**Links:**
```markdown
[Link text](https://example.com)
```

**Images:**
```markdown
![Alt text](https://example.com/image.png)
```

**Code Blocks:**
````markdown
```javascript
const code = 'here';
```
````

**Blockquotes:**
```markdown
> Quote text
```

---

## Security & Permissions

### Role-Based Access Control

**Public Users:**
- ✅ View published blogs
- ✅ View blog images
- ❌ Create/edit/delete blogs
- ❌ View draft blogs

**Admin Users:**
- ✅ All public permissions
- ✅ Create new blogs
- ✅ Edit any blog
- ✅ Delete any blog
- ✅ Publish/unpublish blogs
- ✅ View draft blogs

### Input Sanitization

**Title/Excerpt:**
- HTML entities escaped
- XSS prevention via React auto-escaping
- Length limits enforced

**Markdown Content:**
- Rendered with `react-markdown` (safe by default)
- No raw HTML allowed
- External links open in new tab

**File Uploads:**
- MIME type validation (jpg/png only)
- File size limit (5MB)
- Binary storage prevents execution

---

## SEO Optimization

### Meta Tags

Each blog page includes:
```html
<title>Blog Title | HookedIn</title>
<meta name="description" content="Blog excerpt..." />
<meta property="og:title" content="Blog Title" />
<meta property="og:description" content="Blog excerpt..." />
<meta property="og:image" content="/api/blogs/slug/image" />
<meta property="og:type" content="article" />
<meta name="twitter:card" content="summary_large_image" />
```

### URL Structure
- Clean URLs: `/blog/slug-name` (not `/blog?id=123`)
- Descriptive slugs based on titles
- No trailing slashes

### Performance
- Static generation for published blogs (future with ISR)
- Image optimization
- Lazy loading
- CDN caching

---

## Analytics (Future Enhancement)

Planned metrics to track:
- Page views per blog
- Read time (average)
- Scroll depth
- Click-through rate to CTAs
- Shares and engagement

---

## Common Use Cases

### Use Case 1: Publish Product Announcement
1. Admin logs in
2. Navigate to `/admin/blogs/create`
3. Enter title: "Introducing Streaks & Rewards"
4. Upload cover image
5. Write Markdown content
6. Click "Publish"
7. Blog appears at `/blog/introducing-streaks-rewards`

### Use Case 2: Save Draft for Review
1. Admin creates blog
2. Select "Save as Draft"
3. Blog saved with `published: false`
4. Preview in admin panel
5. Edit and refine
6. Publish when ready

### Use Case 3: Update Existing Blog
1. Admin navigates to `/admin/blogs`
2. Click "Edit" on blog
3. Update content
4. Click "Save Changes"
5. Blog updated with new `updated_at` timestamp

---

## Common Issues & Solutions

### Issue: Image not displaying
**Solution:**
- Verify image was uploaded successfully
- Check `/api/blogs/[slug]/image` endpoint
- Ensure `image_type` field is set correctly

### Issue: Slug collision
**Solution:**
- System automatically appends `-1`, `-2`, etc.
- Or manually specify unique slug during creation

### Issue: Markdown not rendering
**Solution:**
- Verify `react-markdown` is installed
- Check for malformed Markdown syntax
- Test with simple Markdown first

---

## Future Enhancements

- [ ] **Rich Text Editor** - WYSIWYG editor instead of raw Markdown
- [ ] **Categories/Tags** - Organize blogs by topic
- [ ] **Comments** - User comments on blogs
- [ ] **Search** - Full-text search across blogs
- [ ] **RSS Feed** - Subscribe to blog updates
- [ ] **Analytics Dashboard** - Track blog performance
- [ ] **Scheduled Publishing** - Schedule blogs for future dates
- [ ] **Related Posts** - Show similar blogs
- [ ] **Social Sharing** - One-click share to LinkedIn/Twitter
- [ ] **Image CDN** - Store images in S3/Cloudflare instead of database
- [ ] **Revisions** - Track version history and rollback

---

**Last Updated:** January 2025  
**Status:** ✅ Production  
**Version:** 1.0
