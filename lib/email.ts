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
}

export async function sendEmail({ to, subject, html, text }: EmailOptions): Promise<{ success: boolean; error?: string }> {
  try {
    const resendClient = getResendClient();
    
    // If no Resend API key, log email for development
    if (!resendClient) {
      console.log('📧 Email (DEV MODE - no RESEND_API_KEY):');
      console.log('To:', to);
      console.log('Subject:', subject);
      console.log('---');
      return { success: true };
    }

    const { data, error } = await resendClient.emails.send({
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
      <p>Your email has been verified! Now let's connect your LinkedIn account so you can start creating and scheduling posts.</p>
      <div style="text-align: center;">
        <a href="${connectUrl}" class="button">Connect LinkedIn</a>
      </div>
      <p>Connecting your LinkedIn account allows you to:</p>
      <ul>
        <li>Schedule posts directly to your profile</li>
        <li>Post to company pages you manage</li>
        <li>Track your content performance</li>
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

Your email has been verified! Now let's connect your LinkedIn account so you can start creating and scheduling posts.

Connect LinkedIn: ${connectUrl}

Connecting your LinkedIn account allows you to:
- Schedule posts directly to your profile
- Post to company pages you manage
- Track your content performance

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
