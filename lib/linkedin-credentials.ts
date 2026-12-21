import { prisma } from './prisma';

// Resolves which LinkedIn access token and author URN to use when publishing.
//
// Users can connect several LinkedIn profiles (linkedin_accounts). Older
// accounts only have the token stored on the users row. Order of preference:
//   1. The account the caller asked for (must belong to the user and be active)
//   2. The user's primary active account
//   3. The legacy token on the users row

export interface LinkedInCredentials {
  accessToken: string;
  /** urn:li:person:<id>, the default author for personal posts */
  personUrn: string;
  /** linkedin_accounts.id that was used, or null for the legacy token */
  accountId: string | null;
  accountName: string | null;
}

export class LinkedInCredentialError extends Error {
  constructor(message: string, public status: number, public code: 'not_connected' | 'not_found' | 'expired') {
    super(message);
  }
}

interface RefreshedToken {
  accessToken: string;
  refreshToken: string | null;
  expiry: Date;
}

async function refreshAccessToken(refreshToken: string): Promise<RefreshedToken | null> {
  const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: process.env.LINKEDIN_CLIENT_ID!,
      client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiry: new Date(Date.now() + (data.expires_in ?? 0) * 1000),
  };
}

const isExpired = (expiry: Date | null | undefined) => !!expiry && new Date(expiry) < new Date();

const EXPIRED_MESSAGE = 'LinkedIn session expired. Reconnect the account in Settings → Accounts.';

export async function resolveLinkedInCredentials(
  userId: string,
  requestedAccountId?: string | null
): Promise<LinkedInCredentials> {
  const account = requestedAccountId
    ? await prisma.linkedin_accounts.findFirst({
        where: { id: requestedAccountId, user_id: userId, is_active: true },
      })
    : await prisma.linkedin_accounts.findFirst({
        where: { user_id: userId, is_active: true },
        orderBy: [{ is_primary: 'desc' }, { created_at: 'asc' }],
      });

  if (requestedAccountId && !account) {
    throw new LinkedInCredentialError(
      'The selected LinkedIn account is no longer connected.',
      404,
      'not_found'
    );
  }

  if (account) {
    let accessToken = account.access_token;
    if (isExpired(account.token_expiry)) {
      const refreshed = account.refresh_token ? await refreshAccessToken(account.refresh_token) : null;
      if (!refreshed) throw new LinkedInCredentialError(EXPIRED_MESSAGE, 401, 'expired');
      accessToken = refreshed.accessToken;
      await prisma.linkedin_accounts.update({
        where: { id: account.id },
        data: {
          access_token: refreshed.accessToken,
          refresh_token: refreshed.refreshToken ?? account.refresh_token,
          token_expiry: refreshed.expiry,
        },
      });
    }
    return {
      accessToken,
      personUrn: `urn:li:person:${account.linkedin_id}`,
      accountId: account.id,
      accountName: account.name,
    };
  }

  // Legacy single-account users
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: {
      name: true,
      linkedin_id: true,
      linkedin_access_token: true,
      linkedin_refresh_token: true,
      linkedin_token_expiry: true,
    },
  });
  if (!user?.linkedin_access_token || !user.linkedin_id) {
    throw new LinkedInCredentialError(
      'No LinkedIn account connected. Connect one in Settings → Accounts.',
      400,
      'not_connected'
    );
  }

  let accessToken = user.linkedin_access_token;
  if (isExpired(user.linkedin_token_expiry)) {
    const refreshed = user.linkedin_refresh_token ? await refreshAccessToken(user.linkedin_refresh_token) : null;
    if (!refreshed) throw new LinkedInCredentialError(EXPIRED_MESSAGE, 401, 'expired');
    accessToken = refreshed.accessToken;
    await prisma.users.update({
      where: { id: userId },
      data: {
        linkedin_access_token: refreshed.accessToken,
        linkedin_refresh_token: refreshed.refreshToken ?? user.linkedin_refresh_token,
        linkedin_token_expiry: refreshed.expiry,
      },
    });
  }

  return {
    accessToken,
    personUrn: `urn:li:person:${user.linkedin_id}`,
    accountId: null,
    accountName: user.name,
  };
}
