# Continuidade — Livro-Caixa

## Onde estamos
- **MVP concluído e validado em produção (`main` em `16917b9`):** PRs 1 a 4 (Login Google, RLS, Lançar/Extrato/Cartões, Resumo, Migração JSON e E2E Playwright).
- **PR 5 implementado na branch `feat/pr5-backup-google-drive` (pronto para merge local e push):**
  - Migration `20261223000001_user_drive_backups.sql` (RLS + `REVOKE ALL FROM anon` + `GRANT ... TO authenticated`) + testes reais de RLS em `tests/rls/rls.test.ts`.
  - Domínio puro (`src/domain/drive-backup.ts`), criptografia `AES-256-GCM` (`src/infra/drive/token-cipher.ts`) e cliente Google Drive API v3 (`src/infra/drive/google-drive-client.ts`) para `finance_app/finance.json` com escopo restrito `drive.file` (74 testes unitários, 98,25% de cobertura em `src/domain/`).
  - Rotas OAuth (`/api/drive/connect`, `/api/drive/callback`), sync automático não bloqueante via `after()`, sync manual, desconexão com revogação e **Restaurar do Google Drive** (Mesclar / Substituir tudo) na aba **Config**.
  - `lint`, `typecheck`, `test:coverage` e `build` verdes (Docker local parado no momento; `test:rls` e `test:e2e` validam no CI ou localmente após subir Docker).

## Próximo passo imediato
1. Aplicar a migration `20261223000001_user_drive_backups.sql` no Supabase Cloud (`supabase db push` ou SQL Editor).
2. Configurar Google Cloud Console (habilitar **Google Drive API** + callback `/api/drive/callback`) e envs na Vercel (`GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `DRIVE_TOKEN_ENCRYPTION_KEY`).
3. Fazer merge local (`git checkout main`, `git merge --no-ff feat/pr5-backup-google-drive`, `git push origin main`), acompanhar CI verde (`quality`, `rls`, `e2e`, `gitleaks`, `codeql`) e validar o backup/restauração em produção.

## Referências
- Regras permanentes: `CLAUDE.md`
- Specs: `docs/specs/01-esqueleto-e-login-google.md` até `docs/specs/05-backup-google-drive.md`
- ADRs: `docs/adr/0001-stack-e-arquitetura.md`, `docs/adr/0002-modelo-relacional-e-rls.md`
- Pós-MVP / ideias futuras: `docs/backlog.md` (ler apenas sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
