# Continuidade — Livro-Caixa

## Onde estamos
- **Branch `feat/pr10-hierarquia-dropdown-resumo` (PR 10 pronto para merge na `main`):**
  - Melhorada a hierarquia visual do dropdown de **Gastos por categoria** no `Resumo` (`src/components/ResumoView.tsx`, `src/components/TransactionRow.tsx`, `src/app/globals.css`): categoria expandida destacada em bloco delimitado (`.bar-row.is-expanded`, `--paper-alt`, seta `▾` em `--rule`) e lançamentos filhos agrupados em `.cat-dropdown` com superfície contrastante (`#faf7f0`), recuo, guia lateral `3px solid var(--rule)`, contagem de lançamentos e ocultação do badge redundante da própria categoria.
  - Spec `docs/specs/10-hierarquia-dropdown-resumo.md` e validação E2E Playwright (`tests/e2e/livro-caixa.spec.ts`) cobrindo desktop e mobile (`390×844`) sem overflow horizontal.
  - Validado localmente: `lint`, `typecheck`, `test:coverage` (102 testes, 98,43% linhas em `src/domain/`) e `build` passando sem erros.
- **Pendente do usuário:** merge local na `main` (`git merge --no-ff feat/pr10-hierarquia-dropdown-resumo`) e `git push origin main` (e acompanhar o job `e2e` no GitHub Actions).

## Próximo passo sugerido
- Escolher próxima entrega em `docs/backlog.md`: lançamentos recorrentes, dia de fechamento/vencimento da fatura por cartão, ou PR dedicado para atualizações maiores do Dependabot.

## Referências
- Regras permanentes: `CLAUDE.md`
- Specs: `docs/specs/01-esqueleto-e-login-google.md` até `docs/specs/10-hierarquia-dropdown-resumo.md`
- ADRs: `docs/adr/0001-stack-e-arquitetura.md`, `docs/adr/0002-modelo-relacional-e-rls.md`
- Backlog detalhado: `docs/backlog.md` (ler sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
