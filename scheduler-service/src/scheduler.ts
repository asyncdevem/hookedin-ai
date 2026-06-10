import { PrismaClient } from '@prisma/client';
import logger from './logger.js';

const prisma = new PrismaClient();

interface MediaData {
  type: 'image' | 'video' | 'document' | 'article';
  url: string;
  title?: string;
  description?: string;
  thumbnail?: string;
}

/**
 * Build LinkedIn share content with media support
 */
async function buildLinkedInShareContent(
  accessToken: string,
  authorUrn: string,
  text: string,
  media: MediaData | null
): Promise<any> {
  if (!media) {
    return {
      shareCommentary: { text },
      shareMediaCategory: 'NONE',
    };
  }

  // For images, upload to LinkedIn
  if (media.type === 'image' && media.url.startsWith('data:')) {
    try {
      const assetUrn = await uploadImageToLinkedIn(accessToken, authorUrn, media.url);
      return {
        shareCommentary: { text },
        shareMediaCategory: 'IMAGE',
        media: [
          {
            status: 'READY',
            description: media.description ? { text: media.description } : undefined,
            title: media.title ? { text: media.title } : undefined,
            media: assetUrn,
          },
        ],
      };
    } catch (error) {
      logger.error('Image upload failed, falling back to text-only', error);
      return {
        shareCommentary: { text },
        shareMediaCategory: 'NONE',
      };
    }
  }

  // For articles and other links
  if (media.type === 'article' || media.url) {
    return {
      shareCommentary: { text },
      shareMediaCategory: 'ARTICLE',
      media: [
        {
          status: 'READY',
          description: media.description ? { text: media.description } : { text: '' },
          originalUrl: media.url,
          title: media.title ? { text: media.title } : { text: '' },
        },
      ],
    };
  }

  return {
    shareCommentary: { text },
    shareMediaCategory: 'NONE',
  };
}

/**
 * Upload image to LinkedIn
 */
async function uploadImageToLinkedIn(
  accessToken: string,
  authorUrn: string,
  base64DataUrl: string
): Promise<string> {
  const matches = base64DataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!matches) {
    throw new Error('Invalid base64 data URL');
  }

  const mimeType = matches[1];
  const base64Data = matches[2];
  const binaryData = Buffer.from(base64Data, 'base64');

  // Step 1: Register upload
  const registerResponse = await fetch(
    'https://api.linkedin.com/v2/assets?action=registerUpload',
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        registerUploadRequest: {
          recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
          owner: authorUrn,
          serviceRelationships: [
            {
              relationshipType: 'OWNER',
              identifier: 'urn:li:userGeneratedContent',
            },
          ],
        },
      }),
    }
  );

  if (!registerResponse.ok) {
    throw new Error(`Failed to register image upload: ${registerResponse.status}`);
  }

  const registerData = await registerResponse.json() as any;
  const uploadUrl =
    registerData.value?.uploadMechanism?.[
      'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'
    ]?.uploadUrl;
  const asset = registerData.value?.asset;

  if (!uploadUrl || !asset) {
    throw new Error('Invalid upload registration response');
  }

  // Step 2: Upload binary
  const uploadResponse = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': mimeType,
    },
    body: binaryData,
  });

  if (!uploadResponse.ok) {
    throw new Error(`Failed to upload image: ${uploadResponse.status}`);
  }

  return asset;
}

/**
 * Clean up expired pending posts (more than 24 hours past scheduled time)
 */
async function cleanupExpiredPendingPosts(): Promise<number> {
  const now = new Date();
  const gracePeriod = 24 * 60 * 60 * 1000; // 24 hours
  const cutoffTime = new Date(now.getTime() - gracePeriod);

  try {
    const result = await prisma.scheduledPost.deleteMany({
      where: {
        status: 'pending',
        scheduledFor: {
          lt: cutoffTime,
        },
      },
    });

    if (result.count > 0) {
      logger.info(`Cleaned up ${result.count} expired pending post(s)`);
    }

    return result.count;
  } catch (error) {
    logger.error('Error cleaning up expired posts', error);
    return 0;
  }
}

/**
 * Refresh LinkedIn access token
 */
async function refreshLinkedInToken(
  userId: string,
  refreshToken: string
): Promise<string | null> {
  try {
    const tokenResponse = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: process.env.LINKEDIN_CLIENT_ID!,
        client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
      }),
    });

    const tokenData = await tokenResponse.json() as any;

    if (tokenData.access_token) {
      const tokenExpiry = new Date(Date.now() + (tokenData.expires_in * 1000));

      await prisma.user.update({
        where: { id: userId },
        data: {
          linkedinAccessToken: tokenData.access_token,
          linkedinRefreshToken: tokenData.refresh_token || refreshToken,
          linkedinTokenExpiry: tokenExpiry,
        },
      });

      logger.info(`Refreshed LinkedIn token for user ${userId}`);
      return tokenData.access_token;
    }

    return null;
  } catch (error) {
    logger.error('Failed to refresh LinkedIn token', error);
    return null;
  }
}

/**
 * Process all pending scheduled posts
 */
