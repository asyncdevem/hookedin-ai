# Content Ideas Management System

## Overview

HookedIn includes a content ideas management system that allows users to capture, organize, and schedule content ideas for future LinkedIn posts. This feature helps users maintain a consistent content pipeline and never run out of posting ideas.

---

## Features

### Core Features
- ✅ **Idea Capture** - Quickly save content ideas with title and notes
- ✅ **Tagging System** - Organize ideas with custom tags
- ✅ **Priority Levels** - Mark ideas as low, medium, or high priority
- ✅ **Status Tracking** - Track ideas as active, completed, or archived
- ✅ **Scheduling** - Schedule ideas for specific future dates
- ✅ **Post Generation** - Convert ideas into full posts with AI
- ✅ **Search & Filter** - Find ideas by tags, priority, or status

---

## Database Schema

### `content_ideas` Table

```prisma
model content_ideas {
  id                String    @id
  user_id           String
  topic             String    // Main idea/topic
  notes             String?   // Additional notes, bullet points
  tags              String[]  @default([])
  priority          String?   @default("medium") // low, medium, high
  status            String?   @default("active") // active, completed, archived
  scheduled_for     DateTime? // Future date to work on this idea
  generated_post_id String?   // Link to generated post (if converted)
  created_at        DateTime  @default(now())
  updated_at        DateTime  @updatedAt
  users             users     @relation(fields: [user_id], references: [id], onDelete: Cascade)

  @@index([user_id])
  @@index([status])
  @@index([priority])
  @@index([scheduled_for])
}
```

**Field Details:**
- `topic` - Short title/summary of the idea
- `notes` - Detailed notes, bullet points, research links
- `tags` - Array of tags for organization (e.g., ['marketing', 'tips'])
- `priority` - Urgency level (low, medium, high)
- `status` - Workflow status (active, completed, archived)
- `scheduled_for` - Optional target date to work on this
- `generated_post_id` - References `posts.id` if idea was converted to post

---

## API Endpoints

### `GET /api/ideas`
**Description:** Get user's content ideas

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Query Params:**
- `status` (optional): Filter by status ('active', 'completed', 'archived')
- `priority` (optional): Filter by priority ('low', 'medium', 'high')
- `tags` (optional): Filter by tags (comma-separated)
- `scheduled` (optional): Filter scheduled ideas ('upcoming', 'overdue')

**Response:**
```json
{
  "ideas": [
    {
      "id": "idea-id",
      "topic": "10 LinkedIn Growth Hacks",
      "notes": "- Consistent posting\n- Engage with comments\n- Use hashtags strategically",
      "tags": ["marketing", "growth", "tips"],
      "priority": "high",
      "status": "active",
      "scheduled_for": "2025-02-01T09:00:00.000Z",
      "generated_post_id": null,
      "created_at": "2025-01-15T10:00:00.000Z",
      "updated_at": "2025-01-15T10:00:00.000Z"
    }
  ]
}
```

---

### `POST /api/ideas`
**Description:** Create new content idea

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Request Body:**
```json
{
  "topic": "LinkedIn Algorithm Changes 2025",
  "notes": "Research recent updates\n- Video preference\n- Native content boost\n- Engagement pod detection",
  "tags": ["algorithm", "linkedin", "research"],
  "priority": "high",
  "scheduled_for": "2025-02-15T09:00:00.000Z"
}
```

**Response:**
```json
{
  "message": "Idea created successfully",
  "idea": {
    "id": "new-idea-id",
    "topic": "LinkedIn Algorithm Changes 2025"
  }
}
```

**Validation:**
- `topic`: Required, min 3 characters, max 200 characters
- `notes`: Optional, max 2000 characters
- `tags`: Optional, max 10 tags, each max 30 characters
- `priority`: Must be 'low', 'medium', or 'high'
- `scheduled_for`: Optional, must be future date

---

### `PATCH /api/ideas/[id]`
**Description:** Update existing idea

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Request Body (all fields optional):**
```json
{
  "topic": "Updated topic",
  "notes": "Updated notes",
  "tags": ["updated", "tags"],
  "priority": "medium",
  "status": "completed",
  "scheduled_for": "2025-03-01T09:00:00.000Z"
}
```

**Response:**
```json
{
  "message": "Idea updated successfully"
}
```

---

### `DELETE /api/ideas/[id]`
**Description:** Delete content idea

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Response:**
```json
{
  "message": "Idea deleted successfully"
}
```

---

### `POST /api/ideas/[id]/generate`
**Description:** Convert idea into full post with AI

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Request Body:**
```json
{
  "postType": "educational",
  "tone": "professional",
  "length": "medium"
}
```

**Response:**
```json
{
  "message": "Post generated successfully",
  "post": {
    "id": "post-id",
    "content": "Generated post content..."
  }
}
```

