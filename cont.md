# Continuidade — Livro-Caixa

## Onde estamos
- **Branch `feat/pr9-exportacao-csv` (PR 9 pronto para merge na `main`):**
  - Camada de domínio pura `src/domain/csv.ts` + 15 testes unitários (`src/domain/csv.test.ts`, total 102 testes, 98,43% de cobertura de linhas em `src/domain/`): UTF-8 com BOM, separador `;` PT-BR (ou `,`), escape RFC 4180, proteção contra *CSV Formula Injection* e valores formatados direto de `bigint` sem ponto flutuante.
  - Nova seção **Exportar CSV** em `Config` (`CsvExportSection.tsx` com escopo `Mês selecionado` / `Todos os lançamentos`) e atalho **Exportar CSV** no `Extrato` (respeitando filtros ativos).
  - Spec `docs/specs/09-exportacao-csv.md` e cobertura E2E Playwright (`tests/e2e/livro-caixa.spec.ts`) validando downloads, BOM UTF-8 e neutralização de fórmula.
  - Validado localmente: `lint`, `typecheck`, `test:coverage` e `build` passando sem erros.
- **Pendente do usuário:** merge local na `main` (`git merge --no-ff feat/pr9-exportacao-csv`) e `git push origin main` (e acompanhar o job `e2e` no GitHub Actions).

## Próximo passo sugerido
- Escolher próxima entrega em `docs/backlog.md`: lançamentos recorrentes, dia de fechamento/vencimento da fatura por cartão, ou PR dedicado para atualizações maiores do Dependabot.

## Referências
- Regras permanentes: `CLAUDE.md`
- Specs: `docs/specs/01-esqueleto-e-login-google.md` até `docs/specs/09-exportacao-csv.md`
- ADRs: `docs/adr/0001-stack-e-arquitetura.md`, `docs/adr/0002-modelo-relacional-e-rls.md`
- Backlog detalhado: `docs/backlog.md` (ler sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
