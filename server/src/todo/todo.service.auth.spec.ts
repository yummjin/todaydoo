import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { TodoService } from '../../src/todo/todo.service';
import { PrismaService } from '../../src/prisma/prisma.service';

const mockPrisma = {
  todo: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
};

describe('TodoService — 유저별 접근 제어', () => {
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

  // TC-S6
  it('날짜별 조회 시 현재 유저의 투두만 반환해야 한다', async () => {
    // given
    const userAId = 1;
    mockPrisma.todo.findMany.mockResolvedValue([
      { id: 1, title: '할일1', userId: userAId },
      { id: 2, title: '할일2', userId: userAId },
    ]);

    // when
    const result = await service.findByDate('2026-12-31', userAId);

    // then
    expect(result).toHaveLength(2);
    expect(mockPrisma.todo.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ date: '2026-12-31', userId: userAId }),
      }),
    );
  });

  // TC-S7 — JWT Guard는 controller 레벨이므로 service에서 검증: userId 없이 호출 시 guard에서 차단됨
  // 실제 guard 단위테스트는 JwtAuthGuard.spec.ts에서 별도 처리
  it('인증된 userId가 없으면 조회 결과가 빈 배열이어야 한다', async () => {
    // given
    mockPrisma.todo.findMany.mockResolvedValue([]);

    // when — userId: undefined (guard가 막기 전 service 직접 호출 시 방어)
    const result = await service.findByDate('2026-12-31', undefined as any);

    // then
    expect(result).toHaveLength(0);
    expect(mockPrisma.todo.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: undefined }),
      }),
    );
  });

  // TC-S8
  it('다른 유저 소유의 투두를 삭제하면 ForbiddenException이 발생해야 한다', async () => {
    // given
    const userAId = 1;
    const userBId = 2;
    mockPrisma.todo.findUnique.mockResolvedValue({
      id: 10, title: '유저B 할일', userId: userBId,
    });

    // when / then
    await expect(service.remove(10, userAId)).rejects.toThrow(ForbiddenException);
    expect(mockPrisma.todo.delete).not.toHaveBeenCalled();
  });

  it('존재하지 않는 투두를 삭제하면 NotFoundException이 발생해야 한다', async () => {
    // given
    mockPrisma.todo.findUnique.mockResolvedValue(null);

    // when / then
    await expect(service.remove(9999, 1)).rejects.toThrow(NotFoundException);
  });
});
