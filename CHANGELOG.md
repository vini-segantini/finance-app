# Changelog

Todas as mudanças relevantes deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [Unreleased]

### Added
- **PR 10 (Hierarquia visual no dropdown de `Gastos por categoria` no `Resumo`):**
  - Destaque visual da categoria principal em `src/components/ResumoView.tsx` e `src/app/globals.css` (`.bar-cat-name` em `font-weight: 600`, container delimitado `.bar-row.is-expanded` em `--paper-alt` com borda e seta `▾` em `--rule`, além de trilho da barra ajustado para contraste).
  - Novo painel filho `.cat-dropdown` (`role="region"` + `aria-controls`/`id`) com superfície mais clara (`#faf7f0`), recuo à esquerda, guia lateral `3px solid var(--rule)`, cabeçalho com contagem de lançamentos e linhas mais compactas.
  - Prop opcional `hideCategoryBadge` em `src/components/TransactionRow.tsx` para evitar repetição do badge da própria categoria dentro do dropdown no `Resumo` (mantendo inalterado no `Extrato`).
  - Cobertura E2E Playwright (`tests/e2e/livro-caixa.spec.ts`) validando contraste de superfície, guia lateral, recuo, ocultação do badge redundante e zero overflow horizontal no mobile (`390×844`) com categoria de nome longo.
  - Documentação: `docs/specs/10-hierarquia-dropdown-resumo.md`.
- **PR 9 (Exportação em CSV compatível com Excel e Google Sheets):**
  - Nova camada de domínio pura `src/domain/csv.ts` com 15 testes unitários em `src/domain/csv.test.ts` (102 testes no total, 98,43% de cobertura de linhas em `src/domain/`): UTF-8 com BOM (`\uFEFF`), separador `;` PT-BR (configurável para `,`), CRLF e escape RFC 4180, proteção contra *CSV Formula Injection* (`=`, `+`, `-`, `@`, `\t`, `\r`) em colunas textuais e formatação monetária com sinal a partir de centavos `bigint` sem ponto flutuante.
  - Nova seção expansível **Exportar CSV** em `Config` (`src/components/CsvExportSection.tsx` + `src/components/ConfigView.tsx`) com seleção de escopo (**Mês selecionado** ou **Todos os lançamentos**) e contagem de registros.
  - Atalho **Exportar CSV** na barra de filtros do `Extrato` (`src/components/ExtratoView.tsx`) respeitando os filtros ativos do mês.
  - Cobertura E2E Playwright (`tests/e2e/livro-caixa.spec.ts`) validando download completo (`livro-caixa-completo.csv`) e mensal (`livro-caixa-YYYY-MM.csv`), BOM UTF-8, cabeçalho, parcelas e neutralização de formula injection.
  - Documentação: `docs/specs/09-exportacao-csv.md`.
- **PR 8 (Polimento visual em `Gastos por categoria` no `Resumo` e nomes longos em `Análises`):**
  - Reestruturação de cada item de **Gastos por categoria** em `src/components/ResumoView.tsx` e `src/app/globals.css` em **2 linhas consistentes**: linha 1 com seta de expandir (`▸`/`▾`) fixa à esquerda, nome da categoria com quebra segura (`overflow-wrap: anywhere`) e valor `R$` alinhado à direita sem colisão; linha 2 recuada com `{share}% do total` e `DeltaBadge` discretos.
  - Blindagem contra nomes longos em `src/components/AnalisesView.tsx` e `src/app/globals.css`: truncamento com `ellipsis` e `title` completo nos chips de categoria (`.category-chip`), nas pílulas de legenda/detalhe (`.legend-pill`) e na legenda do Donut (`.donut-legend-row`), além de reticências (`…`) no rótulo central do Donut.
  - Teste E2E mobile (`tests/e2e/livro-caixa.spec.ts`, viewport `390×844`) ampliado com categoria de nome longo (`Aluguel/Manutenção/Móveis/Eletros/Contas`) verificando ausência de overflow horizontal e ausência de sobreposição entre título e valor no `Resumo` e em `Análises`.
  - Documentação: `docs/specs/08-polimento-gastos-categoria.md`.
