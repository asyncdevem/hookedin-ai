# How to Request Community Management API Access

## What You Need

Based on your screenshot, you currently have:
- ✅ **Share on LinkedIn** (for personal posting)
- ✅ **Sign in with LinkedIn using OpenID Connect** (for authentication)

You need to request:
- ⏳ **Community Management API** (for organization posting)

## Step-by-Step Guide

### 1. Navigate to Products Tab

1. Go to https://www.linkedin.com/developers/apps
2. Click on your **HookedIn AI** app
3. Click the **"Products"** tab (you're already there in your screenshot)

### 2. Find Community Management API

Scroll down in the "Available products" section until you find:
- **Community Management API**
- Description: "Enable brands to build a presence and engage with their LinkedIn community"

### 3. Click "Request access"

Click the blue **"Request access"** button next to Community Management API

### 4. Fill Out the Application Form

LinkedIn will ask you several questions. Here's what to write:

#### Question: "What is your use case?"
```
HookedIn is a LinkedIn content scheduling platform that helps professionals 
and businesses plan and automate their LinkedIn presence.

Our users include:
- Marketing managers who manage company LinkedIn pages
- Social media coordinators who post on behalf of organizations
- Business owners who manage multiple company pages

We need the Community Management API to allow users to:
1. View the list of organizations they have admin access to
2. Schedule posts to those organization pages
3. Automatically publish scheduled content to organization pages at the 
   specified time

This feature is essential for our B2B customers who need to maintain their 
company's LinkedIn presence alongside their personal profiles.
```

#### Question: "How will you use organization data?"
```
We will use organization data in the following ways:

1. FETCHING ORGANIZATIONS:
   - When a user connects their LinkedIn account, we fetch the list of 
     organizations where they have ADMINISTRATOR role
   - We store: organization name, organization ID (URN), and logo URL
   - This data is displayed in a dropdown menu in our scheduling interface

2. POSTING TO ORGANIZATIONS:
   - When a user schedules a post to an organization, we store which 
     organization was selected
   - At the scheduled time, we use the organization's URN as the author 
     when posting via the LinkedIn API
   - We display the organization name on the scheduled post card for clarity

3. DATA SECURITY:
   - Organization data is stored securely in our PostgreSQL database
   - We never share organization data with third parties
   - Users can only see and post to organizations where they have admin access
   - We respect LinkedIn's rate limits and API guidelines

4. DATA RETENTION:
   - We keep organization data as long as the user's account is active
   - When a user disconnects LinkedIn, we mark their organizations as inactive
   - Users can delete their account and all associated data at any time
```

#### Question: "What permissions do you need?"
```
We need the following permissions from the Community Management API:

1. w_organization_social
   - To post content to organization pages on behalf of authenticated users
   - Users explicitly select which organization to post to in our UI
   - Posts are scheduled by the user and published at their chosen time

2. r_organization_social
   - To fetch the list of organizations where the user has admin access
   - To display organization names and logos in our scheduling interface
   - To verify the user still has access before posting

We will NOT:
- Post to organizations without explicit user action
- Access organizations where the user doesn't have admin rights
- Share organization data with third parties
- Use organization data for advertising or analytics
```

#### Question: "Link to your privacy policy"
```
https://hookedinai.zeppelinlabs.digital/privacy
```

#### Question: "Link to your terms of service"
```
https://hookedinai.zeppelinlabs.digital/terms
```

### 5. Submit Application

1. Review all your answers
2. Check the box agreeing to LinkedIn's terms
3. Click **"Submit"** or **"Request access"**

### 6. Wait for Approval

- **Timeline**: Typically 1-7 business days
- **Notification**: LinkedIn will email you when approved/rejected
- **Status**: Check the Products tab to see approval status

## After Approval

Once LinkedIn approves your request:

### 1. Update Your Code

**File**: `app/api/auth/linkedin/route.ts` (line ~28)

Change from:
```typescript
const scope = 'openid profile email w_member_social';
```

To:
```typescript
const scope = 'openid profile email w_member_social w_organization_social r_organization_social';
```

### 2. Rebuild and Deploy

```bash
npm run build
git add .
git commit -m "Enable LinkedIn organization posting"
git push
```

### 3. Test the Feature

1. Go to your app's Settings
2. Disconnect LinkedIn account
3. Reconnect LinkedIn account (to get new permissions)
4. Go to Calendar view
5. Click a future date
6. You should now see the organization dropdown!

## Troubleshooting

### Application Rejected

**Common reasons:**
- Privacy policy not accessible
- Terms of service not clear
- Use case not well explained
- App not production-ready

**Solution:**
- Ensure your privacy and terms pages are live
- Revise your application with more detail
- Make sure your app looks professional
- Reapply after addressing concerns

### Approved but Organizations Not Showing

**Possible causes:**
1. User needs to reconnect LinkedIn account
2. User doesn't have ADMINISTRATOR role on any organizations
3. Code not updated with new scopes
4. Cache issue

**Solution:**
1. Ask user to disconnect and reconnect LinkedIn
2. Verify user is admin on LinkedIn organization page
3. Double-check the scope line in code
4. Clear browser cache and try again

### API Errors After Approval

**Check:**
1. Scopes are correct in OAuth URL
2. User reconnected after approval
3. Organization URN format is correct
4. LinkedIn API rate limits not exceeded

## Important Notes

### What LinkedIn Reviews

LinkedIn will check:
- ✅ Your app is production-ready (not just a test)
- ✅ Privacy policy exists and is clear
- ✅ Terms of service exists and is clear
- ✅ Use case is legitimate and specific
- ✅ You're not violating LinkedIn's policies
- ✅ Your app provides value to users

### Tips for Approval

1. **Be Specific**: Don't just say "we need to post to organizations" - explain WHY and HOW
2. **Show Value**: Explain how this helps your users
3. **Be Transparent**: Clearly state what data you collect and how you use it
4. **Professional Presentation**: Make sure your app looks polished
5. **Working Links**: Ensure privacy/terms pages are accessible

### After Approval

- ✅ Update code with new scopes
- ✅ Rebuild and deploy
- ✅ Test with your own LinkedIn account
- ✅ Ask users to reconnect their accounts
- ✅ Monitor for any API errors
- ✅ Update documentation

## Support

If you have questions:
- LinkedIn Developer Support: https://www.linkedin.com/help/linkedin/ask/api
- Check LinkedIn API docs: https://learn.microsoft.com/en-us/linkedin/
- Review our docs: `docs/enabling-organization-access.md`

---

**Next Step**: Click "Request access" on Community Management API in your LinkedIn Developer Portal  
**ETA**: 1-7 business days for approval  
**Last Updated**: May 11, 2026
