import { Controller, Get, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

const REFRESH_COOKIE = 'refresh_token';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const REFRESH_COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: 'none' as const };

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('dev/login')
  async devLogin(@Res() res: Response) {
    const { refreshToken } = await this.authService.devLogin();

    res.cookie(REFRESH_COOKIE, refreshToken, { ...REFRESH_COOKIE_OPTIONS, maxAge: THIRTY_DAYS_MS });

    const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
    return res.redirect(clientUrl);
  }

  @Get('kakao/callback')
  async kakaoCallback(@Query('code') code: string, @Res() res: Response) {
    const { accessToken, refreshToken } = await this.authService.kakaoCallback(code);

    res.cookie(REFRESH_COOKIE, refreshToken, { ...REFRESH_COOKIE_OPTIONS, maxAge: THIRTY_DAYS_MS });

    const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
    return res.redirect(`${clientUrl}#at=${accessToken}`);
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res() res: Response) {
    const token: string | undefined = req.cookies?.[REFRESH_COOKIE];
    if (!token) {
      return res.status(401).json({ message: 'refresh token이 없어요.' });
    }

    const { accessToken, refreshToken } = await this.authService.refresh(token);

    res.cookie(REFRESH_COOKIE, refreshToken, { ...REFRESH_COOKIE_OPTIONS, maxAge: THIRTY_DAYS_MS });

    return res.json({ accessToken });
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@Req() req: Request & { user: { sub: number } }, @Res() res: Response) {
    await this.authService.logout(req.user.sub);

    res.clearCookie(REFRESH_COOKIE, REFRESH_COOKIE_OPTIONS);

    return res.json({ message: '로그아웃 완료' });
  }
}
