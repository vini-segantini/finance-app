# Backlog — Livro-Caixa

> Lido sob demanda (ao planejar o próximo PR ou revisar decisões futuras). O estado imediato fica em `cont.md`.

## Entregas do MVP (Concluídas)
- **PR 1 — Esqueleto e Login Google:** concluído.
- **PR 2 — Banco, RLS, Cartões e Categorias:** concluído.
- **PR 3 — Domínio Financeiro, Lançar e Extrato:** concluído.
- **PR 4 — Resumo, Migração JSON e E2E (Playwright):** concluído e validado em produção.

## Entregas pós-MVP
- **PR 5 — Backup automático e restauração no Google Drive (`finance_app/finance.json`, escopo `drive.file`):** concluído (`main` em `d393e94`).
- **PR 6 — Experiência Mobile-First, PWA, Lançamento em Pop-up e Config Expansível:** concluído (`main` em `009b314`).
- **PR 7 — Aba `Análises` (Visualizações Dinâmicas e Linha do Tempo) e Upgrade no `Resumo`:** concluído (`main` em `1d02fa5`).
- **PR 8 — Polimento visual de `Gastos por categoria` no `Resumo` (e revisão de nomes longos no mobile):** concluído (`main` em `4dcf1c8`).
- **PR 9 — Exportação em CSV:** concluído (`main` em `306fbc9`).
- **PR 10 — Hierarquia visual no dropdown de `Gastos por categoria` no `Resumo`:** concluído (aguardando merge na `main`).
  - Destaque visual da categoria expandida (`.bar-row.is-expanded`) e painel filho `.cat-dropdown` com superfície contrastante, recuo, guia lateral, contagem de lançamentos e sem badge redundante, com zero overflow no mobile.

## Ideias futuras (pós-MVP)
- Lançamentos recorrentes (ex.: salário, aluguel, assinaturas mensais).
- Dia de fechamento/vencimento da fatura por cartão para projetar a parcela no mês correto da fatura.
- Atualização dedicada de dependências maiores abertas pelo Dependabot (ESLint 10, TypeScript 7, GitHub Actions) em PR próprio.
