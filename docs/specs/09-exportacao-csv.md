# Spec 09 — Exportação em CSV

## Objetivo
Permitir que o usuário exporte seus lançamentos financeiros em arquivo **CSV** compatível com **Excel (PT-BR)** e **Google Sheets**, preservando precisão exata de centavos (`bigint`), acentuação correta e proteção contra *CSV Formula Injection*.

## Requisitos funcionais

### 1. Domínio puro (`src/domain/csv.ts`)
- Exportação 100% pura em `src/domain/csv.ts`, sem dependências de UI, Next.js ou Supabase.
- **Colunas geradas (nesta ordem):**
  1. `Data` — formato `DD/MM/YYYY` (reconhecido nativamente por Excel PT-BR e Google Sheets).
  2. `Tipo` — `Despesa` ou `Receita`.
  3. `Descrição` — descrição do lançamento.
  4. `Categoria` — nome da categoria (fallback `Sem categoria`).
  5. `Forma de pagamento` — `Dinheiro`, `Débito`, `Cartão de crédito` (vazio para receitas).
  6. `Cartão` — nome do cartão quando `method === 'cartao'` (`Cartão removido` se `cardId === null`), vazio nos demais casos.
  7. `Parcela` — `índice/total` (ex.: `1/3`) quando `installmentTotal > 1`, vazio se à vista.
  8. `Valor (R$)` — valor decimal PT-BR com vírgula e sinal (`-123,45` para despesa, `1500,00` para receita), calculado diretamente a partir de `amountCents: bigint` sem ponto flutuante e sem prefixo `R$` para permitir `SOMA()` imediata na planilha.
- **Padrão de codificação e formato:**
  - Prefixo **UTF-8 BOM** (`\uFEFF`) para abertura correta de acentos no Excel Windows.
  - Separador padrão `;` (PT-BR), com opção de configurar `,` (`delimiter?: ';' | ','`).
  - Quebra de linha `\r\n` (CRLF) conforme RFC 4180.
  - Escape RFC 4180 para células contendo o separador, aspas duplas (`"` duplicadas como `""`), `\r` ou `\n`.
- **Segurança — Proteção contra CSV Formula Injection:**
  - Células textuais iniciadas por `=`, `+`, `-`, `@`, `\t` ou `\r` (mesmo após espaços em branco à esquerda) recebem prefixo `'` antes do escape RFC 4180.
  - A coluna numérica `Valor (R$)` não recebe prefixo `'` no sinal `-` de despesas, mantendo o valor reconhecível como número.
- **Escopo, ordenação e nome do arquivo:**
  - Escopos suportados: `'month'` (filtra por `monthKey`) e `'all'` (todos os lançamentos).
  - Ordenação decrescente consistente com o `Extrato` (`sortTransactionsDesc`).
  - Nomes de arquivo gerados por `buildCsvFilename(scope, monthKey?)`:
    - `'month'` → `livro-caixa-YYYY-MM.csv`
    - `'all'` → `livro-caixa-completo.csv`

### 2. Interface do usuário
- **`Config` (`src/components/ConfigView.tsx` + `src/components/CsvExportSection.tsx`):**
  - Nova seção expansível **Exportar CSV** no accordion.
  - Escolha de escopo por radio buttons: **Mês selecionado (`<mês de ano>`)** ou **Todos os lançamentos**, exibindo a quantidade de registros disponíveis em cada opção.
  - Botão **Exportar CSV** desabilitado quando não houver lançamentos no escopo escolhido, exibindo mensagem de sucesso ao baixar.
- **`Extrato` (`src/components/ExtratoView.tsx`):**
  - Botão discreto **Exportar CSV** na barra de filtros para baixar diretamente os lançamentos atualmente exibidos no extrato do mês (respeitando os filtros ativos).
  - Desabilitado quando a lista filtrada estiver vazia, com feedback visual de confirmação ao exportar.

## Critérios de validação (DoD)
- Testes unitários em `src/domain/csv.test.ts` cobrindo BOM UTF-8, RFC 4180, formula injection, precisão `bigint`, escopos `'month'`/`'all'`, separadores `;`/`,`, cartão removido, parcelas e lista vazia.
- Cobertura em `src/domain` >= 80%.
- Teste E2E Playwright (`tests/e2e/livro-caixa.spec.ts`) validando download de CSV (nome do arquivo, BOM UTF-8, cabeçalho, linhas esperadas e neutralização de fórmula em descrição).
- `npm run lint`, `npm run typecheck`, `npm run test:coverage` e `npm run build` passando sem erros.
