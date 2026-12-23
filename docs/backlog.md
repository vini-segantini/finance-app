# Backlog — Livro-Caixa

> Lido sob demanda (ao planejar o próximo PR ou revisar decisões futuras). O estado imediato fica em `cont.md`.

## Entregas do MVP (Concluídas)
- **PR 1 — Esqueleto e Login Google:** concluído.
- **PR 2 — Banco, RLS, Cartões e Categorias:** concluído.
- **PR 3 — Domínio Financeiro, Lançar e Extrato:** concluído.
- **PR 4 — Resumo, Migração JSON e E2E (Playwright):** concluído (pronto para merge na `main`).

## Ideias futuras (pós-MVP)
- **PR 5 (candidato) — Backup automático no Google Drive (Free Tier):** integração gratuita usando o escopo restrito `drive.file` (acesso apenas aos arquivos criados pelo próprio app) para salvar/atualizar o `financas.json` automaticamente no Google Drive do usuário, sem sair do plano gratuito. Alinhar o desenho (OAuth/refresh token, gatilho de sync manual vs automático e tratamento de erros) antes de implementar.
- Exportação em CSV além do JSON.
- Lançamentos recorrentes (ex.: salário, aluguel, assinaturas mensais).
- Dia de fechamento/vencimento da fatura por cartão para projetar a parcela no mês correto da fatura.
- Atualização dedicada de dependências maiores abertas pelo Dependabot (ESLint 10, TypeScript 7, GitHub Actions) em PR próprio.
