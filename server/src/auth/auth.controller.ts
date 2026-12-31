import { Controller, Delete, Get, Param, ParseIntPipe, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

const REFRESH_COOKIE = 'refresh_token';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const REFRESH_COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: 'none' as const };

function deviceInfo(req: Request) {
  return {
    userAgent: req.headers['user-agent'] ?? '',
    ipAddress: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ?? req.ip ?? '',
  };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('dev/login')
  async devLogin(@Req() req: Request, @Res() res: Response) {
    const { refreshToken } = await this.authService.devLogin(deviceInfo(req));
    res.cookie(REFRESH_COOKIE, refreshToken, { ...REFRESH_COOKIE_OPTIONS, maxAge: THIRTY_DAYS_MS });
    const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
    return res.redirect(clientUrl);
  }

  @Get('kakao/callback')
  async kakaoCallback(@Query('code') code: string, @Req() req: Request, @Res() res: Response) {
    const { accessToken, refreshToken } = await this.authService.kakaoCallback(code, deviceInfo(req));
    res.cookie(REFRESH_COOKIE, refreshToken, { ...REFRESH_COOKIE_OPTIONS, maxAge: THIRTY_DAYS_MS });
    const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
    // rt를 함께 넘겨 iOS PWA 환경에서 쿠키가 격리되더라도 localStorage로 세션을 유지할 수 있게 해요
    return res.redirect(`${clientUrl}#at=${accessToken}&rt=${refreshToken}`);
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res() res: Response) {
    // 쿠키 우선, 없으면 body의 refreshToken 사용 (iOS PWA 쿠키 격리 대응)
    const token: string | undefined = req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
    if (!token) return res.status(401).json({ message: 'refresh token이 없어요.' });
    const { accessToken, refreshToken } = await this.authService.refresh(token, deviceInfo(req));
    res.cookie(REFRESH_COOKIE, refreshToken, { ...REFRESH_COOKIE_OPTIONS, maxAge: THIRTY_DAYS_MS });
    // 새 refreshToken도 body에 포함해 클라이언트가 localStorage를 갱신할 수 있게 해요
    return res.json({ accessToken, refreshToken });
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@Req() req: Request & { user: { sub: number } }, @Res() res: Response) {
    const token: string | undefined = (req as any).cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
    if (token) await this.authService.logout(token);
    res.clearCookie(REFRESH_COOKIE, REFRESH_COOKIE_OPTIONS);
    return res.json({ message: '로그아웃 완료' });
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMe(@Req() req: Request & { user: { sub: number } }) {
    return this.authService.getMe(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get('devices')
  async getDevices(@Req() req: Request & { user: { sub: number } }) {
    return this.authService.getDevices(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('devices/:id')
  async revokeDevice(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request & { user: { sub: number } },
    @Res() res: Response,
  ) {
    await this.authService.revokeDevice(id, req.user.sub);
    return res.json({ message: '기기 연결이 해제되었어요.' });
  }
}
