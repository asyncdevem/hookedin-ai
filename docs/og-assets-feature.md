# OG Asset Generation Feature

## Overview
HookedIn now supports AI-powered visual asset generation for LinkedIn posts. Users can generate professional 1200x1200px graphics from their post content, preview them, and attach them to posts before publishing.

## Architecture

### 1. Template System (`lib/og-templates/templates.tsx`)
Seven professionally designed React/JSX templates:
- **Bold Statement**: Large impactful headlines for announcements
- **Minimal Quote**: Centered quotes with attribution
- **Problem → Solution**: Two-column layout showing before/after
- **Numbered Tips**: List of numbered items (3-5 tips)
- **Checklist**: Checkmarked items in styled boxes
- **Framework**: Grid layout for models/acronyms
- **Comparison**: Side-by-side comparison layout

All templates support:
- Custom headlines, subtitles, and body text
- Color schemes (LinkedIn blue, success green, urgent red, creative purple)
- Flexible alignment (left, center, right)
- Responsive typography and spacing

### 2. AI Design Analyzer (`/api/og-assets/analyze`)
- Analyzes LinkedIn post content using Gemini AI
- Extracts main topic, key messages, and important statements
- Selects most appropriate template based on content structure
- Returns structured JSON design specification:
  ```json
  {
    "template": "bold_statement",
    "headline": "Build systems, not just features",
    "subtitle": "5 lessons from building SaaS products",
    "category": "SOFTWARE ENGINEERING",
    "alignment": "left",
    "color": "#0a66c2",
    "items": ["item 1", "item 2", "item 3"]
  }
  ```

### 3. Image Generation (`/api/og-assets/generate`)
- Edge runtime endpoint using Vercel OG (`ImageResponse`)
- Renders React templates to 1200x1200px PNG images
- Accepts design JSON via query parameters
- Returns high-quality image buffer

### 4. Asset Creation Orchestrator (`/api/og-assets/create`)
Complete workflow endpoint:
1. Calls analyzer to get design specification
2. Generates image using Vercel OG
3. Uploads PNG to S3 storage
4. Saves asset record to database
5. Returns asset metadata with public URL

### 5. Asset Management APIs
- **GET `/api/og-assets/:postId`**: Retrieve all assets for a post (draft/scheduled)
- **POST `/api/og-assets/regenerate`**: Delete old asset, create new one
- **POST `/api/og-assets/attach`**: Attach asset to post, update media fields
- **DELETE `/api/og-assets/delete/:id`**: Remove asset from S3 and database

### 6. UI Integration

#### Dashboard (`app/dashboard/page.tsx`)
- **ImagePlus button** on all post cards (draft and scheduled)
- Opens OGAssetModal when clicked
- Shows visual indicator when asset is attached

#### Asset Modal (`components/OGAssetModal.tsx`)
- Auto-generates asset if none exists
- Full-screen preview with asset metadata
- Three action buttons:
  - **Regenerate**: Creates new design with fresh AI analysis
  - **Delete**: Removes asset from storage
  - **Attach**: Links asset to post, updates media fields
- Loading states and error handling
- Auto-closes after successful attachment

### 7. LinkedIn Integration
Assets are automatically included when posting:

#### Immediate Posting (`/api/linkedin/post`)
- Dashboard checks `post.hasMedia` and `post.mediaUrl`
- Passes media payload to LinkedIn API
- `buildLinkedInShareContent` handles upload

#### Scheduled Posting
- ScheduleModal already supports media uploads
- Asset attachment updates `scheduled_posts` media fields
- QStash webhook includes media when posting

## Database Schema

