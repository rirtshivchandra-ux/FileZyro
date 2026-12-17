import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ProcessingConcurrencyService } from '../../common/concurrency/processing-concurrency.service.js';
import { UploadAdmissionGuard } from '../../common/concurrency/upload-admission.guard.js';
import { FileValidationService } from '../../common/validation/file-validation.service.js';
import { ConverterService } from './converter.service.js';
import { ImageToPdfDto } from './dto/converter.dto.js';

@ApiTags('Converters')
@Controller('convert')
@UseGuards(UploadAdmissionGuard)
export class ConverterController {
  constructor(
    private readonly converterService: ConverterService,
    private readonly fileValidator: FileValidationService,
    private readonly concurrency: ProcessingConcurrencyService,
  ) {}

  @Post('image-to-pdf')
  @ApiOperation({ summary: 'Convert one or more images (JPEG, PNG, WebP, AVIF, TIFF) into a PDF' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('files', 20))
  async imageToPdf(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() dto: ImageToPdfDto,
    @Res() res: Response,
  ): Promise<void> {
    if (!files || files.length === 0) {
      throw new BadRequestException({
        message: 'Upload at least one image under the "files" field.',
        errorCode: 'EMPTY_IMAGE_LIST',
      });
    }
    const validated = await Promise.all(
      files.map((f) => this.fileValidator.validateImageFile(f)),
    );
    const result = await this.concurrency.runWithLimit(() =>
      this.converterService.imagesToPdf(validated, dto),
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${result.metadata.fileName}"`);
    res.setHeader('X-FileZyro-Metadata', JSON.stringify(result.metadata));
    res.send(result.buffer);
  }
}
