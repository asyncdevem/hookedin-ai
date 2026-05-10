import { NextRequest, NextResponse } from 'next/server';

const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID;
const LINKEDIN_REDIRECT_URI = process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:3000/api/auth/linkedin/callback';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const returnTo = searchParams.get('returnTo') || '/dashboard';

  if (!LINKEDIN_CLIENT_ID) {
    return NextResponse.json({ error: 'LinkedIn OAuth not configured' }, { status: 500 });
  }

  // Ensure returnTo is a valid path
  const validReturnTo = returnTo.startsWith('/') ? returnTo : '/dashboard';
  const state = Buffer.from(JSON.stringify({ returnTo: validReturnTo })).toString('base64');
  
  // Request OpenID Connect scopes (now available with "Sign In with LinkedIn using OpenID Connect" product)
  // and posting permissions from "Share on LinkedIn" product
  const scope = 'openid profile email w_member_social';
  
  const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${LINKEDIN_CLIENT_ID}&redirect_uri=${encodeURIComponent(LINKEDIN_REDIRECT_URI)}&scope=${encodeURIComponent(scope)}&state=${state}`;

  return NextResponse.redirect(linkedinAuthUrl);
}
