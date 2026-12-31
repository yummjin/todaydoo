import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import axios from 'axios';

interface KakaoUser { id: string; nickname: string; profileImage: string; }
interface DeviceInfo { userAgent: string; ipAddress: string; }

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
    let payload: { sub: number; tid: number };
    try { payload = this.jwt.verify(token); }
    catch { throw new UnauthorizedException('refresh token이 유효하지 않아요.'); }

    const row = await this.prisma.refreshToken.findUnique({ where: { id: payload.tid } });
    if (!row || row.userId !== payload.sub) throw new UnauthorizedException('refresh token이 유효하지 않아요.');

    const valid = await bcrypt.compare(token, row.hash);
    if (!valid) throw new UnauthorizedException('refresh token이 유효하지 않아요.');

    const accessToken = this.jwt.sign({ sub: row.userId }, { expiresIn: '1h' });
    const refreshToken = this.jwt.sign({ sub: row.userId, tid: row.id }, { expiresIn: '30d' });
    const hash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.refreshToken.update({
      where: { id: row.id },
      data: { hash, lastUsedAt: new Date(), userAgent: deviceInfo.userAgent, ipAddress: deviceInfo.ipAddress },
    });
    return { accessToken, refreshToken };
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload: { sub: number; tid: number } = this.jwt.verify(refreshToken);
      await this.prisma.refreshToken.deleteMany({ where: { id: payload.tid, userId: payload.sub } });
    } catch { /* ignore */ }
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
    const hash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.refreshToken.update({ where: { id: row.id }, data: { hash } });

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
