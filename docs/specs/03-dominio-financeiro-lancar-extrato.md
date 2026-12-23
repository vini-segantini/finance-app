# Spec 03: Domínio Financeiro, Lançar e Extrato

- **PR:** #3
- **Status:** Concluída (pronta para PR/merge)

## Objetivo
Implementar as regras de domínio financeiro em centavos (`bigint`), o parcelamento exato de compras no cartão de crédito, o cabeçalho mensal com saldo/totais, a aba **Lançar** (despesas e receitas) e a aba **Extrato** com filtros, edição e exclusão — incluindo escolha de escopo ao editar ou excluir compras parceladas.

## Decisões de Produto Alinhadas
1. **Resto dos centavos no parcelamento:** na divisão de um valor total em `N` parcelas (`1` a `48`), os centavos restantes são somados na **1ª parcela** (ex.: `R$ 100,00` em `3x` → `R$ 33,34`, `R$ 33,33`, `R$ 33,33`), garantindo que a soma das parcelas seja sempre exatamente igual ao total.
2. **Edição e exclusão de parcelas (Opção A):**
   - **Edição de parcela (`installmentTotal > 1` e `installmentGroupId` presente):** o usuário escolhe entre:
     - **Apenas esta parcela** (`single`): altera descrição, valor, data, categoria e forma de pagamento somente deste registro.
     - **Esta e as próximas parcelas** (`future`): propaga descrição, valor, categoria e forma de pagamento para todas as parcelas do mesmo grupo com `installment_index >= parcela atual`, preservando a data civil de cada parcela.
   - **Exclusão de parcela:** o usuário escolhe entre:
     - **Apenas esta parcela** (`single`).
     - **Esta e as próximas parcelas** (`future`): remove parcelas do mesmo grupo com `installment_index >= parcela atual`.
     - **Todas as parcelas do grupo** (`all`): remove todas as parcelas com o mesmo `installment_group_id`.
3. **Seed de categorias padrão:** `ensureDefaultCategories` verifica `despesa` e `receita` separadamente, garantindo que ambos os tipos tenham categorias iniciais mesmo se um deles estiver vazio.

## Requisitos Funcionais
1. **Domínio Financeiro (`src/domain/`):**
   - `dates.ts`: datas civis (`YYYY-MM-DD`) e chaves de mês (`YYYY-MM`) no fuso `America/Sao_Paulo`, `addMonthsToDate` com clamp ao último dia do mês (ex.: `31/01 + 1 mês → 28/02`), `shiftMonthKey`, formatação de mês e data curta em pt-BR.
   - `money.ts`: `splitIntoInstallments(totalCents, count)` usando aritmética `bigint`.
   - `transactions.ts`: tipos `Transaction`, `TransactionType`, `PaymentMethod`, `InstallmentScope`, `TransactionFilters`; schemas **Zod** de criação, edição e exclusão; geração do lote de parcelas; filtragem do extrato; cálculo de totais do cabeçalho (Entradas, Saídas, Saldo, Taxa de poupança) e totais por cartão (mês selecionado e parcelas em aberto).
2. **Cabeçalho Mensal:**
   - Navegação de mês (`‹ mês de ano ›`), saldo do mês em destaque, Entradas, Saídas e Taxa de poupança (quando houver entradas > 0), mantendo o botão **Sair**.
3. **Aba Lançar:**
   - Toggle **Despesa** / **Receita**.
   - Campos: Descrição, Valor (aceita formato BRL), Data, Categoria (filtrada pelo tipo selecionado).
   - Para **Despesa**: Forma de pagamento (`Dinheiro`, `Débito` ou qualquer cartão cadastrado). Ao selecionar um cartão, exibe o campo **Parcelas** (`1` a `48`) com prévia exata do valor das parcelas em centavos.
   - Lista dos **5 últimos lançamentos** abaixo do formulário, com atalhos de edição e exclusão.
4. **Aba Extrato:**
   - Lista os lançamentos do mês selecionado no cabeçalho, agrupados por dia em ordem decrescente.
   - Filtros por **Tipo**, **Categoria** e **Forma de pagamento** (Dinheiro, Débito, cada cartão cadastrado ou `Cartão removido`), além do botão **Limpar**.
   - Badge `N/M` em compras parceladas e indicação `"Cartão removido"` quando `method = 'cartao'` e `cardId === null`.
   - Modal de edição e modal de exclusão (com seleção de escopo quando o lançamento pertencer a um grupo parcelado).
5. **Aba Cartões:**
   - Exibir os totais reais de **Este mês** e **Parcelas em aberto** por cartão.

## Requisitos Não Funcionais e Segurança
- Valores monetários sempre em `bigint` no domínio e `bigint` (`amount_cents`) no PostgreSQL; serializados como string de inteiros entre Server Components/Actions e Client Components.
- Validação obrigatória com **Zod** em todas as Server Actions.
- Integridade garantida por RLS + FKs compostas no banco (`transactions`).
- Cobertura de testes >= 80% em `src/domain/`.

## Critérios de Aceite
- [x] `src/domain/dates.ts`, `src/domain/money.ts` e `src/domain/transactions.ts` implementados sem dependências de infra/UI e cobertos por testes unitários (>= 80%).
- [x] `ensureDefaultCategories` verifica `despesa` e `receita` separadamente.
- [x] Lançamento de despesa à vista, despesa parcelada no cartão (com resto na 1ª parcela) e receita funcionando de ponta a ponta.
- [x] Extrato mensal com filtros, edição e exclusão (incluindo escopos de parcelamento) funcionando de ponta a ponta.
- [x] Testes reais de RLS (`npm run test:rls`) cobrindo operações de `transactions` (incluindo grupos parcelados e isolamento de update/delete).
- [x] `npm run lint`, `npm run typecheck`, `npm run test:coverage` e `npm run build` passando sem erros.
