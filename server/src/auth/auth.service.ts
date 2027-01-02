import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { createHash, timingSafeEqual } from 'crypto';
import axios from 'axios';

interface KakaoUser { id: string; nickname: string; profileImage: string; }
interface DeviceInfo { userAgent: string; ipAddress: string; }
interface RefreshPayload { sub: number; tid: number; }

/** 응답 유실이나 동시 갱신으로 로그아웃되지 않도록 직전 토큰을 잠시 허용해요 */
const ROTATION_GRACE_MS = 60 * 1000;

// bcrypt는 앞 72바이트만 비교해서 앞부분이 같은 JWT를 구분하지 못해요
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

async function matchesHash(token: string, hash: string | null): Promise<boolean> {
  if (!hash) return false;
  // 이전 방식(bcrypt)으로 저장된 세션은 다음 갱신 때 sha256으로 바뀌어요
  if (hash.startsWith('$2')) return bcrypt.compare(token, hash);
  const actual = Buffer.from(hashToken(token));
  const expected = Buffer.from(hash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  async kakaoCallback(code: string, deviceInfo: DeviceInfo) {
    const kakaoUser = await this.getKakaoUser(code);
    const user = await this.prisma.user.upsert({
      where: { kakaoId: kakaoUser.id },
      update: { nickname: kakaoUser.nickname, profileImage: kakaoUser.profileImage },
      create: { kakaoId: kakaoUser.id, nickname: kakaoUser.nickname, profileImage: kakaoUser.profileImage },
    });
    await this.prisma.todo.updateMany({ where: { userId: null }, data: { userId: user.id } });
    return this.createSession(user.id, deviceInfo);
  }

  async devLogin(deviceInfo: DeviceInfo) {
    if (process.env.NODE_ENV === 'production') throw new NotFoundException();
    const user = await this.prisma.user.upsert({
      where: { kakaoId: '__dev__' },
      update: {},
      create: { kakaoId: '__dev__', nickname: '개발자', profileImage: '' },
    });
    return this.createSession(user.id, deviceInfo);
  }

  async refresh(token: string, deviceInfo: DeviceInfo) {
    const payload = this.verifyRefreshToken(token);
    if (!payload) throw new UnauthorizedException('refresh token이 유효하지 않아요.');

    // 동시에 갱신되어 해시가 바뀌었다면 최신 값으로 다시 확인해요
    for (let attempt = 0; attempt < 3; attempt++) {
      const row = await this.prisma.refreshToken.findUnique({ where: { id: payload.tid } });
      if (!row || row.userId !== payload.sub) break;

      const inGrace = Date.now() - row.lastUsedAt.getTime() < ROTATION_GRACE_MS;
      const valid =
        (await matchesHash(token, row.hash)) || (inGrace && (await matchesHash(token, row.prevHash)));
      if (!valid) break;

      const accessToken = this.jwt.sign({ sub: row.userId }, { expiresIn: '1h' });
      const refreshToken = this.jwt.sign({ sub: row.userId, tid: row.id }, { expiresIn: '30d' });
      const { count } = await this.prisma.refreshToken.updateMany({
        where: { id: row.id, hash: row.hash },
        data: {
          hash: hashToken(refreshToken),
          prevHash: row.hash,
          lastUsedAt: new Date(),
          userAgent: deviceInfo.userAgent,
          ipAddress: deviceInfo.ipAddress,
        },
      });
      if (count === 1) return { accessToken, refreshToken };
    }
    throw new UnauthorizedException('refresh token이 유효하지 않아요.');
  }

  async logout(refreshToken: string): Promise<void> {
    const payload = this.verifyRefreshToken(refreshToken);
    if (!payload) return;
    await this.prisma.refreshToken.deleteMany({ where: { id: payload.tid, userId: payload.sub } });
  }

  async getDevices(userId: number) {
    return this.prisma.refreshToken.findMany({
      where: { userId },
      select: { id: true, userAgent: true, ipAddress: true, createdAt: true, lastUsedAt: true },
      orderBy: { lastUsedAt: 'desc' },
    });
  }

  async revokeDevice(deviceId: number, userId: number): Promise<void> {
    await this.prisma.refreshToken.deleteMany({ where: { id: deviceId, userId } });
  }

  async getMe(userId: number) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, nickname: true, profileImage: true },
    });
  }

  /** 서명이 유효하고 세션 id(tid)가 있는 토큰만 refresh token으로 인정해요 */
  private verifyRefreshToken(token: string): RefreshPayload | null {
    try {
      const payload = this.jwt.verify<RefreshPayload>(token);
      return Number.isInteger(payload.tid) ? payload : null;
    } catch {
      return null;
    }
  }

  private async createSession(userId: number, deviceInfo: DeviceInfo) {
    // 5개 기기 제한: 초과 시 가장 오래된 세션 삭제해요
    const count = await this.prisma.refreshToken.count({ where: { userId } });
    if (count >= 5) {
      const oldest = await this.prisma.refreshToken.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
      if (oldest) await this.prisma.refreshToken.delete({ where: { id: oldest.id } });
    }

    // placeholder row 먼저 만들고 id를 얻어서 tid로 서명해요
    const row = await this.prisma.refreshToken.create({
      data: { userId, hash: '', userAgent: deviceInfo.userAgent, ipAddress: deviceInfo.ipAddress },
    });

    const accessToken = this.jwt.sign({ sub: userId }, { expiresIn: '1h' });
    const refreshToken = this.jwt.sign({ sub: userId, tid: row.id }, { expiresIn: '30d' });
    await this.prisma.refreshToken.update({ where: { id: row.id }, data: { hash: hashToken(refreshToken) } });

    return { accessToken, refreshToken };
  }

  private async getKakaoUser(code: string): Promise<KakaoUser> {
    const tokenRes = await axios.post(
      'https://kauth.kakao.com/oauth/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env.KAKAO_REST_API_KEY ?? '',
        redirect_uri: process.env.KAKAO_REDIRECT_URI ?? '',
        code,
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    );
    const userRes = await axios.get('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${tokenRes.data.access_token}` },
    });
    const profile = userRes.data.kakao_account?.profile ?? {};
    return { id: String(userRes.data.id), nickname: profile.nickname ?? '', profileImage: profile.profile_image_url ?? '' };
  }
}
