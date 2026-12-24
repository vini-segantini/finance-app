import { readFileSync } from 'node:fs';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  process.env.SUPABASE_URL ??
  'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function getLocalSupabaseEnv() {
  if (!SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      'Defina NEXT_PUBLIC_SUPABASE_ANON_KEY (ou SUPABASE_ANON_KEY) e SUPABASE_SERVICE_ROLE_KEY para rodar os testes E2E.',
    );
  }
  return {
    url: SUPABASE_URL,
    anonKey: SUPABASE_ANON_KEY,
    serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
  };
}

async function authenticateContextWithLocalUser(
  context: BrowserContext,
  baseURL: string,
  admin: SupabaseClient,
  url: string,
  anonKey: string,
): Promise<{ userId: string }> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `e2e-${suffix}@livrocaixa.local`;
  const password = `E2ePass!${suffix}`;

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: 'Usuário E2E' },
  });

  if (createErr || !created.user) {
    throw new Error(`Falha ao criar usuário E2E: ${createErr?.message}`);
  }

  const capturedCookies: { name: string; value: string }[] = [];

  const ssrClient = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => capturedCookies,
      setAll: (cookiesToSet) => {
        for (const c of cookiesToSet) {
          const idx = capturedCookies.findIndex((item) => item.name === c.name);
          if (idx >= 0) {
            capturedCookies[idx] = { name: c.name, value: c.value };
          } else {
            capturedCookies.push({ name: c.name, value: c.value });
          }
        }
      },
    },
  });

  const { error: signInErr } = await ssrClient.auth.signInWithPassword({
    email,
    password,
  });

  if (signInErr) {
    throw new Error(`Falha ao autenticar usuário E2E: ${signInErr.message}`);
  }

  const targetUrl = new URL(baseURL);
  await context.addCookies(
    capturedCookies.map((c) => ({
      name: c.name,
      value: c.value,
      domain: targetUrl.hostname,
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    })),
  );

  return { userId: created.user.id };
}

async function expectNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
}

