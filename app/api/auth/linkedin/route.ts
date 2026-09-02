import { NextRequest, NextResponse } from 'next/server';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID;
const LINKEDIN_REDIRECT_URI = process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:3000/api/auth/linkedin/callback';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const returnTo = searchParams.get('returnTo') || '/dashboard';

  console.log('[LinkedIn OAuth] Initiating OAuth flow, returnTo:', returnTo);

  if (!LINKEDIN_CLIENT_ID) {
    console.log('[LinkedIn OAuth] Missing LINKEDIN_CLIENT_ID');
    return NextResponse.json({ error: 'LinkedIn OAuth not configured' }, { status: 500 });
  }

  // Check if user is already logged in (from Authorization header or cookie)
  const authHeader = req.headers.get('authorization');
  const cookieToken = req.cookies.get('auth-token')?.value;
  const userToken = authHeader?.replace('Bearer ', '') || cookieToken;
  
  console.log('[LinkedIn OAuth] User token found:', !!userToken);

  // Ensure returnTo is a valid path
  const validReturnTo = returnTo.startsWith('/') ? returnTo : '/dashboard';
  const state = Buffer.from(JSON.stringify({ 
    returnTo: validReturnTo,
    userToken: userToken || null, // Pass existing user token if adding account
  })).toString('base64');
  
  console.log('[LinkedIn OAuth] State created:', { returnTo: validReturnTo, hasUserToken: !!userToken });
  
  // Request OpenID Connect scopes (now available with "Sign In with LinkedIn using OpenID Connect" product)
  // and posting permissions from "Share on LinkedIn" product
  // 
  // ANALYTICS SCOPE (REMOVED):
  // r_member_postAnalytics: Read post analytics (requires "Creator Analytics" product)
  // This scope has been removed as the app no longer uses it.
  // 
  // OPTIONAL SCOPES (require "Community Management API" product approval):
  // w_organization_social: Post to organization pages
  // r_organization_social: Read organization data
  // 
  // For now, request basic scopes only. Add organization scopes after LinkedIn approval.
  const scope = 'openid profile email w_member_social';
  
  // Uncomment the line below after LinkedIn approves "Community Management API" product:
  // const scope = 'openid profile email w_member_social w_organization_social r_organization_social';
  
  const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${LINKEDIN_CLIENT_ID}&redirect_uri=${encodeURIComponent(LINKEDIN_REDIRECT_URI)}&scope=${encodeURIComponent(scope)}&state=${state}`;

  console.log('[LinkedIn OAuth] Redirecting to LinkedIn:', linkedinAuthUrl.substring(0, 100) + '...');
  return NextResponse.redirect(linkedinAuthUrl);
}

