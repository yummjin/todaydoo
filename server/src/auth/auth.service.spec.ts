import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../../src/auth/auth.service';
import { PrismaService } from '../../src/prisma/prisma.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn().mockResolvedValue(true),
  hash: jest.fn().mockResolvedValue('hashed_value'),
}));

const mockPrisma = {
  user: {
    upsert: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  todo: {
    updateMany: jest.fn(),
  },
};

const mockJwt = {
  sign: jest.fn(),
  verify: jest.fn(),
};

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    jest.clearAllMocks();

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
    const result = await service.kakaoCallback('auth_code');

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
    await service.kakaoCallback('auth_code');

    // then — upsert 1번, updateMany 1번(count=0이면 no-op)
    expect(mockPrisma.user.upsert).toHaveBeenCalledTimes(1);
    expect(mockPrisma.todo.updateMany).toHaveBeenCalledTimes(1);
  });

  // TC-S3
  it('유효한 refresh token으로 요청하면 새 access token과 rotation된 refresh token을 반환해야 한다', async () => {
    // given
    mockJwt.verify.mockReturnValue({ sub: 1 });
    mockPrisma.user.findUnique.mockResolvedValue({ id: 1, refreshTokenHash: 'stored_hash' });
    mockPrisma.user.update.mockResolvedValue({ id: 1 });
    mockJwt.sign
      .mockReturnValueOnce('new_access')
      .mockReturnValueOnce('new_refresh');

    // when
    const result = await service.refresh('valid_refresh_token');

    // then
    expect(result).toMatchObject({ accessToken: 'new_access', refreshToken: 'new_refresh' });
    expect(mockJwt.sign).toHaveBeenCalledTimes(2);
    // rotation: DB에 새 refresh token hash 저장
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1 } }),
    );
  });

  // TC-S4
  it('만료된 refresh token으로 요청하면 UnauthorizedException이 발생해야 한다', async () => {
    // given
    mockJwt.verify.mockImplementation(() => { throw new Error('jwt expired'); });

    // when / then
    await expect(service.refresh('expired_token')).rejects.toThrow(UnauthorizedException);
  });

  // TC-S5
  it('로그아웃하면 DB의 refresh token hash가 초기화되어야 한다', async () => {
    // given
    mockPrisma.user.update.mockResolvedValue({ id: 1, refreshTokenHash: null });

    // when
    await service.logout(1);

    // then
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { refreshTokenHash: null },
    });
  });
});
