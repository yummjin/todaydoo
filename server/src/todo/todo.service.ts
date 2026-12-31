import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTodoDto } from './dto/create-todo.dto';
import { UpdateTodoDto } from './dto/update-todo.dto';

@Injectable()
export class TodoService {
  constructor(private readonly prisma: PrismaService) {}

  findByDate(date: string, userId: number) {
    return this.prisma.todo.findMany({
      where: { date, userId },
      orderBy: { order: 'asc' },
    });
  }

  findPending(userId: number) {
    return this.prisma.todo.findMany({
      where: { done: false, userId },
      orderBy: [{ date: 'asc' }, { order: 'asc' }],
    });
  }

  findByMonth(month: string, userId: number) {
    return this.prisma.todo.findMany({
      where: { date: { startsWith: month }, userId },
      orderBy: { date: 'asc' },
    });
  }

  async create(dto: CreateTodoDto, userId: number) {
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
        userId,
      },
    });
  }

  async update(id: number, dto: UpdateTodoDto, userId?: number) {
    const existing = await this.prisma.todo.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException(`id ${id}인 할일을 찾을 수 없어요.`);
    }

    if (userId !== undefined && existing.userId !== null && existing.userId !== userId) {
      throw new ForbiddenException('본인 할일만 수정할 수 있어요.');
    }

    return this.prisma.todo.update({
      where: { id },
      data: dto,
    });
  }

  async reorder(ids: number[], userId: number) {
    const todos = await this.prisma.todo.findMany({
      where: { id: { in: ids }, userId },
      select: { id: true },
    });
    if (todos.length !== ids.length) {
      throw new ForbiddenException('본인 할일만 순서 변경할 수 있어요.');
    }

    await this.prisma.$transaction(
      ids.map((id, index) =>
        this.prisma.todo.update({ where: { id }, data: { order: index } }),
      ),
    );
  }

  async remove(id: number, userId?: number) {
    const existing = await this.prisma.todo.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException(`id ${id}인 할일을 찾을 수 없어요.`);
    }

    if (userId !== undefined && existing.userId !== null && existing.userId !== userId) {
      throw new ForbiddenException('본인 할일만 삭제할 수 있어요.');
    }

    return this.prisma.todo.delete({ where: { id } });
  }
}
