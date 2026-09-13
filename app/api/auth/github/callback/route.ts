import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateToken } from '@/lib/auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID;
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET;
const GITHUB_REDIRECT_URI = process.env.GITHUB_REDIRECT_URI || 'http://localhost:3000/api/auth/github/callback';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;

  console.log('[GitHub Callback] Starting - code:', !!code, 'state:', !!state, 'baseUrl:', baseUrl);
  console.log('[GitHub Callback] Full URL:', req.url);

  if (!code) {
    console.log('[GitHub Callback] No code provided, redirecting to login with error');
    return NextResponse.redirect(new URL('/login?error=github_auth_failed', baseUrl));
  }

  try {
    console.log('[GitHub Callback] Exchanging code for access token...');
    console.log('[GitHub Callback] Using redirect URI:', GITHUB_REDIRECT_URI);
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
    console.log('[GitHub Callback] Token response status:', tokenResponse.status);
    console.log('[GitHub Callback] Token response:', { 
      hasAccessToken: !!tokenData.access_token,
      error: tokenData.error,
      errorDescription: tokenData.error_description
    });

    if (!tokenData.access_token) {
      console.log('[GitHub Callback] No access token received, full response:', JSON.stringify(tokenData));
      return NextResponse.redirect(new URL('/login?error=github_token_failed', baseUrl));
    }

    console.log('[GitHub Callback] Fetching user info from GitHub...');

    // Get user info from GitHub
    const userResponse = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `Bearer ${tokenData.access_token}`,
        'Accept': 'application/json',
      },
    });

    const githubUser = await userResponse.json();
    console.log('[GitHub Callback] User response status:', userResponse.status);
    console.log('[GitHub Callback] GitHub user data:', {
      hasId: !!githubUser.id,
      hasEmail: !!githubUser.email,
      hasName: !!githubUser.name,
      hasLogin: !!githubUser.login,
      error: githubUser.error
    });

    console.log('[GitHub Callback] Fetching user emails...');

    // Get user emails
    const emailsResponse = await fetch('https://api.github.com/user/emails', {
      headers: {
        'Authorization': `Bearer ${tokenData.access_token}`,
        'Accept': 'application/json',
      },
    });

    let emails: any[] = [];
    let primaryEmail: string | null = null;

    console.log('[GitHub Callback] Emails response status:', emailsResponse.status);

    // Check if we got a successful response
    if (emailsResponse.ok) {
      const emailsData = await emailsResponse.json();
      console.log('[GitHub Callback] Emails data type:', typeof emailsData);
      
      // Ensure emails is an array
      if (Array.isArray(emailsData)) {
        emails = emailsData;
        console.log('[GitHub Callback] Emails data:', {
          count: emails.length,
          hasPrimary: emails.some((e: any) => e.primary)
        });
        
        // Find primary email
        primaryEmail = emails.find((e: any) => e.primary)?.email || null;
      } else {
        console.log('[GitHub Callback] Emails response is not an array:', emailsData);
      }
    } else {
      console.log('[GitHub Callback] Failed to fetch emails - status:', emailsResponse.status);
      console.log('[GitHub Callback] This usually means the user:email scope is not granted');
    }

    // Fallback to githubUser.email if available
    if (!primaryEmail && githubUser.email) {
      primaryEmail = githubUser.email;
      console.log('[GitHub Callback] Using email from user profile:', !!primaryEmail);
    }

    console.log('[GitHub Callback] Final primary email:', !!primaryEmail);

    if (!primaryEmail) {
      console.log('[GitHub Callback] No email found - user needs to grant email permission');
      return NextResponse.redirect(new URL('/login?error=no_email', baseUrl));
    }

    console.log('[GitHub Callback] Checking if user exists...');

    // Check if user exists by email or GitHub ID
    let user = await prisma.users.findFirst({
      where: {
        OR: [
          { email: primaryEmail },
          { github_id: String(githubUser.id) },
        ],
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        role: true,
        github_id: true,
        linkedin_id: true,
        subscription_tier: true,
        subscription_status: true,
        credits_remaining: true,
        credits_total: true,
        credits_reset_date: true,
        email_verified: true,
        onboarding_completed: true,
        last_login_at: true,
        password: true,
      },
    });

    let isNewUser = false;
    let accountLinked = false;

    if (user) {
      console.log('[GitHub Callback] User exists, updating...');
      console.log('[GitHub Callback] User onboarding status:', user.onboarding_completed);
      
      // Check if this is an account linking scenario
      // User exists with email but no GitHub ID (email/password account)
      if (!user.github_id && user.password) {
        console.log('[GitHub Callback] Linking GitHub to existing email/password account');
        accountLinked = true;
      }

      // Update existing user with GitHub info
      user = await prisma.users.update({
        where: { id: user.id },
        data: {
          github_id: String(githubUser.id),
          name: user.name || githubUser.name || githubUser.login,
          avatar: user.avatar || githubUser.avatar_url,
          email_verified: true, // GitHub already verified the email
          last_login_at: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          avatar: true,
          role: true,
          github_id: true,
          linkedin_id: true,
          subscription_tier: true,
          subscription_status: true,
          credits_remaining: true,
          credits_total: true,
          credits_reset_date: true,
          email_verified: true,
          onboarding_completed: true,
          last_login_at: true,
          password: true,
        },
      });

      if (accountLinked) {
        console.log('[GitHub Callback] Logging account linking activity');
        await prisma.activity_logs.create({
          data: {
            id: crypto.randomUUID(),
            user_id: user.id,
            action: 'github_account_linked',
            metadata: JSON.stringify({
              email: user.email,
              githubId: String(githubUser.id),
            }),
          },
        });
      }
      
      console.log('[GitHub Callback] User updated successfully, onboarding status:', user.onboarding_completed);
    } else {
      console.log('[GitHub Callback] Creating new user...');
      // Create new user
      isNewUser = true;
      user = await prisma.users.create({
        data: {
          id: crypto.randomUUID(),
          email: primaryEmail,
          github_id: String(githubUser.id),
          name: githubUser.name || githubUser.login,
          avatar: githubUser.avatar_url,
          email_verified: true, // GitHub already verified the email
          onboarding_completed: false,
          last_login_at: new Date(),
          updated_at: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          avatar: true,
          role: true,
          github_id: true,
          linkedin_id: true,
          subscription_tier: true,
          subscription_status: true,
          credits_remaining: true,
          credits_total: true,
          credits_reset_date: true,
          email_verified: true,
          onboarding_completed: true,
          last_login_at: true,
          password: true,
        },
      });
      console.log('[GitHub Callback] New user created successfully');
    }

    if (!user) {
      console.log('[GitHub Callback] User creation/update failed');
      return NextResponse.redirect(new URL('/login?error=github_auth_failed', baseUrl));
    }

    // Generate JWT token
    const token = generateToken(user.id);
    console.log('[GitHub Callback] JWT token generated, length:', token.length);

    // Parse return URL from state
    let returnTo = '/dashboard';
    if (state) {
      try {
        const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
        returnTo = stateData.returnTo || '/dashboard';
        console.log('[GitHub Callback] Parsed state, returnTo:', returnTo);
      } catch (e) {
        console.error('[GitHub Callback] Error parsing state:', e);
        returnTo = '/dashboard';
      }
    } else {
      console.log('[GitHub Callback] No state provided, using default returnTo');
    }

    // Determine final redirect based on user state
    let finalRedirect = returnTo;
    
    console.log('[GitHub Callback] Determining redirect...');
    console.log('[GitHub Callback] isNewUser:', isNewUser);
    console.log('[GitHub Callback] user.onboarding_completed:', user.onboarding_completed);
    console.log('[GitHub Callback] user.role:', user.role);
    console.log('[GitHub Callback] returnTo:', returnTo);

    // All users (including admins) follow the same flow
    // Admins can access /admin via navigation after login
    if (isNewUser || !user.onboarding_completed) {
      finalRedirect = '/onboarding';
      console.log('[GitHub Callback] Redirecting to onboarding (new user or incomplete onboarding)');
    } else if (returnTo === '/connect-linkedin') {
      finalRedirect = '/dashboard';
      console.log('[GitHub Callback] Coming from connect-linkedin, redirecting to dashboard');
    } else {
      console.log('[GitHub Callback] Using returnTo:', finalRedirect);
    }

    // Redirect with token in URL (will be stored in localStorage by client)
    // Don't pass user data in URL to avoid 431 errors (headers too large)
    const redirectUrl = new URL(finalRedirect, baseUrl);
    redirectUrl.searchParams.set('token', token); // Keep for backward compatibility

    console.log('[GitHub Callback] Final redirect URL:', redirectUrl.toString());
    console.log('[GitHub Callback] Redirect URL length:', redirectUrl.toString().length);

    // SECURITY: Set token in httpOnly cookie with SameSite for CSRF protection
    const response = NextResponse.redirect(redirectUrl);
    
    response.cookies.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('[GitHub Callback] Caught error:', error);
    console.error('[GitHub Callback] Error stack:', error instanceof Error ? error.stack : 'No stack');
    return NextResponse.redirect(new URL('/login?error=github_auth_error', baseUrl));
  }
}

