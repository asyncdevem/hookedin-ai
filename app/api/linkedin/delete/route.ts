import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';


function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  return payload?.userId || null;
}

export async function POST(req: NextRequest) {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { linkedinPostId } = await req.json();

    if (!linkedinPostId) {
      return NextResponse.json(
        { error: 'LinkedIn post ID is required' },
        { status: 400 }
      );
    }

    // Get user's LinkedIn access token
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: {
        linkedin_access_token: true,
        linkedin_refresh_token: true,
        linkedin_token_expiry: true,
      },
    });

    if (!user || !user.linkedin_access_token) {
      return NextResponse.json(
        { error: 'LinkedIn not connected' },
        { status: 400 }
      );
    }

    let accessToken = user.linkedin_access_token;

    // Check if token needs refresh
    if (user.linkedin_token_expiry && new Date(user.linkedin_token_expiry) < new Date()) {
      if (!user.linkedin_refresh_token) {
        return NextResponse.json(
          { error: 'LinkedIn token expired' },
          { status: 400 }
        );
      }

      // Refresh the token
      const refreshResponse = await fetch(
        'https://www.linkedin.com/oauth/v2/accessToken',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: user.linkedin_refresh_token,
            client_id: process.env.LINKEDIN_CLIENT_ID!,
            client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
          }),
        }
      );

      if (!refreshResponse.ok) {
        return NextResponse.json(
          { error: 'Failed to refresh LinkedIn token' },
          { status: 400 }
        );
      }

      const tokenData = await refreshResponse.json();
      accessToken = tokenData.access_token;

      // Update user's tokens
      await prisma.users.update({
        where: { id: userId },
        data: {
          linkedin_access_token: tokenData.access_token,
          linkedin_refresh_token: tokenData.refresh_token || user.linkedin_refresh_token,
          linkedin_token_expiry: new Date(Date.now() + tokenData.expires_in * 1000),
        },
      });
    }

    // Extract the share ID from the URN
    // Format: urn:li:share:7498825428451639297 -> 7498825428451639297
    const shareId = linkedinPostId.replace('urn:li:share:', '');

    // Delete the post from LinkedIn using UGC API
    const deleteResponse = await fetch(
      `https://api.linkedin.com/v2/ugcPosts/${encodeURIComponent(linkedinPostId)}`,
      {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'X-Restli-Protocol-Version': '2.0.0',
        },
      }
    );

    if (!deleteResponse.ok) {
      const errorText = await deleteResponse.text();
      console.error('[LinkedIn Delete] Failed:', errorText);
      
      // LinkedIn returns 204 on success, but sometimes 404 if already deleted
      if (deleteResponse.status === 404) {
        return NextResponse.json(
          { 
            success: true, 
            message: 'Post already deleted from LinkedIn or not found',
            warning: true 
          }
        );
      }

      return NextResponse.json(
        { error: `Failed to delete from LinkedIn: ${errorText}` },
        { status: deleteResponse.status }
      );
    }

    console.log(`[LinkedIn Delete] Successfully deleted post: ${linkedinPostId}`);

    return NextResponse.json({
      success: true,
      message: 'Post deleted from LinkedIn successfully',
    });
  } catch (error: any) {
    console.error('[LinkedIn Delete] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to delete post from LinkedIn' },
      { status: 500 }
    );
  }
}
