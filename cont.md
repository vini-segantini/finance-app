# Continuidade — Livro-Caixa

## Onde estamos
- **`feat/pr6-mobile-pwa-ux` (PR 6 implementado e pronto para merge na `main`):**
  - Mobile-first (`TransactionRow` em 2 linhas, filtros em grid, header e modais responsivos), Bottom Nav fixa + botão `+` (e `+ Novo lançamento` no desktop) abrindo `LaunchModal` / Bottom Sheet com **"Lançar outro"** / **"Fechar"**.
  - Tela inicial padrão alterada para `Resumo`; `Cartões` movido para `Config` com as 4 seções em cards expansíveis (*accordion*).
  - PWA instalável (`src/app/manifest.ts`, `public/icons/`, meta tags Android/iOS e exclusão em `src/proxy.ts`).
  - E2E Playwright atualizado para desktop + cenário mobile (`390×844`) com verificação de `/manifest.webmanifest` e zero overflow horizontal.
  - `lint`, `typecheck`, `test:coverage` (74 testes, 98,25% em `src/domain/`) e `build` verdes.

## Próximo passo imediato
1. Usuário faz `merge --no-ff` da branch `feat/pr6-mobile-pwa-ux` na `main` e `git push origin main` (CI rodará RLS + E2E desktop/mobile).
2. **PR 7 — Aba `Análises` (Visualizações Dinâmicas e Linha do Tempo):**
   - Criar branch `feat/pr7-analises-graficos` a partir da `main` e escrever `docs/specs/07-analises-e-graficos.md` antes de codar.
   - Domínio puro (`src/domain/analytics.ts` + testes unitários): séries `3M`/`6M`/`12M`, variação `% vs. mês anterior`, média histórica por categoria e top categorias + "Outras".
   - Nova aba `Análises` (entra entre `+` e `Config` na Bottom Nav, centralizando o `+`) com linha do tempo `Entradas vs. Saídas`, barras empilhadas por mês, flutuação por categoria + linha de média e gráfico de rosca (*Donut*).
   - Upgrade no `Resumo`: `% do total` por categoria e badges `↑ +X%` / `↓ -X%` vs. mês anterior.

## Referências
- Regras permanentes: `CLAUDE.md`
- Specs: `docs/specs/01-esqueleto-e-login-google.md` até `docs/specs/06-mobile-pwa-e-ux.md`
- ADRs: `docs/adr/0001-stack-e-arquitetura.md`, `docs/adr/0002-modelo-relacional-e-rls.md`
- Backlog detalhado: `docs/backlog.md` (ler sob demanda)
- **Regra deste arquivo:** manter sempre enxuto (até ~35 linhas), sobrescrevendo o estado a cada PR.
