import { NextRequest, NextResponse } from 'next/server';
import { verifySignatureAppRouter } from '@upstash/qstash/nextjs';
import { prisma } from '@/lib/prisma';
import { deleteFromS3 } from '@/lib/s3';
import { getPlanById } from '@/config/pricing';
import { getEffectiveTier } from '@/lib/subscription';
import { sendEmail, getMediaRetentionWarningEmailTemplate } from '@/lib/email';

// Force dynamic rendering - prevent build-time execution
export const dynamic = 'force-dynamic';

const WARNING_DAYS = 7;

/**
 * QStash Cron Job: Media Retention Enforcement
 *
 * Schedule: 0 3 * * * (Daily at 03:00 UTC)
 * URL: https://yourdomain.com/api/cron/media-retention
 * Method: POST
 *
 * 1. Sends a 7-day warning email for files approaching expiration (once per file).
 * 2. Deletes expired files from S3 and media_library.
 * 3. Always keeps files attached to future pending scheduled posts.
 */
async function handler(_req: NextRequest) {
  try {
    const now = new Date();
    let warnedFiles = 0;
    let warnedUsers = 0;
    let deletedFiles = 0;
    let skippedProtected = 0;
    const errors: Array<{ mediaId: string; error: string }> = [];

    const users = await prisma.users.findMany({
      where: {
        is_active: true,
        media_library: { some: {} },
      },
      select: {
        id: true,
        email: true,
        name: true,
        subscription_tier: true,
        subscription_status: true,
        subscription_ends_at: true,
        subscription_end_date: true,
      },
    });

    for (const user of users) {
      const endsAt = user.subscription_ends_at ?? user.subscription_end_date ?? null;
      const tier = getEffectiveTier(user.subscription_tier, user.subscription_status, endsAt);
      const plan = getPlanById(tier);
      const retentionMonths = plan.limits.mediaRetentionMonths;

      const deleteCutoff = new Date(now);
      deleteCutoff.setUTCMonth(deleteCutoff.getUTCMonth() - retentionMonths);

      const warnCutoff = new Date(deleteCutoff);
      warnCutoff.setUTCDate(warnCutoff.getUTCDate() + WARNING_DAYS);

      // Protect media attached to future pending scheduled posts
      const scheduledMedia = await prisma.scheduled_posts.findMany({
        where: {
          user_id: user.id,
          status: 'pending',
          scheduled_for: { gt: now },
          has_media: true,
          media_url: { not: null },
        },
        select: { media_url: true },
      });
      const protectedUrls = new Set(
        scheduledMedia.map((p) => p.media_url).filter((u): u is string => Boolean(u))
      );

      // 1. Delete expired media (excluding protected scheduled post media)
      const expiredItems = await prisma.media_library.findMany({
        where: {
          user_id: user.id,
          created_at: { lt: deleteCutoff },
        },
        select: { id: true, file_url: true },
      });

      const bucketSegment = process.env.S3_BUCKET ? `/${process.env.S3_BUCKET}/` : null;
      for (const item of expiredItems) {
        if (protectedUrls.has(item.file_url)) {
          skippedProtected++;
          continue;
        }
        try {
          if (bucketSegment && item.file_url.includes(bucketSegment)) {
            const key = item.file_url.split(bucketSegment)[1];
            if (key) {
              await deleteFromS3(key);
            }
          }
          await prisma.media_library.delete({ where: { id: item.id } });
          deletedFiles++;
        } catch (err) {
          errors.push({
            mediaId: item.id,
            error: err instanceof Error ? err.message : 'Delete failed',
          });
        }
      }

      // 2. Send 7-day warning email once per expiring file
      const expiringSoon = await prisma.media_library.findMany({
        where: {
          user_id: user.id,
          created_at: { gte: deleteCutoff, lt: warnCutoff },
          retention_warning_sent_at: null,
        },
        select: { id: true, file_url: true },
      });

      const warnable = expiringSoon.filter((item) => !protectedUrls.has(item.file_url));
      if (warnable.length > 0) {
        const template = getMediaRetentionWarningEmailTemplate({
          userName: user.name,
          planName: plan.name,
          retentionMonths,
          fileCount: warnable.length,
        });
        const emailResult = await sendEmail({
          to: user.email,
          subject: `HookedIn: ${warnable.length} media file${warnable.length === 1 ? '' : 's'} expiring in 7 days`,
          html: template.html,
          text: template.text,
        });
        if (emailResult.success) {
          await prisma.media_library.updateMany({
            where: { id: { in: warnable.map((w) => w.id) } },
            data: { retention_warning_sent_at: now },
          });
          await prisma.user_notifications.create({
            data: {
              id: crypto.randomUUID(),
              user_id: user.id,
              type: 'media_retention_warning',
              title: 'Media files expiring soon',
              message: `${warnable.length} media file${warnable.length === 1 ? '' : 's'} will be removed in 7 days (${retentionMonths}-month retention on ${plan.name}). Files used by upcoming scheduled posts are kept automatically.`,
            },
          });
          warnedFiles += warnable.length;
          warnedUsers++;
        }
      }
    }

    return NextResponse.json({
      success: true,
      summary: {
        timestamp: now.toISOString(),
        usersChecked: users.length,
        warnedUsers,
        warnedFiles,
        deletedFiles,
        skippedProtected,
        errorCount: errors.length,
        errors: errors.length > 0 ? errors : undefined,
      },
    });
  } catch (error) {
    console.error('Fatal error in media retention cron:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to enforce media retention',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export const POST = verifySignatureAppRouter(handler);
