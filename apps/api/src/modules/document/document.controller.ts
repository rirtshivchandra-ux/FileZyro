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
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ProcessingConcurrencyService } from '../../common/concurrency/processing-concurrency.service.js';
import { UploadAdmissionGuard } from '../../common/concurrency/upload-admission.guard.js';
import { FileValidationService } from '../../common/validation/file-validation.service.js';
import { DocumentService } from './document.service.js';
import { PassportPhotoDto, SignatureResizeDto } from './dto/document.dto.js';

@ApiTags('Government Document Tools')
@Controller('document')
@UseGuards(UploadAdmissionGuard)
export class DocumentController {
  constructor(
    private readonly documentService: DocumentService,
    private readonly fileValidator: FileValidationService,
    private readonly concurrency: ProcessingConcurrencyService,
  ) {}

  @Get('presets')
  @ApiOperation({ summary: 'List verified Indian government document presets with sources & verification dates' })
  presets() {
    return {
      presets: this.documentService.getPresets(),
    };
  }

  @Post('passport-photo')
  @ApiOperation({ summary: 'Create passport-size photo or printable A4 sheet with optional KB validation' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async passportPhoto(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: PassportPhotoDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validateImageFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.documentService.createPassportPhoto(validated, dto),
    );
    res.setHeader('Content-Type', result.metadata.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.metadata.fileName}"`);
    res.setHeader('X-FileZyro-Metadata', JSON.stringify(result.metadata));
    if (result.diagnostics) {
      res.setHeader('X-FileZyro-Diagnostics', JSON.stringify(result.diagnostics));
    }
    res.send(result.buffer);
  }

  @Post('signature-resize')
  @ApiOperation({ summary: 'Resize and optimize signature scan for exam/government portals' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async signatureResize(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: SignatureResizeDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validateImageFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.documentService.resizeSignature(validated, dto),
    );
    res.setHeader('Content-Type', result.metadata.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.metadata.fileName}"`);
    res.setHeader('X-FileZyro-Metadata', JSON.stringify(result.metadata));
    res.setHeader('X-FileZyro-Diagnostics', JSON.stringify(result.diagnostics));
    res.send(result.buffer);
  }

  @Post('front-back-pdf')
  @ApiOperation({ summary: 'Place front and back document images cleanly onto one A4 PDF page' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'front', maxCount: 1 },
      { name: 'back', maxCount: 1 },
    ]),
  )
  async frontBackPdf(
    @UploadedFiles()
    files: { front?: Express.Multer.File[]; back?: Express.Multer.File[] },
    @Res() res: Response,
  ): Promise<void> {
    const frontRaw = files?.front?.[0];
    const backRaw = files?.back?.[0];
    if (!frontRaw || !backRaw) {
      throw new BadRequestException({
        message: 'Both "front" and "back" image files are required.',
        errorCode: 'MISSING_FRONT_OR_BACK',
      });
    }
    const front = await this.fileValidator.validateImageFile(frontRaw);
    const back = await this.fileValidator.validateImageFile(backRaw);
    const result = await this.concurrency.runWithLimit(() =>
      this.documentService.frontBackOnSinglePdfPage(front, back),
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${result.metadata.fileName}"`);
    res.setHeader('X-FileZyro-Metadata', JSON.stringify(result.metadata));
    res.send(result.buffer);
  }
}
