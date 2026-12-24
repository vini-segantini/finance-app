# Spec 10 — Hierarquia visual no dropdown de `Gastos por categoria` no `Resumo`

## Objetivo
Tornar imediatamente distinguíveis as **categorias principais** e os **lançamentos filhos** exibidos dentro do dropdown expandido em **Gastos por categoria** na aba `Resumo`, tanto em desktop quanto em mobile (`390×844`), preservando a estética editorial do Livro-Caixa e zero overflow horizontal.

## Mudanças funcionais e visuais

### 1. Destaque da categoria principal (`src/components/ResumoView.tsx` + `src/app/globals.css`)
- Reforçar o peso tipográfico do nome da categoria principal (`.bar-cat-name` com `font-weight: 600`) e adicionar feedback visual sutil de hover em `.bar-head`.
- Quando expandida, a categoria recebe a classe `.bar-row.is-expanded`, formando um bloco delimitado sobre superfície `var(--paper-alt)` (`#e7dfcb`) com borda `1px solid var(--ink-faint)`, cantos arredondados (`12px`), seta `▾` em `var(--rule)` e trilho da barra de progresso ajustado (`rgba(32, 40, 31, 0.12)`) para manter contraste sobre `--paper-alt`.
- Categorias fechadas continuam sobre a superfície base `var(--paper)` (`#f1ece1`), separando visualmente onde termina o bloco expandido e onde começa a próxima categoria principal.

### 2. Painel de lançamentos filhos (`.cat-dropdown`)
- Os lançamentos da categoria expandida passam a ser agrupados em um container `.cat-dropdown` (`role="region"`, `aria-label="Lançamentos de <categoria>"`, associado via `aria-controls`/`id` ao botão `.cat-toggle`), com:
  - **Superfície contrastante:** fundo `#faf7f0` (mais claro que `--paper` e `--paper-alt`), remetendo a uma folha/recibo anexado ao livro-caixa.
  - **Recuo e guia lateral:** margem esquerda e borda guia `border-left: 3px solid var(--rule)` conectando visualmente os filhos à categoria aberta.
  - **Cabeçalho discreto:** contagem de registros (ex.: `1 lançamento` / `N lançamentos`) em `10.5px` uppercase.
  - **Itens compactos sem redundância:** densidade levemente menor nas linhas internas (`.cat-dropdown-list .txn-row`) e ocultação do badge redundante da própria categoria via prop opcional `hideCategoryBadge` em `src/components/TransactionRow.tsx` (mantendo o comportamento original no `Extrato`).

## Critérios de validação (DoD)
- Ao expandir uma categoria no `Resumo` (desktop e mobile `390×844`):
  - A linha da categoria recebe `.is-expanded`, com `aria-expanded="true"` e `aria-controls` apontando para o painel `.cat-dropdown`.
  - O painel `.cat-dropdown` possui cor de fundo distinta do container expandido (`.bar-row.is-expanded`) e recuo horizontal positivo em relação à borda esquerda do container.
  - O badge redundante com o nome da categoria não é repetido dentro dos lançamentos filhos.
  - Zero overflow horizontal (`scrollWidth <= innerWidth`), inclusive com categoria de nome longo (`Aluguel/Manutenção/Móveis/Eletros/Contas`).
- `npm run lint`, `npm run typecheck`, `npm run test:coverage` (cobertura em `src/domain` >= 80%), `npm run build` e suíte E2E Playwright passando sem erros.