export async function processScheduledPosts(): Promise<{ processed: number; failed: number }> {
  const now = new Date();
  let processed = 0;
  let failed = 0;

  // Clean up expired posts
  await cleanupExpiredPendingPosts();

  // Find posts to process
  const postsToProcess = await prisma.scheduledPost.findMany({
    where: {
      status: 'pending',
      scheduledFor: {
        lte: now,
      },
    },
    include: {
      user: {
        select: {
          id: true,
          linkedinId: true,
          linkedinAccessToken: true,
          linkedinRefreshToken: true,
          linkedinTokenExpiry: true,
        },
      },
    },
  });

  if (postsToProcess.length === 0) {
    logger.debug('No posts to process');
    return { processed: 0, failed: 0 };
  }

  logger.info(`Processing ${postsToProcess.length} post(s)`);

  for (const scheduledPost of postsToProcess) {
    try {
      const user = scheduledPost.user;

      // Check LinkedIn connection
      if (!user.linkedinId || !user.linkedinAccessToken) {
        await prisma.scheduledPost.update({
          where: { id: scheduledPost.id },
          data: {
            status: 'failed',
            errorMessage: 'LinkedIn account not connected',
          },
        });
        logger.error(`Post ${scheduledPost.id}: LinkedIn not connected`);
        failed++;
        continue;
      }

      // Check and refresh token if needed
      let accessToken = user.linkedinAccessToken;
      if (user.linkedinTokenExpiry && new Date(user.linkedinTokenExpiry) < now) {
        if (user.linkedinRefreshToken) {
          const newToken = await refreshLinkedInToken(user.id, user.linkedinRefreshToken);
          if (newToken) {
            accessToken = newToken;
          } else {
            await prisma.scheduledPost.update({
              where: { id: scheduledPost.id },
              data: {
                status: 'failed',
                errorMessage: 'LinkedIn token expired and refresh failed',
              },
            });
            logger.error(`Post ${scheduledPost.id}: Token refresh failed`);
            failed++;
            continue;
          }
        } else {
          await prisma.scheduledPost.update({
            where: { id: scheduledPost.id },
            data: {
              status: 'failed',
              errorMessage: 'LinkedIn token expired, no refresh token',
            },
          });
          logger.error(`Post ${scheduledPost.id}: Token expired, no refresh token`);
          failed++;
          continue;
        }
      }

      // Determine author URN
      let authorUrn: string;

      if (scheduledPost.postAsPage && scheduledPost.organizationId) {
        authorUrn = scheduledPost.organizationId;
        logger.debug(`Posting as organization: ${scheduledPost.organizationName}`);
      } else {
        const profileResponse = await fetch('https://api.linkedin.com/v2/userinfo', {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        });

        if (!profileResponse.ok) {
          await prisma.scheduledPost.update({
            where: { id: scheduledPost.id },
            data: {
              status: 'failed',
              errorMessage: 'Failed to get LinkedIn profile',
            },
          });
          logger.error(`Post ${scheduledPost.id}: Failed to get profile`);
          failed++;
          continue;
        }

        const profile = await profileResponse.json() as any;
        authorUrn = `urn:li:person:${profile.sub}`;
        logger.debug(`Posting as personal profile: ${authorUrn}`);
      }

      // Build media data
      const mediaData = scheduledPost.hasMedia && scheduledPost.mediaType && scheduledPost.mediaUrl
        ? {
            type: scheduledPost.mediaType as 'image' | 'video' | 'document' | 'article',
            url: scheduledPost.mediaUrl,
            title: scheduledPost.mediaTitle || undefined,
            description: scheduledPost.mediaDescription || undefined,
            thumbnail: scheduledPost.mediaThumbnail || undefined,
          }
        : null;

      // Build share content
      const shareContent = await buildLinkedInShareContent(
        accessToken,
        authorUrn,
        scheduledPost.postContent,
        mediaData
      );

      // Post to LinkedIn
      const postResponse = await fetch('https://api.linkedin.com/v2/ugcPosts', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0',
        },
        body: JSON.stringify({
          author: authorUrn,
          lifecycleState: 'PUBLISHED',
          specificContent: {
            'com.linkedin.ugc.ShareContent': shareContent,
          },
          visibility: {
            'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
          },
        }),
      });

      if (!postResponse.ok) {
        const errorData = await postResponse.json();
        await prisma.scheduledPost.update({
          where: { id: scheduledPost.id },
          data: {
            status: 'failed',
            errorMessage: JSON.stringify(errorData),
          },
        });
        logger.error(`Post ${scheduledPost.id}: LinkedIn API error`, errorData);
        failed++;
        continue;
      }

      const postData = await postResponse.json() as any;

      // Update as posted
      await prisma.scheduledPost.update({
        where: { id: scheduledPost.id },
        data: {
          status: 'posted',
          linkedinPostId: postData.id,
        },
      });

      logger.info(`Successfully posted ${scheduledPost.id} to LinkedIn`);
      processed++;
    } catch (error) {
      logger.error(`Error processing post ${scheduledPost.id}`, error);
      await prisma.scheduledPost.update({
        where: { id: scheduledPost.id },
        data: {
          status: 'failed',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
      failed++;
    }
  }

  logger.info(`Completed: ${processed} posted, ${failed} failed`);
  return { processed, failed };
}

// Allow running scheduler directly
if (import.meta.url === `file://${process.argv[1]}`) {
  processScheduledPosts()
    .then((result) => {
      logger.info('Scheduler run complete', result);
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Scheduler run failed', error);
      process.exit(1);
    });
}
