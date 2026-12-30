import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTodoDto } from './dto/create-todo.dto';
import { UpdateTodoDto } from './dto/update-todo.dto';

@Injectable()
export class TodoService {
  constructor(private readonly prisma: PrismaService) {}

  findByDate(date: string) {
    return this.prisma.todo.findMany({
      where: { date },
      orderBy: { order: 'asc' },
    });
  }

  findPending() {
    return this.prisma.todo.findMany({
      where: { done: false },
      orderBy: [{ date: 'asc' }, { order: 'asc' }],
    });
  }

  findByMonth(month: string) {
    return this.prisma.todo.findMany({
      where: { date: { startsWith: month } },
      orderBy: { date: 'asc' },
    });
  }

  async create(dto: CreateTodoDto) {
    if (dto.title.trim() === '') {
      throw new BadRequestException('title은 빈 문자열일 수 없어요.');
    }

    const count = await this.prisma.todo.count({ where: { date: dto.date } });

    return this.prisma.todo.create({
      data: {
        title: dto.title,
        date: dto.date,
        priority: dto.priority ?? 'MEDIUM',
        done: false,
        order: count,
      },
    });
  }

  async update(id: number, dto: UpdateTodoDto) {
    const existing = await this.prisma.todo.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException(`id ${id}인 할일을 찾을 수 없어요.`);
    }

    return this.prisma.todo.update({
      where: { id },
      data: dto,
    });
  }

  async reorder(ids: number[]) {
    await this.prisma.$transaction(
      ids.map((id, index) =>
        this.prisma.todo.update({ where: { id }, data: { order: index } }),
      ),
    );
  }

  async remove(id: number) {
    const existing = await this.prisma.todo.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException(`id ${id}인 할일을 찾을 수 없어요.`);
    }

    return this.prisma.todo.delete({ where: { id } });
  }
}
