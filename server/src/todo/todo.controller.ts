import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  BadRequestException,
} from '@nestjs/common';
import { IsArray as IsArrayDecorator, IsInt as IsIntDecorator } from 'class-validator';
import { TodoService } from './todo.service';
import { CreateTodoDto } from './dto/create-todo.dto';
import { UpdateTodoDto } from './dto/update-todo.dto';

class ReorderDto {
  @IsArrayDecorator()
  @IsIntDecorator({ each: true })
  ids: number[];
}

@Controller('todos')
export class TodoController {
  constructor(private readonly todoService: TodoService) {}

  @Get('pending')
  findPending() {
    return this.todoService.findPending();
  }

  @Get('month')
  findByMonth(@Query('month') month: string) {
    if (!month) throw new BadRequestException('month query parameter is required');
    return this.todoService.findByMonth(month);
  }

  @Get()
  findByDate(@Query('date') date: string) {
    if (!date) throw new BadRequestException('date query parameter is required');
    return this.todoService.findByDate(date);
  }

  @Post()
  create(@Body() dto: CreateTodoDto) {
    return this.todoService.create(dto);
  }

  @Patch('reorder')
  reorder(@Body() dto: ReorderDto) {
    return this.todoService.reorder(dto.ids);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTodoDto) {
    return this.todoService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.todoService.remove(id);
  }
}
