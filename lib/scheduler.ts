import { prisma } from './prisma';
import { buildLinkedInShareContent } from './linkedin-media';

/**
 * Clean up expired pending posts (drafts that were scheduled but never published)
 * Deletes posts that are more than 24 hours past their scheduled time
 */
async function cleanupExpiredPendingPosts() {
  const now = new Date();
  const gracePeriod = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
  const cutoffTime = new Date(now.getTime() - gracePeriod);

  try {
    const result = await prisma.scheduledPost.deleteMany({
      where: {
        status: 'pending',
        scheduledFor: {
          lt: cutoffTime, // Less than cutoff time (more than 24 hours ago)
        },
      },
    });

    if (result.count > 0) {
      console.log(`[Scheduler] Cleaned up ${result.count} expired pending post(s)`);
    }

    return result.count;
  } catch (error) {
    console.error('[Scheduler] Error cleaning up expired posts:', error);
    return 0;
  }
}

/**
 * Process all pending scheduled posts that are due
 * Returns statistics about processed posts
 */
export async function processScheduledPosts() {
  const now = new Date();
  let processed = 0;
  let failed = 0;

  // First, clean up expired pending posts
  await cleanupExpiredPendingPosts();

  // Find all pending posts that should be posted now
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
    console.log('[Scheduler] No posts to process');
    return { processed: 0, failed: 0 };
  }

  console.log(`[Scheduler] Processing ${postsToProcess.length} post(s)`);

  for (const scheduledPost of postsToProcess) {
    try {
      const user = scheduledPost.user;

      // Check if user has LinkedIn connected
      if (!user.linkedinId || !user.linkedinAccessToken) {
        await prisma.scheduledPost.update({
          where: { id: scheduledPost.id },
          data: {
            status: 'failed',
            errorMessage: 'LinkedIn account not connected',
          },
        });
        console.error(`[Scheduler] Post ${scheduledPost.id}: LinkedIn not connected`);
        failed++;
        continue;
      }

      // Check if token is expired and try to refresh
      let accessToken = user.linkedinAccessToken;
      if (user.linkedinTokenExpiry && new Date(user.linkedinTokenExpiry) < now) {
        // Try to refresh token
        if (user.linkedinRefreshToken) {
          try {
            const tokenResponse = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: new URLSearchParams({
                grant_type: 'refresh_token',
                refresh_token: user.linkedinRefreshToken,
                client_id: process.env.LINKEDIN_CLIENT_ID!,
                client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
              }),
            });

            const tokenData = await tokenResponse.json();

            if (tokenData.access_token) {
              accessToken = tokenData.access_token;
              const tokenExpiry = new Date(Date.now() + (tokenData.expires_in * 1000));

              // Update user with new tokens
              await prisma.user.update({
                where: { id: user.id },
                data: {
                  linkedinAccessToken: tokenData.access_token,
                  linkedinRefreshToken: tokenData.refresh_token || user.linkedinRefreshToken,
                  linkedinTokenExpiry: tokenExpiry,
                },
              });
              console.log(`[Scheduler] Refreshed LinkedIn token for user ${user.id}`);
            } else {
              throw new Error('Failed to refresh token');
            }
          } catch (refreshError) {
            await prisma.scheduledPost.update({
              where: { id: scheduledPost.id },
              data: {
                status: 'failed',
                errorMessage: 'LinkedIn token expired and refresh failed',
              },
            });
            console.error(`[Scheduler] Post ${scheduledPost.id}: Token refresh failed`);
            failed++;
            continue;
          }
        } else {
          await prisma.scheduledPost.update({
            where: { id: scheduledPost.id },
            data: {
              status: 'failed',
              errorMessage: 'LinkedIn token expired and no refresh token available',
            },
          });
          console.error(`[Scheduler] Post ${scheduledPost.id}: Token expired, no refresh token`);
          failed++;
          continue;
        }
      }

      // Determine the author URN based on whether posting as organization or personal
      let authorUrn: string;

      if (scheduledPost.postAsPage && scheduledPost.organizationId) {
        // Post as organization
        authorUrn = scheduledPost.organizationId;
        console.log(`[Scheduler] Posting as organization: ${scheduledPost.organizationName} (${authorUrn})`);
      } else {
        // Post as personal profile - get LinkedIn user URN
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
          console.error(`[Scheduler] Post ${scheduledPost.id}: Failed to get LinkedIn profile`);
          failed++;
          continue;
        }

        const profile = await profileResponse.json();
        authorUrn = `urn:li:person:${profile.sub}`;
        console.log(`[Scheduler] Posting as personal profile: ${authorUrn}`);
      }

      // Build media data if present
      const mediaData = scheduledPost.hasMedia && scheduledPost.mediaType && scheduledPost.mediaUrl
        ? {
            type: scheduledPost.mediaType as 'image' | 'video' | 'document' | 'article',
            url: scheduledPost.mediaUrl,
            title: scheduledPost.mediaTitle || undefined,
            description: scheduledPost.mediaDescription || undefined,
            thumbnail: scheduledPost.mediaThumbnail || undefined,
          }
        : null;

      // Build share content with media handling
      const shareContent = await buildLinkedInShareContent(
        accessToken,
        authorUrn,
        scheduledPost.postContent,
        mediaData
      );

      // Create post on LinkedIn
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
        console.error(`[Scheduler] Post ${scheduledPost.id}: LinkedIn API error`, errorData);
        failed++;
        continue;
      }

      const postData = await postResponse.json();

      // Update scheduled post as posted
      await prisma.scheduledPost.update({
        where: { id: scheduledPost.id },
        data: {
          status: 'posted',
          linkedinPostId: postData.id,
        },
      });

      console.log(`[Scheduler] Successfully posted ${scheduledPost.id} to LinkedIn`);
      processed++;
    } catch (error) {
      console.error(`[Scheduler] Error processing scheduled post ${scheduledPost.id}:`, error);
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

  console.log(`[Scheduler] Completed: ${processed} posted, ${failed} failed`);
  return { processed, failed };
}
