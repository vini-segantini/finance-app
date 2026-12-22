# Changelog

Todas as mudanças relevantes deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [Unreleased]

### Added
- Documentação inicial do projeto: `CLAUDE.md`, `cont.md`, `docs/adr/0001-stack-e-arquitetura.md` e `docs/specs/01-esqueleto-e-login-google.md`.
- Esqueleto Next.js (App Router) + TypeScript (`strict: true`) + `@supabase/ssr` + Vitest.
- Fluxo inicial de autenticação Google (`/login`, `/auth/callback`, proteção de rota via `src/proxy.ts` e home autenticada `/` com `"Olá, <nome>"` e botão `"Sair"`).
- Módulo inicial de domínio (`src/domain/user.ts` e `src/domain/money.ts` em `bigint` centavos) com testes unitários e cobertura >= 80%.
- Pipeline de CI (`.github/workflows/ci.yml` com `lint`, `typecheck`, `test:coverage`, `npm audit`, `build`, Gitleaks e CodeQL) e `.github/dependabot.yml`.
- Headers básicos de segurança em `next.config.ts` e template `.env.example`.
