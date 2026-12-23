import { timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getDriveOAuthEnv, isDriveBackupConfigured } from '@/infra/drive/env';
import {
  exchangeCodeForDriveTokens,
  findExistingBackupFile,
} from '@/infra/drive/google-drive-client';
import { syncUserBackupToDrive } from '@/infra/drive/sync-service';
import { encryptSecret } from '@/infra/drive/token-cipher';
import {
  getDriveBackupRecord,
  upsertDriveBackupConnection,
} from '@/infra/repositories/drive-backup';
import { hasSupabasePublicEnv } from '@/infra/supabase/env';
import { createSupabaseServerClient } from '@/infra/supabase/server';

const OAUTH_STATE_COOKIE = 'drive_oauth_state';

function redirectWithCleanup(origin: string, code: string): NextResponse {
  const response = NextResponse.redirect(
    new URL(`/?tab=config&drive=${code}`, origin),
  );
  response.cookies.set(OAUTH_STATE_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 0,
    path: '/api/drive/callback',
  });
  return response;
}

function isStateValid(
  expected: string | undefined,
  received: string | null,
): boolean {
  if (!expected || !received) {
    return false;
  }
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(received, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, receivedBuf);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = requestUrl.origin;

  if (!hasSupabasePublicEnv()) {
    return NextResponse.redirect(new URL('/login', origin));
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL('/login', origin));
  }

  if (!isDriveBackupConfigured()) {
    return redirectWithCleanup(origin, 'not_configured');
  }

  const oauthError = requestUrl.searchParams.get('error');
  if (oauthError) {
    return redirectWithCleanup(
      origin,
      oauthError === 'access_denied' ? 'cancelled' : 'error',
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  const receivedState = requestUrl.searchParams.get('state');
  const code = requestUrl.searchParams.get('code');

  if (!code || !isStateValid(expectedState, receivedState)) {
    return redirectWithCleanup(origin, 'invalid_state');
  }

  try {
    const env = getDriveOAuthEnv();
    const redirectUri = `${origin}/api/drive/callback`;
    const tokens = await exchangeCodeForDriveTokens({
      code,
      clientId: env.clientId,
      clientSecret: env.clientSecret,
      redirectUri,
    });

    const previousRecord = await getDriveBackupRecord(supabase, user.id);
    const encryptedRefreshToken = tokens.refreshToken
      ? encryptSecret(tokens.refreshToken, env.encryptionKey)
      : previousRecord?.encryptedRefreshToken ?? null;

    if (!encryptedRefreshToken) {
      return redirectWithCleanup(origin, 'missing_refresh_token');
    }

    const existing = await findExistingBackupFile(tokens.accessToken).catch(
      () => ({ folderId: null, fileId: null }),
    );

    await upsertDriveBackupConnection(supabase, {
      userId: user.id,
      encryptedRefreshToken,
      driveFolderId: existing.folderId ?? previousRecord?.driveFolderId ?? null,
      driveFileId: existing.fileId ?? previousRecord?.driveFileId ?? null,
      autoSyncEnabled: previousRecord?.autoSyncEnabled ?? true,
    });

    if (existing.fileId) {
      return redirectWithCleanup(origin, 'connected_existing');
    }

    const syncOutcome = await syncUserBackupToDrive(supabase, user.id);
    if (!syncOutcome.ok) {
      return redirectWithCleanup(origin, 'connected_sync_warning');
    }

    return redirectWithCleanup(origin, 'connected');
  } catch {
    return redirectWithCleanup(origin, 'error');
  }
}