- **PR 7 (Aba `Análises`, Gráficos SVG e Upgrade no `Resumo`):**
  - Nova camada de domínio pura `src/domain/analytics.ts` (com `formatMonthShortLabel` em `src/domain/dates.ts` e `sharePercent` em `src/domain/summary.ts`) + 13 novos testes unitários em `src/domain/analytics.test.ts` (87 testes no total, 97,82% de cobertura em `src/domain/`).
  - Nova aba **`Análises`** (`src/components/AnalisesView.tsx`) integrada à navegação desktop (`Resumo · Extrato · Análises · Config`) e à Bottom Nav mobile de 5 posições (centralizando o botão **`+`**), com 4 gráficos interativos em **SVG puro** (zero dependências novas) e seletor `3M` / `6M` / `12M`:
    - Linha do tempo mensal (`Entradas vs. Saídas`) com inspeção de mês por toque/clique.
    - Composição mensal por categoria em barras empilhadas (Top 5 + `"Outras"`).
    - Flutuação por categoria com chips clicáveis, linha tracejada da média mensal e destaques de pico/mínimo.
    - Gráfico de Rosca (*Donut*) com `%` por categoria e detalhamento interativo.
  - Upgrade na aba **`Resumo`** (`src/components/ResumoView.tsx`): exibição de **`% do total`** em cada categoria e **badges de variação (`↑ +X%` / `↓ -X%` vs. mês anterior)** nos cards e categorias no modo `Mês`.
  - Testes E2E Playwright (`tests/e2e/livro-caixa.spec.ts`) ampliados para cobrir a aba `Análises` (`3M`/`6M`/`12M`, chips, donut), `%` no `Resumo` e zero overflow horizontal em desktop e mobile (`390×844`).
  - Documentação: `docs/specs/07-analises-e-graficos.md`.
- **PR 6 (Experiência Mobile-First, PWA, Lançamento em Pop-up e Config Expansível):**
  - Tela inicial padrão alterada para **Resumo** e navegação reorganizada em 3 abas (**Resumo**, **Extrato** e **Config**) com **Bottom Nav fixa** + botão **`+`** em destaque no mobile (`≤ 640px`) e botão **`+ Novo lançamento`** na barra superior no desktop.
  - Novo componente `src/components/LaunchModal.tsx` (Bottom Sheet no mobile / modal no desktop) substituindo a antiga aba `Lançar`, com fluxo pós-salvamento oferecendo **"Lançar outro"** e **"Fechar"**.
  - `Cartões` movido para dentro de **Config**, com a nova `src/components/ConfigView.tsx` organizando **Cartões**, **Categorias**, **Backup Google Drive** e **Backup JSON** em cards expansíveis (*accordion* acessível com resumo no cabeçalho).
  - Correções mobile-first em `src/components/TransactionRow.tsx`, `src/components/TransactionModals.tsx` e `src/app/globals.css`: linhas de transação em 2 faixas sem sobreposição/corte, filtros do Extrato em grid responsivo, cabeçalho em 2 faixas, modais com rolagem interna e inputs `16px` no mobile.
  - **PWA instalável** (Android/iOS): `src/app/manifest.ts` (`/manifest.webmanifest`), ícones PNG em `public/icons/`, meta tags `viewport` / `appleWebApp` em `src/app/layout.tsx` e liberação de `manifest.webmanifest` em `src/proxy.ts`.
  - Testes E2E Playwright (`tests/e2e/livro-caixa.spec.ts`) atualizados para a nova navegação e ampliados com cenário mobile (`390×844`) validando Bottom Nav, Bottom Sheet `+`, accordions de `Config`, `/manifest.webmanifest` e zero overflow horizontal.
  - Documentação: `docs/specs/06-mobile-pwa-e-ux.md`.
