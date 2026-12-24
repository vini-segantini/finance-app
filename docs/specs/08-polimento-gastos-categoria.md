# Spec 08 — Polimento visual em `Gastos por categoria` no `Resumo` (e nomes longos em `Análises`)

## Objetivo
Eliminar colisões, quebras irregulares e poluição visual na seção **Gastos por categoria** da aba `Resumo` (especialmente em telas mobile com nomes longos sem espaço, como `Aluguel/Manutenção/Móveis/Eletros/Contas`), além de blindar chips e legendas da aba `Análises` contra overflow horizontal.

## Mudanças funcionais e visuais

### 1. `Gastos por categoria` (`src/components/ResumoView.tsx` + `src/app/globals.css`)
- Padronizar cada item expansível em uma estrutura limpa de **2 linhas**:
  - **Linha 1 (`bar-head-top`):** seta de expansão (`▸`/`▾`) com largura fixa alinhada à esquerda + nome da categoria (`flex: 1`, `min-width: 0`, `overflow-wrap: anywhere` para quebrar nomes longos sem cortar texto nem empurrar o valor) + valor monetário (`R$ ...`) fixo à direita (`white-space: nowrap`, `flex-shrink: 0`), alinhados pelo topo (`align-items: flex-start`).
  - **Linha 2 (`bar-head-meta`):** recuada para alinhar com o início do nome da categoria, exibindo `{shareLabel} do total` em estilo discreto e o `DeltaBadge` (quando no modo `Mês` e houver variação vs. mês anterior).
- Manter o botão expansível (`button.bar-head.cat-toggle`, `aria-expanded`) acessível, com foco visível e área de toque confortável no mobile.

### 2. Nomes longos em `Análises` (`src/components/AnalisesView.tsx` + `src/app/globals.css`)
- **`.category-chip` (Flutuação por categoria):** `max-width: 100%`, truncamento em 1 linha com reticências (`ellipsis`) e atributo `title` com o nome completo.
- **`.legend-pill` (Composição mensal e barra de detalhe):** `max-width: 100%`, `min-width: 0`, nome truncado em 1 linha com `ellipsis` (`title` com o nome completo) e valor `R$ ...` protegido com `flex-shrink: 0`.
- **`.donut-legend-row` e centro do Donut:** `flex: 1` no bloco esquerdo da legenda, `title` no nome completo e truncamento com `…` no rótulo central do SVG quando exceder 14 caracteres.

## Critérios de validação (DoD)
- Em viewport mobile (`390×844`) com categoria de nome longo (`Aluguel/Manutenção/Móveis/Eletros/Contas`):
  - Zero overflow horizontal (`scrollWidth <= innerWidth`) no `Resumo` e em `Análises`.
  - No `Resumo`, a caixa do nome da categoria e a caixa do valor `R$ ...` não se sobrepõem.
  - Em `Análises`, chips e legendas permanecem contidos dentro do card sem estourar a largura da tela.
- `npm run lint`, `npm run typecheck`, `npm test` (cobertura em `src/domain` >= 80%) e suíte E2E Playwright passando sem erros.
