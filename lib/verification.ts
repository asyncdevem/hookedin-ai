import { v4 as uuidv4 } from 'uuid';
import { prisma } from './prisma';
import { sendEmail, getVerificationEmailTemplate } from './email';

const VERIFICATION_TOKEN_EXPIRY_HOURS = 1;

export function generateVerificationToken(): string {
  return uuidv4();
}

export function getVerificationExpiryDate(): Date {
  const expiry = new Date();
  expiry.setHours(expiry.getHours() + VERIFICATION_TOKEN_EXPIRY_HOURS);
  return expiry;
}

export async function createVerificationToken(userId: string): Promise<string> {
  const token = generateVerificationToken();
  const expiry = getVerificationExpiryDate();

  await prisma.users.update({
    where: { id: userId },
    data: {
      verification_token: token,
      verification_token_expiry: expiry,
    },
  });

  return token;
}

export async function sendVerificationEmail(
  email: string,
  token: string,
  userName?: string | null
): Promise<{ success: boolean; error?: string }> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const verificationUrl = `${baseUrl}/verify-email?token=${token}`;

  const { html, text } = getVerificationEmailTemplate(verificationUrl, userName);

  return sendEmail({
    to: email,
    subject: 'Verify your email - HookedIn',
    html,
    text,
  });
}

export async function verifyEmailToken(token: string): Promise<{ 
  success: boolean; 
  userId?: string; 
  error?: string;
  alreadyVerified?: boolean;
}> {
  try {
    const user = await prisma.users.findUnique({
      where: { verification_token: token },
    });

    if (!user) {
      return { success: false, error: 'Invalid or expired verification token' };
    }

    // Check if already verified
    if (user.email_verified) {
      return { success: true, userId: user.id, alreadyVerified: true };
    }

    // Check if token is expired
    if (user.verification_token_expiry && new Date() > user.verification_token_expiry) {
      return { success: false, error: 'Verification token has expired' };
    }

    // Mark email as verified and clear token
    await prisma.users.update({
      where: { id: user.id },
      data: {
        email_verified: true,
        verification_token: null,
        verification_token_expiry: null,
      },
    });

    return { success: true, userId: user.id };
  } catch (error) {
    console.error('Email verification error:', error);
    return { success: false, error: 'Failed to verify email' };
  }
}

export async function resendVerificationEmail(email: string): Promise<{ 
  success: boolean; 
  error?: string;
  message?: string;
}> {
  try {
    const user = await prisma.users.findUnique({
      where: { email },
    });

    if (!user) {
      // Don't reveal if user exists
      return { success: true, message: 'If an account exists, a verification email has been sent' };
    }

    if (user.email_verified) {
      return { success: false, error: 'Email is already verified' };
    }

    // Generate new token
    const token = generateVerificationToken();
    const expiry = getVerificationExpiryDate();

    await prisma.users.update({
      where: { id: user.id },
      data: {
        verification_token: token,
        verification_token_expiry: expiry,
      },
    });

    // Send verification email
    const result = await sendVerificationEmail(user.email, token, user.name);

    if (!result.success) {
      return { success: false, error: 'Failed to send verification email' };
    }

    return { success: true, message: 'Verification email sent' };
  } catch (error) {
    console.error('Resend verification error:', error);
    return { success: false, error: 'Failed to resend verification email' };
  }
}

