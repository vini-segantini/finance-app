# Prompt para Gerar o `CLAUDE.md` do App Gratuito

Copie e cole o texto abaixo para a IA (como o Claude Code) quando estiver pronto para iniciar o seu projeto. Lembre-se de preencher as informações entre colchetes `[ ]` de acordo com a ideia do seu app.

---

Atue como um Arquiteto de Software Sênior e crie um arquivo `CLAUDE.md` inicial, completo e pronto para ser colocado na raiz do repositório do meu novo aplicativo gratuito: **[Nome do App / Breve descrição do que ele faz]**.

O `CLAUDE.md` deve estabelecer as regras permanentes do projeto seguindo rigorosamente estas 10 diretrizes:

### 1. Objetivo e Escopo do MVP
Defina claramente o que o aplicativo faz e, principalmente, o que fica **fora do escopo** por enquanto (para evitar que a IA construa funcionalidades desnecessárias).
- **Dentro do escopo (MVP):** [Ex: Login com Google, cadastro de itens, listagem, resumo mensal, importação de CSV].
- **Fora do escopo por enquanto:** [Ex: App mobile nativo, integrações complexas, IA generativa, metas avançadas].

### 2. Stack e Versões Fixas
Defina a linguagem, framework, banco de dados, autenticação, hospedagem e ferramentas de teste com a regra de versões fixas.
- **Stack sugerida/escolhida:** [Ex: Next.js (App Router) + TypeScript, Supabase (Postgres + Auth), Vercel, Vitest].
- **Regra:** Versões fixas no `package.json` (sem `^` ou `~`). Atualizações de versão devem ser feitas apenas por PR dedicado.

### 3. Restrição de Custo (100% Gratuito)
- Tudo deve operar no **plano gratuito (free tier)**.
- **Regra estrita:** Não adicione nenhum serviço pago nem infraestrutura/peça nova (como Redis, filas, workers dedicados, etc.) sem perguntar e obter aprovação explícita antes.

### 4. Arquitetura e Organização de Pastas
- Regras de negócio e casos de uso devem ficar isolados em `src/domain` (sem depender diretamente do Supabase ou de frameworks externos).
- Acesso ao banco de dados e serviços externos deve ficar exclusivamente em `src/infra`.
- Telas/componentes de UI **não** acessam o banco de dados diretamente.

### 5. Regras de Domínio Críticas
Adapte as regras de negócio sensíveis ao domínio do app para evitar os erros mais comuns:
- [Se for finanças: Valores sempre em centavos (`bigint`), nunca `float`.]
- Datas e horários sempre no fuso `America/Sao_Paulo`.
- Isolamento de dados: Cada usuário só pode ver e manipular os próprios dados (Row Level Security / RLS por `user_id`, obrigatoriamente coberto por testes).
- Chaves de serviço (ex: `service_role` do Supabase) devem ser usadas exclusivamente no servidor, nunca expostas no cliente.

### 6. Qualidade: O que é "Pronto" (Definition of Done)
- Todo PR deve incluir testes automatizados.
- Cobertura mínima de testes de **80%**.
- `lint` e `typecheck` devem passar sem erros no CI.
- **Regra estrita:** Nunca diminua o mínimo de cobertura ou desative regras de lint/testes apenas para fazer o CI passar.

### 7. Como Trabalhar Comigo (Fluxo de Colaboração)
- **Explique o desenho/plano antes de codar** e espere a minha aprovação ("ok") antes de implementar.
- Trabalhe em **um PR por vez**.
- Você (IA) faz o `commit`; o **`push` e o `merge` são sempre feitos por mim**.
- Sempre explique comandos `git` novos ou menos comuns.
- Responda sempre em **português**.

### 8. Documentação e Continuidade
- Registre decisões técnicas em ADRs curtas dentro de `docs/adr/`.
- Mantenha um `CHANGELOG.md` atualizado por PR.
- Mantenha um arquivo `CONTINUACAO.md` na raiz contendo: **onde estamos**, **próximo passo** e **pendências**, garantindo a continuidade entre diferentes sessões de chat.

### 9. Segurança
- Nenhum segredo, token ou chave privada no código ou no repositório (`.env` obrigatoriamente no `.gitignore`).
- Novas dependências só devem ser adicionadas com justificativa clara.
- Configurar e rodar `npm audit` e `Trivy` no CI.

### 10. A Primeira Entrega (Pequena e Concreta)
Ao final do `CLAUDE.md`, inclua uma seção indicando o **primeiro passo** para iniciarmos o projeto (em vez de "fazer o app inteiro"):
- Criar apenas o esqueleto inicial: projeto Next.js configurado, o próprio `CLAUDE.md`, `ADR-0001` com a stack definida, workflow do GitHub Actions (CI) e uma página simples que mostra `"olá, <nome>"` após o login.

---

**Instrução final:** Entregue apenas o conteúdo formatado em Markdown para o arquivo `CLAUDE.md`, deixando os itens de 2 a 9 como regras permanentes e separando claramente a instrução da primeira entrega (item 10) para que eu possa usá-la como meu próximo prompt curto.