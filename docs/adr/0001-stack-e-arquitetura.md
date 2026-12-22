# ADR-0001: Stack Técnica e Arquitetura Inicial

- **Data:** 2026-12-22
- **Status:** Aceita

## Contexto
O aplicativo **Livro-Caixa** hoje existe como um único arquivo HTML (`app_financas.html`) com persistência em arquivo JSON local via File System Access API. Queremos evoluí-lo para uma aplicação web online com login via Google, isolamento rigoroso de dados pessoais financeiros e custo **zero (100% free tier)**, utilizando ferramentas modernas de mercado fora do ambiente corporativo interno.

## Decisão
Adotamos a seguinte stack e estrutura:
1. **Frontend e BFF:** Next.js (App Router) com TypeScript (`strict: true`), hospedado na **Vercel (Hobby)**.
2. **Banco de Dados e Autenticação:** **Supabase (Free Tier)** com PostgreSQL, Supabase Auth (Google OAuth via `@supabase/ssr` com cookies `HttpOnly`) e **Row Level Security (RLS)** habilitado por `user_id`.
3. **Separação em camadas:**
   - `src/domain`: regras financeiras puras (valores em centavos, parcelamento, cálculos), sem dependência de Next.js ou Supabase.
   - `src/infra`: clientes Supabase e repositórios.
   - `src/app` / `src/components`: UI e rotas, sem acesso direto ao banco.
4. **Qualidade e CI:** GitHub Actions rodando `lint`, `typecheck`, **Vitest** (cobertura mínima de 80% em `src/domain`), **Playwright** (E2E nos fluxos críticos a partir das telas de domínio), `npm audit`, **Gitleaks** e **CodeQL**, somado ao **Dependabot**.

## Alternativas consideradas
- **Vercel + Neon + Better Auth:** evita a pausa de 7 dias do Supabase Free, porém exige mais configuração manual de autenticação e integração de RLS.
- **Firebase (Hosting + Auth + Firestore):** configuração de login Google muito rápida, porém banco NoSQL (Firestore) se distancia do objetivo de praticar PostgreSQL relacional e RLS.
- **Cloudflare Workers + D1:** excelente free tier de borda, porém menor ergonomia para Next.js completo e sem RLS nativo em SQLite.

## Consequências
- **Positivas:** stack amplamente adotada no mercado, deploy com preview automático por PR, segurança em profundidade via RLS no Postgres e custo zero.
- **Pontos de atenção:** projetos no plano gratuito do Supabase pausam após 7 dias de inatividade (reativação em 1 clique no painel). Para testes locais de RLS a partir do PR 2, recomenda-se usar Supabase CLI com Docker/WSL2.
