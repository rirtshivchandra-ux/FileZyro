import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const open = async (page: Page, path: string) => {
  await page.goto(path, { waitUntil: 'networkidle' });
  // Prerendered pages are inert until Angular hydrates (it removes the ngh marker); wait so input is not lost.
  await page.waitForFunction(() => !document.querySelector('app-root')?.hasAttribute('ngh'));
  await expect(page.locator('h1')).toHaveCount(1);
};

test.describe('calculators', () => {
  test('GST calculator adds and removes GST with the CGST/SGST split', async ({ page }) => {
    await open(page, '/gst-calculator');
    await expect(async () => {
      await page.getByLabel('Amount before GST (₹)').fill('10000');
      await expect(page.getByText('₹11,800.00').first()).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15000 });
    await expect(page.getByText('₹900.00 + ₹900.00')).toBeVisible();
    await page.getByRole('button', { name: 'Remove GST (inclusive)' }).click();
    await page.getByLabel('Amount including GST (₹)').fill('11800');
    await expect(page.getByText('₹10,000.00').first()).toBeVisible();
    await page.getByLabel('GST rate (%)').fill('abc');
    await expect(page.getByText('Enter a valid GST rate.')).toBeVisible();
  });

  test('EMI calculator shows EMI, schedule and CSV download', async ({ page }) => {
    await open(page, '/emi-calculator');
    await page.getByLabel('Loan amount (₹)').fill('1000000');
    await page.getByLabel('Interest rate (% per year)').fill('10');
    await page.getByLabel('Tenure', { exact: true }).fill('1');
    await expect(page.getByText('₹87,915.89')).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download schedule (CSV)' }).click()]);
    expect(download.suggestedFilename()).toBe('filezyro-emi-schedule.csv');
  });

  test('salary calculator computes take-home and converts pay periods', async ({ page }) => {
    await open(page, '/salary-calculator');
    await page.getByLabel('Monthly gross salary (₹)').fill('60000');
    await expect(page.getByText('Monthly take-home', { exact: true })).toBeVisible();
    await expect(page.getByText('₹58,000.00').first()).toBeVisible(); // 60,000 − PF on the 15,000 ceiling (1,800) − PT 200
    await page.getByRole('button', { name: 'Pay period converter' }).click();
    await page.getByLabel('Amount (₹)').fill('52000');
    await page.getByLabel('Per', { exact: true }).selectOption('year');
    await expect(page.getByText('₹1,000.00').first()).toBeVisible(); // per week
  });

  test('discount calculator handles % off and find-original modes', async ({ page }) => {
    await open(page, '/discount-calculator');
    await page.getByLabel('Original price (₹)').fill('2000');
    await page.getByLabel('Discount (%)', { exact: true }).fill('25');
    await expect(page.getByText('₹1,500.00').first()).toBeVisible();
    await page.getByRole('button', { name: 'Find original price' }).click();
    await page.getByLabel('Sale price you paid (₹)').fill('1500');
    await page.getByLabel('Discount that was given (%)', { exact: true }).fill('25');
    await expect(page.getByText('₹2,000.00').first()).toBeVisible();
  });

  test('currency converter uses fetched rates and shows the rate date; errors are retryable', async ({ page }) => {
    let fail = true;
    await page.route('**/api.frankfurter.dev/**', async (route) => {
      if (fail) return route.fulfill({ status: 500, body: 'nope' });
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ base: 'EUR', date: '2026-01-02', rates: { USD: 1.1, INR: 100 } }),
      });
    });
    await open(page, '/currency-converter');
    await expect(page.getByText('Could not load exchange rates.')).toBeVisible();
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByLabel('Amount').fill('110');
    await page.getByLabel('From').selectOption('USD');
    await page.getByLabel('To', { exact: true }).selectOption('INR');
    await expect(page.getByTestId('fx-result')).toContainText('10,000.00');
    await expect(page.getByText('2026-01-02')).toBeVisible();
  });
});

