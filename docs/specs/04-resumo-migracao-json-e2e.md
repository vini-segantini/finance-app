# Spec 04: Resumo, Migração JSON e Testes E2E (Playwright)

- **PR:** #4
- **Status:** Concluída (pronta para merge na `main`)

## Objetivo
Concluir o escopo do MVP do **Livro-Caixa** implementando:
1. Toggle de visão **Mês / Total** no cabeçalho.
2. Aba **Resumo** com totalizadores, gastos por categoria expansível, gastos por cartão e projeção de parcelas futuras (6 meses).
3. **Importação e Exportação JSON** compatível com o protótipo `app_financas.html`, oferecendo os modos **Mesclar sem duplicar** (padrão) e **Substituir tudo** (com confirmação explícita).
4. **Testes E2E com Playwright** cobrindo os fluxos críticos do usuário, integrados ao CI.

## Decisões de Produto Alinhadas
1. **Importação JSON (Opção C):**
   - **Mesclar (padrão):** preserva os dados atuais da conta, cria apenas cartões e categorias que ainda não existem (comparação case-insensitive) e ignora lançamentos já existentes usando assinatura por multiconjunto (`tipo + data + valor + descrição + categoria + forma/cartão + parcela N/M`), permitindo reimportações idempotentes sem perder lançamentos legítimos repetidos no mesmo dia.
   - **Substituir tudo:** exige confirmação explícita (`SUBSTITUIR`), remove os lançamentos, cartões e categorias atuais da conta e importa o arquivo do zero (garantindo sempre ao menos as categorias padrão caso o arquivo venha sem alguma lista).
2. **Compatibilidade com `app_financas.html`:**
   - O JSON exportado segue exatamente a estrutura `{ cards, categories: { despesa, receita }, transactions }` com valores em reais de 2 casas decimais e `category` por nome.
   - Na importação, cartões referenciados por `cardId` que não existam mais em `cards` são preservados como `method = 'cartao'` e `cardId = null` (`"Cartão removido"`), e `groupId` legados (não-UUID) são remapeados para UUIDs válidos preservando os grupos de parcelas.

## Requisitos Funcionais
1. **Domínio puro (`src/domain/summary.ts` e `src/domain/backup.ts`):**
   - `summary.ts`: `computeScopedSummary` (`month` | `total`), `computeExpensesByCategory` (com percentual relativo em `bigint` e lista de lançamentos ordenada), `computeExpensesByCard` (incluindo `"Cartão removido"`) e `computeFutureInstallmentsProjection` (próximos 6 meses + total comprometido).
   - `backup.ts`: schemas **Zod** de validação do payload JSON e dos limites de segurança (máximo 2 MB, 100 cartões, 200 categorias por tipo, 10.000 lançamentos), conversão exata de valores para `bigint` em centavos, `buildBackupPayload` (exportação) e `planBackupImport` (normalização e deduplicação em multiconjunto).
2. **Cabeçalho e Aba Resumo:**
   - Toggle `Mês` / `Total` no cabeçalho (modo `Total` oculta setas de mês e exibe `"Visão total"`).
   - Aba **Resumo** entre **Extrato** e **Cartões**:
     - Cards 2×2: Entradas, Saídas, Saldo, Taxa de poupança.
     - Gastos por categoria com barra proporcional e expansão ao clicar para listar, editar ou excluir lançamentos daquela categoria.
     - Gastos por cartão no escopo selecionado.
     - Projeção de parcelas futuras nos próximos 6 meses a partir do mês selecionado + total já comprometido.
3. **Backup e Migração (JSON) na aba Config:**
   - Botão **Exportar financas.json** (download imediato no navegador).
   - Formulário de importação de arquivo `.json` com escolha entre **Mesclar (padrão)** e **Substituir tudo** (com campo de confirmação `SUBSTITUIR`), processado via Server Action validada com Zod.
4. **Testes E2E (Playwright):**
   - Redirecionamento de visitante não autenticado para `/login`.
   - Fluxo autenticado completo contra Supabase local: criar cartão → lançar despesa parcelada e receita → filtrar/editar/excluir no Extrato → validar Resumo (Mês/Total, categoria expansível, projeção 6 meses) → exportar e importar JSON (mesclar idempotente e substituir).
   - Job `e2e` adicionado ao `.github/workflows/ci.yml`.

## Requisitos Não Funcionais e Segurança
- Toda lógica financeira em `bigint` (centavos), sem aritmética `float`.
- Validação rigorosa no servidor com **Zod** e limites de tamanho/quantidade no import JSON.
- Todas as operações de banco no import/replace executam sob o cliente autenticado do usuário com **RLS** ativo.
- Nenhum backdoor de autenticação no código de produção: o Playwright autentica via Supabase local (`service_role` apenas no runner de teste) e injeta o cookie real de sessão `@supabase/ssr`.
- Cobertura >= 80% em `src/domain/`.

## Critérios de Aceite
- [x] `src/domain/summary.ts` e `src/domain/backup.ts` implementados e cobertos por testes unitários (>= 80%).
- [x] Toggle `Mês` / `Total` e aba **Resumo** completos e funcionais.
- [x] Exportação e Importação JSON (modos `Mesclar` e `Substituir tudo`) compatíveis com `app_financas.html`.
- [x] Testes E2E Playwright passando localmente contra Supabase local e configurados no CI.
- [x] `npm run lint`, `npm run typecheck`, `npm run test:coverage`, `npm run test:rls`, `npm run build` e `npm run test:e2e` verdes.
