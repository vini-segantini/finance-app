# Spec 07: Aba `Análises` e Gráficos + Upgrade no `Resumo`

- **PR:** #7 (Pós-MVP)
- **Branch:** `feat/pr7-analises-graficos`
- **Status:** Implementado (pronto para merge na `main` e validação E2E no CI)

## Objetivo
Dar ao **Livro-Caixa** visibilidade temporal e comparativa dos gastos e receitas sem adicionar dependências externas pesadas: criar uma camada de domínio analítica pura, uma nova aba **`Análises`** com 4 gráficos interativos em **SVG puro** (pensados para toque no mobile e clique/hover no desktop) e evoluir a aba **`Resumo`** com percentuais por categoria e variação mensal.

## Decisões Alinhadas
1. **Tela inicial padrão:** permanece **`Resumo`** (`?tab=config` continua abrindo diretamente em `Config`, e `?tab=analises` também pode ser suportado se necessário).
2. **Gráficos em SVG puro + React:** zero novas dependências no `package.json`, visual integrado à paleta editorial do Livro-Caixa (`--paper`, `--ink`, `--income`, `--expense`, `--gold`, `--rule`), acessível e responsivo.
3. **Navegação atualizada:**
   - **Desktop (`> 640px`):** `Resumo` | `Extrato` | `Análises` | `Config` + botão `+ Novo lançamento`.
   - **Mobile (`≤ 640px`):** Bottom Nav fixa com 5 slots — `Resumo` | `Extrato` | **`+`** (centralizado) | `Análises` | `Config`.
4. **Camada de domínio pura (`src/domain/analytics.ts`):**
   - **Séries mensais (`3M`, `6M`, `12M`):** janela cronológica encerrando no `selectedMonthKey`, contendo `monthKey`, rótulo curto (`mar/26`), `incomeCents`, `expenseCents` e `balanceCents`.
   - **Variação `% vs. mês anterior`:** cálculo seguro em cima de `bigint` (retorna `null` quando o mês anterior é `0n`, evitando divisões por zero ou distorções).
   - **Composição mensal por categoria (Barras empilhadas):** Top 5 categorias com maior gasto acumulado no recorte + agrupamento `"Outras"`, com valores mensais por categoria.
   - **Flutuação por categoria:** série mensal de uma categoria específica, média mensal (`averageCents`), mês de pico (`peakMonth`) e mês mínimo (`minMonth`).
   - **Distribuição (Donut / Rosca):** participação `%` por categoria no escopo selecionado (`Mês` ou `Total`), com Top 6 + `"Outras"` e total geral em centavos.
5. **Nova aba `Análises` (`src/components/AnalisesView.tsx`):**
   - Seletor global de janela temporal `3M` | `6M` | `12M` (ancorado no mês selecionado no cabeçalho).
   - **Gráfico 1 — Linha do tempo (`Entradas vs. Saídas`):** visualização mensal comparativa com seleção de mês por toque/clique exibindo `Entradas`, `Saídas` e `Saldo`.
   - **Gráfico 2 — Composição mensal por categoria (Barras empilhadas):** evolução mensal das top categorias + `"Outras"`, com seleção de mês por toque/clique e legenda com cores consistentes.
   - **Gráfico 3 — Flutuação por categoria:** chips clicáveis das categorias com gasto no período + linha mensal + linha tracejada da **média mensal** + destaque de **pico** e **mínimo**.
   - **Gráfico 4 — Distribuição por categoria (Donut):** rosca do mês selecionado (ou visão `Total`) com total centralizado e legenda com `%` e valor por categoria; toque/clique destaca a fatia.
6. **Upgrade na aba `Resumo` (`src/components/ResumoView.tsx` + `src/domain/summary.ts`):**
   - Exibir **`% do total`** em cada linha de *Gastos por categoria*.
   - Exibir **badges de variação (`↑ +X%` / `↓ -X%` vs. mês anterior)** nos cards (`Entradas`, `Saídas`, `Saldo`) e nas linhas de categoria quando no modo `Mês` (ocultos no modo `Total`).
   - Semântica visual coerente: em `Entradas` e `Saldo`, subir é positivo (`--income`); em `Saídas` e categorias de despesa, cair é positivo (`--income`) e subir é alerta (`--expense`).

## Critérios de Aceite
- [x] `src/domain/analytics.ts` puro (sem imports de UI/Next/Supabase), com centavos em `bigint` e testes unitários mantendo cobertura `>= 80%` em `src/domain/` (97,82% atingidos).
- [x] Aba `Análises` acessível no desktop e na Bottom Nav mobile (com botão `+` centralizado).
- [x] Todos os 4 gráficos renderizam corretamente com dados reais e com estados vazios (sem despesas/receitas no período), com interação por toque/clique.
- [x] Aba `Resumo` exibe `% do total` por categoria e badges de variação vs. mês anterior no modo `Mês` (sem exibir badges no modo `Total`).
- [x] Testes E2E Playwright (desktop e mobile `390×844`) atualizados para validar a aba `Análises`, alternância `3M`/`6M`/`12M`, chips de categoria, `%` no `Resumo` e **zero overflow horizontal** (`scrollWidth <= innerWidth`).
- [x] `lint`, `typecheck`, `test:coverage` e `build` passam sem erros.
