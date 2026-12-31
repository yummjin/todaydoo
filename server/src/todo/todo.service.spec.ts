import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { TodoService } from './todo.service';
import { PrismaService } from '../prisma/prisma.service';
import { Priority } from '@prisma/client';

const mockPrisma = {
  todo: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn().mockResolvedValue(0),
  },
};

describe('TodoService', () => {
  let service: TodoService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TodoService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<TodoService>(TodoService);
  });

  it('끝내지 않은 할일을 날짜, 순서대로 모두 반환해야 한다', async () => {
    // given
    mockPrisma.todo.findMany.mockResolvedValue([
      { id: 1, title: '할일1', date: '2026-12-21', priority: 'HIGH', done: false },
      { id: 2, title: '할일2', date: 'someday', priority: 'LOW', done: false },
    ]);

    // when
    const result = await service.findPending(1);

    // then
    expect(result).toHaveLength(2);
    expect(mockPrisma.todo.findMany).toHaveBeenCalledWith({
      where: { done: false, userId: 1 },
      orderBy: [{ date: 'asc' }, { order: 'asc' }],
    });
  });

  // S1
  it('날짜에 해당하는 할일 목록을 반환해야 한다', async () => {
    // given
    const date = '2026-12-21';
    mockPrisma.todo.findMany.mockResolvedValue([
      { id: 1, title: '할일1', date, priority: 'HIGH', done: false },
      { id: 2, title: '할일2', date, priority: 'MEDIUM', done: false },
    ]);

    // when
    const result = await service.findByDate(date, 1);

    // then
    expect(result).toHaveLength(2);
    expect(mockPrisma.todo.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ date, userId: 1 }) }),
    );
  });

  // S2
  it('새 할일을 생성하면 done=false인 할일을 반환해야 한다', async () => {
    // given
    const dto = { title: '할일', date: '2026-12-21', priority: Priority.HIGH };
    mockPrisma.todo.create.mockResolvedValue({ id: 1, ...dto, done: false });

    // when
    const result = await service.create(dto, 1);

    // then
    expect(result.done).toBe(false);
    expect(result.title).toBe('할일');
    expect(result.priority).toBe(Priority.HIGH);
  });

  // S3
  it('할일을 수정하면 수정된 필드가 반영되어야 한다', async () => {
    // given
    mockPrisma.todo.findUnique.mockResolvedValue({
      id: 1, title: '원본', priority: Priority.HIGH, done: false, date: '2026-12-21',
    });
    mockPrisma.todo.update.mockResolvedValue({
      id: 1, title: '수정', priority: Priority.LOW, done: false, date: '2026-12-21',
    });

    // when
    const result = await service.update(1, { title: '수정', priority: Priority.LOW });

    // then
    expect(result.title).toBe('수정');
    expect(result.priority).toBe(Priority.LOW);
  });

  // S4
  it('할일을 삭제하면 조회 시 목록에 없어야 한다', async () => {
    // given
    mockPrisma.todo.findUnique.mockResolvedValue({
      id: 1, title: '삭제될 할일', date: '2026-12-21', priority: Priority.MEDIUM, done: false, userId: 1,
    });
    mockPrisma.todo.delete.mockResolvedValue({ id: 1 });
    mockPrisma.todo.findMany.mockResolvedValue([]);

    // when
    await service.remove(1, 1);
    const result = await service.findByDate('2026-12-21', 1);

    // then
    expect(result).toHaveLength(0);
    expect(mockPrisma.todo.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  // S5
  it('done=false인 할일을 완료 처리하면 done=true를 반환해야 한다', async () => {
    // given
    mockPrisma.todo.findUnique.mockResolvedValue({
      id: 1, title: '할일', date: '2026-12-21', priority: Priority.MEDIUM, done: false,
    });
    mockPrisma.todo.update.mockResolvedValue({
      id: 1, title: '할일', date: '2026-12-21', priority: Priority.MEDIUM, done: true,
    });

    // when
    const result = await service.update(1, { done: true });

    // then
    expect(result.done).toBe(true);
  });

  // S6
  it('title이 빈 문자열이면 예외가 발생해야 한다', async () => {
    // given
    const dto = { title: '', date: '2026-12-21', priority: Priority.MEDIUM };

    // when / then
    await expect(service.create(dto, 1)).rejects.toThrow();
  });

  // S7
  it('존재하지 않는 id를 수정하면 NotFoundException이 발생해야 한다', async () => {
    // given
    mockPrisma.todo.findUnique.mockResolvedValue(null);

    // when / then
    await expect(service.update(9999, { title: '수정' })).rejects.toThrow(NotFoundException);
  });
});
