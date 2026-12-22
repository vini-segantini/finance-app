# Continuidade — Livro-Caixa

## Onde estamos
- **PR atual:** PR 1 — Esqueleto inicial + Login Google + CI (commit inicial pronto localmente; aguardando push e conexão com GitHub/Supabase/Google/Vercel).
- **Concluído:**
  - Git e Node.js LTS instalados via `winget`.
  - Repositório Git inicializado (`main`) e projeto Next.js 16 + TypeScript + `@supabase/ssr` + Vitest configurado.
  - Fluxo de login Google implementado (`/login`, `/auth/callback`, `src/proxy.ts` e `/` com `"Olá, <nome>"` + `"Sair"`).
  - Módulo inicial `src/domain` (`user.ts` e `money.ts` em centavos `bigint`) com 100% de cobertura de linhas/funções.
  - CI completo (`.github/workflows/ci.yml`: `lint`, `typecheck`, `test:coverage`, `npm audit`, `build`, Gitleaks, CodeQL) + `.github/dependabot.yml`.

## Próximo passo imediato
1. Usuário criar o repositório no **GitHub** e fazer o primeiro `git push` da branch `main` (para rodar o CI no GitHub Actions).
2. Usuário conectar **Supabase** + **Google Cloud (OAuth)** + **Vercel**, preencher `.env.local` e testar o fluxo real de login Google + deploy na Vercel.
3. Após validar o PR 1 no ar, iniciar o **PR 2** (instalar **Docker + WSL2** + Supabase CLI para Postgres/Auth locais, schema SQL e testes reais de RLS).

## Referências
- Regras permanentes: `CLAUDE.md`
- Spec atual: `docs/specs/01-esqueleto-e-login-google.md`
- Próximos PRs / pendências futuras: `docs/backlog.md` (ler apenas sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
