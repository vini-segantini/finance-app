# Continuidade — Livro-Caixa

## Onde estamos
- **PRs 1 a 6** concluídos e mergeados na `main` (`009b314`).
- **PR 7 (`feat/pr7-analises-graficos`) implementado e commitado:**
  - Domínio puro `src/domain/analytics.ts` + testes unitários (87 testes, **97,82%** de cobertura em `src/domain/`).
  - Nova aba **`Análises`** com 4 gráficos interativos em **SVG puro** (zero dependências novas) e seletor `3M`/`6M`/`12M`: Linha do tempo (`Entradas vs. Saídas`), Barras empilhadas por categoria, Flutuação por categoria (chips + média tracejada + pico/mínimo) e Rosca (*Donut*).
  - Bottom Nav mobile atualizada para 5 slots centralizando o botão **`+`** (`Resumo · Extrato · + · Análises · Config`).
  - Upgrade no **`Resumo`**: `% do total` por categoria e badges de variação (`↑ +X%` / `↓ -X%` vs. mês anterior) no modo `Mês`.
  - Testes E2E Playwright atualizados para desktop e mobile (`390×844`, zero overflow horizontal).

## Próximo passo imediato
1. **Merge e deploy do PR 7 pelo usuário:**
   - `git checkout main`
   - `git merge --no-ff feat/pr7-analises-graficos`
   - `git push origin main`
   - Acompanhar CI no GitHub Actions (inclui E2E Playwright contra Supabase local) e deploy na Vercel.
2. **Próxima entrega (escolher do `docs/backlog.md`):**
   - Exportação em CSV, lançamentos recorrentes, fechamento/vencimento de fatura por cartão ou PR dedicado de atualização das dependências maiores do Dependabot.

## Referências
- Regras permanentes: `CLAUDE.md`
- Specs: `docs/specs/01-esqueleto-e-login-google.md` até `docs/specs/07-analises-e-graficos.md`
- ADRs: `docs/adr/0001-stack-e-arquitetura.md`, `docs/adr/0002-modelo-relacional-e-rls.md`
- Backlog detalhado: `docs/backlog.md` (ler sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
