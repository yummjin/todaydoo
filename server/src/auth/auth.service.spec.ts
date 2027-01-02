import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import { AuthService } from '../../src/auth/auth.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { JwtStrategy } from './jwt.strategy';

const mockPrisma = {
  user: {
    upsert: jest.fn(),
  },
  refreshToken: {
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    findUnique: jest.fn(),
    deleteMany: jest.fn(),
  },
  todo: {
    updateMany: jest.fn(),
  },
};

const mockJwt = {
  sign: jest.fn(),
  verify: jest.fn(),
};

const device = { userAgent: 'jest', ipAddress: '127.0.0.1' };
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    jest.resetAllMocks();
    mockPrisma.refreshToken.count.mockResolvedValue(0);
    mockPrisma.refreshToken.create.mockResolvedValue({ id: 5 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  // TC-S1
  it('신규 유저가 로그인하면 미귀속 투두(userId=null)를 해당 유저에게 귀속해야 한다', async () => {
    // given
    jest.spyOn(service as any, 'getKakaoUser').mockResolvedValue({
      id: '12345', nickname: '홍길동', profileImage: 'https://img',
    });
    mockPrisma.user.upsert.mockResolvedValue({ id: 1, kakaoId: '12345' });
    mockPrisma.todo.updateMany.mockResolvedValue({ count: 3 });
    mockJwt.sign
      .mockReturnValueOnce('access_token')
      .mockReturnValueOnce('refresh_token');

    // when
    const result = await service.kakaoCallback('auth_code', device);

    // then
    expect(mockPrisma.todo.updateMany).toHaveBeenCalledWith({
      where: { userId: null },
      data: { userId: 1 },
    });
    expect(result).toMatchObject({ accessToken: 'access_token', refreshToken: 'refresh_token' });
  });

  // TC-S2
  it('미귀속 투두가 없으면 귀속 로직이 no-op으로 처리되어야 한다', async () => {
    // given
    jest.spyOn(service as any, 'getKakaoUser').mockResolvedValue({
      id: '99999', nickname: '기존유저', profileImage: '',
    });
    mockPrisma.user.upsert.mockResolvedValue({ id: 2, kakaoId: '99999' });
    mockPrisma.todo.updateMany.mockResolvedValue({ count: 0 });
    mockJwt.sign
      .mockReturnValueOnce('access_token')
      .mockReturnValueOnce('refresh_token');

    // when
    await service.kakaoCallback('auth_code', device);

    // then — upsert 1번, updateMany 1번(count=0이면 no-op)
    expect(mockPrisma.user.upsert).toHaveBeenCalledTimes(1);
    expect(mockPrisma.todo.updateMany).toHaveBeenCalledTimes(1);
  });

  describe('refresh / logout', () => {
    const jwt = new JwtService({ secret: 'test-secret' });
    const now = () => Math.floor(Date.now() / 1000);
    const sign = (age: number, extra: object = { tid: 5 }) =>
      jwt.sign({ sub: 1, ...extra, iat: now() - age }, { expiresIn: '30d' });
    let row: any;

    beforeEach(() => {
      mockJwt.sign.mockImplementation((p, o) => jwt.sign(p, o));
      mockJwt.verify.mockImplementation((t) => jwt.verify(t));
      mockPrisma.refreshToken.findUnique.mockImplementation(async () => (row ? { ...row } : null));
      mockPrisma.refreshToken.updateMany.mockImplementation(async ({ where, data }) => {
        if (row.hash !== where.hash) return { count: 0 };
        row = { ...row, ...data };
        return { count: 1 };
      });
    });

    const session = (hash: string) => ({
      id: 5, userId: 1, hash, prevHash: null, lastUsedAt: new Date(Date.now() - 3600_000),
    });

    // TC-S3
    it('유효한 refresh token으로 요청하면 토큰을 rotation하고 새 해시를 저장해야 한다', async () => {
      const old = sign(3600);
      row = session(sha256(old));

      const result = await service.refresh(old, device);

      expect(result.refreshToken).not.toBe(old);
      expect(row.hash).toBe(sha256(result.refreshToken));
      expect(row.prevHash).toBe(sha256(old));
    });

    it('직전 토큰은 유예 시간 안에서만 허용해야 한다', async () => {
      const old = sign(3600);
      row = session(sha256(old));
      await service.refresh(old, device);

      await expect(service.refresh(old, device)).resolves.toBeDefined();

      row = { ...session(sha256(sign(60))), prevHash: sha256(old), lastUsedAt: new Date(Date.now() - 61_000) };
      await expect(service.refresh(old, device)).rejects.toThrow(UnauthorizedException);
    });

    it('같은 토큰으로 동시에 갱신해도 둘 다 성공해야 한다', async () => {
      const old = sign(3600);
      row = session(sha256(old));
      const results = await Promise.all([service.refresh(old, device), service.refresh(old, device)]);
      expect(results).toHaveLength(2);
    });

    it('bcrypt로 저장된 기존 세션은 유지하고 sha256으로 바꿔야 한다', async () => {
      const old = sign(3600);
      row = session(await bcrypt.hash(old, 4));
      const result = await service.refresh(old, device);
      expect(row.hash).toBe(sha256(result.refreshToken));
    });

    it('access token으로는 갱신하거나 세션을 지울 수 없어야 한다', async () => {
      const access = sign(0, {});
      await expect(service.refresh(access, device)).rejects.toThrow(UnauthorizedException);
      await service.logout(access);
      expect(mockPrisma.refreshToken.deleteMany).not.toHaveBeenCalled();
    });

    // TC-S4
    it('만료된 refresh token으로 요청하면 UnauthorizedException이 발생해야 한다', async () => {
      await expect(service.refresh(sign(31 * 86400), device)).rejects.toThrow(UnauthorizedException);
    });

    // TC-S5
    it('로그아웃하면 해당 세션만 삭제해야 한다', async () => {
      await service.logout(sign(0));
      expect(mockPrisma.refreshToken.deleteMany).toHaveBeenCalledWith({ where: { id: 5, userId: 1 } });
    });
  });
});

describe('JwtStrategy', () => {
  it('access token만 허용하고 refresh token은 거부해야 한다', () => {
    process.env.JWT_SECRET ??= 'test-secret';
    const strategy = new JwtStrategy();
    expect(strategy.validate({ sub: 1 })).toEqual({ sub: 1 });
    expect(() => strategy.validate({ sub: 1, tid: 5 })).toThrow(UnauthorizedException);
  });
});
