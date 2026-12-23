# Spec 02: Banco de Dados, RLS, Cartões e Categorias

- **PR:** #2
- **Status:** Concluída (pronta para PR/merge)

## Objetivo
Estabelecer o esquema relacional do **Livro-Caixa** no PostgreSQL/Supabase com **Row Level Security (RLS)** estrito por usuário, validar o isolamento real com testes automatizados contra o Supabase local e entregar o CRUD completo de **Cartões** e **Categorias** na interface web.

## Requisitos Funcionais
1. **Esquema de Banco de Dados (`supabase/migrations/`):**
   - `cards`: cartões de crédito do usuário (`id`, `user_id`, `name`, timestamps), com unicidade case-insensitive por usuário.
   - `categories`: categorias customizáveis por tipo (`despesa` ou `receita`) e por usuário (`id`, `user_id`, `type`, `name`, `sort_order`, timestamps), com unicidade case-insensitive por `(user_id, type)`.
   - `transactions`: tabela base de lançamentos já criada neste PR para garantir integridade referencial desde o início:
     - `amount_cents bigint` (`> 0`), nunca ponto flutuante.
     - `category_id` com `ON DELETE RESTRICT` (impede remover categoria em uso; renomear a categoria reflete automaticamente em todos os lançamentos).
     - `card_id` com `ON DELETE SET NULL` (ao excluir um cartão, o histórico financeiro é preservado e os lançamentos antigos passam a exibir `"Cartão removido"`).
     - Campos de parcelamento (`installment_group_id`, `installment_index`, `installment_total`).
2. **Categorias Padrão (Seed Idempotente):**
   - No primeiro acesso de um usuário autenticado sem categorias, o sistema inicializa automaticamente as 10 categorias padrão de despesa e 5 de receita do `app_financas.html`.
3. **Aba Cartões:**
   - Listar cartões cadastrados do usuário.
   - Adicionar novo cartão (com validação de nome obrigatório, limite de tamanho e não duplicidade).
   - Remover cartão mediante **modal de confirmação exigindo digitar o nome exato do cartão** para liberar o botão de exclusão, preservando o histórico de lançamentos.
4. **Aba Config (Categorias):**
   - Alternar entre categorias de **Despesa** e **Receita**.
   - Adicionar nova categoria (validando nome e não duplicidade no mesmo tipo).
   - Renomear categoria existente (reflete automaticamente em todos os lançamentos vinculados por `category_id`).
   - Remover categoria, respeitando as regras:
     - Não pode remover a última categoria restante daquele tipo.
     - Não pode remover categoria que esteja em uso por lançamentos.
5. **Navegação Autenticada:**
   - Header compacto com saudação do usuário e botão **Sair**.
   - Navegação por abas inspirada em `app_financas.html` (Cartões e Config ativas neste PR; abas do PR 3/PR 4 indicadas como próximas entregas ou preparadas na navegação).

## Requisitos Não Funcionais e Segurança
- **RLS obrigatório** (`ENABLE ROW LEVEL SECURITY`) nas 3 tabelas (`cards`, `categories`, `transactions`), com políticas restritivas por operação (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) para `authenticated` usando `(SELECT auth.uid()) = user_id`.
- **Nenhuma política permissiva para `anon`** — usuários não autenticados não leem nem escrevem em nenhuma tabela.
- **Validação no servidor com Zod** em todas as Server Actions de mutação.
- **Arquitetura limpa:** `src/domain/` sem imports de Supabase/Next.js; UI acessando dados apenas via Server Components e Server Actions.
- **Cobertura >= 80% em `src/domain`**.

## Critérios de Aceite
- [x] Migrations aplicadas com sucesso no Supabase local (`supabase start` / `supabase db reset`).
- [x] Testes reais de RLS (`npm run test:rls`) provam isolamento total entre Usuário A, Usuário B e acesso anônimo nas 3 tabelas, além das restrições `ON DELETE RESTRICT` (categoria) e `ON DELETE SET NULL` (cartão).
- [x] CRUD de Cartões (com confirmação digitando o nome na exclusão) e CRUD de Categorias (adicionar, renomear, remover com proteções) funcionando de ponta a ponta.
- [x] `npm run lint`, `npm run typecheck`, `npm run test:coverage` e `npm run build` passam sem erros.
