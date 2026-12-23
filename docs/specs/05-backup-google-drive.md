# Spec 05: Backup Automático e Restauração no Google Drive (`drive.file`)

- **PR:** #5 (Pós-MVP)
- **Branch:** `feat/pr5-backup-google-drive`
- **Status:** Implementado (pronto para validação RLS/E2E e merge na `main`)

## Objetivo
Permitir que cada usuário conecte sua conta do **Google Drive** (100% Free Tier) para manter um backup automático e sob demanda do arquivo `finance_app/finance.json` (compatível com o formato JSON do Livro-Caixa / `app_financas.html`), além de permitir **restaurar** os dados diretamente do Drive usando os modos **Mesclar** ou **Substituir tudo**.

## Decisões Alinhadas
1. **Local no Google Drive:** pasta `finance_app`, arquivo `finance.json` (`finance_app/finance.json`).
2. **Escopo mínimo (`drive.file`):** usa `https://www.googleapis.com/auth/drive.file`, dando acesso apenas aos arquivos e pastas criados pelo próprio aplicativo — nunca ao restante do Drive do usuário.
3. **Conexão OAuth dedicada na aba Config:** o login principal no Livro-Caixa continua enxuto. A conexão ao Drive é opcional e feita na aba **Config**, solicitando `access_type=offline` e `prompt=consent` para obter um `refresh_token`.
4. **Proteção contra sobrescrita acidental na primeira conexão:** ao conectar o Google Drive, se `finance_app/finance.json` já existir no Drive do usuário, o app apenas vincula o arquivo sem sobrescrevê-lo (permitindo restaurar antes de sincronizar). Se não existir, cria o backup inicial automaticamente.
5. **Sincronização automática não bloqueante:** após mutações (cartões, categorias, lançamentos ou importação JSON), o sync roda em segundo plano via `after()` do Next.js (best-effort). Falhas na API do Google nunca impedem nem revertem gravações no PostgreSQL; o erro é salvo em `last_error` e exibido na aba **Config**.
6. **Restauração direta do Drive:** reutiliza integralmente o parser Zod (`parseBackupJson`) e o motor de importação (`importBackupData`) com suporte a **Mesclar (padrão)** e **Substituir tudo** (exigindo confirmação `SUBSTITUIR`).

## Requisitos Funcionais
1. **Banco de dados e RLS (`public.user_drive_backups`):**
   - 1 registro por usuário (`user_id` PK com FK para `auth.users` `on delete cascade`).
   - Campos: `encrypted_refresh_token`, `drive_folder_id`, `drive_file_id`, `auto_sync_enabled`, `last_synced_at`, `last_error`, `created_at`, `updated_at`.
   - RLS restritivo (`(select auth.uid()) = user_id`), `REVOKE ALL FROM anon` e `GRANT SELECT, INSERT, UPDATE, DELETE TO authenticated`.
2. **Segurança dos tokens:**
   - `refresh_token` criptografado em repouso no servidor com `AES-256-GCM` (`DRIVE_TOKEN_ENCRYPTION_KEY`).
   - Proteção contra CSRF no callback OAuth com cookie `HttpOnly` + `SameSite=Lax` + comparação em tempo constante (`timingSafeEqual`).
   - `refresh_token` e IDs internos nunca são enviados ao cliente; a UI recebe apenas `DriveBackupStatus`.
   - Ao desconectar, o token é revogado no Google (best-effort) e o registro é removido do banco.
3. **Operações na aba Config:**
   - Conectar / Desconectar Google Drive.
   - Toggle **Backup automático após alterações**.
   - Botão **Sincronizar agora**.
   - Seção **Restaurar do Google Drive** com modos **Mesclar** e **Substituir tudo** (`SUBSTITUIR`).
   - Exibição amigável quando as variáveis do Google Drive não estão configuradas no ambiente.

## Configuração Externa (Google Cloud Console + Vercel)
- Habilitar a **Google Drive API** no mesmo projeto Google Cloud do login.
- Adicionar as URIs de redirecionamento autorizadas:
  - `http://localhost:3000/api/drive/callback`
  - `https://<seu-dominio-vercel>/api/drive/callback`
- Configurar variáveis de ambiente no `.env.local` e na Vercel:
  - `GOOGLE_OAUTH_CLIENT_ID`
  - `GOOGLE_OAUTH_CLIENT_SECRET`
  - `DRIVE_TOKEN_ENCRYPTION_KEY` (chave aleatória de 32 bytes em hex de 64 caracteres ou base64)

## Critérios de Aceite
- [x] Migration SQL `user_drive_backups` criada e coberta por testes reais de RLS em `tests/rls/rls.test.ts`.
- [x] Domínio (`src/domain/drive-backup.ts`) com cobertura >= 80% (100% linhas / 98,25% total em `src/domain/`).
- [x] Testes unitários da criptografia (`token-cipher.test.ts`) e do cliente Google Drive (`google-drive-client.test.ts`).
- [x] Rotas `/api/drive/connect` e `/api/drive/callback`, Server Actions de sync/toggle/restore/disconnect e gatilho automático via `after()` implementados.
- [x] UI na aba **Config** com status, sync manual, toggle automático e restauração do Drive.
- [x] Teste E2E Playwright cobrindo a seção de backup no Google Drive na aba **Config** e proteção de `/api/drive/connect`.
- [x] `lint`, `typecheck`, `test:coverage` e `build` verdes (`test:rls` e `test:e2e` aguardam Docker local ou CI no GitHub).
