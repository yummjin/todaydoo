import { IsString, IsNotEmpty, MaxLength, IsEnum, IsOptional, IsBoolean } from 'class-validator';
import { Priority } from '@prisma/client';

export class UpdateTodoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @IsOptional()
  title?: string;

  @IsEnum(Priority)
  @IsOptional()
  priority?: Priority;

  @IsBoolean()
  @IsOptional()
  done?: boolean;

  @IsString()
  @IsOptional()
  date?: string;
}