**Actions:**
1. Retrieve idea topic and notes
2. Pass to AI generator with specified parameters
3. Create post in database
4. Link post to idea (`generated_post_id`)
5. Optionally update idea status to 'completed'

---

## Frontend Pages

### `/ideas` - Ideas Dashboard

**Features:**
- List view of all content ideas
- Filter by status, priority, tags
- Search by topic
- Create new idea button
- Quick actions (edit, delete, generate post)
- Calendar view for scheduled ideas

**UI Layout:**
```
┌─────────────────────────────────────┐
│  Content Ideas                      │
│  [+ New Idea] [Filters▼]           │
└─────────────────────────────────────┘
┌─────────────────────────────────────┐
│  🔥 HIGH PRIORITY                   │
│  ┌───────────────────────────────┐ │
│  │ 10 LinkedIn Growth Hacks      │ │
│  │ Tags: marketing, growth       │ │
│  │ Scheduled: Feb 1, 2025        │ │
│  │ [Edit] [Generate] [Delete]    │ │
│  └───────────────────────────────┘ │
│                                     │
│  📌 MEDIUM PRIORITY                 │
│  ┌───────────────────────────────┐ │
│  │ Case Study: Client Success    │ │
│  │ Tags: case-study, results     │ │
│  │ [Edit] [Generate] [Delete]    │ │
│  └───────────────────────────────┘ │
└─────────────────────────────────────┘
```

---

### Idea Card Component

```typescript
<IdeaCard 
  idea={idea}
  onEdit={() => handleEdit(idea)}
  onDelete={() => handleDelete(idea)}
  onGenerate={() => handleGenerate(idea)}
/>
```

**Features:**
- Topic and excerpt of notes
- Tags as clickable chips
- Priority indicator (color-coded)
- Scheduled date (if set)
- Quick actions toolbar
- Status badge

---

### Idea Modal (Create/Edit)

```typescript
<IdeaModal
  idea={existingIdea} // null for create
  onSave={handleSave}
  onClose={handleClose}
/>
```

**Form Fields:**
1. **Topic** (text input, required)
2. **Notes** (textarea with Markdown support)
3. **Tags** (tag input with auto-complete)
4. **Priority** (dropdown: low, medium, high)
5. **Status** (dropdown: active, completed, archived)
6. **Schedule For** (date-time picker)

---

## Integration with Post Generation

### Direct Generation Flow

When user clicks "Generate Post" on an idea:

1. **Idea Context Preparation:**
```typescript
const ideaContext = {
  topic: idea.topic,
  notes: idea.notes,
  tags: idea.tags,
  priority: idea.priority
};
```

2. **AI Prompt Enhancement:**
```typescript
const enhancedPrompt = `
Topic: ${ideaContext.topic}

Context:
${ideaContext.notes}

Generate a LinkedIn post about this topic with the following parameters:
- Post Type: ${postType}
- Tone: ${tone}
- Length: ${length}
`;
```

3. **Post Creation:**
- AI generates post content
- Post saved to database
- Linked back to idea via `generated_post_id`

4. **Idea Status Update:**
- Optionally mark idea as 'completed'
- Or keep active for future variations

---

### Pre-fill Generation Page

Alternative flow: User navigates to `/generate` with idea context:

```typescript
router.push({
  pathname: '/generate',
  query: {
    topic: idea.topic,
    notes: idea.notes,
    tags: idea.tags.join(',')
  }
});
```

Generation page pre-fills with idea details.

---

## Calendar View (Future Enhancement)

### Scheduled Ideas Calendar

**Features:**
- Month/week/day views
- Drag & drop to reschedule
- Color-coded by priority
- Quick preview on hover
- Filter by tags

**Use Cases:**
- Content planning for upcoming weeks
- Identify gaps in posting schedule
- Balance different content types
- Coordinate with campaigns

---

## Tagging System

### Tag Auto-Complete

As user types tags, suggestions appear:
- User's existing tags
- Popular tags across platform (future)
- Related tags based on AI (future)

### Tag Management

**Tag Cloud:**
- Most used tags shown larger
- Click tag to filter ideas
- Manage/rename tags (future)

**Common Tag Categories:**
- **Content Type:** tips, story, case-study, tutorial
- **Topics:** marketing, sales, leadership, tech
- **Campaigns:** q1-2025, product-launch, webinar
- **Status:** draft, reviewed, approved

---

## Priority System

### Priority Levels

**🔥 High Priority:**
- Urgent ideas that need immediate attention
- Time-sensitive content (events, news)
- High-impact topics
- Red color indicator

**📌 Medium Priority:**
- Standard ideas in the pipeline
- Evergreen content
- Regular posting material
- Yellow color indicator

**📎 Low Priority:**
- Nice-to-have ideas
- Future exploration
- Backlog items
- Gray color indicator

### Priority Sorting

