import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import axios from 'axios';

interface KakaoUser {
  id: string;
  nickname: string;
  profileImage: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async kakaoCallback(code: string): Promise<{ accessToken: string; refreshToken: string }> {
    const kakaoUser = await this.getKakaoUser(code);

    const user = await this.prisma.user.upsert({
      where: { kakaoId: kakaoUser.id },
      update: { nickname: kakaoUser.nickname, profileImage: kakaoUser.profileImage },
      create: { kakaoId: kakaoUser.id, nickname: kakaoUser.nickname, profileImage: kakaoUser.profileImage },
    });

    await this.prisma.todo.updateMany({
      where: { userId: null },
      data: { userId: user.id },
    });

    const { accessToken, refreshToken } = this.issueTokens(user.id);
    await this.saveRefreshHash(user.id, refreshToken);
    return { accessToken, refreshToken };
  }

  async devLogin(): Promise<{ accessToken: string; refreshToken: string }> {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException();
    }

    const user = await this.prisma.user.upsert({
      where: { kakaoId: '__dev__' },
      update: {},
      create: { kakaoId: '__dev__', nickname: '개발자', profileImage: '' },
    });

    const { accessToken, refreshToken } = this.issueTokens(user.id);
    await this.saveRefreshHash(user.id, refreshToken);
    return { accessToken, refreshToken };
  }

  async refresh(token: string): Promise<{ accessToken: string; refreshToken: string }> {
    let payload: { sub: number };
    try {
      payload = this.jwt.verify(token);
    } catch {
      throw new UnauthorizedException('refresh token이 유효하지 않아요.');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.refreshTokenHash) {
      throw new UnauthorizedException('refresh token이 유효하지 않아요.');
    }

    const valid = await bcrypt.compare(token, user.refreshTokenHash);
    if (!valid) {
      throw new UnauthorizedException('refresh token이 유효하지 않아요.');
    }

    const { accessToken, refreshToken } = this.issueTokens(user.id);
    await this.saveRefreshHash(user.id, refreshToken);
    return { accessToken, refreshToken };
  }

  async logout(userId: number): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null },
    });
  }

  private async saveRefreshHash(userId: number, token: string): Promise<void> {
    const hash = await bcrypt.hash(token, 10);
    await this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: hash } });
  }

  private issueTokens(userId: number): { accessToken: string; refreshToken: string } {
    const accessToken = this.jwt.sign({ sub: userId }, { expiresIn: '1h' });
    const refreshToken = this.jwt.sign({ sub: userId }, { expiresIn: '30d' });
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
    return {
      id: String(userRes.data.id),
      nickname: profile.nickname ?? '',
      profileImage: profile.profile_image_url ?? '',
    };
  }
}
