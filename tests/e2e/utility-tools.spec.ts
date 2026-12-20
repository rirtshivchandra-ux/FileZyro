import { expect, test, type Page } from '@playwright/test';

const open = async (page: Page, path: string) => {
  await page.goto(path, { waitUntil: 'networkidle' });
  // Prerendered pages are inert until Angular hydrates (it removes the ngh marker); wait so input is not lost.
  await page.waitForFunction(() => !document.querySelector('app-root')?.hasAttribute('ngh'));
  await expect(page.locator('h1')).toHaveCount(1);
};

test.describe('everyday utility tools', () => {
  test('word counter counts live and shows reading time', async ({ page }) => {
    await open(page, '/word-counter');
    const tile = (label: string) => page.locator('dl > div', { has: page.getByText(label, { exact: true }) }).locator('dd');
    await expect(async () => {
      await page.getByLabel('Your text').fill("Hello world! It's a test.\n\nSecond paragraph here.");
      await expect(tile('Words')).toHaveText('8', { timeout: 1000 });
    }).toPass({ timeout: 15000 });
    await expect(tile('Sentences')).toHaveText('3');
    await expect(tile('Paragraphs')).toHaveText('2');
    await expect(page.getByText('Reading time:')).toContainText('sec');
  });

  test('text case converter converts and offers copy/download', async ({ page }) => {
    await open(page, '/text-case-converter');
    await page.getByLabel('Your text').fill('hello big world');
    await page.getByRole('button', { name: 'camelCase' }).click();
    await expect(page.getByLabel('Result', { exact: true })).toHaveValue('helloBigWorld');
    await page.getByRole('button', { name: 'UPPERCASE' }).click();
    await expect(page.getByLabel('Result', { exact: true })).toHaveValue('HELLO BIG WORLD');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download .txt' }).click()]);
    expect(download.suggestedFilename()).toBe('filezyro-upper.txt');
  });

  test('percentage calculator solves each mode and validates input', async ({ page }) => {
    await open(page, '/percentage-calculator');
    await page.getByLabel('Percentage (X %)').fill('15');
    await page.getByLabel('Number (Y)').fill('200');
    await expect(page.getByText('30', { exact: true })).toBeVisible();
    await page.getByLabel('What do you want to calculate?').selectOption('percent-change');
    await page.getByLabel('Old value (X)').fill('80');
    await page.getByLabel('New value (Y)').fill('100');
    await expect(page.getByText('25%', { exact: true })).toBeVisible();
    await page.getByLabel('Old value (X)').fill('0');
    await expect(page.getByText('The starting value cannot be zero.')).toBeVisible();
    await page.getByLabel('Old value (X)').fill('abc');
    await expect(page.getByText('not a valid number')).toBeVisible();
  });

  test('age calculator gives exact age and rejects a future birth date', async ({ page }) => {
    await open(page, '/age-calculator');
    await page.getByLabel('Date of birth').fill('2000-01-01');
    await page.getByLabel(/Age at date/).fill('2024-03-10');
    await expect(page.getByText('24 years, 2 months, 9 days')).toBeVisible();
    await expect(page.getByText('Saturday')).toBeVisible();
    await page.getByLabel('Date of birth').fill('2030-01-01');
    await expect(page.getByText('must not be after')).toBeVisible();
  });

  test('unit converter converts, swaps and handles temperature', async ({ page }) => {
    await open(page, '/unit-converter');
    await page.getByLabel('Value').fill('100');
    await page.getByLabel('From', { exact: true }).selectOption('cm');
    await page.getByLabel('To', { exact: true }).selectOption('in');
    await expect(page.getByLabel('Result', { exact: true })).toHaveValue('39.3700787402');
    await page.getByRole('button', { name: 'Swap units' }).click();
    await expect(page.getByLabel('From', { exact: true })).toHaveValue('in');
    await page.getByRole('button', { name: 'Temperature', exact: true }).click();
    await page.getByLabel('Value').fill('100');
    await expect(page.getByLabel('Result', { exact: true })).toHaveValue('212');
    await page.getByLabel('Value').fill('-500');
    await expect(page.getByText('That is below absolute zero.')).toBeVisible();
  });

  test('date difference reports days, weeks and business days', async ({ page }) => {
    await open(page, '/date-difference-calculator');
    await page.getByLabel('Start date', { exact: true }).fill('2024-01-01');
    await page.getByLabel('End date', { exact: true }).fill('2024-03-01');
    await expect(page.getByText('0 years, 2 months, 0 days')).toBeVisible();
    const stat = (label: string) => page.locator('dl > div', { has: page.getByText(label) }).locator('dd');
    await expect(stat('Total days')).toHaveText('60');
    await expect(stat('Business days (Mon–Fri)')).toHaveText('44');
    await page.getByLabel('Include the end date in the count').check();
    await expect(stat('Total days')).toHaveText('61');
  });

  test('time calculator adds durations, shifts clock times and spans midnight', async ({ page }) => {
    await open(page, '/time-calculator');
    await page.locator('#d1-hours').fill('1');
    await page.locator('#d1-minutes').fill('45');
    await page.locator('#d2-minutes').fill('30');
    await expect(page.getByText('02h 15m 00s')).toBeVisible();
    await expect(page.getByText('2.25 hours')).toBeVisible();
    await page.getByLabel('Operation').selectOption('subtract');
    await expect(page.getByText('01h 15m 00s')).toBeVisible();

    await page.getByRole('button', { name: 'Time between two times' }).click();
    await page.getByLabel('From', { exact: true }).fill('22:00');
    await page.getByLabel('To', { exact: true }).fill('06:30');
    await expect(page.getByText('08h 30m 00s')).toBeVisible();
    await expect(page.getByText('treated as the next day')).toBeVisible();

    await page.getByRole('button', { name: 'Clock time ± duration' }).click();
    await page.getByLabel('Start time').fill('22:30');
    await page.locator('#dc-hours').fill('3');
    await expect(page.getByText('01:30:00')).toBeVisible();
    await expect(page.getByText('1 day later')).toBeVisible();
  });

  test('password generator creates random passwords that honour the options', async ({ page, request }) => {
    const html = await (await request.get('/password-generator')).text();
    expect(html).not.toMatch(/id="pw-out"[^>]*value="[^"]{4,}"/); // never bake a password into prerendered HTML

    await open(page, '/password-generator');
    const out = page.locator('#pw-out');
    await expect(out).toHaveValue(/^.{16}$/);
    const first = await out.inputValue();
    await page.getByRole('button', { name: 'Generate new' }).click();
    await expect(out).not.toHaveValue(first);

    await page.getByRole('spinbutton', { name: 'Password length' }).fill('40');
    await expect(out).toHaveValue(/^.{40}$/);
    for (const name of ['Uppercase (A–Z)', 'Numbers (0–9)', 'Symbols (!@#…)']) await page.getByLabel(name).uncheck();
    await expect(out).toHaveValue(/^[a-z]{40}$/);
    await page.getByLabel('Lowercase (a–z)').uncheck();
    await expect(page.getByText('Select at least one character type.')).toBeVisible();
    await page.getByLabel('Lowercase (a–z)').check();
    await page.getByRole('button', { name: 'Generate 10 passwords' }).click();
    await expect(page.locator('ul.font-mono li')).toHaveCount(10);
  });

  test('color picker converts HEX to RGB, HSL and CMYK and validates input', async ({ page }) => {
    await open(page, '/color-picker');
    await page.locator('#cp-hex').fill('#ff0000');
    await expect(page.getByText('rgb(255, 0, 0)', { exact: true })).toBeVisible();
    await expect(page.getByText('hsl(0, 100%, 50%)', { exact: true })).toBeVisible();
    await expect(page.getByText('cmyk(0%, 100%, 100%, 0%)', { exact: true })).toBeVisible();
    await expect(page.getByText('4:1 on white')).toBeVisible();
    await expect(page.getByText('5.25:1 on black')).toBeVisible();
    await page.locator('#cp-hex').fill('#zzz');
    await expect(page.getByText('Enter a 3 or 6 digit hex colour')).toBeVisible();
    await page.locator('#cp-g').fill('255');
    await expect(page.locator('#cp-hex')).toHaveValue('#FFFF00');
  });

  test('QR code generator renders, validates and downloads PNG and SVG', async ({ page }) => {
    await open(page, '/qr-code-generator');
    await expect(page.getByText('Enter a link or text and your QR code appears here')).toBeVisible();
    await page.getByLabel('Link or text').fill('https://filezyro.com');
    const img = page.getByRole('img', { name: 'Generated QR code' });
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute('src', /^data:image\/png;base64,/);
    const [png] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()]);
    expect(png.suggestedFilename()).toBe('filezyro-qr-code.png');
    const [svg] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download SVG' }).click()]);
    expect(svg.suggestedFilename()).toBe('filezyro-qr-code.svg');

    await page.getByRole('button', { name: 'Wi-Fi', exact: true }).click();
    await expect(page.getByText('Enter a link or text and your QR code appears here')).toBeVisible(); // Wi-Fi needs an SSID first
    await page.getByLabel('Network name (SSID)').fill('Cafe;Guest');
    await expect(img).toBeVisible();
  });
});

