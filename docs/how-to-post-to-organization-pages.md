# How to Post to LinkedIn Organization Pages

## Quick Start Guide

### Prerequisites

1. **LinkedIn Account Connected**: You must have your LinkedIn account connected to HookedIn
2. **Admin Access**: You must be an ADMINISTRATOR of the LinkedIn organization page
3. **App Permissions**: LinkedIn app must have organization posting permissions approved

### Step 1: Connect Your LinkedIn Account

1. Go to **Settings** in HookedIn
2. Click **Connect LinkedIn Account**
3. Authorize HookedIn to access your LinkedIn profile and organizations
4. After authorization, your organizations will be automatically loaded

### Step 2: Verify Organizations Loaded

1. Go to **Calendar View** (`/schedule`)
2. Click on any future date
3. Click **"Create Draft for This Date"**
4. Look for the **"Post As"** dropdown
5. You should see your organizations listed with 🏢 icon

If you don't see organizations:
- Ensure you have ADMINISTRATOR role on the organization
- Try disconnecting and reconnecting your LinkedIn account
- Check that LinkedIn app has organization permissions approved

### Step 3: Schedule a Post to Organization

1. **Navigate to Calendar**: Go to `/schedule`
2. **Select Date**: Click on a future date (past dates are disabled)
3. **Create Post**: Click "Create Draft for This Date"
4. **Write Content**: 
   - Use AI generation or write manually
   - Edit content as needed
5. **Select Organization**:
   - Find the "Post As" dropdown
   - Select your organization (🏢 icon)
   - Default is "👤 Personal Profile"
6. **Set Time**: Choose the time you want to post
7. **Schedule**: Click "Schedule Post"

### Step 4: Verify Scheduled Post

1. **Check Calendar**: You should see a colored indicator on the date
2. **Organization Icon**: Look for a small building icon (🏢) next to the post indicator
3. **View Details**: Click the date to see post details
4. **Organization Badge**: The post card should show an organization badge with the organization name

### Step 5: Monitor Publishing

1. **Wait for Scheduled Time**: The post will be automatically published
2. **Check Status**: 
   - ⏳ Pending (yellow) - Waiting to be published
   - ✅ Posted (green) - Successfully published
   - ❌ Failed (red) - Publishing failed
3. **Verify on LinkedIn**: Go to your organization page on LinkedIn to see the post

## Visual Guide

### Organization Selector
```
┌─────────────────────────────────────────────┐
│ Post As                                     │
│ ┌─────────────────────────────────────────┐ │
│ │ 👤 Personal Profile              ▼     │ │
│ │ 🏢 Acme Corporation              ▼     │ │
│ │ 🏢 Tech Startup Inc              ▼     │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│ Post will be published to Acme Corporation  │
└─────────────────────────────────────────────┘
```

### Calendar View
```
┌─────────────────────────────────────────────┐
│ May 2026                                    │
├─────────────────────────────────────────────┤
│ Sun  Mon  Tue  Wed  Thu  Fri  Sat          │
│                  1    2    3    4           │
│  5    6    7    8    9   10   11           │
│ 12   13   14   15   16   17   18           │
│      ━━━━ 🏢  (Organization post)           │
│      ━━━━     (Personal post)               │
└─────────────────────────────────────────────┘
```

### Post Card
```
┌─────────────────────────────────────────────┐
│ ⏳ Pending  🏢 Acme Corporation  in 2 hours │
│ ─────────────────────────────────────────── │
│ 📅 May 12, 2026 at 10:00 AM                │
│ ─────────────────────────────────────────── │
│ Post content preview...                     │
│ ─────────────────────────────────────────── │
│ [Edit] [Delete]                             │
└─────────────────────────────────────────────┘
```

## Troubleshooting

### "No organizations found"

**Problem**: Organization dropdown is empty or not showing

**Solutions**:
1. Verify you have ADMINISTRATOR role on the organization
2. Disconnect and reconnect your LinkedIn account
3. Check LinkedIn app has organization permissions
4. Wait a few minutes and refresh the page

### "You do not have access to this organization"

**Problem**: Error when trying to schedule to organization

**Solutions**:
1. Verify you still have admin access on LinkedIn
2. Reconnect your LinkedIn account
3. Check if organization still exists
4. Try selecting a different organization

### Post failed to publish to organization

**Problem**: Post status shows "Failed" with error message

**Solutions**:
1. Check if LinkedIn token expired (reconnect account)
2. Verify organization still exists
3. Verify you still have admin access
4. Check scheduler logs in admin panel
5. Try scheduling a new post

### Organization not appearing on LinkedIn

**Problem**: Post shows as "Posted" but not visible on organization page

**Solutions**:
1. Check if post was published to personal profile instead
2. Verify organization URN is correct in database
3. Check LinkedIn organization page settings
4. Wait a few minutes for LinkedIn to process
5. Check if post was filtered by LinkedIn

## Best Practices

### 1. Test First
- Schedule a test post to verify everything works
- Use a near-future time (5-10 minutes) for quick testing
- Check both calendar and LinkedIn to confirm

### 2. Monitor Regularly
- Check scheduled posts daily
- Review failed posts and retry if needed
- Keep LinkedIn account connected

### 3. Organization Content Strategy
- Maintain consistent brand voice
- Schedule posts during business hours
- Use organization-specific topics
- Engage with comments on organization posts

### 4. Personal vs Organization
- Use personal profile for thought leadership
- Use organization for company news, products, hiring
- Mix both for maximum reach
- Consider audience for each post type

## FAQ

**Q: Can I post to multiple organizations at once?**  
A: Not yet. Currently you can only post to one organization per scheduled post. Bulk organization posting is planned for a future update.

**Q: Can I edit a scheduled organization post?**  
A: Yes, click the Edit button on the post card to reschedule or change the organization.

**Q: What happens if I lose admin access to an organization?**  
A: The post will fail to publish with an error message. You'll need to reschedule to a different organization or your personal profile.

**Q: Can team members post to our organization?**  
A: Each user needs their own LinkedIn account with admin access to the organization. Team features with shared organizations are planned for the future.

**Q: Does posting to organization use credits?**  
A: Yes, posting to organizations uses the same credit system as personal posts. Organization posting is available on all paid plans.

**Q: Can I see analytics for organization posts?**  
A: Not yet. Organization-specific analytics are planned for a future update. You can view engagement on LinkedIn directly.

## Support

If you encounter issues:
1. Check this guide first
2. Review the troubleshooting section
3. Check admin scheduler logs
4. Contact support with:
   - Screenshot of error
   - Organization name
   - Scheduled post ID
   - Steps to reproduce

---

**Last Updated**: May 11, 2026  
**Version**: 1.0
