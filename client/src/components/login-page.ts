import { LitElement, html, css } from 'lit';
import { state } from 'lit/decorators.js';
import kakaoLoginImgUrl from '../assets/kakao-login-light.svg';
import kakaoLoginLargeImgUrl from '../assets/kakao-login-en-large.svg';
import { loadKakao } from '../kakao';

export class LoginPage extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100dvh;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      overflow: hidden;
    }

    /* ── 상단 파란 영역 ── */
    .hero {
      flex: 1;
      background: #111111;
      display: flex;
      flex-direction: column;
      padding: 56px 32px 0;
      position: relative;
      overflow: hidden;
    }

    .logo {
      font-family: "Lilita One", system-ui, sans-serif;
      font-size: 32px;
      font-weight: 400;
      color: #ffffff;
      letter-spacing: -0.25px;
      margin: 0 0 20px;
      line-height: 1;
    }

    .headline {
      margin: 0 0 14px;
      font-size: 40px;
      font-weight: 800;
      color: #fff;
      line-height: 1.15;
    }

    .subline {
      margin: 0;
      font-size: 15px;
      font-weight: 400;
      color: rgba(255,255,255,0.75);
      line-height: 1.6;
    }

    /* ── 하단 흰 시트 ── */
    .sheet {
      background: #fff;
      border-radius: 24px 24px 0 0;
      padding: 36px 32px 40px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0;
      position: relative;
    }

    .sheet-label {
      position: absolute;
      top: -18px;
      left: 50%;
      transform: translateX(-50%);
      background: #fff;
      border-radius: 20px;
      padding: 6px 18px;
      font-size: 13px;
      font-weight: 700;
      color: #407ADD;
      box-shadow: 0 2px 12px rgba(64,122,221,0.18);
      white-space: nowrap;
    }

    .login-buttons {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
      margin-bottom: 28px;
      width: 100%;
    }

    .btn-kakao {
      border: none;
      background: transparent;
      padding: 0;
      cursor: pointer;
      display: block;
      width: 96px;
      transition: transform 120ms, opacity 120ms;
    }

    .btn-kakao:hover {
      filter: brightness(0.9);
    }

    .btn-kakao:active {
      filter: brightness(0.8);
    }

    .btn-kakao img {
      display: block;
      width: 100%;
      height: auto;
    }

    .btn-kakao.large {
      display: none;
    }

    .divider {
      display: flex;
      align-items: center;
      gap: 20px;
      color: #ccc;
      font-size: 13px;
      width: 100%;
      margin-bottom: 20px;
    }

    .divider::before,
    .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: #eee;
    }

    .error {
      color: #e53e3e;
      font-size: 13px;
      margin-top: 8px;
      text-align: center;
    }

    /* ── 데스크탑 (≥960px) ── */
    @media (min-width: 960px) {
      :host {
        flex-direction: row;
      }

      .hero {
        flex: 1;
        padding: 64px 72px;
        justify-content: center;
        overflow: visible;
      }

      .logo {
        font-size: 40px;
        margin-bottom: 32px;
      }

      .headline {
        font-size: 56px;
        margin-bottom: 20px;
      }

      .subline {
        font-size: 17px;
      }

      .sheet {
        flex: 0 0 420px;
        border-radius: 0;
        justify-content: center;
        padding: 64px 56px;
        border-left: 1px solid rgba(25, 25, 25, 0.06);
      }

      .sheet-label {
        display: none;
      }

      .login-buttons {
        align-items: flex-start;
        margin-top: 0;
        margin-bottom: 0;
      }

      .btn-kakao {
        width: 100%;
      }

      .btn-kakao.large {
        display: block;
      }

      .btn-kakao.small {
        display: none;
      }
    }
  `;

  @state() private _error = '';

  override connectedCallback() {
    super.connectedCallback();
    // 버튼을 누르면 바로 넘어가도록 미리 받아둬요. 실패하면 버튼을 누를 때 다시 시도해요
    if (!import.meta.env.DEV) loadKakao().catch(() => {});
  }

  private async _handleKakaoLogin() {
    this._error = '';

    if (import.meta.env.DEV) {
      const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      window.location.replace(`${apiUrl}/auth/dev/login`);
      return;
    }

    try {
      const kakao = await loadKakao();
      kakao.Auth.authorize({
        redirectUri: import.meta.env.VITE_KAKAO_REDIRECT_URI,
      });
    } catch {
      this._error = '카카오 로그인을 시작할 수 없어요. 네트워크 상태를 확인하고 다시 시도해 주세요.';
    }
  }

  override render() {
    return html`
      <div class="hero">
        <p class="logo">TodayDoo</p>
        <h1 class="headline">오늘 할 일을<br>깔끔하게</h1>
        <p class="subline">빠르고 간편한<br>할일 관리 앱</p>

      </div>

      <div class="sheet">
        <div class="login-buttons">
          <button class="btn-kakao small" type="button" @click=${this._handleKakaoLogin} aria-label="카카오로 로그인">
            <img src=${kakaoLoginImgUrl} alt="카카오 로그인" />
          </button>
          <button class="btn-kakao large" type="button" @click=${this._handleKakaoLogin} aria-label="카카오로 로그인">
            <img src=${kakaoLoginLargeImgUrl} alt="Login with Kakao" />
          </button>
        </div>

        ${this._error ? html`<p class="error">${this._error}</p>` : ''}
      </div>
    `;
  }
}

customElements.define('login-page', LoginPage);