```sql
CREATE TABLE "og_assets" (
    "id" TEXT NOT NULL,
    "post_id" TEXT,
    "scheduled_post_id" TEXT,
    "user_id" TEXT NOT NULL,
    "design_json" TEXT NOT NULL,
    "template_type" TEXT NOT NULL,
    "image_url" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "width" INTEGER NOT NULL DEFAULT 1200,
    "height" INTEGER NOT NULL DEFAULT 1200,
    "status" TEXT NOT NULL DEFAULT 'ready',
    "attached" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT "og_assets_pkey" PRIMARY KEY ("id")
);

-- Foreign key constraints
ALTER TABLE "og_assets" ADD CONSTRAINT "og_assets_user_id_fkey" 
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;
ALTER TABLE "og_assets" ADD CONSTRAINT "og_assets_post_id_fkey" 
    FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE;
ALTER TABLE "og_assets" ADD CONSTRAINT "og_assets_scheduled_post_id_fkey" 
    FOREIGN KEY ("scheduled_post_id") REFERENCES "scheduled_posts"("id") ON DELETE CASCADE;

-- Indexes for performance
CREATE INDEX "idx_og_assets_user_id" ON "og_assets"("user_id");
CREATE INDEX "idx_og_assets_post_id" ON "og_assets"("post_id");
CREATE INDEX "idx_og_assets_scheduled_post_id" ON "og_assets"("scheduled_post_id");
CREATE INDEX "idx_og_assets_user_created" ON "og_assets"("user_id", "created_at" DESC);
```

## User Flow

### Generating an Asset
1. User creates or edits a post in dashboard
2. Clicks **ImagePlus** icon on post card
3. Modal opens and auto-generates asset:
   - AI analyzes post content
   - Selects appropriate template
   - Renders 1200x1200 PNG
   - Uploads to S3
   - Shows preview
4. User reviews the generated asset

### Regenerating
1. User clicks **Regenerate** button
2. System deletes old asset from S3
3. AI performs fresh analysis
4. New design may use different template/layout
5. New PNG is generated and uploaded
6. Preview updates instantly

### Attaching
1. User clicks **Attach to Post**
2. System detaches any previously attached assets
3. Updates `posts` or `scheduled_posts` table:
   - `has_media = true`
   - `media_type = 'image'`
   - `media_url = asset.image_url`
4. Marks asset as `attached = true`
5. Success message appears
6. Modal closes automatically

### Publishing
**Immediate Post:**
- Dashboard reads `post.hasMedia` and `post.mediaUrl`
- Includes media in LinkedIn API payload
- LinkedIn SDK handles upload and attachment

**Scheduled Post:**
- QStash webhook processes at scheduled time
- Reads media fields from `scheduled_posts`
- Calls `buildLinkedInShareContent` with media
- Posts to LinkedIn with attached image

## Environment Variables

```env
# S3 Storage (Prisma Object Store)
S3_ENDPOINT=https://t3.storage.dev
S3_ACCESS_KEY_ID=your_access_key
S3_SECRET_ACCESS_KEY=your_secret_key
S3_BUCKET=your_bucket_name
S3_REGION=auto

# AI Generation (OPTIONAL - uses user's own key from database)
GEMINI_API_KEY=your_gemini_api_key  # Platform-level fallback only

# App URL (for internal API calls)
NEXT_PUBLIC_APP_URL=https://yourdomain.com
```

**Note**: The system automatically uses each user's Gemini API key stored in their account settings. The `GEMINI_API_KEY` environment variable is only used as a platform-level fallback when a user hasn't configured their own key.

## Storage Structure

Assets are stored in S3 with the following path structure:
```
og-assets/
  └── {userId}/
      ├── {assetId}.png
      ├── {assetId}.png
      └── ...
```

Public URL format:
```
https://t3.storage.dev/{bucket}/og-assets/{userId}/{assetId}.png
```

## Error Handling

### AI Analysis Failures
- Falls back to bold_statement template
- Uses first 60 characters as headline
- Retries with simpler prompt

### Image Generation Failures
- Returns 500 error with details
- Client shows user-friendly error message
- User can retry generation

### Upload Failures
- Cleans up partial database records
- Returns specific error message
- Suggests checking S3 configuration

### Attachment Failures
- Preserves existing asset
- Shows specific error (permissions, not found, etc.)
- Allows retry without regeneration

## Performance Considerations

### Generation Time
- AI analysis: ~2-3 seconds
- Image rendering: ~1-2 seconds
- S3 upload: ~1 second
- **Total**: ~4-6 seconds per asset

### Optimization Strategies
1. **Edge runtime** for image generation (faster cold starts)
2. **Streaming responses** for better UX
3. **Asset caching** (future enhancement)
4. **Parallel processing** for bulk generation (future)

