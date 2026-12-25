import { Resend } from 'resend';

// Lazy initialization - only create Resend instance when needed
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

const FROM_EMAIL = process.env.FROM_EMAIL || 'noreply@hookedin.app';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  requireDelivery?: boolean;
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
  requireDelivery = false,
}: EmailOptions): Promise<{ success: boolean; error?: string; code?: string }> {
  try {
    const resendClient = getResendClient();
    
    // If no Resend API key, fail explicitly in production when delivery is required.
    if (!resendClient) {
      if (requireDelivery && process.env.NODE_ENV === 'production') {
        console.error('Email delivery required but RESEND_API_KEY is not configured');
        return {
          success: false,
          code: 'email_not_configured',
          error: 'Email service is not configured on this server. Please contact support.',
        };
      }
      console.log('📧 Email (DEV MODE - no RESEND_API_KEY):');
      console.log('To:', to);
      console.log('Subject:', subject);
      console.log('---');
      return { success: true };
    }

    const { error } = await resendClient.emails.send({
      from: FROM_EMAIL,
      to,
      subject,
      html,
      text,
    });

    if (error) {
      console.error('Failed to send email:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error('Email sending error:', error);
    return { success: false, error: 'Failed to send email' };
  }
}

export function getVerificationEmailTemplate(verificationUrl: string, userName?: string | null): { html: string; text: string } {
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify your email - HookedIn</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { text-align: center; padding: 30px 0; }
    .logo { font-size: 28px; font-weight: bold; color: #0077b5; }
    .content { background: #f9fafb; padding: 30px; border-radius: 8px; }
    .button { display: inline-block; background: #0077b5; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
    .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 14px; }
    .link { color: #6b7280; word-break: break-all; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">HookedIn</div>
    </div>
    <div class="content">
      <h2>Verify your email address</h2>
      <p>Hi${userName ? ` ${userName}` : ''},</p>
      <p>Thanks for signing up for HookedIn! Please verify your email address to get started with creating engaging LinkedIn content.</p>
      <div style="text-align: center;">
        <a href="${verificationUrl}" class="button">Verify Email Address</a>
      </div>
      <p>Or copy and paste this link into your browser:</p>
      <p class="link">${verificationUrl}</p>
      <p>This link will expire in 1 hour.</p>
    </div>
    <div class="footer">
      <p>If you didn't create an account, you can safely ignore this email.</p>
      <p>HookedIn - AI-powered LinkedIn content creation</p>
    </div>
  </div>
</body>
</html>
  `;

  const text = `
Hi${userName ? ` ${userName}` : ''},

Thanks for signing up for HookedIn! Please verify your email address to get started with creating engaging LinkedIn content.

Verify your email: ${verificationUrl}

This link will expire in 1 hour.

If you didn't create an account, you can safely ignore this email.

HookedIn - AI-powered LinkedIn content creation
  `;

  return { html, text };
}

export function getLinkedInConnectEmailTemplate(connectUrl: string, userName?: string | null): { html: string; text: string } {
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Connect LinkedIn - HookedIn</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { text-align: center; padding: 30px 0; }
    .logo { font-size: 28px; font-weight: bold; color: #0077b5; }
    .content { background: #f9fafb; padding: 30px; border-radius: 8px; }
    .button { display: inline-block; background: #0077b5; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
    .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 14px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">HookedIn</div>
    </div>
    <div class="content">
      <h2>Connect your LinkedIn account</h2>
      <p>Hi${userName ? ` ${userName}` : ''},</p>
      <p>Your email has been verified! Now let's connect your LinkedIn account so you can start creating and posting content.</p>
      <div style="text-align: center;">
        <a href="${connectUrl}" class="button">Connect LinkedIn</a>
      </div>
      <p>Connecting your LinkedIn account allows you to:</p>
      <ul>
        <li>Post directly to your LinkedIn profile</li>
        <li>Post to company pages you manage</li>
        <li>Generate AI-powered content</li>
      </ul>
    </div>
    <div class="footer">
      <p>HookedIn - AI-powered LinkedIn content creation</p>
    </div>
  </div>
</body>
</html>
  `;

  const text = `
Hi${userName ? ` ${userName}` : ''},

Your email has been verified! Now let's connect your LinkedIn account so you can start creating and posting content.

Connect LinkedIn: ${connectUrl}

Connecting your LinkedIn account allows you to:
- Post directly to your LinkedIn profile
- Post to company pages you manage
- Generate AI-powered content

HookedIn - AI-powered LinkedIn content creation
  `;

  return { html, text };
}

export function getPasswordResetEmailTemplate(resetUrl: string, userName?: string | null): { html: string; text: string } {
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset your password - HookedIn</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { text-align: center; padding: 30px 0; }
    .logo { font-size: 28px; font-weight: bold; color: #0077b5; }
    .content { background: #f9fafb; padding: 30px; border-radius: 8px; }
    .button { display: inline-block; background: #dc2626; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
    .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 14px; }
    .warning { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin: 20px 0; }
    .link { color: #6b7280; word-break: break-all; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">HookedIn</div>
    </div>
    <div class="content">
      <h2>Reset your password</h2>
      <p>Hi${userName ? ` ${userName}` : ''},</p>
      <p>We received a request to reset your password for your HookedIn account. Click the button below to create a new password:</p>
      <div style="text-align: center;">
        <a href="${resetUrl}" class="button">Reset Password</a>
      </div>
      <p>Or copy and paste this link into your browser:</p>
      <p class="link">${resetUrl}</p>
      <div class="warning">
        <strong>⚠️ Security Notice:</strong>
        <ul style="margin: 8px 0 0 0; padding-left: 20px;">
          <li>This link will expire in 1 hour</li>
          <li>If you didn't request this, please ignore this email</li>
          <li>Your password won't change until you create a new one</li>
        </ul>
      </div>
    </div>
    <div class="footer">
      <p>If you didn't request a password reset, you can safely ignore this email.</p>
      <p>HookedIn - AI-powered LinkedIn content creation</p>
    </div>
  </div>
</body>
</html>
  `;

  const text = `
Hi${userName ? ` ${userName}` : ''},

We received a request to reset your password for your HookedIn account.

Reset your password: ${resetUrl}

This link will expire in 1 hour.

⚠️ Security Notice:
- If you didn't request this, please ignore this email
- Your password won't change until you create a new one

If you didn't request a password reset, you can safely ignore this email.

HookedIn - AI-powered LinkedIn content creation
  `;

  return { html, text };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getMobileLoginCodeEmailTemplate(
  code: string,
  userName?: string | null
): { html: string; text: string } {
  const safeName = userName ? ` ${escapeHtml(userName)}` : '';
  const safeCode = escapeHtml(code);
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your HookedIn sign-in code</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1f2937; background: #ffffff; margin: 0; padding: 0; }
    .container { max-width: 560px; margin: 0 auto; padding: 24px 20px; }
    .brand { font-size: 24px; font-weight: 700; color: #0a66c2; padding-bottom: 16px; border-bottom: 1px solid #e5e7eb; }
    .body { padding: 24px 0; }
    .code { display: inline-block; font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #0a66c2; background: #f3f6f8; border: 1px solid #d1d5db; border-radius: 6px; padding: 14px 22px; margin: 16px 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .muted { color: #6b7280; font-size: 13px; }
    .footer { border-top: 1px solid #e5e7eb; padding-top: 16px; color: #6b7280; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="brand">HookedIn</div>
    <div class="body">
      <h2 style="margin: 0 0 12px 0; font-size: 20px;">Your mobile sign-in code</h2>
      <p>Hi${safeName},</p>
      <p>Enter this 6-digit code in the HookedIn mobile app to finish signing in:</p>
      <div class="code">${safeCode}</div>
      <p class="muted">This code expires in 10 minutes and can only be used once. Do not share it with anyone.</p>
    </div>
    <div class="footer">
      <p>If you didn't request this code, you can safely ignore this email.</p>
    </div>
  </div>
</body>
</html>
  `;

  const text = [
    `Hi${userName ? ` ${userName}` : ''},`,
    '',
    'Enter this 6-digit code in the HookedIn mobile app to finish signing in:',
    '',
    code,
    '',
    'This code expires in 10 minutes and can only be used once. Do not share it with anyone.',
    '',
    "If you didn't request this code, you can safely ignore this email.",
  ].join('\n');

  return { html, text };
}

export function getPlanLimitChangeEmailTemplate(params: {
  userName?: string | null;
  planName: string;
  maxAccounts: number;
  deactivatedNames: string[];
  pausedPostsCount: number;
  reason: 'downgraded' | 'expired';
}): { html: string; text: string } {
  const safeName = params.userName ? ` ${escapeHtml(params.userName)}` : '';
  const safePlan = escapeHtml(params.planName);
  const safeList = params.deactivatedNames.map((n) => `<li>${escapeHtml(n)}</li>`).join('');
  const headline =
    params.reason === 'expired'
      ? 'Your HookedIn plan expired'
      : 'Your HookedIn plan changed';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://hookedin.app';

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${headline}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1f2937; background: #ffffff; }
    .container { max-width: 560px; margin: 0 auto; padding: 24px 20px; }
    .brand { font-size: 24px; font-weight: 700; color: #0a66c2; padding-bottom: 16px; border-bottom: 1px solid #e5e7eb; }
    .button { display: inline-block; background: #0a66c2; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 16px 0; }
    .footer { border-top: 1px solid #e5e7eb; padding-top: 16px; color: #6b7280; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="brand">HookedIn</div>
    <h2>${headline}</h2>
    <p>Hi${safeName},</p>
    <p>Your account is now on the <strong>${safePlan}</strong> plan, which includes <strong>${params.maxAccounts}</strong> active LinkedIn account${params.maxAccounts === 1 ? '' : 's'}.</p>
    <p>Nothing was deleted. We paused these extra LinkedIn accounts so you stay within your plan limit:</p>
    <ul>${safeList}</ul>
    ${params.pausedPostsCount > 0 ? `<p>We also paused <strong>${params.pausedPostsCount}</strong> upcoming scheduled post${params.pausedPostsCount === 1 ? '' : 's'} for those accounts.</p>` : ''}
    <p><a class="button" href="${escapeHtml(appUrl)}/upgrade">View plans &amp; upgrade</a></p>
    <div class="footer">
      <p>Upgrade anytime to reactivate your accounts and resume scheduling.</p>
    </div>
  </div>
</body>
</html>
  `;

  const text = [
    `Hi${params.userName ? ` ${params.userName}` : ''},`,
    '',
    `${headline}. Your account is now on the ${params.planName} plan, which includes ${params.maxAccounts} active LinkedIn account(s).`,
    '',
    `Paused accounts (not deleted): ${params.deactivatedNames.join(', ')}`,
    params.pausedPostsCount > 0 ? `Paused upcoming scheduled posts: ${params.pausedPostsCount}` : '',
    '',
    `Upgrade anytime: ${appUrl}/upgrade`,
  ].filter(Boolean).join('\n');

  return { html, text };
}

export function getMediaRetentionWarningEmailTemplate(params: {
  userName?: string | null;
  planName: string;
  retentionMonths: number;
  fileCount: number;
}): { html: string; text: string } {
  const safeName = params.userName ? ` ${escapeHtml(params.userName)}` : '';
  const safePlan = escapeHtml(params.planName);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://hookedin.app';

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Media files expiring soon</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1f2937; background: #ffffff; }
    .container { max-width: 560px; margin: 0 auto; padding: 24px 20px; }
    .brand { font-size: 24px; font-weight: 700; color: #0a66c2; padding-bottom: 16px; border-bottom: 1px solid #e5e7eb; }
    .button { display: inline-block; background: #0a66c2; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 16px 0; }
    .footer { border-top: 1px solid #e5e7eb; padding-top: 16px; color: #6b7280; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="brand">HookedIn</div>
    <h2>Media files expiring in 7 days</h2>
    <p>Hi${safeName},</p>
    <p>You have <strong>${params.fileCount}</strong> file${params.fileCount === 1 ? '' : 's'} in your HookedIn media library approaching the <strong>${params.retentionMonths}-month</strong> retention limit for your <strong>${safePlan}</strong> plan.</p>
    <p>Files attached to upcoming scheduled posts are kept automatically. Download anything else you want to keep, or upgrade for longer retention.</p>
    <p><a class="button" href="${escapeHtml(appUrl)}/media">Open media library</a></p>
    <div class="footer">
      <p>HookedIn</p>
    </div>
  </div>
</body>
</html>
  `;

  const text = [
    `Hi${params.userName ? ` ${params.userName}` : ''},`,
    '',
    `${params.fileCount} file(s) in your HookedIn media library will expire in 7 days (${params.retentionMonths}-month retention on the ${params.planName} plan).`,
    'Files attached to upcoming scheduled posts are kept automatically.',
    '',
    `Open media library: ${appUrl}/media`,
  ].join('\n');

  return { html, text };
}

