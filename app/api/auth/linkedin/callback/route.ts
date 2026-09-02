import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateToken } from '@/lib/auth';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID;
const LINKEDIN_CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET;
const LINKEDIN_REDIRECT_URI = process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:3000/api/auth/linkedin/callback';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;

  console.log('[LinkedIn Callback] Starting - code:', !!code, 'state:', !!state, 'baseUrl:', baseUrl);
  console.log('[LinkedIn Callback] Full URL:', req.url);

  if (!code) {
    console.log('[LinkedIn Callback] No code provided, redirecting to login with error');
    return NextResponse.redirect(new URL('/login?error=linkedin_auth_failed', baseUrl));
  }

  try {
    console.log('[LinkedIn Callback] Exchanging code for access token...');
    console.log('[LinkedIn Callback] Using redirect URI:', LINKEDIN_REDIRECT_URI);
    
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
    console.log('[LinkedIn Callback] Token response status:', tokenResponse.status);
    console.log('[LinkedIn Callback] Token response:', { 
      hasAccessToken: !!tokenData.access_token,
      hasRefreshToken: !!tokenData.refresh_token,
      expiresIn: tokenData.expires_in,
      error: tokenData.error,
      errorDescription: tokenData.error_description
    });

    if (!tokenData.access_token) {
      console.log('[LinkedIn Callback] No access token received, full response:', JSON.stringify(tokenData));
      return NextResponse.redirect(new URL('/login?error=linkedin_token_failed', baseUrl));
    }

    console.log('[LinkedIn Callback] Fetching user info from LinkedIn...');
    // Get user info from LinkedIn using OpenID Connect userinfo endpoint
    const userResponse = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: {
        'Authorization': `Bearer ${tokenData.access_token}`,
      },
    });

    const linkedinUser = await userResponse.json();
    console.log('[LinkedIn Callback] User response status:', userResponse.status);
    console.log('[LinkedIn Callback] LinkedIn user data:', {
      hasSub: !!linkedinUser.sub,
      hasEmail: !!linkedinUser.email,
      hasName: !!linkedinUser.name,
      hasPicture: !!linkedinUser.picture,
      error: linkedinUser.error
    });

    if (!linkedinUser.email) {
      console.log('[LinkedIn Callback] No email in LinkedIn response, full response:', JSON.stringify(linkedinUser));
      return NextResponse.redirect(new URL('/login?error=no_email', baseUrl));
    }

    // Prepare profile data to cache
    const profileDataToCache = {
      name: linkedinUser.name || linkedinUser.given_name + ' ' + linkedinUser.family_name,
      avatar: linkedinUser.picture,
      linkedin_profile_url: linkedinUser.profile, // LinkedIn profile URL if available
      profile_last_synced: new Date(), // Cache timestamp
    };

    // Calculate token expiry
    const tokenExpiry = new Date(Date.now() + (tokenData.expires_in * 1000));

    console.log('[LinkedIn Callback] Checking if user exists...');
    // Check if user exists by email or LinkedIn ID
    let user = await prisma.users.findFirst({
      where: {
        OR: [
          { email: linkedinUser.email },
          { linkedin_id: linkedinUser.sub },
        ],
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        role: true,
        linkedin_id: true,
        linkedin_access_token: true,
        linkedin_refresh_token: true,
        linkedin_token_expiry: true,
        subscription_tier: true,
        subscription_status: true,
        credits_remaining: true,
        credits_total: true,
        credits_reset_date: true,
        email_verified: true,
        onboarding_completed: true,
        last_login_at: true,
        password: true, // Check if user has password (email/password account)
      },
    });

    let isNewUser = false;
    let accountLinked = false;

    if (user) {
      console.log('[LinkedIn Callback] User exists, updating...');
      console.log('[LinkedIn Callback] User onboarding status:', user.onboarding_completed);
      
      // Check if this is an account linking scenario
      // User exists with email but no LinkedIn ID (email/password account)
      if (!user.linkedin_id && user.password) {
        console.log('[LinkedIn Callback] Linking LinkedIn to existing email/password account');
        accountLinked = true;
      }
      
      // Update existing user with LinkedIn info
      // Also mark email as verified (LinkedIn already verified it)
      // Use cached profile data - no need to fetch again
      user = await prisma.users.update({
        where: { id: user.id },
        data: {
          linkedin_id: linkedinUser.sub,
          linkedin_access_token: tokenData.access_token,
          linkedin_refresh_token: tokenData.refresh_token,
          linkedin_token_expiry: tokenExpiry,
          name: user.name || profileDataToCache.name, // Keep existing name if set, else use LinkedIn
          avatar: profileDataToCache.avatar, // Always update avatar from LinkedIn
          email_verified: true, // LinkedIn already verified the email
          last_login_at: new Date(),
          updated_at: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          password: true, // Include password field
          avatar: true,
          role: true,
          linkedin_id: true,
          linkedin_access_token: true,
          linkedin_refresh_token: true,
          linkedin_token_expiry: true,
          subscription_tier: true,
          subscription_status: true,
          credits_remaining: true,
          credits_total: true,
          credits_reset_date: true,
          email_verified: true,
          onboarding_completed: true,
          last_login_at: true,
        },
      });
      
      if (accountLinked) {
        // Log account linking
        await prisma.activity_logs.create({
          data: {
            id: crypto.randomUUID(),
            user_id: user.id,
            action: 'linkedin_account_linked',
            metadata: JSON.stringify({ 
              email: user.email,
              linkedinId: linkedinUser.sub 
            }),
          },
        });
      }
      
      console.log('[LinkedIn Callback] User updated successfully, onboarding status:', user.onboarding_completed);
    } else {
      console.log('[LinkedIn Callback] Creating new user...');
      // Create new user with cached LinkedIn profile data
      isNewUser = true;
      user = await prisma.users.create({
        data: {
          id: crypto.randomUUID(),
          email: linkedinUser.email,
          linkedin_id: linkedinUser.sub,
          linkedin_access_token: tokenData.access_token,
          linkedin_refresh_token: tokenData.refresh_token,
          linkedin_token_expiry: tokenExpiry,
          name: profileDataToCache.name,
          avatar: profileDataToCache.avatar,
          // OAuth users don't need password - omit it to use the default null from schema
          email_verified: true, // LinkedIn already verified the email
          onboarding_completed: false, // New users need to complete onboarding
          last_login_at: new Date(),
          updated_at: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          avatar: true,
          role: true,
          linkedin_id: true,
          linkedin_access_token: true,
          linkedin_refresh_token: true,
          linkedin_token_expiry: true,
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
      console.log('[LinkedIn Callback] New user created successfully');
    }

    if (!user) {
      return NextResponse.redirect(new URL('/login?error=linkedin_auth_failed', baseUrl));
    }

    // Generate JWT token
    const token = generateToken(user.id);
    console.log('[LinkedIn Callback] JWT token generated, length:', token.length);

    // Parse return URL from state
    let returnTo = '/dashboard';
    if (state) {
      try {
        const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
        returnTo = stateData.returnTo || '/dashboard';
        console.log('[LinkedIn Callback] Parsed state, returnTo:', returnTo);
      } catch (e) {
        console.error('[LinkedIn Callback] Error parsing state:', e);
        returnTo = '/dashboard';
      }
    } else {
      console.log('[LinkedIn Callback] No state provided, using default returnTo');
    }

    // Determine final redirect based on user state
    // If user hasn't completed onboarding, redirect there
    // If user is new or coming from connect-linkedin page, go to onboarding
    let finalRedirect = returnTo;
    
    console.log('[LinkedIn Callback] Determining redirect...');
    console.log('[LinkedIn Callback] isNewUser:', isNewUser);
    console.log('[LinkedIn Callback] user.onboarding_completed:', user.onboarding_completed);
    console.log('[LinkedIn Callback] returnTo:', returnTo);
    
    if (isNewUser || !user.onboarding_completed) {
      finalRedirect = '/onboarding';
      console.log('[LinkedIn Callback] Redirecting to onboarding (new user or incomplete onboarding)');
    } else if (returnTo === '/connect-linkedin') {
      // User just connected LinkedIn, redirect to onboarding or dashboard
      finalRedirect = user.onboarding_completed ? '/dashboard' : '/onboarding';
      console.log('[LinkedIn Callback] Coming from connect-linkedin, redirecting to:', finalRedirect);
    } else {
      console.log('[LinkedIn Callback] Using returnTo:', finalRedirect);
    }

    // SECURITY: Set token in httpOnly cookie with SameSite for CSRF protection
    const redirectUrl = new URL(finalRedirect, baseUrl);
    redirectUrl.searchParams.set('token', token); // Keep for backward compatibility

    console.log('[LinkedIn Callback] Final redirect URL:', redirectUrl.toString());
    console.log('[LinkedIn Callback] Redirect URL length:', redirectUrl.toString().length);
    
    const response = NextResponse.redirect(redirectUrl);
    
    // Set httpOnly cookie
    response.cookies.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/',
    });
    
    return response;
  } catch (error) {
    console.error('[LinkedIn Callback] Caught error:', error);
    console.error('[LinkedIn Callback] Error stack:', error instanceof Error ? error.stack : 'No stack');
    return NextResponse.redirect(new URL('/login?error=linkedin_auth_error', baseUrl));
  }
}

