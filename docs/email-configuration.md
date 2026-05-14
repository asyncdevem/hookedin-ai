# Email Configuration (Resend)

## Overview

HookedIn uses [Resend](https://resend.com) for transactional email delivery. Emails are used for:

- Email verification during signup
- LinkedIn connection prompts
- Password reset (future)
- Subscription notifications (future)
- Admin notifications (future)

## Setup

### 1. Get Resend API Key

1. Sign up at [resend.com](https://resend.com)
2. Create a new API key
3. Copy the API key (starts with `re_`)

### 2. Configure Environment Variables

Add to your `.env.local`:

```env
# Email Configuration (Resend)
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
FROM_EMAIL=noreply@yourdomain.com
```

**Important**: 
- `RESEND_API_KEY` is **optional** for development
- If not set, emails will be logged to console instead
- For production, you **must** set this variable

### 3. Verify Domain (Production)

For production use, you need to verify your domain in Resend:

1. Go to Resend Dashboard → Domains
2. Add your domain (e.g., `hookedin.app`)
3. Add DNS records (SPF, DKIM, DMARC)
4. Wait for verification (usually 5-10 minutes)
5. Update `FROM_EMAIL` to use your verified domain

## Development Mode

When `RESEND_API_KEY` is not set, the email service runs in **development mode**:

- Emails are logged to console instead of being sent
- No actual emails are delivered
- Useful for local development and testing
- No Resend account required

Example console output:

```
📧 Email (DEV MODE - no RESEND_API_KEY):
To: user@example.com
Subject: Verify your email - HookedIn
---
```

## Email Templates

### Verification Email

Sent when user signs up with email/password.

**Template**: `getVerificationEmailTemplate()`
**Subject**: "Verify your email - HookedIn"
**Contains**:
- Verification link (expires in 1 hour)
- Welcome message
- HookedIn branding

### LinkedIn Connect Email

Sent after email verification to prompt LinkedIn connection.

**Template**: `getLinkedInConnectEmailTemplate()`
**Subject**: "Connect LinkedIn - HookedIn"
**Contains**:
- LinkedIn OAuth link
- Benefits of connecting
- HookedIn branding

## API Usage

### Send Email

```typescript
import { sendEmail } from '@/lib/email';

const result = await sendEmail({
  to: 'user@example.com',
  subject: 'Welcome to HookedIn',
  html: '<h1>Welcome!</h1><p>Thanks for signing up.</p>',
  text: 'Welcome! Thanks for signing up.',
});

if (result.success) {
  console.log('Email sent successfully');
} else {
  console.error('Email failed:', result.error);
}
```

### Use Email Templates

```typescript
import { sendEmail, getVerificationEmailTemplate } from '@/lib/email';

const verificationUrl = `${process.env.NEXT_PUBLIC_APP_URL}/verify-email?token=${token}`;
const { html, text } = getVerificationEmailTemplate(verificationUrl, user.name);

await sendEmail({
  to: user.email,
  subject: 'Verify your email - HookedIn',
  html,
  text,
});
```

## Implementation Details

### Lazy Initialization

The Resend client is initialized lazily (only when needed) to prevent build errors when `RESEND_API_KEY` is not set:

```typescript
let resend: Resend | null = null;

function getResendClient(): Resend | null {
  if (!process.env.RESEND_API_KEY) {
    return null;
  }
  
  if (!resend) {
    resend = new Resend(process.env.RESEND_API_KEY);
  }
  
  return resend;
}
```

This allows the app to:
- Build successfully without Resend API key
- Run in development mode without emails
- Gracefully handle missing configuration

### Error Handling

All email sending is wrapped in try-catch with proper error handling:

```typescript
try {
  const result = await sendEmail({ ... });
  if (!result.success) {
    // Handle email failure gracefully
    console.error('Email failed:', result.error);
  }
} catch (error) {
  // Never let email failures crash the app
  console.error('Email error:', error);
}
```

**Important**: Email failures should never block user actions (signup, login, etc.)

## Resend Pricing

### Free Tier
- 100 emails/day
- 3,000 emails/month
- Perfect for development and small projects

### Pro Tier ($20/month)
- 50,000 emails/month
- $1 per additional 1,000 emails
- Custom domains
- Analytics and logs

### Business Tier (Custom)
- Custom volume
- Dedicated IP
- Priority support
- SLA guarantees

See [resend.com/pricing](https://resend.com/pricing) for current pricing.

## Best Practices

### 1. Use Verified Domains

Always verify your domain in production:
- Improves deliverability
- Reduces spam complaints
- Builds sender reputation
- Required for high volume

### 2. Handle Failures Gracefully

Never block user actions on email failures:

```typescript
// ❌ Bad - blocks signup on email failure
const emailResult = await sendEmail({ ... });
if (!emailResult.success) {
  return { error: 'Failed to send verification email' };
}

// ✅ Good - logs error but allows signup
const emailResult = await sendEmail({ ... });
if (!emailResult.success) {
  console.error('Failed to send verification email:', emailResult.error);
  // User can still sign up, we'll retry later
}
```

### 3. Use Plain Text Fallback

Always provide plain text version:

```typescript
await sendEmail({
  to: user.email,
  subject: 'Welcome',
  html: '<h1>Welcome!</h1>',
  text: 'Welcome!', // Plain text fallback
});
```

### 4. Test Email Templates

Test emails in development mode:
- Check console output
- Verify links work
- Test on mobile and desktop
- Check spam score

### 5. Monitor Deliverability

In production, monitor:
- Delivery rate (should be >95%)
- Bounce rate (should be <5%)
- Spam complaints (should be <0.1%)
- Open rate (varies by email type)

## Troubleshooting

### Build Error: Missing API Key

**Error**: `Missing API key. Pass it to the constructor new Resend("re_123")`

**Solution**: This is fixed with lazy initialization. If you still see this:
1. Make sure you're using the latest `lib/email.ts`
2. Verify lazy initialization is implemented
3. Clear `.next` folder and rebuild

### Emails Not Sending

**Check**:
1. Is `RESEND_API_KEY` set in `.env.local`?
2. Is the API key valid? (check Resend dashboard)
3. Is your domain verified? (required for production)
4. Check console for error messages
5. Check Resend dashboard for delivery logs

### Emails Going to Spam

**Solutions**:
1. Verify your domain with SPF/DKIM/DMARC
2. Use a custom domain (not gmail.com, etc.)
3. Warm up your sending domain gradually
4. Avoid spam trigger words
5. Include unsubscribe link (for marketing emails)

### Rate Limiting

If you hit Resend rate limits:
1. Upgrade to Pro tier
2. Implement email queuing
3. Batch emails together
4. Add retry logic with exponential backoff

## Future Enhancements

### Planned Features

1. **Email Templates**
   - Rich HTML templates
   - Template variables
   - A/B testing

2. **Email Queue**
   - Background job processing
   - Retry failed emails
   - Rate limiting

3. **Email Preferences**
   - User opt-in/opt-out
   - Email frequency settings
   - Notification preferences

4. **Analytics**
   - Open rates
   - Click rates
   - Bounce tracking
   - Engagement metrics

5. **Additional Email Types**
   - Password reset
   - Subscription notifications
   - Weekly digest
   - Admin alerts

## Related Documentation

- [Resend Documentation](https://resend.com/docs)
- [Email Best Practices](https://resend.com/docs/best-practices)
- [Domain Verification](https://resend.com/docs/dashboard/domains/introduction)

---

**Last Updated**: May 12, 2026  
**Version**: 1.0  
**Status**: Production Ready
