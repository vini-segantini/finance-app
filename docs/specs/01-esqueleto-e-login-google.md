# Spec 01: Esqueleto do Projeto, Login Google e CI

- **PR:** #1
- **Status:** Concluída e validada em produção

## Objetivo
Entregar a base funcional, segura e verificável do **Livro-Caixa** em Next.js + Supabase, pronta para deploy na Vercel e validação automática no GitHub Actions, antes de migrar as telas financeiras.

## Requisitos Funcionais
1. **Tela de Login (`/login`):**
   - Apresenta a identidade visual do **Livro-Caixa** (paleta papel/tinta inspirada em `app_financas.html`) e o botão **"Entrar com Google"**.
   - Se o usuário já estiver autenticado, redireciona automaticamente para `/`.
2. **Callback OAuth (`/auth/callback`):**
   - Troca o `code` retornado pelo Supabase/Google por sessão em cookie `HttpOnly`/`Secure` no servidor e redireciona para `/` (ou para `/login?error=...` em caso de falha).
3. **Tela Inicial Protegida (`/`):**
   - Usuários não autenticados são redirecionados para `/login`.
   - Usuários autenticados visualizam a saudação **"Olá, `<nome>`"** (usando nome do perfil Google, com fallback para o e-mail) e um botão **"Sair"** que encerra a sessão no servidor e volta para `/login`.
4. **Módulo inicial de domínio (`src/domain`):**
   - Helper puro de saudação/identificação do usuário e utilitário inicial de validação/formatação em centavos (`bigint`), coberto com >= 80% de testes unitários no Vitest.

## Requisitos Não Funcionais e Segurança
- Nenhuma credencial real no repositório; `.env.local` listado no `.gitignore` e `.env.example` documentado.
- Apenas variáveis públicas (`NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` / publishable key) expostas ao cliente; nenhuma chave `service_role` no código cliente.
- Headers básicos de segurança configurados no `next.config`.
- Workflow do GitHub Actions (`.github/workflows/ci.yml`) executando:
  - `npm run lint`
  - `npm run typecheck`
  - `npm run test:coverage` (falha se cobertura em `src/domain` < 80%)
  - `npm audit --audit-level=high`
  - **Gitleaks** e **CodeQL**
- `.github/dependabot.yml` configurado para atualizações semanais de npm e GitHub Actions.

## Critérios de Aceite
- [x] `npm run lint`, `npm run typecheck`, `npm run test:coverage` e `npm run build` passam localmente sem erros.
- [x] Acesso a `/` sem sessão redireciona para `/login`.
- [x] Fluxo de login com Google exibe `"Olá, <nome>"` em `/` e o botão **"Sair"** encerra a sessão corretamente.
- [x] O arquivo legado `app_financas.html` permanece preservado como referência no repositório.
