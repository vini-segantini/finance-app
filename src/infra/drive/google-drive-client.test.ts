import { describe, expect, it } from 'vitest';
import {
  buildGoogleDriveAuthUrl,
  downloadBackupJson,
  exchangeCodeForDriveTokens,
  findExistingBackupFile,
  refreshDriveAccessToken,
  uploadBackupJson,
} from './google-drive-client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('infra/drive/google-drive-client', () => {
  it('monta URL de autorização OAuth com escopo restrito drive.file e consentimento offline', () => {
    const url = new URL(
      buildGoogleDriveAuthUrl({
        clientId: 'client-123',
        redirectUri: 'https://app.example.com/api/drive/callback',
        state: 'state-xyz',
      }),
    );

    expect(url.origin + url.pathname).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth',
    );
    expect(url.searchParams.get('scope')).toBe(
      'https://www.googleapis.com/auth/drive.file',
    );
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('prompt')).toBe('consent');
    expect(url.searchParams.get('state')).toBe('state-xyz');
  });

  it('troca code por tokens e renova access_token via refresh_token', async () => {
    const mockFetch: typeof fetch = async (_url, init) => {
      const body = String(init?.body ?? '');
      if (body.includes('grant_type=authorization_code')) {
        return jsonResponse({
          access_token: 'acc-1',
          refresh_token: 'ref-1',
        });
      }
      if (body.includes('grant_type=refresh_token')) {
        return jsonResponse({ access_token: 'acc-2' });
      }
      return new Response('unexpected', { status: 400 });
    };

    const exchanged = await exchangeCodeForDriveTokens(
      {
        code: 'code-1',
        clientId: 'cid',
        clientSecret: 'csec',
        redirectUri: 'http://localhost:3000/api/drive/callback',
      },
      mockFetch,
    );
    expect(exchanged).toEqual({ accessToken: 'acc-1', refreshToken: 'ref-1' });

    const refreshed = await refreshDriveAccessToken(
      { refreshToken: 'ref-1', clientId: 'cid', clientSecret: 'csec' },
      mockFetch,
    );
    expect(refreshed).toEqual({ accessToken: 'acc-2' });
  });

  it('cria pasta finance_app e arquivo finance.json quando não existem', async () => {
    const calls: string[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${url}`);

      if (method === 'GET' && url.includes('/drive/v3/files?')) {
        return jsonResponse({ files: [] });
      }
      if (method === 'POST' && url.includes('/drive/v3/files?fields=id')) {
        expect(String(init?.body)).toContain('"name":"finance_app"');
        return jsonResponse({ id: 'folder-new' });
      }
      if (method === 'POST' && url.includes('uploadType=multipart')) {
        const body = String(init?.body);
        expect(body).toContain('"name":"finance.json"');
        expect(body).toContain('"parents":["folder-new"]');
        expect(body).toContain('{"cards":[]}');
        return jsonResponse({ id: 'file-new' });
      }
      return new Response('not handled', { status: 500 });
    };

    const result = await uploadBackupJson(
      'acc-token',
      { folderId: null, existingFileId: null, jsonContent: '{"cards":[]}' },
      mockFetch,
    );

    expect(result).toEqual({ folderId: 'folder-new', fileId: 'file-new' });
    expect(calls.length).toBe(4);
  });

  it('recria finance.json quando existingFileId retorna 404 no PATCH', async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (method === 'GET' && url.includes('/files/folder-1?fields=id,trashed')) {
        return jsonResponse({ id: 'folder-1', trashed: false });
      }
      if (method === 'PATCH' && url.includes('/files/file-deleted')) {
        return new Response('Not Found', { status: 404 });
      }
      if (method === 'GET' && url.includes('/drive/v3/files?')) {
        return jsonResponse({ files: [] });
      }
      if (method === 'POST' && url.includes('uploadType=multipart')) {
        return jsonResponse({ id: 'file-recreated' });
      }
      return new Response('unexpected', { status: 500 });
    };

    const result = await uploadBackupJson(
      'acc-token',
      {
        folderId: 'folder-1',
        existingFileId: 'file-deleted',
        jsonContent: '{"ok":true}',
      },
      mockFetch,
    );

    expect(result).toEqual({ folderId: 'folder-1', fileId: 'file-recreated' });
  });

  it('encontra e baixa finance_app/finance.json existente, e lança BACKUP_NOT_FOUND quando ausente', async () => {
    const mockFetchFound: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('mimeType')) {
        return jsonResponse({ files: [{ id: 'folder-9' }] });
      }
      if (url.includes('finance.json')) {
        return jsonResponse({ files: [{ id: 'file-9' }] });
      }
      if (url.includes('/files/file-9?alt=media')) {
        return new Response('{"cards":[],"categories":{"despesa":[],"receita":[]},"transactions":[]}', {
          status: 200,
        });
      }
      return new Response('unexpected', { status: 500 });
    };

    const found = await findExistingBackupFile('acc-token', mockFetchFound);
    expect(found).toEqual({ folderId: 'folder-9', fileId: 'file-9' });

    const downloaded = await downloadBackupJson(
      'acc-token',
      { folderId: null, existingFileId: null },
      mockFetchFound,
    );
    expect(downloaded.fileId).toBe('file-9');
    expect(downloaded.rawJson).toContain('"transactions":[]');

    const mockFetchMissing: typeof fetch = async () =>
      jsonResponse({ files: [] });
    await expect(
      downloadBackupJson(
        'acc-token',
        { folderId: null, existingFileId: null },
        mockFetchMissing,
      ),
    ).rejects.toThrow('BACKUP_NOT_FOUND');
  });
});
