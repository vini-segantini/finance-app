# Backlog — Livro-Caixa

> Lido sob demanda (ao planejar o próximo PR ou revisar decisões futuras). O estado imediato fica em `cont.md`.

## Próximos PRs (MVP)
- **PR 2 — Banco, RLS, Cartões e Categorias:** instalar Docker + WSL2 + Supabase CLI, criar migrations SQL com RLS por `user_id`, testes reais de isolamento entre usuários e CRUD de Cartões e Categorias.
- **PR 3 — Domínio Financeiro, Lançar e Extrato:** regras em centavos (`bigint`), parcelamento no cartão com ajuste de resto, aba Lançar (despesa/receita) e aba Extrato com filtros (tipo, categoria, forma de pagamento) + edição/exclusão.
- **PR 4 — Resumo e Migração de Dados:** aba Resumo (visão Mês/Total, gastos por categoria expansível, gastos por cartão, projeção de parcelas para 6 meses) + Importação e Exportação JSON compatível com `app_financas.html` + testes E2E (Playwright).

## Decisões para discutir antes de implementar
- **Parcelamento (PR 3):** ao editar ou excluir uma parcela, deve alterar apenas aquela parcela ou oferecer opção de aplicar às parcelas futuras / grupo inteiro?
- **Exclusão de cartão (PR 2):** bloquear remoção se houver lançamentos vinculados ou manter os lançamentos marcados como "Cartão removido" (como no `app_financas.html`)?
- **Importação JSON (PR 4):** ao importar um `financas.json` antigo, deve somar aos dados existentes (evitando duplicados) ou substituir?

## Ideias futuras (pós-MVP)
- Exportação em CSV além do JSON.
- Lançamentos recorrentes (ex.: salário, aluguel, assinaturas mensais).
- Dia de fechamento/vencimento da fatura por cartão para projetar a parcela no mês correto da fatura.
