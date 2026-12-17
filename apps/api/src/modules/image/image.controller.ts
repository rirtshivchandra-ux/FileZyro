import {
  Body,
  Controller,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ProcessingConcurrencyService } from '../../common/concurrency/processing-concurrency.service.js';
import { UploadAdmissionGuard } from '../../common/concurrency/upload-admission.guard.js';
import { FileValidationService } from '../../common/validation/file-validation.service.js';
import {
  ImageAdjustDto,
  ImageCompressDto,
  ImageConvertDto,
  ImageCropDto,
  ImageResizeDto,
  ImageRotateDto,
  ImageWatermarkDto,
} from './dto/image.dto.js';
import { ImageProcessOutput, ImageService } from './image.service.js';

@ApiTags('Image Processing')
@Controller('image')
@UseGuards(UploadAdmissionGuard)
export class ImageController {
  constructor(
    private readonly imageService: ImageService,
    private readonly fileValidator: FileValidationService,
    private readonly concurrency: ProcessingConcurrencyService,
  ) {}

  private sendBinaryResult(res: Response, result: ImageProcessOutput): void {
    res.setHeader('Content-Type', result.metadata.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.metadata.fileName}"`,
    );
    res.setHeader('X-FileZyro-Metadata', JSON.stringify(result.metadata));
    if (result.diagnostics) {
      res.setHeader('X-FileZyro-Diagnostics', JSON.stringify(result.diagnostics));
    }
    res.send(result.buffer);
  }

  @Post('metadata')
  @ApiOperation({ summary: 'Inspect image dimensions, format, and size without storing it' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async metadata(@UploadedFile() file: Express.Multer.File) {
    const validated = await this.fileValidator.validateImageFile(file);
    return this.imageService.inspectMetadata(validated);
  }

  @Post('resize')
  @ApiOperation({ summary: 'Resize an image by px, %, cm, mm, or inches with optional DPI' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: ImageResizeDto })
  @UseInterceptors(FileInterceptor('file'))
  async resize(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImageResizeDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validateImageFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.imageService.resize(validated, dto),
    );
    this.sendBinaryResult(res, result);
  }

  @Post('compress')
  @ApiOperation({ summary: 'Compress image with optional exact KB/MB target optimization' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: ImageCompressDto })
  @UseInterceptors(FileInterceptor('file'))
  async compress(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImageCompressDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validateImageFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.imageService.compress(validated, dto),
    );
    this.sendBinaryResult(res, result);
  }

  @Post('convert')
  @ApiOperation({ summary: 'Convert image between JPEG, PNG, WebP, AVIF, and TIFF' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: ImageConvertDto })
  @UseInterceptors(FileInterceptor('file'))
  async convert(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImageConvertDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validateImageFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.imageService.convert(validated, dto),
    );
    this.sendBinaryResult(res, result);
  }

  @Post('crop')
  @ApiOperation({ summary: 'Crop a rectangular region from an image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: ImageCropDto })
  @UseInterceptors(FileInterceptor('file'))
  async crop(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImageCropDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validateImageFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.imageService.crop(validated, dto),
    );
    this.sendBinaryResult(res, result);
  }

  @Post('rotate')
  @ApiOperation({ summary: 'Rotate and/or flip an image horizontally or vertically' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: ImageRotateDto })
  @UseInterceptors(FileInterceptor('file'))
  async rotate(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImageRotateDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validateImageFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.imageService.rotate(validated, dto),
    );
    this.sendBinaryResult(res, result);
  }

  @Post('adjust')
  @ApiOperation({ summary: 'Adjust brightness, contrast, saturation, sharpen, DPI, and EXIF stripping' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: ImageAdjustDto })
  @UseInterceptors(FileInterceptor('file'))
  async adjust(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImageAdjustDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validateImageFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.imageService.adjust(validated, dto),
    );
    this.sendBinaryResult(res, result);
  }

  @Post('watermark')
  @ApiOperation({ summary: 'Apply a configurable text watermark to an image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: ImageWatermarkDto })
  @UseInterceptors(FileInterceptor('file'))
  async watermark(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImageWatermarkDto,
    @Res() res: Response,
  ): Promise<void> {
    const validated = await this.fileValidator.validateImageFile(file);
    const result = await this.concurrency.runWithLimit(() =>
      this.imageService.watermark(validated, dto),
    );
    this.sendBinaryResult(res, result);
  }
}
