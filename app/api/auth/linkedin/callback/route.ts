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

    // Parse return URL from state and check for existing user token
    let returnTo = '/dashboard';
    let existingUserToken: string | null = null;
    let existingUserId: string | null = null;
    
    if (state) {
      try {
        const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
        returnTo = stateData.returnTo || '/dashboard';
        existingUserToken = stateData.userToken || null;
        console.log('[LinkedIn Callback] Parsed state, returnTo:', returnTo, 'hasExistingUserToken:', !!existingUserToken);
      } catch (e) {
        console.error('[LinkedIn Callback] Error parsing state:', e);
        returnTo = '/dashboard';
      }
    } else {
      console.log('[LinkedIn Callback] No state provided, using default returnTo');
    }
    
    // If user is already logged in (adding another account), verify token
    if (existingUserToken) {
      try {
        const { verifyToken } = await import('@/lib/auth');
        const payload = verifyToken(existingUserToken);
        existingUserId = payload?.userId || null;
        console.log('[LinkedIn Callback] Existing user detected:', existingUserId);
      } catch (e) {
        console.error('[LinkedIn Callback] Error verifying existing token:', e);
      }
    }

    console.log('[LinkedIn Callback] Checking if user exists...');
    
    // If adding account to existing logged-in user, skip user lookup by email
    let user = null;
    
    if (existingUserId) {
      // Adding account to existing logged-in user
      console.log('[LinkedIn Callback] Adding LinkedIn account to existing user:', existingUserId);
      
      user = await prisma.users.findUnique({
        where: { id: existingUserId },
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
      
      if (!user) {
        console.error('[LinkedIn Callback] Existing user not found:', existingUserId);
        return NextResponse.redirect(new URL('/dashboard?error=user_not_found', baseUrl));
      }
      
      // Check if this LinkedIn account is already connected to this user
      const existingLinkedInAccount = await prisma.linkedin_accounts.findFirst({
        where: {
          user_id: user.id,
          linkedin_id: linkedinUser.sub,
        },
      });
      
      if (existingLinkedInAccount) {
        console.log('[LinkedIn Callback] LinkedIn account already connected, updating tokens and profile');
        // Update tokens AND refresh profile data (name, email, avatar)
        await prisma.linkedin_accounts.update({
          where: { id: existingLinkedInAccount.id },
          data: {
            name: profileDataToCache.name,
            email: linkedinUser.email,
            avatar: profileDataToCache.avatar,
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token,
            token_expiry: tokenExpiry,
            is_active: true,
            updated_at: new Date(),
          },
        });
        
        // Generate new token and redirect
        const token = generateToken(user.id);
        const redirectUrl = new URL('/settings?tab=accounts&success=account_reconnected', baseUrl);
        redirectUrl.searchParams.set('token', token);
        
        const response = NextResponse.redirect(redirectUrl);
        response.cookies.set('auth-token', token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'strict',
          maxAge: 7 * 24 * 60 * 60,
          path: '/',
        });
        
        return response;
      }
      
      // Check account limit based on effective subscription tier (single source of truth)
      const accountCount = await prisma.linkedin_accounts.count({
        where: {
          user_id: user.id,
          is_active: true,
        },
      });

      const { getEffectivePlanForUser } = await import('@/lib/plan-limits');
      const effectivePlan = await getEffectivePlanForUser(user.id);
      const maxAccounts = effectivePlan?.plan.limits.linkedInAccounts ?? 1;

      if (accountCount >= maxAccounts) {
        console.log('[LinkedIn Callback] Account limit reached:', accountCount, '/', maxAccounts);
        return NextResponse.redirect(
          new URL(`/settings?tab=accounts&error=account_limit_reached&limit=${maxAccounts}`, baseUrl)
        );
      }
      
      // Check if this LinkedIn account is connected to a different user
      const linkedInAccountOnDifferentUser = await prisma.linkedin_accounts.findFirst({
        where: {
          linkedin_id: linkedinUser.sub,
          user_id: { not: user.id },
        },
      });
      
      if (linkedInAccountOnDifferentUser) {
        console.log('[LinkedIn Callback] LinkedIn account already connected to different user');
        return NextResponse.redirect(
          new URL('/settings?tab=accounts&error=account_already_connected', baseUrl)
        );
      }
      
      // Add new LinkedIn account to existing user
      await prisma.linkedin_accounts.create({
        data: {
          id: crypto.randomUUID(),
          user_id: user.id,
          linkedin_id: linkedinUser.sub,
          name: profileDataToCache.name,
          email: linkedinUser.email,
          avatar: profileDataToCache.avatar,
          access_token: tokenData.access_token,
          refresh_token: tokenData.refresh_token,
          token_expiry: tokenExpiry,
          is_primary: false, // Additional accounts are never primary
          is_active: true,
          account_type: 'personal',
          created_at: new Date(),
          updated_at: new Date(),
        },
      });
      
      // Log activity
      await prisma.activity_logs.create({
        data: {
          id: crypto.randomUUID(),
          user_id: user.id,
          action: 'linkedin_account_added',
          metadata: JSON.stringify({
            linkedin_id: linkedinUser.sub,
            account_name: profileDataToCache.name,
            account_email: linkedinUser.email,
          }),
        },
      });
      
      console.log('[LinkedIn Callback] New LinkedIn account added to existing user');
      
      // Generate new token and redirect to settings
      const token = generateToken(user.id);
      const redirectUrl = new URL('/settings?tab=accounts&success=account_added', baseUrl);
      redirectUrl.searchParams.set('token', token);
      
      const response = NextResponse.redirect(redirectUrl);
      response.cookies.set('auth-token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60,
        path: '/',
      });
      
      return response;
    }
    
    // Normal flow: Check if user exists by email or LinkedIn ID
    user = await prisma.users.findFirst({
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
      
      // Create or update entry in linkedin_accounts table
      console.log('[LinkedIn Callback] Creating/updating linkedin_accounts entry...');
      const existingLinkedInAccount = await prisma.linkedin_accounts.findFirst({
        where: {
          user_id: user.id,
          linkedin_id: linkedinUser.sub,
        },
      });

      if (existingLinkedInAccount) {
        // Update existing account
        await prisma.linkedin_accounts.update({
          where: { id: existingLinkedInAccount.id },
          data: {
            name: profileDataToCache.name,
            email: linkedinUser.email,
            avatar: profileDataToCache.avatar,
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token,
            token_expiry: tokenExpiry,
            is_active: true,
            updated_at: new Date(),
          },
        });
      } else {
        // Check if this should be the primary account (first account for user)
        const accountCount = await prisma.linkedin_accounts.count({
          where: { user_id: user.id },
        });

        const isPrimaryAccount = accountCount === 0;

        // Create new linkedin_accounts entry
        await prisma.linkedin_accounts.create({
          data: {
            id: crypto.randomUUID(),
            user_id: user.id,
            linkedin_id: linkedinUser.sub,
            name: profileDataToCache.name,
            email: linkedinUser.email,
            avatar: profileDataToCache.avatar,
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token,
            token_expiry: tokenExpiry,
            is_primary: isPrimaryAccount,
            is_active: true,
            account_type: 'personal',
            created_at: new Date(),
            updated_at: new Date(),
          },
        });
      }
      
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
      
      console.log('[LinkedIn Callback] User and linkedin_accounts updated successfully');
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
      
      // Create linkedin_accounts entry for new user (will be primary)
      console.log('[LinkedIn Callback] Creating linkedin_accounts entry for new user...');
      await prisma.linkedin_accounts.create({
        data: {
          id: crypto.randomUUID(),
          user_id: user.id,
          linkedin_id: linkedinUser.sub,
          name: profileDataToCache.name,
          email: linkedinUser.email,
          avatar: profileDataToCache.avatar,
          access_token: tokenData.access_token,
          refresh_token: tokenData.refresh_token,
          token_expiry: tokenExpiry,
          is_primary: true, // First account is always primary
          is_active: true,
          account_type: 'personal',
          created_at: new Date(),
          updated_at: new Date(),
        },
      });
      
      console.log('[LinkedIn Callback] New user and linkedin_accounts created successfully');
    }

    if (!user) {
      return NextResponse.redirect(new URL('/login?error=linkedin_auth_failed', baseUrl));
    }

    // Generate JWT token
    const token = generateToken(user.id);
    console.log('[LinkedIn Callback] JWT token generated, length:', token.length);

    // Determine final redirect based on user state
    // If user hasn't completed onboarding, redirect there
    // If user is new or coming from connect-linkedin page, go to onboarding
    let finalRedirect = returnTo;
    
    console.log('[LinkedIn Callback] Determining redirect...');
    console.log('[LinkedIn Callback] isNewUser:', isNewUser);
    console.log('[LinkedIn Callback] user.onboarding_completed:', user.onboarding_completed);
    console.log('[LinkedIn Callback] user.role:', user.role);
    console.log('[LinkedIn Callback] returnTo:', returnTo);
    
    // All users (including admins) follow the same flow
    // Admins can access /admin via navigation after login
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