### Storage Costs
- Average PNG size: 150-300 KB
- 1000 assets ≈ 200 MB storage
- S3 costs: ~$0.02 per GB/month
- Bandwidth: ~$0.09 per GB transferred

## Future Enhancements

### Template Library
- User-created custom templates
- Template marketplace
- Brand-specific template packs
- Seasonal/trending designs

### AI Improvements
- Multi-image generation (2-3 variations)
- Style learning from user preferences
- A/B testing recommendations
- Trending topic suggestions

### Advanced Features
- Video thumbnail generation
- Carousel post designs
- Animated GIF support
- PDF document previews

### Analytics
- Track which templates perform best
- Engagement metrics per asset type
- A/B test results dashboard
- ROI calculation for visual posts

### Integration
- Canva-style editor for tweaking
- Stock photo integration
- Brand kit management
- Multi-platform export (Twitter, Facebook)

## Troubleshooting

### Asset not appearing in post
- Check `posts.has_media` and `posts.media_url` in database
- Verify asset is marked as `attached = true`
- Check S3 URL is publicly accessible
- Review LinkedIn API response for errors

### Generation stuck/timeout
- Check Gemini API key is valid
- Verify S3 credentials are correct
- Check network connectivity to S3 endpoint
- Review application logs for specific errors

### Poor template selection
- Refine AI prompt in `/api/og-assets/analyze`
- Add more template matching rules
- Consider content length thresholds
- Test with diverse post types

### Image quality issues
- Increase ImageResponse dimensions (currently 1200x1200)
- Adjust font sizes in templates
- Optimize image compression settings
- Test on different devices/screens

## Credits Consumption

Currently, OG asset generation is **free** (no credits deducted) as part of the feature rollout.

Future pricing model (planned):
- **Free tier**: 5 assets/month
- **Starter**: 50 assets/month (included)
- **Pro**: 200 assets/month (included)
- **Business**: Unlimited
- **On-demand**: $0.10 per asset (pay-as-you-go)

## Technical Notes

### Why Edge Runtime?
- Faster cold starts (~100ms vs ~2s)
- Better performance for image generation
- Lower latency for users
- Cost-effective for high-volume usage

### Why React/JSX Templates?
- Type-safe template props
- Reusable component architecture
- Easy to test and maintain
- Familiar developer experience
- Native Vercel OG support

### Why S3 Storage?
- Reliable and scalable
- CDN integration ready
- Cost-effective for images
- Industry standard
- Easy migration path

## API Reference

### POST /api/og-assets/analyze
Analyzes post content and returns design specification.

**Request:**
```json
{
  "content": "Your LinkedIn post content here..."
}
```

**Response:**
```json
{
  "success": true,
  "design": {
    "template": "bold_statement",
    "headline": "AI-generated headline",
    "subtitle": "Supporting text",
    "category": "CATEGORY",
    "alignment": "left",
    "color": "#0a66c2"
  }
}
```

### POST /api/og-assets/create
Orchestrates complete asset creation flow.

**Request:**
```json
{
  "postId": "post_123",
  "scheduledPostId": null,
  "content": "Your LinkedIn post content here..."
}
```

**Response:**
```json
{
  "success": true,
  "asset": {
    "id": "asset_456",
    "imageUrl": "https://storage.example/asset_456.png",
    "templateType": "bold_statement",
    "fileSize": 234567,
    "width": 1200,
    "height": 1200,
    "createdAt": "2026-09-03T10:30:00Z"
  }
}
```

### GET /api/og-assets/generate?design={json}
Renders template to PNG image (Edge runtime).

**Query Parameters:**
- `design`: URL-encoded JSON design specification

**Response:** PNG image buffer

### Additional Endpoints
See source code for full API documentation:
- `/api/og-assets/:postId` - Get assets
- `/api/og-assets/regenerate` - Regenerate asset
- `/api/og-assets/attach` - Attach to post
- `/api/og-assets/delete/:id` - Delete asset

---

**Version**: 1.0.0  
**Last Updated**: September 3, 2026  
**Author**: HookedIn Development Team
