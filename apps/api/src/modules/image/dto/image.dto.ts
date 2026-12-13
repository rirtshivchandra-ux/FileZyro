import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import type { ImageOutputFormat, MeasurementUnit } from '@filesetu/shared-types';

const toBoolean = ({ value }: { value: unknown }): boolean | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  return String(value).toLowerCase() === 'true' || String(value) === '1';
};

export class ImageResizeDto {
  @ApiPropertyOptional({ example: 800 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(20000)
  width?: number;

  @ApiPropertyOptional({ example: 600 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(20000)
  height?: number;

  @ApiPropertyOptional({ enum: ['px', 'percent', 'cm', 'mm', 'in'], default: 'px' })
  @IsOptional()
  @IsIn(['px', 'percent', 'cm', 'mm', 'in'])
  unit: MeasurementUnit = 'px';

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(1000)
  percentage?: number;

  @ApiPropertyOptional({ example: 300 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(72)
  @Max(1200)
  dpi?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  maintainAspectRatio: boolean = true;

  @ApiPropertyOptional({ enum: ['cover', 'contain', 'fill', 'inside', 'outside'], default: 'inside' })
  @IsOptional()
  @IsIn(['cover', 'contain', 'fill', 'inside', 'outside'])
  fit: 'cover' | 'contain' | 'fill' | 'inside' | 'outside' = 'inside';

  @ApiPropertyOptional({ enum: ['jpeg', 'png', 'webp', 'avif', 'tiff'] })
  @IsOptional()
  @IsIn(['jpeg', 'png', 'webp', 'avif', 'tiff'])
  format?: ImageOutputFormat;

  @ApiPropertyOptional({ example: 85, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quality?: number;
}

export class ImageCompressDto {
  @ApiPropertyOptional({ example: 80, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quality?: number;

  @ApiPropertyOptional({ example: 51200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1024)
  @Max(52_428_800)
  targetSizeBytes?: number;

  @ApiPropertyOptional({ example: 20480 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1024)
  @Max(52_428_800)
  minSizeBytes?: number;

  @ApiPropertyOptional({ example: 51200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1024)
  @Max(52_428_800)
  maxSizeBytes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(20000)
  width?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(20000)
  height?: number;

  @ApiPropertyOptional({ enum: ['px', 'percent', 'cm', 'mm', 'in'], default: 'px' })
  @IsOptional()
  @IsIn(['px', 'percent', 'cm', 'mm', 'in'])
  unit: MeasurementUnit = 'px';

  @ApiPropertyOptional({ example: 300 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(72)
  @Max(1200)
  dpi?: number;

  @ApiPropertyOptional({ enum: ['jpeg', 'png', 'webp', 'avif', 'tiff'] })
  @IsOptional()
  @IsIn(['jpeg', 'png', 'webp', 'avif', 'tiff'])
  format?: ImageOutputFormat;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  maintainAspectRatio: boolean = true;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  allowDimensionReduction: boolean = false;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  stripMetadata: boolean = true;
}

export class ImageConvertDto {
  @ApiPropertyOptional({ enum: ['jpeg', 'png', 'webp', 'avif', 'tiff'], default: 'jpeg' })
  @IsIn(['jpeg', 'png', 'webp', 'avif', 'tiff'])
  format: ImageOutputFormat = 'jpeg';

  @ApiPropertyOptional({ example: 85, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quality?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  stripMetadata: boolean = true;

  @ApiPropertyOptional({ example: 300 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(72)
  @Max(1200)
  dpi?: number;
}

export class ImageCropDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  left: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  top: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20000)
  width: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20000)
  height: number;

  @IsOptional()
  @IsIn(['jpeg', 'png', 'webp', 'avif', 'tiff'])
  format?: ImageOutputFormat;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quality?: number;
}

export class ImageRotateDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-360)
  @Max(360)
  angle?: number;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  flipHorizontal?: boolean;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  flipVertical?: boolean;

  @IsOptional()
  @IsString()
  background?: string;

  @IsOptional()
  @IsIn(['jpeg', 'png', 'webp', 'avif', 'tiff'])
  format?: ImageOutputFormat;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quality?: number;
}

export class ImageAdjustDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.2)
  @Max(3)
  brightness?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.2)
  @Max(3)
  contrast?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(3)
  saturation?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(10)
  sharpen?: number;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  stripMetadata: boolean = true;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(72)
  @Max(1200)
  dpi?: number;

  @IsOptional()
  @IsIn(['jpeg', 'png', 'webp', 'avif', 'tiff'])
  format?: ImageOutputFormat;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quality?: number;
}

export class ImageWatermarkDto {
  @IsString()
  text: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.05)
  @Max(1)
  opacity: number = 0.35;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(10)
  @Max(160)
  fontSize: number = 36;

  @IsOptional()
  @IsString()
  color: string = '#ffffff';

  @IsOptional()
  @IsIn(['center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'tile'])
  position: 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'tile' = 'bottom-right';

  @IsOptional()
  @IsIn(['jpeg', 'png', 'webp', 'avif', 'tiff'])
  format?: ImageOutputFormat;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quality?: number;
}
