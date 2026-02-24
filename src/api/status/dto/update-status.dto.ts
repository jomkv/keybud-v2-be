import { PartialType } from '@nestjs/mapped-types';
import { CreateStatusDto } from './create-status.dto';
import { IsArray, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateStatusDto extends PartialType(CreateStatusDto) {
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      return value
        .split(',')
        .map((v) => Number(v.trim()))
        .filter((v) => !isNaN(v));
    }
    if (Array.isArray(value)) {
      return value.map((v) => Number(v));
    }
    return [];
  })
  @IsArray()
  removedAttachmentIds: number[];
}