test.describe('Fluxos críticos do Livro-Caixa (E2E)', () => {
  test('redireciona visitante não autenticado para /login e serve manifest PWA', async ({
    page,
    request,
  }) => {
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifestJson = await manifestRes.json();
    expect(manifestJson.name).toBe('Livro-Caixa');
    expect(manifestJson.display).toBe('standalone');
    expect(Array.isArray(manifestJson.icons)).toBe(true);
    expect(manifestJson.icons.length).toBeGreaterThanOrEqual(2);

    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole('button', { name: /entrar com google/i }),
    ).toBeVisible();

    await page.goto('/api/drive/connect');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('fluxo completo desktop: cartão em Config, lançamento em pop-up, extrato, resumo e backup JSON', async ({
    browser,
    baseURL,
  }) => {
    const { url, anonKey, serviceRoleKey } = getLocalSupabaseEnv();
    const admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const context = await browser.newContext({ acceptDownloads: true });
    let userId: string | null = null;

    try {
      const auth = await authenticateContextWithLocalUser(
        context,
        baseURL ?? 'http://127.0.0.1:3100',
        admin,
        url,
        anonKey,
      );
      userId = auth.userId;

      const page = await context.newPage();
      await page.goto('/');

      await expect(page.getByText(/livro-caixa pessoal/i)).toBeVisible();

      const desktopNav = page.getByRole('navigation', {
        name: 'Navegação principal',
      });
      await expect(
        desktopNav.getByRole('button', { name: 'Resumo' }),
      ).toHaveAttribute('aria-current', 'page');

      // 1. Cadastrar cartão dentro de Config (accordion Cartões)
      await desktopNav.getByRole('button', { name: 'Config' }).click();
      await page.getByRole('button', { name: /cartões/i }).click();
      await page.getByPlaceholder(/nome do cartão/i).fill('Nubank E2E');
      await page.getByRole('button', { name: 'Adicionar' }).click();
      await expect(page.getByText('Nubank E2E')).toBeVisible();

      // 2. Abrir pop-up "+ Novo lançamento" e lançar receita + despesa parcelada 3x
      await desktopNav
        .getByRole('button', { name: '+ Novo lançamento' })
        .click();

      const launchDialog = page.getByRole('dialog', {
        name: 'Novo lançamento',
      });
      await expect(launchDialog).toBeVisible();

      // Receita
      await launchDialog.getByRole('tab', { name: 'Receita' }).click();
      await launchDialog.getByLabel('Descrição').fill('Salário E2E');
      await launchDialog.getByLabel('Valor (R$)').fill('1000,00');
      await launchDialog
        .getByRole('button', { name: 'Lançar receita' })
        .click();
      await expect(launchDialog.getByText('Receita lançada.')).toBeVisible();

      // Clicar em "Lançar outro" para registrar a despesa parcelada
      await launchDialog.getByRole('button', { name: 'Lançar outro' }).click();

      await launchDialog.getByRole('tab', { name: 'Despesa' }).click();
      await launchDialog.getByLabel('Descrição').fill('Fone Bluetooth');
      await launchDialog.getByLabel('Valor (R$)').fill('100,00');
      await launchDialog
        .getByLabel('Forma de pagamento')
        .selectOption({ label: 'Nubank E2E' });
      await launchDialog.getByLabel('Parcelas').fill('3');
      await expect(launchDialog.getByText(/1ª de R\$\s*33,34/i)).toBeVisible();
      await launchDialog
        .getByRole('button', { name: 'Lançar despesa' })
        .click();
      await expect(
        launchDialog.getByText('Compra parcelada em 3x lançada.'),
      ).toBeVisible();

      // Fechar pop-up
      await launchDialog
        .getByRole('button', { name: 'Fechar', exact: true })
        .click();
      await expect(launchDialog).toHaveCount(0);

      // 3. Conferir Extrato com filtro por cartão
      await desktopNav.getByRole('button', { name: 'Extrato' }).click();
      await expect(page.getByText('Fone Bluetooth')).toBeVisible();
      await expect(page.getByText('1/3')).toBeVisible();
      await page
        .getByLabel('Filtrar por forma de pagamento')
        .selectOption({ label: 'Nubank E2E' });
      await expect(page.getByText('Fone Bluetooth')).toBeVisible();
      await expect(page.getByText('Salário E2E')).toHaveCount(0);
      await page.getByRole('button', { name: 'Limpar' }).click();
      await expect(page.getByText('Salário E2E')).toBeVisible();

      // 4. Conferir aba Resumo (Mês vs Total, categoria expansível e projeção 6 meses)
      await desktopNav.getByRole('button', { name: 'Resumo' }).click();
      await expect(page.getByText('Gastos por categoria')).toBeVisible();
      await expect(page.getByText('Gastos por cartão')).toBeVisible();
      await expect(
        page.getByText('Parcelas futuras (próximos 6 meses)'),
      ).toBeVisible();
      await expect(page.getByText(/R\$\s*66,66/)).toBeVisible();

      const firstCatToggle = page.locator('button.cat-toggle').first();
      await expect(firstCatToggle).toContainText('100%');
      await firstCatToggle.click();
      const expandedRow = page.locator('.bar-row.is-expanded').first();
      await expect(expandedRow).toBeVisible();
      const catDropdown = expandedRow.locator('.cat-dropdown');
      await expect(catDropdown).toBeVisible();
      await expect(catDropdown.locator('.cat-dropdown-header')).toContainText(
        '1 lançamento',
      );
      await expect(catDropdown.getByText('Fone Bluetooth')).toBeVisible();

      await page.getByRole('button', { name: 'Total', exact: true }).click();
      await expect(
        page.getByRole('heading', { name: 'Visão total' }),
      ).toBeVisible();
      await expect(page.locator('.stat-card').nth(1)).toContainText(
        /R\$\s*100,00/,
      );

      await page.getByRole('button', { name: 'Mês', exact: true }).click();

      // 4.5. Conferir aba Análises (4 gráficos, seletor 3M/6M/12M, chips e donut)
      await desktopNav.getByRole('button', { name: 'Análises' }).click();
      await expect(
        page.getByRole('heading', { name: 'Entradas vs. Saídas' }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'Composição mensal por categoria' }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'Flutuação por categoria' }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'Distribuição por categoria' }),
      ).toBeVisible();

      await page.getByRole('button', { name: '3M', exact: true }).click();
      await expect(page.getByText(/últimos 3 meses/i)).toBeVisible();
      await page.getByRole('button', { name: '12M', exact: true }).click();
      await expect(page.getByText(/últimos 12 meses/i)).toBeVisible();
      await page.locator('.category-chip').first().click();
      await page.locator('.donut-legend-row').first().click();
      await expectNoHorizontalOverflow(page);

      // 5. Conferir accordions Google Drive e Backup JSON na aba Config
      await desktopNav.getByRole('button', { name: 'Config' }).click();
      await page.getByRole('button', { name: /backup google drive/i }).click();
      await expect(page.getByText('finance_app/finance.json')).toBeVisible();

      // 5.1. Exportar CSV completo (todos os lançamentos) em Config -> Exportar CSV
      await page.getByRole('button', { name: /exportar csv/i }).click();
      const csvSection = page.locator('section[aria-label="Exportação em CSV"]');
      await csvSection.getByLabel(/todos os lançamentos/i).check();
      const [csvAllDownload] = await Promise.all([
        page.waitForEvent('download'),
        csvSection.getByRole('button', { name: 'Exportar CSV' }).click(),
      ]);
      expect(csvAllDownload.suggestedFilename()).toBe('livro-caixa-completo.csv');
      const csvAllPath = await csvAllDownload.path();
      expect(csvAllPath).toBeTruthy();
      const csvAllContent = readFileSync(csvAllPath!, 'utf-8');
      expect(csvAllContent.startsWith('\uFEFF')).toBe(true);
      expect(csvAllContent).toContain(
        'Data;Tipo;Descrição;Categoria;Forma de pagamento;Cartão;Parcela;Valor (R$)',
      );
      expect(csvAllContent).toContain('Fone Bluetooth');
      expect(csvAllContent).toContain(';1/3;-33,34');
      expect(csvAllContent).toContain(';2/3;-33,33');
      expect(csvAllContent).toContain(';3/3;-33,33');
      expect(csvAllContent).toContain('Salário E2E');
      expect(csvAllContent).toContain(';1000,00');

      await page.getByRole('button', { name: /backup json/i }).click();
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Exportar financas.json' }).click(),
      ]);
      expect(download.suggestedFilename()).toBe('financas.json');

      const downloadedPath = await download.path();
      expect(downloadedPath).toBeTruthy();

      // Reimportar o mesmo JSON no modo Mesclar -> 0 adicionados, 4 duplicados ignorados
      await page.locator('#backup-json-file').setInputFiles(downloadedPath!);
      await page
        .getByRole('button', { name: 'Importar e mesclar JSON' })
        .click();
      await expect(
        page.getByText(
          /0 lançamento\(s\) adicionado\(s\) \(4 duplicado\(s\) ignorado\(s\)\)/i,
        ),
      ).toBeVisible();

      // Importar em modo Substituir tudo
      const replacePayload = JSON.stringify({
        cards: [{ id: 'legacy-1', name: 'Cartão Migrado' }],
        categories: {
          despesa: ['Moradia'],
          receita: ['Freelance'],
        },
        transactions: [
          {
            id: 'legacy-txn-1',
            type: 'despesa',
            description: '=Aluguel Migrado',
            amount: 1500.5,
            date: new Date().toISOString().slice(0, 10),
            category: 'Moradia',
            method: 'cartao',
            cardId: 'legacy-1',
            groupId: null,
            instIndex: 1,
            instTotal: 1,
          },
        ],
      });

      await page.locator('#backup-json-file').setInputFiles({
        name: 'legacy.json',
        mimeType: 'application/json',
        buffer: Buffer.from(replacePayload, 'utf-8'),
      });
      await page.getByLabel(/substituir tudo/i).check();
      await page.locator('#confirm-replace-input').fill('SUBSTITUIR');
      await page
        .getByRole('button', { name: 'Substituir dados com JSON' })
        .click();
      await expect(
        page.getByText(/dados substituídos: 1 lançamento\(s\)/i),
      ).toBeVisible();

      // Confirmar que apenas o dado migrado existe no Extrato e testar atalho Exportar CSV + formula injection
      await desktopNav.getByRole('button', { name: 'Extrato' }).click();
      await expect(page.getByText('=Aluguel Migrado')).toBeVisible();
      await expect(
        page.locator('.txn-row').getByText('Cartão Migrado'),
      ).toBeVisible();
      await expect(page.getByText('Fone Bluetooth')).toHaveCount(0);

      const [csvMonthDownload] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Exportar CSV' }).click(),
      ]);
      expect(csvMonthDownload.suggestedFilename()).toMatch(
        /^livro-caixa-\d{4}-\d{2}\.csv$/,
      );
      const csvMonthPath = await csvMonthDownload.path();
      expect(csvMonthPath).toBeTruthy();
      const csvMonthContent = readFileSync(csvMonthPath!, 'utf-8');
      expect(csvMonthContent.startsWith('\uFEFF')).toBe(true);
      expect(csvMonthContent).toContain(";'=Aluguel Migrado;Moradia;Cartão de crédito;Cartão Migrado;;-1500,50");
    } finally {
      await context.close().catch(() => undefined);
      if (userId) {
        await admin.auth.admin.deleteUser(userId);
      }
    }
  });

  test('fluxo mobile (390x844): Bottom Nav, Bottom Sheet +, accordions Config e zero overflow horizontal', async ({
    browser,
    baseURL,
  }) => {
    const { url, anonKey, serviceRoleKey } = getLocalSupabaseEnv();
    const admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    let userId: string | null = null;

    try {
      const auth = await authenticateContextWithLocalUser(
        context,
        baseURL ?? 'http://127.0.0.1:3100',
        admin,
        url,
        anonKey,
      );
      userId = auth.userId;

      const page = await context.newPage();
      await page.goto('/');

      const bottomNav = page.getByRole('navigation', {
        name: 'Navegação inferior',
      });
      await expect(bottomNav).toBeVisible();
      await expect(
        page.getByRole('navigation', { name: 'Navegação principal' }),
      ).toBeHidden();
      await expectNoHorizontalOverflow(page);

      // Cadastrar categoria de nome longo em Config -> Categorias
      const longCategoryName = 'Aluguel/Manutenção/Móveis/Eletros/Contas';
      await bottomNav.getByRole('button', { name: 'Config' }).click();
      await page.getByRole('button', { name: /categorias/i }).click();
      await page.locator('#new-cat-name').fill(longCategoryName);
      await page
        .locator('section[aria-label="Gestão de categorias"]')
        .getByRole('button', { name: 'Adicionar' })
        .click();
      await expect(
        page.getByLabel(`Nome da categoria ${longCategoryName}`),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);

      // Abrir Bottom Sheet pelo botão "+" da Bottom Nav
      await bottomNav.getByRole('button', { name: 'Novo lançamento' }).click();
      const launchDialog = page.getByRole('dialog', {
        name: 'Novo lançamento',
      });
      await expect(launchDialog).toBeVisible();
      await expectNoHorizontalOverflow(page);

      await launchDialog
        .getByLabel('Descrição')
        .fill('Supermercado Mensal Família Completo');
      await launchDialog.getByLabel('Valor (R$)').fill('1245,90');
      await launchDialog
        .getByLabel('Categoria')
        .selectOption({ label: longCategoryName });
      await launchDialog
        .getByRole('button', { name: 'Lançar despesa' })
        .click();
      await expect(launchDialog.getByText('Despesa lançada.')).toBeVisible();
      await expect(
        launchDialog.getByRole('button', { name: 'Lançar outro' }),
      ).toBeVisible();
      await launchDialog
        .getByRole('button', { name: 'Fechar', exact: true })
        .click();

      // Conferir Resumo no mobile: 2 linhas limpas sem colisão entre nome longo e valor
      await bottomNav.getByRole('button', { name: 'Resumo' }).click();
      const longCatToggle = page
        .locator('button.cat-toggle', { hasText: longCategoryName })
        .first();
      await expect(longCatToggle).toBeVisible();
      await expect(longCatToggle.locator('.bar-head-meta')).toContainText(
        '100% do total',
      );
      await expectNoHorizontalOverflow(page);

      const [nameBox, valueBox, topBox, metaBox] = await Promise.all([
        longCatToggle.locator('.bar-cat-name').boundingBox(),
        longCatToggle.locator('.bar-cat-value').boundingBox(),
        longCatToggle.locator('.bar-head-top').boundingBox(),
        longCatToggle.locator('.bar-head-meta').boundingBox(),
      ]);
      expect(nameBox).not.toBeNull();
      expect(valueBox).not.toBeNull();
      expect(topBox).not.toBeNull();
      expect(metaBox).not.toBeNull();
      // Nome longo não colide horizontalmente com o valor R$
      expect(nameBox!.x + nameBox!.width).toBeLessThanOrEqual(valueBox!.x + 1);
      // Linha 2 (metadados) fica abaixo da linha 1 (título + valor)
      expect(metaBox!.y).toBeGreaterThanOrEqual(topBox!.y + topBox!.height - 1);

      // Expandir categoria longa no mobile e validar hierarquia visual do dropdown sem overflow
      await longCatToggle.click();
      const mobileExpandedRow = page.locator('.bar-row.is-expanded').first();
      const mobileDropdown = mobileExpandedRow.locator('.cat-dropdown');
      await expect(mobileExpandedRow).toBeVisible();
      await expect(mobileDropdown).toBeVisible();
      await expect(mobileDropdown.locator('.cat-dropdown-header')).toContainText(
        '1 lançamento',
      );
      await expect(
        mobileDropdown.getByText('Supermercado Mensal Família Completo'),
      ).toBeVisible();
      // Badge redundante da própria categoria não é repetido dentro do dropdown
      await expect(
        mobileDropdown.locator('.txn-meta .badge', {
          hasText: longCategoryName,
        }),
      ).toHaveCount(0);

      const hierarchyMetrics = await page.evaluate(() => {
        const row = document.querySelector('.bar-row.is-expanded');
        const dropdown = row?.querySelector('.cat-dropdown');
        if (!row || !dropdown) return null;
        const rowStyle = getComputedStyle(row);
        const dropdownStyle = getComputedStyle(dropdown);
        const rowRect = row.getBoundingClientRect();
        const dropdownRect = dropdown.getBoundingClientRect();
        return {
          rowBg: rowStyle.backgroundColor,
          dropdownBg: dropdownStyle.backgroundColor,
          dropdownBorderLeftWidth: parseFloat(dropdownStyle.borderLeftWidth),
          indented: dropdownRect.x > rowRect.x,
        };
      });
      expect(hierarchyMetrics).not.toBeNull();
      expect(hierarchyMetrics!.dropdownBg).not.toBe(hierarchyMetrics!.rowBg);
      expect(hierarchyMetrics!.dropdownBorderLeftWidth).toBeGreaterThanOrEqual(
        3,
      );
      expect(hierarchyMetrics!.indented).toBe(true);
      await expectNoHorizontalOverflow(page);

      // Conferir Extrato no mobile sem overflow
      await bottomNav.getByRole('button', { name: 'Extrato' }).click();
      await expect(
        page.getByText('Supermercado Mensal Família Completo'),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);

      // Conferir Análises no mobile sem overflow (3M, 6M, 12M, chips e donut com nome longo)
      await bottomNav.getByRole('button', { name: 'Análises' }).click();
      await expect(
        page.getByRole('heading', { name: 'Entradas vs. Saídas' }),
      ).toBeVisible();
      await page.locator('.category-chip').first().click();
      await page.locator('.donut-legend-row').first().click();
      await expectNoHorizontalOverflow(page);

      await page.getByRole('button', { name: '12M', exact: true }).click();
      await expectNoHorizontalOverflow(page);

      await page.getByRole('button', { name: '3M', exact: true }).click();
      await expectNoHorizontalOverflow(page);

      // Conferir Config com todos os accordions expansíveis sem overflow
      await bottomNav.getByRole('button', { name: 'Config' }).click();
      await expectNoHorizontalOverflow(page);

      await page.getByRole('button', { name: /cartões/i }).click();
      await expectNoHorizontalOverflow(page);

      await page.getByRole('button', { name: /backup google drive/i }).click();
      await expectNoHorizontalOverflow(page);

      await page.getByRole('button', { name: /backup json/i }).click();
      await expectNoHorizontalOverflow(page);
    } finally {
      await context.close().catch(() => undefined);
      if (userId) {
        await admin.auth.admin.deleteUser(userId);
      }
    }
  });
});
