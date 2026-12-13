import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type, plainToInstance } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import type { PdfPageSizeName } from '@filesetu/shared-types';

const toBoolean = ({ value }: { value: unknown }): boolean | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  return String(value).toLowerCase() === 'true' || String(value).toLowerCase() === '1';
};

export class PdfSplitDto {
  @ApiPropertyOptional({ enum: ['ranges', 'every-n-pages', 'single-pages'], default: 'single-pages' })
  @IsOptional()
  @IsIn(['ranges', 'every-n-pages', 'single-pages'])
  mode: 'ranges' | 'every-n-pages' | 'single-pages' = 'single-pages';

  @ApiPropertyOptional({ example: '1-3, 5' })
  @IsOptional()
  @IsString()
  ranges?: string;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  everyN?: number;
}

export class PdfRotateDto {
  @IsIn([90, 180, 270])
  @Type(() => Number)
  angle: 90 | 180 | 270 = 90;

  @IsOptional()
  @IsString()
  pages?: string; // e.g. "1, 3-4" or omitted for all pages
}

export class PdfResizeDto {
  @IsIn(['A3', 'A4', 'A5', 'Letter', 'Legal', 'Custom'])
  pageSize: PdfPageSizeName = 'A4';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(72)
  @Max(5000)
  customWidthPt?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(72)
  @Max(5000)
  customHeightPt?: number;

  @IsOptional()
  @IsIn(['portrait', 'landscape'])
  orientation: 'portrait' | 'landscape' = 'portrait';
}

export class PdfExtractPagesDto {
  @IsString()
  ranges: string; // e.g. "1-3, 5"
}

export class PdfOptimizeDto {
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  stripMetadata: boolean = true;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  useObjectStreams: boolean = true;
}

export class PdfPageOperationItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sourcePageIndex: number;

  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 90, 180, 270])
  rotation?: 0 | 90 | 180 | 270;
}

export class PdfOrganizeDto {
  @Transform(({ value }) => {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(parsed)
      ? plainToInstance(PdfPageOperationItemDto, parsed)
      : parsed;
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PdfPageOperationItemDto)
  pages: PdfPageOperationItemDto[];

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  addPageNumbers?: boolean;

  @IsOptional()
  @IsIn(['bottom-center', 'bottom-right', 'top-right'])
  pageNumberPosition?: 'bottom-center' | 'bottom-right' | 'top-right';

  @IsOptional()
  @IsString()
  watermarkText?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.05)
  @Max(1)
  watermarkOpacity?: number;
}
