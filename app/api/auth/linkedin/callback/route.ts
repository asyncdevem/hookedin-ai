import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateToken } from '@/lib/auth';

const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID;
const LINKEDIN_CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET;
const LINKEDIN_REDIRECT_URI = process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:3000/api/auth/linkedin/callback';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const baseUrl = new URL(req.url).origin;

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=linkedin_auth_failed', baseUrl));
  }

  try {
    // Exchange code for access token
    const tokenResponse = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: LINKEDIN_CLIENT_ID!,
        client_secret: LINKEDIN_CLIENT_SECRET!,
        redirect_uri: LINKEDIN_REDIRECT_URI,
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL('/login?error=linkedin_token_failed', baseUrl));
    }

    // Get user info from LinkedIn using OpenID Connect userinfo endpoint
    const userResponse = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: {
        'Authorization': `Bearer ${tokenData.access_token}`,
      },
    });

    const linkedinUser = await userResponse.json();

    if (!linkedinUser.email) {
      return NextResponse.redirect(new URL('/login?error=no_email', baseUrl));
    }

    // Calculate token expiry
    const tokenExpiry = new Date(Date.now() + (tokenData.expires_in * 1000));

    // Check if user exists by email or LinkedIn ID
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: linkedinUser.email },
          { linkedinId: linkedinUser.sub },
        ],
      },
    });

    if (user) {
      // Update existing user with LinkedIn info
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          linkedinId: linkedinUser.sub,
          linkedinAccessToken: tokenData.access_token,
          linkedinRefreshToken: tokenData.refresh_token,
          linkedinTokenExpiry: tokenExpiry,
          name: user.name || linkedinUser.name,
          avatar: user.avatar || linkedinUser.picture,
          lastLoginAt: new Date(),
        },
      });
    } else {
      // Create new user
      user = await prisma.user.create({
        data: {
          email: linkedinUser.email,
          linkedinId: linkedinUser.sub,
          linkedinAccessToken: tokenData.access_token,
          linkedinRefreshToken: tokenData.refresh_token,
          linkedinTokenExpiry: tokenExpiry,
          name: linkedinUser.name,
          avatar: linkedinUser.picture,
          // OAuth users don't need password - omit it to use the default null from schema
          lastLoginAt: new Date(),
        },
      });
    }

    // Generate JWT token
    const token = generateToken(user.id);

    // Parse return URL from state
    let returnTo = '/dashboard';
    if (state) {
      try {
        const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
        returnTo = stateData.returnTo || '/dashboard';
      } catch (e) {
        console.error('Error parsing state:', e);
        returnTo = '/dashboard';
      }
    }

    // Redirect with token in URL (will be stored in localStorage by client)
    const redirectUrl = new URL(returnTo, baseUrl);
    redirectUrl.searchParams.set('token', token);
    redirectUrl.searchParams.set('user', JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatar: user.avatar,
      subscriptionTier: user.subscriptionTier,
      subscriptionStatus: user.subscriptionStatus,
      isPaid: user.subscriptionTier !== 'free' && user.subscriptionStatus === 'active',
      hasLinkedInAuth: true,
    }));

    return NextResponse.redirect(redirectUrl);
  } catch (error) {
    console.error('LinkedIn OAuth error:', error);
    return NextResponse.redirect(new URL('/login?error=linkedin_auth_error', baseUrl));
  }
}