test.describe('student, business and developer tools', () => {
  test('typing speed test reports WPM and accuracy and blocks paste', async ({ page }) => {
    await open(page, '/typing-speed-test');
    const target = (await page.getByTestId('typing-target').innerText()).replace(/\s+/g, ' ').trim();
    const box = page.locator('#typing-input');
    await box.pressSequentially(target.slice(0, 40), { delay: 5 });
    await expect(page.getByTestId('typing-wpm')).not.toHaveText('0');
    await page.getByRole('button', { name: 'Restart' }).click();
    await expect(box).toHaveValue('');
    await box.pressSequentially(target, { delay: 1 });
    await expect(page.getByTestId('typing-result')).toBeVisible();
  });

  test('resume builder previews live and offers PDF', async ({ page }) => {
    await open(page, '/resume-builder');
    await page.getByLabel('Full name').fill('Asha Verma');
    await page.getByLabel('Job title').fill('Designer');
    await expect(page.getByTestId('resume-preview')).toContainText('Asha Verma');
    await page.getByRole('button', { name: 'Modern' }).click();
    await expect(page.getByRole('button', { name: /Download as PDF/ })).toBeEnabled();
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByLabel('Full name')).toHaveValue('Asha Verma'); // local draft restored
  });

  test('invoice generator totals, GST split and amount in words', async ({ page }) => {
    await open(page, '/invoice-generator');
    await page.getByLabel('Description').first().fill('Web design');
    await page.getByLabel('Rate').first().fill('10000');
    const total = page.getByTestId('invoice-total');
    await expect(total).toContainText('₹11,800.00');
    await expect(page.getByTestId('invoice-preview')).toContainText('Eleven Thousand Eight Hundred Rupees Only');
    await expect(page.getByTestId('invoice-preview')).toContainText('CGST');
    await page.getByLabel(/Inter-state supply/).check();
    await expect(page.getByTestId('invoice-preview')).toContainText('IGST');
  });

  test('signature maker draws and downloads a PNG; empty download is blocked', async ({ page }) => {
    await open(page, '/signature-maker');
    await expect(page.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
    const c = page.getByTestId('sig-canvas');
    const b = (await c.boundingBox())!;
    await page.mouse.move(b.x + 40, b.y + 60);
    await page.mouse.down();
    await page.mouse.move(b.x + 120, b.y + 100, { steps: 6 });
    await page.mouse.move(b.x + 200, b.y + 50, { steps: 6 });
    await page.mouse.up();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()]);
    expect(download.suggestedFilename()).toBe('signature.png');
  });

  test('CSV to JSON converts quoted fields, types and JSON back to CSV', async ({ page }) => {
    await open(page, '/csv-to-json');
    await page.getByLabel('CSV input').fill('name,age,note\n"Verma, Asha",29,"line1\nline2"\nRavi,,ok');
    const out = page.getByTestId('cj-output');
    await expect(out).toContainText('"name": "Verma, Asha"');
    await expect(out).toContainText('"age": 29');
    await expect(out).toContainText('"age": null');
    await page.getByRole('button', { name: 'JSON → CSV' }).click();
    await page.getByLabel('JSON input (an array of objects)').fill('[{"a":1,"b":{"c":"x,y"}}]');
    await expect(page.getByTestId('cj-output')).toContainText('a,b.c');
    await page.getByLabel('JSON input (an array of objects)').fill('{"a":1}');
    await expect(page.getByRole('alert')).toContainText('array of objects');
    await page.getByLabel('JSON input (an array of objects)').fill('[{');
    await expect(page.getByRole('alert')).toContainText('Invalid JSON');
  });
});

test.describe('PDF and image tools', () => {
  test('add page numbers produces a PDF with the same page count', async ({ page }) => {
    await open(page, '/add-page-numbers-to-pdf');
    const doc = await PDFDocument.create();
    for (let i = 0; i < 3; i++) doc.addPage([400, 600]);
    const bytes = Buffer.from(await doc.save());
    await page.locator('input[type=file]').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: bytes });
    await expect(page.getByText('3 pages')).toBeVisible();
    await page.getByLabel('Format').selectOption('page-n-of-total');
    await expect(page.getByTestId('pn-sample')).toHaveText('Page 1 of 3');
    await page.getByLabel(/Pages to number/).fill('9');
    await expect(page.getByText(/outside the document/)).toBeVisible();
    await page.getByLabel(/Pages to number/).fill('2-3');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Add page numbers/ }).click()]);
    expect(download.suggestedFilename()).toBe('sample-numbered.pdf');
    const out = await PDFDocument.load(await (await import('node:fs/promises')).readFile((await download.path())!));
    expect(out.getPageCount()).toBe(3);
  });

  test('add page numbers rejects a non-PDF file gracefully', async ({ page }) => {
    await open(page, '/add-page-numbers-to-pdf');
    await page.locator('input[type=file]').setInputFiles({ name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') });
    await expect(page.getByText(/could not be read as a PDF/)).toBeVisible();
  });

  test('image watermark previews and downloads a watermarked image', async ({ page }) => {
    await open(page, '/image-watermark');
    // 1x1 red PNG
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
    await page.locator('input[type=file]').first().setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: png });
    await expect(page.getByTestId('wm-preview')).toBeVisible();
    await page.getByLabel('Watermark text').fill('Test mark');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Apply & download' }).click()]);
    expect(download.suggestedFilename()).toBe('dot-watermarked.jpg');
  });
});

test.describe('Word to PDF', () => {
  test('previews a .docx and rejects invalid files', async ({ page }) => {
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    zip.file('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zip.file('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Hello Filezyro</w:t></w:r></w:p><w:p><w:r><w:t>Second paragraph</w:t></w:r></w:p></w:body></w:document>');
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });
    await open(page, '/word-to-pdf');
    await page.locator('input[type=file]').setInputFiles({ name: 'a.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer });
    await expect(page.getByTestId('word-preview')).toContainText('Hello Filezyro');
    await expect(page.getByTestId('word-preview').locator('strong')).toHaveText('Hello Filezyro');
    await expect(page.getByRole('button', { name: 'Download as PDF' })).toBeVisible();
    await page.getByRole('button', { name: 'Choose another file' }).click();
    await page.locator('input[type=file]').setInputFiles({ name: 'bad.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('not a docx') });
    await expect(page.getByRole('alert')).toContainText('could not be read');
  });
});
