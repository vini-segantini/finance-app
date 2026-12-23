# Continuidade — Livro-Caixa

## Onde estamos
- **PR 1 concluído e validado em produção:** Esqueleto Next.js 16 + Login Google (`@supabase/ssr`) + CI verde.
- **PR 2 concluído e validado em produção:** Migrations SQL (`cards`, `categories`, `transactions`), RLS + `GRANT`s, testes reais de RLS e abas **Cartões** e **Config**.
- **PR 3 concluído e mergeado na `main`:** Domínio financeiro em centavos (`bigint`), parcelamento com resto na 1ª parcela, cabeçalho mensal, aba **Lançar**, aba **Extrato** (filtros, edição/exclusão com escopo de parcelas) e totais reais na aba **Cartões**.
- **PR 4 pronto para merge local e push (`feat/pr4-resumo-json-e2e`) — MVP completo:**
  - Domínio puro (`src/domain/summary.ts` e `src/domain/backup.ts`) — 60 testes unitários (~98,1% de cobertura em `src/domain/`).
  - Toggle **Mês / Total** no cabeçalho + aba **Resumo** (cards 2×2, gastos por categoria expansível, gastos por cartão, projeção de parcelas futuras 6 meses).
  - Exportação e Importação JSON compatível com `app_financas.html` na aba **Config** (modos **Mesclar sem duplicar** e **Substituir tudo** com confirmação `SUBSTITUIR`), validados no servidor com Zod.
  - Testes E2E reais com **Playwright** (`tests/e2e/livro-caixa.spec.ts`) + job `e2e` no CI; `lint`, `typecheck`, `test:coverage`, `test:rls`, `build` e `test:e2e` verdes.

## Próximo passo imediato
1. Usuário faz `git checkout main`, `git merge --no-ff feat/pr4-resumo-json-e2e` e `git push origin main` para subir o MVP completo em produção (Vercel) e acompanhar o CI (incluindo `rls` e `e2e`).
2. Validar o MVP em produção (login Google, importar um `financas.json` real se desejar, conferir aba **Resumo**).
3. Consultar `docs/backlog.md` para alinhar o desenho do **PR 5 (pós-MVP)**: backup automático do `financas.json` no Google Drive com escopo restrito `drive.file` (100% Free Tier), além das demais ideias futuras.

## Referências
- Regras permanentes: `CLAUDE.md`
- Specs concluídas: `docs/specs/01-esqueleto-e-login-google.md`, `docs/specs/02-banco-rls-cartoes-categorias.md`, `docs/specs/03-dominio-financeiro-lancar-extrato.md`, `docs/specs/04-resumo-migracao-json-e2e.md`
- ADRs: `docs/adr/0001-stack-e-arquitetura.md`, `docs/adr/0002-modelo-relacional-e-rls.md`
- Pós-MVP / ideias futuras: `docs/backlog.md` (ler apenas sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
