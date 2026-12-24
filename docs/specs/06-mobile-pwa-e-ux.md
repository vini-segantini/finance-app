# Spec 06: Experiência Mobile-First, PWA, Lançamento em Pop-up e Config Expansível

- **PR:** #6 (Pós-MVP)
- **Branch:** `feat/pr6-mobile-pwa-ux`
- **Status:** Implementado (pronto para merge na `main` e validação E2E no CI)

## Objetivo
Tornar o **Livro-Caixa** confortável para uso diário no celular (incluindo instalação na tela inicial como PWA em Android e iOS), eliminando cortes e sobreposições de interface, migrando o lançamento para um pop-up / Bottom Sheet acessível de qualquer aba e reorganizando a aba **Config** em cards expansíveis (*accordion*) com **Cartões** integrado.

## Decisões Alinhadas
1. **Tela inicial padrão:** `Resumo` (`?tab=config` continua abrindo diretamente em `Config`, preservando o retorno OAuth do Google Drive).
2. **Navegação enxuta (3 abas + ação `+`):**
   - **Desktop (`> 640px`):** barra de abas superior sticky (`Resumo`, `Extrato`, `Config`) + botão em destaque **`+ Novo lançamento`**.
   - **Mobile (`≤ 640px`):** barra superior de abas oculta; **Bottom Nav fixa** (respeitando `env(safe-area-inset-bottom)`) com `Resumo` | `Extrato` | **`+`** (botão em destaque) | `Config` — preparando o posicionamento central do `+` para quando a aba `Análises` entrar no PR 7.
3. **Lançamento em Pop-up / Bottom Sheet (`LaunchModal`):**
   - Mesmo fluxo no mobile (*Bottom Sheet* ancorado na base com rolagem interna) e no desktop (modal centralizado).
   - Após salvar com sucesso, exibe confirmação dentro do pop-up com duas ações explícitas: **"Lançar outro"** (limpa descrição/valor/parcelas para novo registro rápido) e **"Fechar"**.
4. **Correções Mobile-First (zero overflow horizontal):**
   - `TransactionRow` em 2 linhas internas (linha 1: indicador + descrição + valor; linha 2: data/badges + ações editar/excluir com alvos de toque confortáveis).
   - Cabeçalho em 2 faixas limpas (saudação + `Sair` acima; navegação de mês + toggle `Mês / Total` abaixo) e saldo com tipografia fluida (`clamp`).
   - Filtros do `Extrato` em grid responsivo (`minmax(0, 1fr)`).
   - Modais com `max-height: calc(100dvh - 32px)` e `overflow-y: auto`; inputs com `font-size: 16px` no mobile para evitar zoom automático no iOS Safari.
5. **`Config` reorganizado em cards expansíveis (*accordion*):**
   - Move **Cartões** para dentro de `Config`.
   - 4 cards expansíveis acessíveis (`aria-expanded` / `aria-controls`) com resumo de estado no cabeçalho: **Cartões**, **Categorias**, **Backup Google Drive** (abre automaticamente ao retornar do callback `?tab=config&drive=...`) e **Backup JSON**.
6. **PWA instalável (sem modo offline complexo):**
   - `src/app/manifest.ts` servindo `/manifest.webmanifest` (`display: 'standalone'`, cores `#f1ece1` / `#20281f`).
   - Ícones PNG em `public/icons/` (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`).
   - Meta tags `viewport` (`themeColor`, `viewportFit: 'cover'`) e `appleWebApp` em `src/app/layout.tsx`.
   - Exclusão de `manifest.webmanifest` no `matcher` de `src/proxy.ts` para servir com `200 OK` sem depender de autenticação.

## Critérios de Aceite
- [x] Tela inicial padrão é `Resumo` e navegação funciona no desktop (abas + `+ Novo lançamento`) e no mobile (Bottom Nav + `+`).
- [x] Pop-up / Bottom Sheet de lançamento salva receitas, despesas e parcelamentos, exibindo estado pós-salvamento com **"Lançar outro"** e **"Fechar"**.
- [x] `Cartões` está dentro de `Config` e todas as 4 seções de `Config` são cards expansíveis (*accordion*).
- [x] `/manifest.webmanifest` responde `200 OK` com ícones válidos e meta tags PWA configuradas.
- [x] Testes E2E Playwright atualizados para desktop e viewport mobile (`390×844`) com validação de **zero overflow horizontal** (`scrollWidth <= innerWidth`) e `/manifest.webmanifest` (executados no CI com Supabase local).
- [x] `lint`, `typecheck`, `test:coverage` (98,25% em `src/domain`) e `build` passam sem erros.
