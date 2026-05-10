import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateToken } from '@/lib/auth';

const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID;
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET;
const GITHUB_REDIRECT_URI = process.env.GITHUB_REDIRECT_URI || 'http://localhost:3000/api/auth/github/callback';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const baseUrl = new URL(req.url).origin;

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=github_auth_failed', baseUrl));
  }

  try {
    // Exchange code for access token
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        client_id: GITHUB_CLIENT_ID,
        client_secret: GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: GITHUB_REDIRECT_URI,
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL('/login?error=github_token_failed', baseUrl));
    }

    // Get user info from GitHub
    const userResponse = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `Bearer ${tokenData.access_token}`,
        'Accept': 'application/json',
      },
    });

    const githubUser = await userResponse.json();

    // Get user emails
    const emailsResponse = await fetch('https://api.github.com/user/emails', {
      headers: {
        'Authorization': `Bearer ${tokenData.access_token}`,
        'Accept': 'application/json',
      },
    });

    const emails = await emailsResponse.json();
    const primaryEmail = emails.find((e: any) => e.primary)?.email || githubUser.email;

    if (!primaryEmail) {
      return NextResponse.redirect(new URL('/login?error=no_email', baseUrl));
    }

    // Check if user exists by email or GitHub ID
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: primaryEmail },
          { githubId: String(githubUser.id) },
        ],
      },
    });

    if (user) {
      // Update existing user with GitHub info
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          githubId: String(githubUser.id),
          name: user.name || githubUser.name || githubUser.login,
          avatar: user.avatar || githubUser.avatar_url,
          lastLoginAt: new Date(),
        },
      });
    } else {
      // Create new user
      user = await prisma.user.create({
        data: {
          email: primaryEmail,
          githubId: String(githubUser.id),
          name: githubUser.name || githubUser.login,
          avatar: githubUser.avatar_url,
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
    }));

    return NextResponse.redirect(redirectUrl);
  } catch (error) {
    console.error('GitHub OAuth error:', error);
    return NextResponse.redirect(new URL('/login?error=github_auth_error', baseUrl));
  }
}
