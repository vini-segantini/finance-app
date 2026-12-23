# CLAUDE.md — Livro-Caixa (App de Finanças Pessoais)

Este arquivo define as regras permanentes de arquitetura, qualidade, segurança e colaboração do projeto **Livro-Caixa**.

---

## 1. Objetivo e Escopo do MVP

Migrar o protótipo local (`app_financas.html`) para um aplicativo web online, gratuito e seguro, com autenticação via conta Google e persistência isolada por usuário.

### Dentro do escopo (MVP)
- Login e logout com conta **Google** (sessão segura via cookies `HttpOnly`).
- Lançamento, edição e exclusão de **despesas** e **receitas**.
- Parcelamento de compras no cartão de crédito (com distribuição exata de centavos).
- **Extrato** mensal com filtros por tipo, categoria e forma de pagamento.
- **Resumo** com visão Mês e Total, gastos por categoria (expansível), gastos por cartão e projeção de parcelas futuras (6 meses).
- Gestão de **Cartões** e **Categorias** customizáveis (com renomeação refletida nos lançamentos e proteção contra remoção de categoria em uso).
- **Importação e exportação JSON** compatível com o formato do protótipo atual (`app_financas.html`).

### Fora do escopo por enquanto
- Aplicativo mobile nativo (iOS/Android).
- Integrações bancárias / Open Finance.
- IA generativa, recomendações financeiras ou metas avançadas.
- Suporte a múltiplas moedas, investimentos complexos ou contas compartilhadas.

---

## 2. Stack e Dependências

- **Framework / Linguagem:** Next.js (App Router) + TypeScript (`strict: true`)
- **Banco de Dados e Auth:** Supabase (PostgreSQL + Supabase Auth com Google OAuth + RLS)
- **Hospedagem:** Vercel (plano Hobby)
- **Testes:** Vitest (domínio e integração) + Playwright (fluxos críticos E2E)
- **Ambiente local de banco (a partir do PR 2):** Docker + WSL2 com Supabase CLI (`supabase start`) para rodar Postgres + Auth locais e executar testes reais de RLS sem tocar no banco da nuvem. Não é necessário no PR 1.
- **Validação:** Zod
- **CI/CD e Segurança:** GitHub Actions + Dependabot + `npm audit` + Gitleaks + CodeQL
- **Regra de versões:** Lockfile (`package-lock.json`) sempre versionado no Git. Atualizações de segurança via Dependabot; atualizações maiores de dependências devem ser feitas em PR dedicado e com justificativa clara.

---

## 3. Restrição de Custo (100% Free Tier)

- Toda a aplicação deve operar nos planos gratuitos (Vercel Hobby, Supabase Free, GitHub Free, Google OAuth).
- **Regra estrita:** Nunca adicionar serviços pagos nem novas peças de infraestrutura (Redis, filas, workers dedicados, storage pago, etc.) sem perguntar e obter aprovação explícita antes.

---

## 4. Arquitetura e Organização de Pastas

- `src/domain/`: regras de negócio puras, tipos de domínio, cálculos monetários e casos de uso. **Não pode importar** Supabase, Next.js ou bibliotecas de UI/infraestrutura.
- `src/infra/`: acesso ao Supabase (clientes server/browser, repositórios SQL/PostgREST), mapeadores e integrações externas.
- `src/app/` e `src/components/`: rotas, Server Actions/Route Handlers e interface. **Telas e componentes de UI nunca acessam o banco diretamente.**

---

## 5. Regras de Domínio Críticas

- **Dinheiro em centavos:** valores monetários são sempre representados em centavos (`bigint` no Postgres / inteiro seguro em TypeScript), nunca em `float` ou `number` decimal.
- **Datas e fuso horário:** datas civis em `YYYY-MM-DD` e timestamps tratados no fuso `America/Sao_Paulo`.
- **Isolamento de dados (RLS):** toda tabela de usuário possui `user_id` com **Row Level Security (RLS)** habilitado e restritivo (`(select auth.uid()) = user_id`) e privilégios explícitos na migration (`REVOKE ALL ... FROM anon` e `GRANT SELECT, INSERT, UPDATE, DELETE ... TO authenticated`), obrigatoriamente coberto por testes automatizados.
- **Chaves de serviço:** a chave `service_role` do Supabase (se utilizada) é estritamente server-side e nunca pode ter prefixo `NEXT_PUBLIC_` nem ir para o cliente.
- **Validação no servidor:** toda mutação vinda do cliente deve ser validada no servidor com `Zod`.

---

## 6. Qualidade: Definition of Done (DoD)

- Todo PR deve incluir testes automatizados.
- Cobertura mínima de **80% em `src/domain`**.
- Testes reais de **RLS** obrigatórios para qualquer tabela/política de banco.
- Testes **E2E (Playwright)** cobrindo os fluxos críticos do usuário.
- `lint` e `typecheck` devem passar sem erros no CI.
- **Regra estrita:** nunca reduzir o mínimo de cobertura nem desativar regras de lint ou testes apenas para fazer o CI passar.

---

## 7. Fluxo de Colaboração

- **Explicar o desenho/plano antes de codar** e aguardar aprovação (`"ok"`) antes de implementar.
- Trabalhar em **uma entrega por vez**, sempre em **uma branch nova por entrega** para manter o histórico organizado.
- A IA faz o `commit` na branch da entrega; **`merge` local na `main` (`git merge --no-ff`) e `push` (`git push origin main`) são sempre executados pelo usuário** (sem necessidade de abrir Pull Request no GitHub).
- Sempre explicar comandos `git` novos ou menos comuns.
- Responder sempre em **português**.

---

## 8. Documentação e Continuidade

- **ADRs (`docs/adr/`):** decisões técnicas e arquiteturais curtas (o *porquê*).
- **Specs (`docs/specs/`):** especificações funcionais curtas antes de implementar cada entrega (o *quê* e *como validar*).
- **`CHANGELOG.md`:** atualizado a cada PR.
- **`cont.md`:** mantido **enxuto** na raiz (máximo ~35 linhas: *onde estamos*, *próximo passo* e *pendências*), sobrescrevendo o estado anterior a cada PR (nunca como diário cumulativo), para economizar tokens em novas sessões ou após `/compact`.
- **`docs/backlog.md`:** armazena próximos PRs, decisões futuras a discutir e ideias pós-MVP; deve ser lido apenas sob demanda (ao planejar o próximo PR ou revisar pendências futuras).

---

## 9. Segurança

- Nenhum segredo, token ou chave privada no código ou histórico Git (`.env*` obrigatoriamente no `.gitignore`; manter apenas `.env.example` com placeholders).
- Novas dependências só podem ser adicionadas com justificativa explícita.
- Pipeline de CI obrigatório com `npm audit`, **Gitleaks** (detecção de segredos) e **CodeQL** (análise estática).
- Sessão de autenticação via cookies `HttpOnly`, `Secure` e `SameSite` (`@supabase/ssr`), nunca tokens em `localStorage`.
