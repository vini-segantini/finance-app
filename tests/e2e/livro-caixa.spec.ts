import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { expect, test, type BrowserContext } from '@playwright/test';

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

test.describe('Fluxos críticos do Livro-Caixa (E2E)', () => {
  test('redireciona visitante não autenticado para /login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole('button', { name: /entrar com google/i }),
    ).toBeVisible();

    await page.goto('/api/drive/connect');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('fluxo completo: cartão, parcelamento, extrato, resumo e backup JSON', async ({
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

      // 1. Cadastrar cartão na aba Cartões
      await page.getByRole('button', { name: 'Cartões' }).click();
      await page.getByPlaceholder(/nome do cartão/i).fill('Nubank E2E');
      await page.getByRole('button', { name: 'Adicionar' }).click();
      await expect(page.getByText('Nubank E2E')).toBeVisible();

      // 2. Lançar receita e despesa parcelada (3x de R$ 100,00 -> 33,34 + 33,33 + 33,33)
      await page.getByRole('button', { name: 'Lançar', exact: true }).click();

      // Receita
      await page.getByRole('tab', { name: 'Receita' }).click();
      await page.getByLabel('Descrição').fill('Salário E2E');
      await page.getByLabel('Valor (R$)').fill('1000,00');
      await page.getByRole('button', { name: 'Lançar receita' }).click();
      await expect(page.getByText('Receita lançada.')).toBeVisible();

      // Despesa parcelada no cartão
      await page.getByRole('tab', { name: 'Despesa' }).click();
      await page.getByLabel('Descrição').fill('Fone Bluetooth');
      await page.getByLabel('Valor (R$)').fill('100,00');
      await page
        .getByLabel('Forma de pagamento')
        .selectOption({ label: 'Nubank E2E' });
      await page.getByLabel('Parcelas').fill('3');
      await expect(page.getByText(/1ª de R\$\s*33,34/i)).toBeVisible();
      await page.getByRole('button', { name: 'Lançar despesa' }).click();
      await expect(page.getByText('Compra parcelada em 3x lançada.')).toBeVisible();

      // 3. Conferir Extrato com filtro por cartão
      await page.getByRole('button', { name: 'Extrato' }).click();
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
      await page.getByRole('button', { name: 'Resumo' }).click();
      await expect(page.getByText('Gastos por categoria')).toBeVisible();
      await expect(page.getByText('Gastos por cartão')).toBeVisible();
      await expect(
        page.getByText('Parcelas futuras (próximos 6 meses)'),
      ).toBeVisible();
      // Parcelas futuras comprometidas: 2ª (33,33) + 3ª (33,33) = R$ 66,66
      await expect(page.getByText(/R\$\s*66,66/)).toBeVisible();

      // Expandir categoria de despesa (Alimentação é a primeira padrão)
      const firstCatToggle = page
        .locator('button.cat-toggle')
        .first();
      await firstCatToggle.click();
      await expect(page.getByText('Fone Bluetooth')).toBeVisible();

      // Alternar para visão Total no cabeçalho
      await page.getByRole('button', { name: 'Total', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Visão total' })).toBeVisible();
      // No escopo Total, as 3 parcelas somam R$ 100,00
      await expect(page.locator('.stat-card').nth(1)).toContainText(/R\$\s*100,00/);

      // Voltar para Mês
      await page.getByRole('button', { name: 'Mês', exact: true }).click();

      // 5. Conferir seção Google Drive e exportar/reimportar JSON (modo Mesclar idempotente) na aba Config
      await page.getByRole('button', { name: 'Config' }).click();
      await expect(
        page.getByRole('heading', { name: 'Backup automático (Google Drive)' }),
      ).toBeVisible();
      await expect(page.getByText('finance_app/finance.json')).toBeVisible();
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Exportar financas.json' }).click(),
      ]);
      expect(download.suggestedFilename()).toBe('financas.json');

      const downloadedPath = await download.path();
      expect(downloadedPath).toBeTruthy();

      // Reimportar o mesmo JSON no modo Mesclar -> 0 adicionados, 4 duplicados ignorados
      await page
        .locator('#backup-json-file')
        .setInputFiles(downloadedPath!);
      await page
        .getByRole('button', { name: 'Importar e mesclar JSON' })
        .click();
      await expect(
        page.getByText(/0 lançamento\(s\) adicionado\(s\) \(4 duplicado\(s\) ignorado\(s\)\)/i),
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
            description: 'Aluguel Migrado',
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

      // Confirmar que apenas o dado migrado existe no Extrato
      await page.getByRole('button', { name: 'Extrato' }).click();
      await expect(page.getByText('Aluguel Migrado')).toBeVisible();
      await expect(page.locator('.txn-row').getByText('Cartão Migrado')).toBeVisible();
      await expect(page.getByText('Fone Bluetooth')).toHaveCount(0);
    } finally {
      await context.close().catch(() => undefined);
      if (userId) {
        await admin.auth.admin.deleteUser(userId);
      }
    }
  });
});
