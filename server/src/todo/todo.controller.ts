import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  ParseIntPipe,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { IsArray as IsArrayDecorator, IsInt as IsIntDecorator } from 'class-validator';
import { TodoService } from './todo.service';
import { CreateTodoDto } from './dto/create-todo.dto';
import { UpdateTodoDto } from './dto/update-todo.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

class ReorderDto {
  @IsArrayDecorator()
  @IsIntDecorator({ each: true })
  ids: number[];
}

type AuthRequest = Request & { user: { sub: number } };

@UseGuards(JwtAuthGuard)
@Controller('todos')
export class TodoController {
  constructor(private readonly todoService: TodoService) {}

  @Get('pending')
  findPending(@Req() req: AuthRequest) {
    return this.todoService.findPending(req.user.sub);
  }

  @Get('month')
  findByMonth(@Query('month') month: string, @Req() req: AuthRequest) {
    if (!month) throw new BadRequestException('month query parameter is required');
    return this.todoService.findByMonth(month, req.user.sub);
  }

  @Get()
  findByDate(@Query('date') date: string, @Req() req: AuthRequest) {
    if (!date) throw new BadRequestException('date query parameter is required');
    return this.todoService.findByDate(date, req.user.sub);
  }

  @Post()
  create(@Body() dto: CreateTodoDto, @Req() req: AuthRequest) {
    return this.todoService.create(dto, req.user.sub);
  }

  @Patch('reorder')
  reorder(@Body() dto: ReorderDto, @Req() req: AuthRequest) {
    return this.todoService.reorder(dto.ids, req.user.sub);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTodoDto, @Req() req: AuthRequest) {
    return this.todoService.update(id, dto, req.user.sub);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: AuthRequest) {
    return this.todoService.remove(id, req.user.sub);
  }
}
