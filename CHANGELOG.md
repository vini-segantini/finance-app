# Changelog

Todas as mudanças relevantes deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [Unreleased]

### Added
- **PR 2 (Banco, RLS, Cartões e Categorias):**
  - Migration SQL inicial (`supabase/migrations/20261222000001_initial_schema.sql`) com tabelas `cards`, `categories` e `transactions` (`amount_cents bigint`), FKs compostas (`ON DELETE RESTRICT` em categorias e `ON DELETE SET NULL (card_id)` em cartões) e políticas RLS restritivas por usuário.
  - Ambiente local do Supabase (`supabase/config.jsonc`) e suíte de testes reais de RLS e integridade referencial (`tests/rls/rls.test.ts` + job `rls` no CI).
  - Regras de domínio e schemas Zod para Cartões (`src/domain/cards.ts`) e Categorias (`src/domain/categories.ts`) com 100% de cobertura unitária.
  - Repositórios server-side (`src/infra/repositories/`) com seed idempotente de categorias padrão, Server Actions validadas com Zod (`src/app/actions.ts`) e interface de abas **Cartões** (com modal de confirmação digitando o nome do cartão na exclusão) e **Config (Categorias)**.
  - Documentação: `docs/specs/02-banco-rls-cartoes-categorias.md` e `docs/adr/0002-modelo-relacional-e-rls.md`.
- **PR 1 (Esqueleto e Login Google):**
  - Documentação inicial do projeto: `CLAUDE.md`, `cont.md`, `docs/adr/0001-stack-e-arquitetura.md` e `docs/specs/01-esqueleto-e-login-google.md`.
- Esqueleto Next.js (App Router) + TypeScript (`strict: true`) + `@supabase/ssr` + Vitest.
- Fluxo inicial de autenticação Google (`/login`, `/auth/callback`, proteção de rota via `src/proxy.ts` e home autenticada `/` com `"Olá, <nome>"` e botão `"Sair"`).
- Módulo inicial de domínio (`src/domain/user.ts` e `src/domain/money.ts` em `bigint` centavos) com testes unitários e cobertura >= 80%.
- Pipeline de CI (`.github/workflows/ci.yml` com `lint`, `typecheck`, `test:coverage`, `npm audit`, `build`, Gitleaks e CodeQL) e `.github/dependabot.yml`.
- Headers básicos de segurança em `next.config.ts` e template `.env.example`.
