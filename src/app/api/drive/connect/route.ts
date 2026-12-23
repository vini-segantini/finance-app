import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDriveOAuthEnv, isDriveBackupConfigured } from '@/infra/drive/env';
import { buildGoogleDriveAuthUrl } from '@/infra/drive/google-drive-client';
import { hasSupabasePublicEnv } from '@/infra/supabase/env';
import { createSupabaseServerClient } from '@/infra/supabase/server';

const OAUTH_STATE_COOKIE = 'drive_oauth_state';
const OAUTH_STATE_TTL_SECONDS = 600;

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);

  if (!hasSupabasePublicEnv()) {
    return NextResponse.redirect(new URL('/login', requestUrl.origin));
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL('/login', requestUrl.origin));
  }

  if (!isDriveBackupConfigured()) {
    return NextResponse.redirect(
      new URL('/?tab=config&drive=not_configured', requestUrl.origin),
    );
  }

  const env = getDriveOAuthEnv();
  const state = randomBytes(24).toString('hex');
  const redirectUri = `${requestUrl.origin}/api/drive/callback`;

  const authUrl = buildGoogleDriveAuthUrl({
    clientId: env.clientId,
    redirectUri,
    state,
  });

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure:
      requestUrl.protocol === 'https:' || process.env.NODE_ENV === 'production',
    maxAge: OAUTH_STATE_TTL_SECONDS,
    path: '/api/drive/callback',
  });

  return response;
}