Default sort order:
1. High priority + scheduled soon
2. High priority + unscheduled
3. Medium priority + scheduled soon
4. Medium priority + unscheduled
5. Low priority

---

## Status Workflow

### Status States

**Active:**
- Default state for new ideas
- Ideas user plans to work on
- Visible in main ideas list

**Completed:**
- Idea has been converted to post
- Automatically set when post generated
- Can be manually set
- Hidden from main list by default

**Archived:**
- Ideas user no longer plans to use
- Can be restored if needed
- Hidden from main list
- Soft delete alternative

### Status Transitions

```
Active → Completed (generate post)
Active → Archived (user archives)
Completed → Active (rework idea)
Archived → Active (restore)
```

---

## Scheduling System

### Scheduled Date Handling

**Purpose:**
- Target date to work on this idea
- Not automatic post scheduling (that's separate)
- Helps with content calendar planning

**Notifications:**
- Reminder day before scheduled date
- In-app notification on scheduled date
- Email digest of week's scheduled ideas

**Overdue Handling:**
- Ideas past scheduled date marked "overdue"
- Filter to view overdue ideas
- Reschedule or complete promptly

---

## Search & Filters

### Search Functionality

**Search Fields:**
- Topic (primary)
- Notes content (full-text)
- Tags

**Search Algorithm:**
- Case-insensitive
- Partial matching
- Relevance sorting

### Filter Options

1. **By Status:** Active, Completed, Archived, All
2. **By Priority:** High, Medium, Low, All
3. **By Tags:** Multi-select tag filter
4. **By Date:** Created, Updated, Scheduled
5. **By Generation:** Generated, Not Generated, All

### Combined Filters

Users can combine multiple filters:
- Example: "High priority + Active + Unscheduled"
- Example: "Tags: marketing, growth + Overdue"

---

## MCP Integration

### Idea Management via MCP Tools

HookedIn's MCP server exposes idea management:

```typescript
// List ideas
await mcp.call('list-ideas', {
  status: 'active',
  limit: 10
});

// Create idea
await mcp.call('create-idea', {
  topic: 'New idea topic',
  notes: 'Detailed notes...',
  tags: ['tag1', 'tag2'],
  priority: 'high'
});

// Generate post from idea
await mcp.call('generate-from-idea', {
  ideaId: 'idea-id',
  postType: 'educational',
  tone: 'professional'
});
```

See [MCP Tools Implementation](mcp-tools-implementation.md) for details.

---

## Common Use Cases

### Use Case 1: Brainstorming Session
1. User has 10 content ideas
2. Quickly creates all ideas with topics
3. Adds notes later when researching
4. Tags each with relevant categories
5. Sets priorities based on urgency

### Use Case 2: Content Calendar Planning
1. User reviews ideas list
2. Schedules ideas across next 30 days
3. Balances different content types
4. Sets reminders for time-sensitive ideas
5. Works through scheduled ideas daily

### Use Case 3: Quick Post Generation
1. User has upcoming deadline
2. Filters high-priority ideas
3. Selects most relevant idea
4. Clicks "Generate Post"
5. AI creates post from idea context
6. User edits and publishes

---

## Analytics (Future)

### Idea Performance Tracking

**Metrics to Track:**
- Ideas created per week/month
- Conversion rate (idea → post)
- Average time from idea to post
- Most used tags
- Priority distribution

**Insights:**
- Which topics generate best posts?
- Optimal idea-to-post timeline
- Tag effectiveness
- Content gap analysis

---

## Common Issues & Solutions

### Issue: Too many ideas, feeling overwhelming
**Solution:**
- Use priority system to focus
- Archive old/unused ideas
- Set realistic scheduled dates
- Focus on high-priority active ideas only

### Issue: Ideas not converting to posts
**Solution:**
- Add more detailed notes to ideas
- Break large ideas into smaller ones
- Set scheduled dates for accountability
- Use "Generate Post" feature to jumpstart

### Issue: Can't find specific idea
**Solution:**
- Use search functionality
- Add consistent tags
- Review archived/completed ideas
- Check generated posts for linked ideas

---

## Future Enhancements

- [ ] **Idea Templates** - Pre-built idea structures
- [ ] **Idea Collaboration** - Share ideas with team (team plans)
- [ ] **AI Idea Generation** - AI suggests ideas based on niche
- [ ] **Idea Analytics** - Track which ideas perform best
- [ ] **Idea Clustering** - Auto-group related ideas
- [ ] **Research Integration** - Save web articles to ideas
- [ ] **Voice Notes** - Voice-to-text idea capture
- [ ] **Idea Scoring** - AI scores idea potential
- [ ] **Batch Operations** - Bulk tag, schedule, delete
- [ ] **Idea Export** - Export ideas to CSV/PDF
- [ ] **Recurring Ideas** - Templates for repeating content

---

**Last Updated:** January 2025  
**Status:** ✅ Production  
**Version:** 1.0
