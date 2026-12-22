# Continuidade — Livro-Caixa

## Onde estamos
- **PR 1 concluído:** Esqueleto inicial + Login Google + CI no ar e validado em produção.
- **Ambiente conectado (100% Free Tier):**
  - **GitHub:** `https://github.com/vini-segantini/finance-app` (público; CI verde com `lint`, `typecheck`, `test:coverage`, `npm audit`, `build`, Gitleaks e CodeQL).
  - **Vercel:** `https://finance-app-nine-sage.vercel.app` (Next.js 16 + env vars do Supabase configuradas).
  - **Supabase + Google OAuth:** login/logout Google validado em produção (`Olá, Vinicius Segantini` + botão `Sair`); *Client Secret* do Google rotacionado por segurança.

## Próximo passo imediato (início do PR 2)
1. Ler `docs/backlog.md` para alinhar o desenho e a spec do **PR 2** (schema SQL + RLS + testes reais de isolamento).
2. Instalar **Docker + WSL2** + **Supabase CLI** localmente (conforme `CLAUDE.md`) para rodar Postgres + Auth locais e executar testes reais de RLS.
3. Apresentar o plano do PR 2 e aguardar `"ok"` do usuário antes de codar.

## Referências
- Regras permanentes: `CLAUDE.md`
- Spec concluída: `docs/specs/01-esqueleto-e-login-google.md`
- Próximos PRs / pendências futuras: `docs/backlog.md` (ler apenas sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
