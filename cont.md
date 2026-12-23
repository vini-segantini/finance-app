# Continuidade — Livro-Caixa

## Onde estamos
- **PR 1 concluído:** Esqueleto inicial + Login Google + CI no ar e validado em produção.
- **PR 2 pronto para push/merge (`feat/pr2-banco-rls-cartoes-categorias`):**
  - Docker + WSL2 + Supabase CLI local configurados (`supabase start`).
  - Migration SQL (`cards`, `categories`, `transactions` em centavos `bigint`) com FKs compostas (`ON DELETE RESTRICT` em categoria; `ON DELETE SET NULL (card_id)` em cartão) e RLS restritivo por `user_id`.
  - 5 testes reais de RLS (`npm run test:rls`) + 32 testes unitários (100% de cobertura em `src/domain/cards.ts` e `categories.ts`) + job `rls` no CI.
  - UI de **Cartões** (com confirmação digitando o nome exato na exclusão) e **Config (Categorias)** com seed automático de categorias padrão.
- **Pendência de deploy do PR 2:** aplicar a migration `20261222000001_initial_schema.sql` no Supabase da nuvem (SQL Editor ou `supabase db push`) para validar Cartões/Categorias em produção.

## Próximo passo imediato (início do PR 3)
1. Após push/merge do PR 2 e aplicação da migration na nuvem, ler `docs/backlog.md` para alinhar o desenho do **PR 3** (Domínio Financeiro, Lançar e Extrato).
2. Discutir a decisão de parcelamento (editar/excluir apenas uma parcela vs parcelas futuras / grupo inteiro) e apresentar o plano do PR 3 aguardando `"ok"` antes de codar.

## Referências
- Regras permanentes: `CLAUDE.md`
- Specs concluídas: `docs/specs/01-esqueleto-e-login-google.md`, `docs/specs/02-banco-rls-cartoes-categorias.md`
- ADRs: `docs/adr/0001-stack-e-arquitetura.md`, `docs/adr/0002-modelo-relacional-e-rls.md`
- Próximos PRs / pendências futuras: `docs/backlog.md` (ler apenas sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