test.describe('directory, SEO and routing', () => {
  test('homepage lists the new tools, categories and Recently Added', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Recently Added' })).toBeVisible();
    await page.locator('#main-content').getByRole('button', { name: 'Calculators' }).click();
    await expect(page.getByRole('heading', { name: 'Recently Added' })).toBeHidden();
    for (const name of ['Age Calculator', 'Percentage Calculator', 'Unit Converter', 'Date Difference Calculator', 'Time Calculator']) {
      await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible();
    }
    await page.locator('#main-content').getByRole('button', { name: 'All Tools' }).click();
    await page.getByLabel('Filter FileZyro tools').fill('qr');
    await expect(page.getByRole('link', { name: /QR Code Generator/ })).toBeVisible();
  });

  test('navigating between tools updates title and canonical', async ({ page }) => {
    await page.goto('/word-counter', { waitUntil: 'networkidle' });
    await expect(page).toHaveTitle(/Word & Character Counter/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://filezyro.com/word-counter');
    await page.getByRole('link', { name: 'Change text case' }).click();
    await expect(page).toHaveTitle(/Text Case Converter/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://filezyro.com/text-case-converter');
  });

  test('unknown paths return HTTP 404', async ({ request }) => {
    expect((await request.get('/definitely-not-a-tool')).status()).toBe(404);
    expect((await request.get('/word-counter')).status()).toBe(200);
  });
});

test.describe('mobile layout (375 px wide)', () => {
  test.use({ viewport: { width: 375, height: 800 } });
  const routes = ['qr-code-generator', 'word-counter', 'age-calculator', 'percentage-calculator', 'unit-converter', 'date-difference-calculator', 'time-calculator', 'text-case-converter', 'password-generator', 'color-picker', 'gst-calculator', 'emi-calculator', 'salary-calculator', 'discount-calculator', 'currency-converter', 'typing-speed-test', 'resume-builder', 'invoice-generator', 'signature-maker', 'add-page-numbers-to-pdf', 'image-watermark', 'csv-to-json', 'word-to-pdf', 'json-to-excel', 'excel-to-json', 'json-to-table'];
  for (const route of routes) {
    test(`/${route} has no horizontal overflow`, async ({ page }) => {
      await page.goto(`/${route}`, { waitUntil: 'networkidle' });
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
    });
  }
});
