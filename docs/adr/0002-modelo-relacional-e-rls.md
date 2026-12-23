# ADR 0002: Modelo Relacional, Integridade Referencial e Políticas RLS

- **Data:** 2026-12-22
- **Status:** Aceito

## Contexto
No protótipo local (`app_financas.html`), cartões, categorias e lançamentos eram armazenados em um único JSON em memória/disco. Categorias eram guardadas como texto livre dentro de cada lançamento, exigindo varredura manual para renomeação e validação apenas em JavaScript para impedir exclusão de categorias em uso.

Ao migrar para PostgreSQL (Supabase), precisamos garantir integridade de dados no próprio banco, precisão monetária exata e isolamento estrito entre usuários.

## Decisões
1. **Categorias normalizadas por `category_id` (`ON DELETE RESTRICT`):**
   - Em vez de salvar o nome da categoria como texto repetido em `transactions`, cada lançamento referencia `categories(id)` via chave estrangeira com `ON DELETE RESTRICT`.
   - **Consequência positiva:** renomear uma categoria em `categories` atualiza automaticamente todos os lançamentos sem precisar reescrever linhas em `transactions`, e o banco impede fisicamente a remoção de categorias em uso.
2. **Exclusão de cartão com preservação de histórico (`ON DELETE SET NULL`):**
   - `transactions.card_id` referencia `cards(id)` com `ON DELETE SET NULL`.
   - **Consequência positiva:** o usuário pode remover um cartão cancelado sem perder o histórico de gastos no extrato/resumo (que exibe `"Cartão removido"` quando `method = 'cartao'` e `card_id IS NULL`). Para evitar exclusões acidentais, a interface exige digitar o nome exato do cartão na confirmação.
3. **Valores monetários em centavos (`bigint`):**
   - `transactions.amount_cents` usa `bigint` com `CHECK (amount_cents > 0)`, eliminando erros de arredondamento de ponto flutuante.
4. **RLS explícito por operação com `(SELECT auth.uid())`:**
   - Todas as tabelas de usuário (`cards`, `categories`, `transactions`) têm `ENABLE ROW LEVEL SECURITY` e políticas separadas para `SELECT`, `INSERT`, `UPDATE` e `DELETE` restritas ao papel `authenticated`.
   - Envolver `auth.uid()` em `(SELECT auth.uid())` permite ao planejador do PostgreSQL avaliar o UID uma única vez por query (initPlan), evitando reavaliação linha a linha.
   - Além disso, `transactions` valida via `WITH CHECK` que `category_id` e `card_id` (quando presentes) pertencem ao mesmo usuário ou são protegidos pelas FKs compostas `(user_id, id)`, impedindo vinculação cruzada entre contas.
5. **FKs compostas `(user_id, category_id)` e `(user_id, card_id)`:**
   - Adicionamos `UNIQUE (user_id, id)` em `cards` e `categories` para que `transactions` referencie `(user_id, category_id)` e `(user_id, card_id)` (além de `card_id` poder ser `NULL`). Assim, mesmo no nível relacional, um usuário nunca consegue vincular um lançamento a uma categoria ou cartão de outro usuário.

## Consequências
- Maior segurança em profundidade (RLS + FKs compostas + validação Zod no servidor).
- Para manter a compatibilidade com o JSON legado do `app_financas.html` no PR 4, o importador/exportador fará o mapeamento entre `category_id` e o nome da categoria.
