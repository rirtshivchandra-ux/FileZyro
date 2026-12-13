import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, Max, Min } from 'class-validator';
import type { PdfPageSizeName } from '@filesetu/shared-types';

export class ImageToPdfDto {
  @ApiPropertyOptional({ enum: ['A3', 'A4', 'A5', 'Letter', 'Legal', 'Custom'], default: 'A4' })
  @IsOptional()
  @IsIn(['A3', 'A4', 'A5', 'Letter', 'Legal', 'Custom'])
  pageSize: PdfPageSizeName = 'A4';

  @ApiPropertyOptional({ enum: ['portrait', 'landscape'], default: 'portrait' })
  @IsOptional()
  @IsIn(['portrait', 'landscape'])
  orientation: 'portrait' | 'landscape' = 'portrait';

  @ApiPropertyOptional({ default: 24 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(120)
  marginPt: number = 24;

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
}
