import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';

async function createSamplePngBuffer(): Promise<Buffer> {
  return sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: 99, g: 102, b: 241 },
    },
  })
    .png()
    .toBuffer();
}

async function createSamplePdfBuffer(pages = 2): Promise<Buffer> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    doc.addPage([400, 500]).drawText(`FileZyro Page ${i + 1}`);
  }
  return Buffer.from(await doc.save());
}

test.describe('FileZyro End-to-End Platform Tests', () => {
  test('Homepage renders workspace, frequent tools, FAQ, and toggles dark/light theme', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Free Online Image & PDF Tools');
    await expect(page.getByText('Frequently Used')).toBeVisible();
    await expect(page.getByText('Frequently Asked Questions')).toBeVisible();

    const html = page.locator('html');
    const initiallyDark = await html.evaluate((el) => el.classList.contains('dark'));
    await page.getByRole('button', { name: /switch to (dark|light) mode/i }).click();
    const afterToggleDark = await html.evaluate((el) => el.classList.contains('dark'));
    expect(afterToggleDark).toBe(!initiallyDark);
  });

  test('Search modal opens with Ctrl+K and navigates to Passport Photo Maker', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog', { name: /search filezyro tools/i });
    await expect(dialog).toBeVisible();
    await dialog.getByPlaceholder(/jump to tool/i).fill('passport');
    await dialog.getByRole('button', { name: /passport photo maker/i }).click();
    await expect(page).toHaveURL(/\/passport-photo-maker/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Passport');
  });

  test('Mobile responsiveness and reduced-motion accessibility work cleanly', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto('/image-resizer', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Image Resizer');

    // Keyboard tab reaches skip link
    await page.keyboard.press('Tab');
    const focusedText = await page.evaluate(() => document.activeElement?.textContent?.trim());
    expect(focusedText).toContain('Skip to main content');
    await context.close();
  });

  test('Image Resizer resizes PNG locally in browser Web Worker and outputs metadata', async ({ page }) => {
    await page.goto('/image-resizer', { waitUntil: 'networkidle' });
    const pngBuf = await createSamplePngBuffer();
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: 'sample.png',
      mimeType: 'image/png',
      buffer: pngBuf,
    });

    await expect(page.getByText('sample.png')).toBeVisible();
    await page.locator('#wInput').fill('128');
    await page.locator('#hInput').fill('128');
    await page.getByRole('button', { name: 'Resize Images' }).first().click();

    await expect(page.getByText('Processing complete')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('128×128 px').first()).toBeVisible();
  });

  test('Smart Image Compressor processes via NestJS Sharp API under target KB', async ({ page }) => {
    await page.goto('/compress-image-to-50kb', { waitUntil: 'networkidle' });
    const pngBuf = await createSamplePngBuffer();
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: 'compress-me.png',
      mimeType: 'image/png',
      buffer: pngBuf,
    });

    await expect(page.getByText('compress-me.png')).toBeVisible();
    await page.getByRole('button', { name: 'Compress & Optimize' }).first().click();
    await expect(page.getByText('Processing complete')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Download', exact: true })).toBeVisible();
  });

  test('Smart File Assistant parses natural language instruction and executes', async ({ page }) => {
    await page.goto('/smart-assistant', { waitUntil: 'networkidle' });
    const pngBuf = await createSamplePngBuffer();
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: pngBuf,
    });

    await page.getByRole('button', { name: 'Interpret Instruction' }).click();
    await expect(page.getByText('3.5 × 4.5 cm', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Confirm & Execute' }).first().click();
    await expect(page.getByText('Processing complete')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('413×531 px')).toBeVisible();
  });

  test('Merge PDF combines two PDFs locally in browser', async ({ page }) => {
    await page.goto('/merge-pdf', { waitUntil: 'networkidle' });
    const pdfA = await createSamplePdfBuffer(1);
    const pdfB = await createSamplePdfBuffer(2);
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles([
      { name: 'a.pdf', mimeType: 'application/pdf', buffer: pdfA },
      { name: 'b.pdf', mimeType: 'application/pdf', buffer: pdfB },
    ]);

    await page.getByRole('button', { name: 'Merge PDFs' }).first().click();
    await expect(page.getByText('Processing complete')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('3 pages')).toBeVisible();
  });

  test('Passport Photo Maker generates verified 630x810 px output', async ({ page }) => {
    await page.goto('/passport-photo-maker', { waitUntil: 'networkidle' });
    const pngBuf = await createSamplePngBuffer();
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: 'portrait.png',
      mimeType: 'image/png',
      buffer: pngBuf,
    });

    await expect(page.getByRole('link', { name: /Passport Seva/i })).toBeVisible();
    await page.getByRole('button', { name: 'Generate Passport Photo' }).first().click();
    await expect(page.getByText('Processing complete')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('630×810 px')).toBeVisible();
  });
});
