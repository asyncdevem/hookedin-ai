import cron from 'node-cron';
import { prisma } from './prisma';

let schedulerInitialized = false;

/**
 * Initialize the post scheduler
 * This runs every minute to check for posts that need to be published
 */
export function initializeScheduler() {
  if (schedulerInitialized) {
    console.log('Scheduler already initialized');
    return;
  }

  // Run every minute
  cron.schedule('* * * * *', async () => {
    console.log('[Scheduler] Checking for posts to publish...');
    
    try {
      await processScheduledPosts();
    } catch (error) {
      console.error('[Scheduler] Error processing scheduled posts:', error);
    }
  });

  schedulerInitialized = true;
  console.log('[Scheduler] Initialized - checking for posts every minute');
}

/**
 * Process all pending scheduled posts that are due
 */
async function processScheduledPosts() {
  const now = new Date();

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
    return;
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
          continue;
        }
      }

      // Get LinkedIn user URN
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
        continue;
      }

      const profile = await profileResponse.json();
      const authorUrn = `urn:li:person:${profile.sub}`;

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
            'com.linkedin.ugc.ShareContent': {
              shareCommentary: {
                text: scheduledPost.postContent,
              },
              shareMediaCategory: 'NONE',
            },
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
    } catch (error) {
      console.error(`[Scheduler] Error processing scheduled post ${scheduledPost.id}:`, error);
      await prisma.scheduledPost.update({
        where: { id: scheduledPost.id },
        data: {
          status: 'failed',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    }
  }
}

/**
 * Manually trigger post processing (for testing)
 */
export async function triggerScheduledPostProcessing() {
  console.log('[Scheduler] Manual trigger initiated');
  await processScheduledPosts();
}
