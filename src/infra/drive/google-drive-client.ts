import {
  DRIVE_BACKUP_FILE_NAME,
  DRIVE_BACKUP_FOLDER_NAME,
  GOOGLE_DRIVE_SCOPE,
} from '@/domain/drive-backup';

const GOOGLE_OAUTH_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const GOOGLE_DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const GOOGLE_DRIVE_UPLOAD_URL =
  'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';

type FetchFn = typeof fetch;

function escapeDriveQueryLiteral(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function readErrorBody(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.slice(0, 400);
  } catch {
    return '';
  }
}

export function buildGoogleDriveAuthUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(GOOGLE_OAUTH_AUTH_URL);
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', GOOGLE_DRIVE_SCOPE);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('include_granted_scopes', 'false');
  url.searchParams.set('state', params.state);
  return url.toString();
}

export async function exchangeCodeForDriveTokens(
  params: {
    code: string;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  },
  fetchImpl: FetchFn = fetch,
): Promise<{ accessToken: string; refreshToken: string | null }> {
  const body = new URLSearchParams({
    code: params.code,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.redirectUri,
    grant_type: 'authorization_code',
  });

  const response = await fetchImpl(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    const detail = await readErrorBody(response);
    throw new Error(`OAuth token exchange failed (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
  };

  if (!data.access_token) {
    throw new Error('Google OAuth não retornou access_token.');
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
  };
}

export async function refreshDriveAccessToken(
  params: {
    refreshToken: string;
    clientId: string;
    clientSecret: string;
  },
  fetchImpl: FetchFn = fetch,
): Promise<{ accessToken: string }> {
  const body = new URLSearchParams({
    refresh_token: params.refreshToken,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    grant_type: 'refresh_token',
  });

  const response = await fetchImpl(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    const detail = await readErrorBody(response);
    throw new Error(`OAuth refresh failed (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error('Google OAuth não retornou access_token ao renovar.');
  }

  return { accessToken: data.access_token };
}

export async function revokeDriveToken(
  token: string,
  fetchImpl: FetchFn = fetch,
): Promise<void> {
  const body = new URLSearchParams({ token });
  await fetchImpl(GOOGLE_OAUTH_REVOKE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  }).catch(() => undefined);
}

async function isActiveDriveItem(
  accessToken: string,
  itemId: string,
  fetchImpl: FetchFn,
): Promise<boolean> {
  const url = `${GOOGLE_DRIVE_FILES_URL}/${encodeURIComponent(itemId)}?fields=id,trashed`;
  const response = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (response.status === 404) {
    return false;
  }

  if (!response.ok) {
    const detail = await readErrorBody(response);
    throw new Error(`Drive item check failed (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { id?: string; trashed?: boolean };
  return Boolean(data.id) && !data.trashed;
}

async function searchFirstFileId(
  accessToken: string,
  query: string,
  fetchImpl: FetchFn,
): Promise<string | null> {
  const url = new URL(GOOGLE_DRIVE_FILES_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('fields', 'files(id,name,modifiedTime)');
  url.searchParams.set('orderBy', 'modifiedTime desc');
  url.searchParams.set('pageSize', '1');
  url.searchParams.set('spaces', 'drive');

  const response = await fetchImpl(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const detail = await readErrorBody(response);
    throw new Error(`Drive search failed (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { files?: { id?: string }[] };
  return data.files?.[0]?.id ?? null;
}

export async function findExistingBackupFile(
  accessToken: string,
  fetchImpl: FetchFn = fetch,
): Promise<{ folderId: string | null; fileId: string | null }> {
  const folderQuery = `mimeType='${FOLDER_MIME_TYPE}' and name='${escapeDriveQueryLiteral(DRIVE_BACKUP_FOLDER_NAME)}' and trashed=false`;
  const folderId = await searchFirstFileId(accessToken, folderQuery, fetchImpl);
  if (!folderId) {
    return { folderId: null, fileId: null };
  }

  const fileQuery = `name='${escapeDriveQueryLiteral(DRIVE_BACKUP_FILE_NAME)}' and '${escapeDriveQueryLiteral(folderId)}' in parents and trashed=false`;
  const fileId = await searchFirstFileId(accessToken, fileQuery, fetchImpl);

  return { folderId, fileId };
}

export async function ensureBackupFolder(
  accessToken: string,
  existingFolderId: string | null,
  fetchImpl: FetchFn = fetch,
): Promise<string> {
  if (
    existingFolderId &&
    (await isActiveDriveItem(accessToken, existingFolderId, fetchImpl))
  ) {
    return existingFolderId;
  }

  const folderQuery = `mimeType='${FOLDER_MIME_TYPE}' and name='${escapeDriveQueryLiteral(DRIVE_BACKUP_FOLDER_NAME)}' and trashed=false`;
  const foundId = await searchFirstFileId(accessToken, folderQuery, fetchImpl);
  if (foundId) {
    return foundId;
  }

  const response = await fetchImpl(`${GOOGLE_DRIVE_FILES_URL}?fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify({
      name: DRIVE_BACKUP_FOLDER_NAME,
      mimeType: FOLDER_MIME_TYPE,
    }),
  });

  if (!response.ok) {
    const detail = await readErrorBody(response);
    throw new Error(`Drive create folder failed (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { id?: string };
  if (!data.id) {
    throw new Error('Google Drive não retornou o ID da pasta criada.');
  }

  return data.id;
}

async function patchFileMedia(
  accessToken: string,
  fileId: string,
  jsonContent: string,
  fetchImpl: FetchFn,
): Promise<'ok' | 'not_found'> {
  const url = `${GOOGLE_DRIVE_UPLOAD_URL}/${encodeURIComponent(fileId)}?uploadType=media&fields=id`;
  const response = await fetchImpl(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: jsonContent,
  });

  if (response.status === 404) {
    return 'not_found';
  }

  if (!response.ok) {
    const detail = await readErrorBody(response);
    throw new Error(`Drive update file failed (${response.status}): ${detail}`);
  }

  return 'ok';
}

export async function uploadBackupJson(
  accessToken: string,
  params: {
    folderId: string | null;
    existingFileId: string | null;
    jsonContent: string;
  },
  fetchImpl: FetchFn = fetch,
): Promise<{ folderId: string; fileId: string }> {
  const folderId = await ensureBackupFolder(
    accessToken,
    params.folderId,
    fetchImpl,
  );

  if (params.existingFileId) {
    const patched = await patchFileMedia(
      accessToken,
      params.existingFileId,
      params.jsonContent,
      fetchImpl,
    );
    if (patched === 'ok') {
      return { folderId, fileId: params.existingFileId };
    }
  }

  const fileQuery = `name='${escapeDriveQueryLiteral(DRIVE_BACKUP_FILE_NAME)}' and '${escapeDriveQueryLiteral(folderId)}' in parents and trashed=false`;
  const foundFileId = await searchFirstFileId(
    accessToken,
    fileQuery,
    fetchImpl,
  );

  if (foundFileId) {
    const patched = await patchFileMedia(
      accessToken,
      foundFileId,
      params.jsonContent,
      fetchImpl,
    );
    if (patched === 'ok') {
      return { folderId, fileId: foundFileId };
    }
  }

  const boundary = `livro_caixa_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadata = JSON.stringify({
    name: DRIVE_BACKUP_FILE_NAME,
    parents: [folderId],
    mimeType: 'application/json',
  });

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    params.jsonContent,
    `--${boundary}--`,
  ].join('\r\n');

  const response = await fetchImpl(
    `${GOOGLE_DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  );

  if (!response.ok) {
    const detail = await readErrorBody(response);
    throw new Error(`Drive create file failed (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { id?: string };
  if (!data.id) {
    throw new Error('Google Drive não retornou o ID do arquivo criado.');
  }

  return { folderId, fileId: data.id };
}

export async function downloadBackupJson(
  accessToken: string,
  params: {
    folderId: string | null;
    existingFileId: string | null;
  },
  fetchImpl: FetchFn = fetch,
): Promise<{ folderId: string | null; fileId: string; rawJson: string }> {
  let folderId = params.folderId;
  let fileId = params.existingFileId;

  if (fileId) {
    const active = await isActiveDriveItem(accessToken, fileId, fetchImpl);
    if (!active) {
      fileId = null;
    }
  }

  if (!fileId) {
    const found = await findExistingBackupFile(accessToken, fetchImpl);
    folderId = found.folderId;
    fileId = found.fileId;
  }

  if (!fileId) {
    throw new Error('BACKUP_NOT_FOUND');
  }

  const url = `${GOOGLE_DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`;
  const response = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (response.status === 404) {
    throw new Error('BACKUP_NOT_FOUND');
  }

  if (!response.ok) {
    const detail = await readErrorBody(response);
    throw new Error(`Drive download failed (${response.status}): ${detail}`);
  }

  const rawJson = await response.text();
  return { folderId, fileId, rawJson };
}
