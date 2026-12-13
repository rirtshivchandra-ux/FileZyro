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

const toBoolean = ({ value }: { value: unknown }): boolean | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  return String(value).toLowerCase() === 'true' || String(value).toLowerCase() === '1';
};

export class PassportPhotoDto {
  @ApiPropertyOptional({ example: 'passport-india-photo' })
  @IsOptional()
  @IsString()
  presetId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(10000)
  width?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(10000)
  height?: number;

  @IsOptional()
  @IsIn(['px', 'cm', 'mm', 'in'])
  unit?: 'px' | 'cm' | 'mm' | 'in';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(72)
  @Max(600)
  dpi?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5120)
  minSizeKb?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(10240)
  maxSizeKb?: number;

  @IsOptional()
  @IsString()
  backgroundColor: string = '#ffffff';

  @IsOptional()
  @IsIn(['contain', 'cover'])
  fit: 'contain' | 'cover' = 'cover';

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  a4Sheet: boolean = false;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(24)
  sheetCopies: number = 8;
}

export class SignatureResizeDto {
  @IsOptional()
  @IsString()
  presetId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(5000)
  width?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(5000)
  height?: number;

  @IsOptional()
  @IsIn(['px', 'cm', 'mm', 'in'])
  unit?: 'px' | 'cm' | 'mm' | 'in';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(72)
  @Max(1200)
  dpi?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2048)
  minSizeKb?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(5120)
  maxSizeKb?: number;
}
