# Enabling LinkedIn Organization Access

## Current Status

✅ **Organization features are OPTIONAL** - Your app works without organization permissions  
⏳ **Organization access is DISABLED** - Waiting for LinkedIn approval

## What This Means

### Right Now (Without Organization Permissions)
- ✅ Users can log in with LinkedIn
- ✅ Users can post to their personal LinkedIn profile
- ✅ All scheduling features work normally
- ❌ Organization dropdown won't appear (hidden automatically)
- ❌ Can't post to company pages yet

### After LinkedIn Approval
- ✅ Everything above, PLUS:
- ✅ Organization dropdown appears in scheduling UI
- ✅ Users can post to company pages they admin
- ✅ Organization indicators show on calendar

## How to Enable Organization Access

### Step 1: Apply for LinkedIn Permissions

1. Go to [LinkedIn Developer Portal](https://www.linkedin.com/developers/apps)
2. Select your HookedIn app
3. Go to the "Products" tab
4. Click **"Request access"** on **"Community Management API"**
5. Fill out the application form:
   - **Use case**: Explain you need to post to organization pages on behalf of users
   - **Data usage**: Describe how you'll use organization data
   - **Privacy policy**: Link to your privacy page
6. Submit and wait for LinkedIn approval (typically 1-7 days)

**Note**: The "Community Management API" product provides the scopes needed for organization posting:
- `w_organization_social` - Post to organization pages
- `r_organization_social` - Read organization data

### Step 2: Update Your Code (After Approval)

Once LinkedIn approves your app, update the OAuth scopes:

**File**: `app/api/auth/linkedin/route.ts`

Find this line (around line 28):
```typescript
const scope = 'openid profile email w_member_social';
```

Comment it out and uncomment the line below:
```typescript
// const scope = 'openid profile email w_member_social';
const scope = 'openid profile email w_member_social w_organization_social r_organization_social';
```

### Step 3: Deploy and Test

1. **Build**: Run `npm run build` to ensure no errors
2. **Deploy**: Push to GitHub and deploy to Vercel
3. **Test OAuth**: 
   - Disconnect LinkedIn in Settings
   - Reconnect LinkedIn account
   - Check console logs for organization fetching
4. **Verify**: 
   - Go to Calendar view
   - Click a future date
   - Organization dropdown should now appear

## Testing Without Approval

You can test the organization features locally if you:

1. Have a LinkedIn app with organization permissions (separate test app)
2. Use that app's credentials in `.env.local`
3. Test on localhost

However, for production, you must wait for LinkedIn approval.

## What LinkedIn Needs to Approve

LinkedIn will review:
- **Your app's purpose**: Explain you're building a LinkedIn content scheduler
- **Use case**: Users want to schedule posts to company pages they manage
- **Privacy policy**: Ensure you have one at `/privacy`
- **Terms of service**: Ensure you have one at `/terms`
- **App description**: Clear explanation of what your app does

## Application Tips

When applying for LinkedIn permissions:

### Good Application Example:
```
App Name: HookedIn
Purpose: LinkedIn content scheduling and management tool

Use Case:
Our users are business professionals and marketing managers who need to 
schedule LinkedIn posts in advance. Many of them manage company LinkedIn 
pages and need to post on behalf of their organizations.

We need:
- w_organization_social: To post content to organization pages on behalf 
  of users who have admin access
- r_organization_social: To fetch the list of organizations the user 
  manages so they can select which page to post to

Data Usage:
We only access organizations where the user has ADMINISTRATOR role. 
We store organization names and IDs to display in our UI. We never 
share this data with third parties.

Privacy: https://hookedinai.zeppelinlabs.digital/privacy
Terms: https://hookedinai.zeppelinlabs.digital/terms
```

## Common Issues

### "Application Rejected"
- **Reason**: Unclear use case or missing privacy policy
- **Solution**: Revise application with clearer explanation, ensure privacy/terms pages exist

### "Permissions Not Working After Approval"
- **Reason**: Users need to reconnect their LinkedIn accounts
- **Solution**: Ask users to disconnect and reconnect in Settings

### "Organizations Not Appearing"
- **Reason**: User doesn't have ADMINISTRATOR role
- **Solution**: User must be admin of the organization, not just a member

## Monitoring

After enabling organization access, monitor:

1. **OAuth Logs**: Check for organization fetching success
   ```
   [LinkedIn Callback] Organizations fetched: X
   ```

2. **Database**: Verify organizations are stored
   ```sql
   SELECT * FROM linkedin_organizations;
   ```

3. **User Feedback**: Ask users if they see organization dropdown

## Rollback Plan

If you need to disable organization features:

1. Comment out the organization scopes in `app/api/auth/linkedin/route.ts`
2. Rebuild and deploy
3. Organization features will be hidden automatically
4. Existing scheduled organization posts will fail gracefully

## Support

If you encounter issues:
- Check LinkedIn Developer Portal for approval status
- Review application rejection reasons
- Contact LinkedIn Developer Support
- Check our implementation docs: `docs/linkedin-organization-pages.md`

---

**Current Status**: Organization access is OPTIONAL and DISABLED  
**Action Required**: Apply for LinkedIn permissions  
**ETA**: 1-7 days after application  
**Last Updated**: May 11, 2026