- **PR 5 (Backup automático e restauração no Google Drive — Free Tier, escopo `drive.file`):**
  - Migration SQL (`supabase/migrations/20261223000001_user_drive_backups.sql`) criando `public.user_drive_backups` (1 registro por usuário, RLS restritivo, `REVOKE ALL FROM anon` e `GRANT ... TO authenticated`) + testes reais de RLS em `tests/rls/rls.test.ts`.
  - Domínio puro (`src/domain/drive-backup.ts`) e criptografia server-side `AES-256-GCM` (`src/infra/drive/token-cipher.ts`) + cliente REST da Google Drive API v3 (`src/infra/drive/google-drive-client.ts`), totalizando 74 testes unitários (~98,25% de cobertura em `src/domain/`).
  - Rotas OAuth dedicadas (`/api/drive/connect` e `/api/drive/callback`) com escopo restrito `drive.file`, proteção CSRF via cookie `HttpOnly` + `timingSafeEqual` e proteção contra sobrescrita acidental caso `finance_app/finance.json` já exista no Drive.
  - Sincronização automática não bloqueante via `after()` do Next.js após mutações, sincronização manual, toggle de backup automático, desconexão com revogação de token e **Restaurar do Google Drive** (modos **Mesclar** e **Substituir tudo**) na aba **Config** (`src/components/DriveBackupSection.tsx`).
  - Documentação: `docs/specs/05-backup-google-drive.md` e `.env.example` atualizado.
- **PR 4 (Resumo, Migração JSON e E2E Playwright — conclusão do MVP):**
  - Domínio puro de agregações financeiras (`src/domain/summary.ts`) e de exportação/importação JSON compatível com `app_financas.html` (`src/domain/backup.ts`, com deduplicação em multiconjunto, validação Zod e limites de segurança), totalizando 60 testes unitários (~98,1% de cobertura em `src/domain/`).
  - Toggle **Mês / Total** no cabeçalho e nova aba **Resumo** (`src/components/ResumoView.tsx`) com cards de Entradas/Saídas/Saldo/Taxa de poupança, gastos por categoria expansível, gastos por cartão (incluindo `"Cartão removido"`) e projeção de parcelas futuras para os próximos 6 meses.
  - Seção **Backup e migração (JSON)** na aba **Config** (`src/components/BackupManager.tsx`, `src/infra/repositories/backup.ts` e `importBackupJsonAction`) com exportação de `financas.json` e importação em modo **Mesclar (padrão)** ou **Substituir tudo** (com confirmação explícita `SUBSTITUIR`).
  - Suíte E2E com Playwright (`playwright.config.ts`, `tests/e2e/livro-caixa.spec.ts`) cobrindo redirecionamento sem sessão e o fluxo completo autenticado contra Supabase local, além do novo job `e2e` no `.github/workflows/ci.yml`.
  - Documentação: `docs/specs/04-resumo-migracao-json-e2e.md`.
- **PR 3 (Domínio Financeiro, Lançar e Extrato):**
  - Domínio puro de datas civis no fuso `America/Sao_Paulo` (`src/domain/dates.ts`), parcelamento exato em centavos `bigint` com resto na 1ª parcela (`src/domain/money.ts`) e regras/schemas Zod de transações, filtros e totais (`src/domain/transactions.ts`) com 98,99% de cobertura unitária (49 testes).
  - Repositório de lançamentos (`src/infra/repositories/transactions.ts`), ajuste em `ensureDefaultCategories` para verificar `despesa` e `receita` separadamente, e Server Actions validadas com Zod (`createTransactionAction`, `updateTransactionAction`, `deleteTransactionAction`).
  - Interface completa do cabeçalho mensal (navegação de mês, saldo, Entradas, Saídas e Poupança), aba **Lançar** (despesa/receita, parcelamento de 1 a 48x com prévia em centavos e últimos lançamentos), aba **Extrato** (filtros por tipo/categoria/forma, agrupamento por dia, badge de parcela, `"Cartão removido"`, modais de edição e exclusão com escolha de escopo de parcelas) e totais reais nos cards da aba **Cartões**.
  - Novo teste real de RLS (`tests/rls/rls.test.ts`, 6 testes no total) cobrindo isolamento de edição e exclusão de grupos parcelados.
  - Documentação: `docs/specs/03-dominio-financeiro-lancar-extrato.md`.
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
