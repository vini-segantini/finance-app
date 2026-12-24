# Continuidade — Livro-Caixa

## Onde estamos
- **Branch `feat/pr8-polimento-gastos-categoria` (PR 8 pronto para merge na `main`):**
  - Polimento visual em **Gastos por categoria** no `Resumo` (layout em 2 linhas sem colisão entre nomes longos e valor `R$`, seta alinhada e metadados `% do total` + variação discretos).
  - Revisão de nomes longos em `Análises` (`.category-chip`, `.legend-pill`, legenda e centro do Donut com `ellipsis`/`…` e `title`).
  - Teste E2E mobile (`390×844`) ampliado com categoria de nome longo validando zero overflow horizontal e zero colisão entre título e valor.
- **Pendente do usuário:** merge local na `main` (`git merge --no-ff feat/pr8-polimento-gastos-categoria`) e `git push origin main` (e acompanhar o job `e2e` no GitHub Actions, pois o Docker/Supabase local estava parado durante a sessão).

## Próximo passo sugerido
- Escolher próxima entrega em `docs/backlog.md` (ex.: Exportação CSV, Lançamentos recorrentes, Dia de fechamento/vencimento da fatura por cartão ou PR dedicado de atualização de dependências do Dependabot).

## Referências
- Regras permanentes: `CLAUDE.md`
- Specs: `docs/specs/01-esqueleto-e-login-google.md` até `docs/specs/08-polimento-gastos-categoria.md`
- ADRs: `docs/adr/0001-stack-e-arquitetura.md`, `docs/adr/0002-modelo-relacional-e-rls.md`
- Backlog detalhado: `docs/backlog.md` (ler sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
