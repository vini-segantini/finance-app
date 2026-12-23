export interface DriveOAuthEnv {
  clientId: string;
  clientSecret: string;
  encryptionKey: string;
}

export function isDriveBackupConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() &&
      process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() &&
      process.env.DRIVE_TOKEN_ENCRYPTION_KEY?.trim(),
  );
}

export function getDriveOAuthEnv(): DriveOAuthEnv {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const encryptionKey = process.env.DRIVE_TOKEN_ENCRYPTION_KEY?.trim();

  if (!clientId || !clientSecret || !encryptionKey) {
    throw new Error(
      'Integração com Google Drive não configurada (GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET e DRIVE_TOKEN_ENCRYPTION_KEY).',
    );
  }

  return { clientId, clientSecret, encryptionKey };
}
