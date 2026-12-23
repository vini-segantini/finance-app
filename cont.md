# Continuidade — Livro-Caixa

## Onde estamos
- **PR 1 concluído e validado em produção:** Esqueleto Next.js 16 + Login Google (`@supabase/ssr`) + CI verde.
- **PR 2 concluído e validado em produção:** Migrations SQL (`cards`, `categories`, `transactions`), RLS + `GRANT`s, testes reais de RLS e abas **Cartões** e **Config**.
- **PR 3 pronto para push/merge (`feat/pr3-dominio-financeiro-lancar-extrato`):**
  - Domínio puro (`dates.ts`, `money.ts` com parcelamento exato em `bigint` e resto na 1ª parcela, `transactions.ts`) — 49 testes unitários (98,99% de cobertura em `src/domain/`).
  - Repositório `transactions.ts`, ajuste de `ensureDefaultCategories` (checando `despesa` e `receita` separadamente) e Server Actions validadas com Zod.
  - Cabeçalho mensal (saldo, entradas, saídas, poupança), aba **Lançar**, aba **Extrato** (filtros, edição/exclusão com escopo de parcelas: apenas esta / esta e próximas / todas) e totais reais na aba **Cartões**.
  - 6 testes reais de RLS (`npm run test:rls`) passando no Supabase local; `lint`, `typecheck`, `test:coverage` e `build` verdes.

## Próximo passo imediato (início do PR 4)
1. Após `push` e `merge` do PR 3, ler `docs/backlog.md` para alinhar o desenho e a spec do **PR 4** (aba **Resumo** com visão Mês/Total, gastos por categoria expansível, gastos por cartão, projeção de parcelas futuras 6 meses + Importação/Exportação JSON compatível com `app_financas.html` + testes E2E Playwright).
2. Discutir a decisão de **Importação JSON** (somar aos dados existentes evitando duplicados vs substituir) e aguardar `"ok"` antes de codar.

## Referências
- Regras permanentes: `CLAUDE.md`
- Specs concluídas: `docs/specs/01-esqueleto-e-login-google.md`, `docs/specs/02-banco-rls-cartoes-categorias.md`, `docs/specs/03-dominio-financeiro-lancar-extrato.md`
- ADRs: `docs/adr/0001-stack-e-arquitetura.md`, `docs/adr/0002-modelo-relacional-e-rls.md`
- Próximos PRs / pendências futuras: `docs/backlog.md` (ler apenas sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
