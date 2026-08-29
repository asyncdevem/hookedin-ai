import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';

const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID;
const LINKEDIN_CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET;

export async function POST(req: NextRequest) {
  try {
    // Verify authentication
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    // Get user with LinkedIn credentials
    const user = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        linkedinRefreshToken: true,
      },
    });

    if (!user || !user.linkedinRefreshToken) {
      return NextResponse.json(
        { error: 'No LinkedIn refresh token found' },
        { status: 400 }
      );
    }

    // Refresh the access token
    const tokenResponse = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: user.linkedinRefreshToken,
        client_id: LINKEDIN_CLIENT_ID!,
        client_secret: LINKEDIN_CLIENT_SECRET!,
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenData.access_token) {
      return NextResponse.json(
        { error: 'Failed to refresh LinkedIn token' },
        { status: 400 }
      );
    }

    // Calculate token expiry
    const tokenExpiry = new Date(Date.now() + (tokenData.expires_in * 1000));

    // Update user with new tokens
    await prisma.users.update({
      where: { id: user.id },
      data: {
        linkedinAccessToken: tokenData.access_token,
        linkedinRefreshToken: tokenData.refresh_token || user.linkedinRefreshToken,
        linkedinTokenExpiry: tokenExpiry,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'LinkedIn token refreshed successfully',
    });
  } catch (error) {
    console.error('LinkedIn token refresh error:', error);
    return NextResponse.json(
      { error: 'Failed to refresh LinkedIn token' },
      { status: 500 }
    );
  }
}

