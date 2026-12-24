# Backlog — Livro-Caixa

> Lido sob demanda (ao planejar o próximo PR ou revisar decisões futuras). O estado imediato fica em `cont.md`.

## Entregas do MVP (Concluídas)
- **PR 1 — Esqueleto e Login Google:** concluído.
- **PR 2 — Banco, RLS, Cartões e Categorias:** concluído.
- **PR 3 — Domínio Financeiro, Lançar e Extrato:** concluído.
- **PR 4 — Resumo, Migração JSON e E2E (Playwright):** concluído e validado em produção.

## Entregas pós-MVP
- **PR 5 — Backup automático e restauração no Google Drive (`finance_app/finance.json`, escopo `drive.file`):** concluído (`main` em `d393e94`).
- **PR 6 — Experiência Mobile-First, PWA, Lançamento em Pop-up e Config Expansível:** implementado na branch `feat/pr6-mobile-pwa-ux` (aguardando merge na `main`).
- **PR 7 — Aba `Análises` (Visualizações Dinâmicas e Linha do Tempo):** *(próximo)*
  - Camada de domínio pura (`src/domain/analytics.ts`) com testes unitários: séries mensais (`3M`, `6M`, `12M`), variação `% vs. mês anterior`, média histórica por categoria e top categorias + "Outras".
  - Nova aba dedicada **`Análises`** (pensada para toque no mobile e clique/hover no desktop):
    - Linha do tempo mensal (`Entradas vs. Saídas` / `Despesas`) com seletor `3M`, `6M`, `12M`.
    - Barras empilhadas por mês (composição do gasto por categoria ao longo do tempo).
    - Flutuação por categoria com chips clicáveis + linha tracejada da média mensal + destaque de pico/mínimo.
    - Gráfico de Rosca (*Donut*) do mês selecionado com % por categoria.
  - Upgrade na aba **Resumo**: adicionar **% do total** por categoria e **badges de variação (`↑ +X%` / `↓ -X%` vs. mês anterior)** nos cards e categorias.

## Ideias futuras (pós-MVP)
- Exportação em CSV além do JSON.
- Lançamentos recorrentes (ex.: salário, aluguel, assinaturas mensais).
- Dia de fechamento/vencimento da fatura por cartão para projetar a parcela no mês correto da fatura.
- Atualização dedicada de dependências maiores abertas pelo Dependabot (ESLint 10, TypeScript 7, GitHub Actions) em PR próprio.
