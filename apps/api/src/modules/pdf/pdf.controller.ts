import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Res,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ProcessingConcurrencyService } from '../../common/concurrency/processing-concurrency.service.js';
import { UploadAdmissionGuard } from '../../common/concurrency/upload-admission.guard.js';
import { FileValidationService } from '../../common/validation/file-validation.service.js';
import {
  PdfExtractPagesDto,
  PdfOptimizeDto,
  PdfOrganizeDto,
  PdfResizeDto,
  PdfRotateDto,
  PdfSplitDto,
} from './dto/pdf.dto.js';
import { PdfBinaryOutput, PdfService } from './pdf.service.js';

@ApiTags('PDF Processing')
@Controller('pdf')
@UseGuards(UploadAdmissionGuard)
export class PdfController {
  constructor(
    private readonly pdfService: PdfService,
    private readonly fileValidator: FileValidationService,
    private readonly concurrency: ProcessingConcurrencyService,
  ) {}

  private sendPdfBinary(res: Response, result: PdfBinaryOutput): void {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.metadata.fileName}"`,
    );
    res.setHeader('X-FileZyro-Metadata', JSON.stringify(result.metadata));
    res.send(result.buffer);
  }

  @Get('capabilities')
  @ApiOperation({ summary: 'List registered advanced PDF engines (future Ghostscript/qpdf adapters)' })
  capabilities() {
    return {
      coreEngine: 'pdf-lib',
      advancedEngines: this.pdfService.getAdvancedCapabilities(),
      note: 'Advanced lossy PDF compression, encryption, and Office conversion use extensible engine interfaces.',
    };
  }

  @Post('merge')
  @ApiOperation({ summary: 'Merge multiple PDF files into a single ordered PDF' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('files', 20))
  async merge(
    @UploadedFiles() files: Express.Multer.File[],
    @Res() res: Response,
  ): Promise<void> {
    if (!files || files.length < 2) {
      throw new BadRequestException({
        message: 'Upload at least 2 PDF files under the "files" field.',
        errorCode: 'MIN_TWO_PDFS_REQUIRED',
      });
    }
    const validated = await Promise.all(
      files.map((f) => this.fileValidator.validatePdfFile(f)),
    );
    const result = await this.concurrency.runWithLimit(() =>
      this.pdfService.merge(validated),
    );
    this.sendPdfBinary(res, result);
  }

  @Post('split')
  @ApiOperation({ summary: 'Split a PDF by page ranges, every N pages, or individual pages' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async split(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: PdfSplitDto,
  ) {
    const validated = await this.fileValidator.validatePdfFile(file);
    return this.concurrency.runWithLimit(() =>
      this.pdfService.split(validated, dto),
    );
  }

  @Post('rotate')
  @ApiOperation({ summary: 'Rotate all or selected PDF pages' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async rotate(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: PdfRotateDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validatePdfFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.pdfService.rotate(validated, dto),
    );
    this.sendPdfBinary(res, result);
  }

  @Post('resize')
  @ApiOperation({ summary: 'Resize PDF pages to A3, A4, A5, Letter, Legal, or Custom' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async resize(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: PdfResizeDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validatePdfFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.pdfService.resize(validated, dto),
    );
    this.sendPdfBinary(res, result);
  }

  @Post('extract-pages')
  @ApiOperation({ summary: 'Extract specified page ranges into a new PDF' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async extractPages(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: PdfExtractPagesDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validatePdfFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.pdfService.extractPages(validated, dto),
    );
    this.sendPdfBinary(res, result);
  }

  @Post('organize')
  @ApiOperation({ summary: 'Rearrange, delete, duplicate, rotate, number, and watermark PDF pages' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async organize(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: PdfOrganizeDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validatePdfFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.pdfService.organize(validated, dto),
    );
    this.sendPdfBinary(res, result);
  }

  @Post('optimize')
  @ApiOperation({ summary: 'Basic structural PDF optimization using pdf-lib' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async optimize(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: PdfOptimizeDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validatePdfFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.pdfService.optimizeBasic(validated, dto),
    );
    this.sendPdfBinary(res, result);
  }
}
