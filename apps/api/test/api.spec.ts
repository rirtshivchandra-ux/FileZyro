import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { ProcessingConcurrencyService } from '../src/common/concurrency/processing-concurrency.service.js';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';
import { TempStorageService } from '../src/modules/storage/temp-storage.service.js';

describe('FileZyro API Integration Tests', () => {
  let app: INestApplication;
  let sampleJpg: Buffer;
  let samplePng: Buffer;
  let samplePdf2Pages: Buffer;
  let samplePdf1Page: Buffer;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.init();

    // Generate synthetic test fixtures with Sharp and pdf-lib
    sampleJpg = await sharp({
      create: {
        width: 1200,
        height: 900,
        channels: 3,
        background: { r: 99, g: 102, b: 241 },
      },
    })
      .jpeg({ quality: 95 })
      .toBuffer();

    samplePng = await sharp({
      create: {
        width: 600,
        height: 600,
        channels: 4,
        background: { r: 6, g: 182, b: 212, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const pdf2 = await PDFDocument.create();
    pdf2.addPage([595, 842]).drawText('Page 1');
    pdf2.addPage([595, 842]).drawText('Page 2');
    samplePdf2Pages = Buffer.from(await pdf2.save());

    const pdf1 = await PDFDocument.create();
    pdf1.addPage([595, 842]).drawText('Extra Page');
    samplePdf1Page = Buffer.from(await pdf1.save());
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns engine info', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.engines.sharp).toBeDefined();
  });

  it('POST /api/v1/image/resize resizes to exact cm dimensions at 300 DPI', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/image/resize')
      .field('width', '3.5')
      .field('height', '4.5')
      .field('unit', 'cm')
      .field('dpi', '300')
      .field('maintainAspectRatio', 'false')
      .field('format', 'jpeg')
      .attach('file', sampleJpg, 'photo.jpg')
      .expect(201);

    const outMeta = await sharp(res.body).metadata();
    expect(outMeta.width).toBe(413);
    expect(outMeta.height).toBe(531);
    expect(outMeta.format).toBe('jpeg');
    const headerMeta = JSON.parse(res.headers['x-filezyro-metadata']);
    expect(headerMeta.outputDimensions.width).toBe(413);
  });

  it('POST /api/v1/image/compress honors maxSizeBytes without unauthorized dimension reduction', async () => {
    const largeNoise = await sharp(
      Buffer.alloc(800 * 600 * 3, 120),
      { raw: { width: 800, height: 600, channels: 3 } },
    )
      .jpeg({ quality: 95 })
      .toBuffer();

    const res = await request(app.getHttpServer())
      .post('/api/v1/image/compress')
      .field('maxSizeBytes', '20480')
      .field('format', 'jpeg')
      .field('allowDimensionReduction', 'false')
      .attach('file', largeNoise, 'large.jpg')
      .expect(201);

    const outMeta = await sharp(res.body).metadata();
    expect(outMeta.width).toBe(800);
    expect(outMeta.height).toBe(600);
    expect(res.body.length).toBeLessThanOrEqual(20480);
  });

  it('POST /api/v1/image/compress reports clear diagnostic when target cannot be reached at fixed dimensions', async () => {
    // High-entropy noise buffer resists JPEG compression below tiny byte thresholds
    const entropyBuf = Buffer.alloc(900 * 900 * 3);
    for (let i = 0; i < entropyBuf.length; i++) {
      entropyBuf[i] = (i * 73 + (i % 197)) % 256;
    }
    const noiseJpg = await sharp(entropyBuf, {
      raw: { width: 900, height: 900, channels: 3 },
    })
      .jpeg({ quality: 95 })
      .toBuffer();

    const res = await request(app.getHttpServer())
      .post('/api/v1/image/compress')
      .field('maxSizeBytes', '2048')
      .field('format', 'jpeg')
      .field('allowDimensionReduction', 'false')
      .attach('file', noiseJpg, 'noise.jpg')
      .expect(201);

    const diagnostics = JSON.parse(res.headers['x-filezyro-diagnostics']);
    expect(diagnostics.targetAchieved).toBe(false);
    expect(diagnostics.dimensionsReduced).toBe(false);
    expect(diagnostics.explanation).toContain('Allow dimension reduction');
  });

  it('POST /api/v1/image/convert converts PNG to WebP', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/image/convert')
      .field('format', 'webp')
      .attach('file', samplePng, 'icon.png')
      .expect(201);

    const outMeta = await sharp(res.body).metadata();
    expect(outMeta.format).toBe('webp');
  });

  it('POST /api/v1/image/crop, rotate, adjust, and watermark work end-to-end', async () => {
    const cropRes = await request(app.getHttpServer())
      .post('/api/v1/image/crop')
      .field('left', '10')
      .field('top', '10')
      .field('width', '200')
      .field('height', '150')
      .attach('file', sampleJpg, 'crop.jpg')
      .expect(201);
    const cropMeta = await sharp(cropRes.body).metadata();
    expect(cropMeta.width).toBe(200);
    expect(cropMeta.height).toBe(150);

    const rotRes = await request(app.getHttpServer())
      .post('/api/v1/image/rotate')
      .field('angle', '90')
      .attach('file', sampleJpg, 'rot.jpg')
      .expect(201);
    const rotMeta = await sharp(rotRes.body).metadata();
    expect(rotMeta.width).toBe(900);
    expect(rotMeta.height).toBe(1200);

    await request(app.getHttpServer())
      .post('/api/v1/image/adjust')
      .field('brightness', '1.1')
      .field('contrast', '1.15')
      .field('saturation', '0.9')
      .field('sharpen', '1.5')
      .attach('file', sampleJpg, 'adj.jpg')
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/image/watermark')
      .field('text', 'FileZyro Sample')
      .field('position', 'bottom-right')
      .attach('file', sampleJpg, 'wm.jpg')
      .expect(201);
  });

  it('Rejects invalid, corrupted, and malicious SVG payloads', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/image/resize')
      .field('width', '100')
      .attach('file', Buffer.from('not-an-image'), 'fake.jpg')
      .expect(400);

    const maliciousSvg = Buffer.from('<svg onload="alert(1)"><script>alert(1)</script></svg>');
    const svgRes = await request(app.getHttpServer())
      .post('/api/v1/image/resize')
      .field('width', '100')
      .attach('file', maliciousSvg, 'xss.svg')
      .expect(400);
    expect(svgRes.body.errorCode).toBe('UNSAFE_SVG_REJECTED');
  });

  it('PDF merge, extract-pages, split, rotate, resize, organize, and optimize work accurately', async () => {
    const mergeRes = await request(app.getHttpServer())
      .post('/api/v1/pdf/merge')
      .attach('files', samplePdf2Pages, 'a.pdf')
      .attach('files', samplePdf1Page, 'b.pdf')
      .expect(201);
    const mergedDoc = await PDFDocument.load(mergeRes.body);
    expect(mergedDoc.getPageCount()).toBe(3);

    const extractRes = await request(app.getHttpServer())
      .post('/api/v1/pdf/extract-pages')
      .field('ranges', '2')
      .attach('file', samplePdf2Pages, 'two.pdf')
      .expect(201);
    const extractedDoc = await PDFDocument.load(extractRes.body);
    expect(extractedDoc.getPageCount()).toBe(1);

    const splitRes = await request(app.getHttpServer())
      .post('/api/v1/pdf/split')
      .field('mode', 'single-pages')
      .attach('file', samplePdf2Pages, 'split.pdf')
      .expect(201);
    expect(splitRes.body.parts).toHaveLength(2);

    const organizeRes = await request(app.getHttpServer())
      .post('/api/v1/pdf/organize')
      .field('pages', JSON.stringify([{ sourcePageIndex: 1, rotation: 90 }, { sourcePageIndex: 0 }]))
      .field('addPageNumbers', 'true')
      .attach('file', samplePdf2Pages, 'org.pdf')
      .expect(201);
    const orgDoc = await PDFDocument.load(organizeRes.body);
    expect(orgDoc.getPageCount()).toBe(2);
    expect(orgDoc.getPages()[0].getRotation().angle).toBe(90);

    await request(app.getHttpServer())
      .post('/api/v1/pdf/resize')
      .field('pageSize', 'Letter')
      .attach('file', samplePdf1Page, 'resize.pdf')
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/pdf/optimize')
      .attach('file', samplePdf2Pages, 'opt.pdf')
      .expect(201);
  });

  it('Converter & Document endpoints (image-to-pdf, passport-photo, signature-resize, front-back-pdf) work', async () => {
    const imgPdfRes = await request(app.getHttpServer())
      .post('/api/v1/convert/image-to-pdf')
      .field('pageSize', 'A4')
      .attach('files', sampleJpg, 'p1.jpg')
      .attach('files', samplePng, 'p2.png')
      .expect(201);
    const imgPdf = await PDFDocument.load(imgPdfRes.body);
    expect(imgPdf.getPageCount()).toBe(2);

    const passportRes = await request(app.getHttpServer())
      .post('/api/v1/document/passport-photo')
      .field('presetId', 'passport-india-photo')
      .attach('file', sampleJpg, 'face.jpg')
      .expect(201);
    const passMeta = await sharp(passportRes.body).metadata();
    expect(passMeta.width).toBe(630);
    expect(passMeta.height).toBe(810);

    const sigRes = await request(app.getHttpServer())
      .post('/api/v1/document/signature-resize')
      .field('presetId', 'ibps-signature')
      .attach('file', sampleJpg, 'sig.jpg')
      .expect(201);
    const sigMeta = await sharp(sigRes.body).metadata();
    expect(sigMeta.width).toBe(140);
    expect(sigMeta.height).toBe(60);

    const fbRes = await request(app.getHttpServer())
      .post('/api/v1/document/front-back-pdf')
      .attach('front', sampleJpg, 'front.jpg')
      .attach('back', samplePng, 'back.png')
      .expect(201);
    const fbPdf = await PDFDocument.load(fbRes.body);
    expect(fbPdf.getPageCount()).toBe(1);
  });

  it('Rejects uploads when capacity is reserved and cleans temporary files', async () => {
    const tempSvc = app.get(TempStorageService);
    const dir = await tempSvc.createScopedWorkDir();
    await tempSvc.writeTempBuffer(dir, 'txt', Buffer.from('temp'));
    await tempSvc.cleanupDir(dir);

    const concurrency = app.get(ProcessingConcurrencyService);
    expect(concurrency.tryAdmitRequest()).toBe(true);
    try {
      await request(app.getHttpServer())
        .post('/api/v1/image/resize')
        .field('width', '200')
        .attach('file', sampleJpg, 'busy.jpg')
        .expect(503);
    } finally {
      concurrency.releaseAdmittedRequest();
    }

    await request(app.getHttpServer())
      .post('/api/v1/image/resize')
      .field('width', '300')
      .attach('file', sampleJpg, 'available.jpg')
      .expect(201);
  });
});
