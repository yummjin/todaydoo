import { LitElement, html, css } from 'lit';
import { state } from 'lit/decorators.js';

declare const Kakao: any;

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

    .app-name {
      font-size: 13px;
      font-weight: 700;
      color: rgba(255,255,255,0.7);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin: 0 0 20px;
    }

    .headline {
      margin: 0 0 14px;
      font-size: 40px;
      font-weight: 800;
      color: #fff;
      line-height: 1.15;
      letter-spacing: -0.02em;
    }

    .subline {
      margin: 0;
      font-size: 15px;
      font-weight: 400;
      color: rgba(255,255,255,0.75);
      line-height: 1.6;
    }

    /* 일러스트 영역 */
    .illustration {
      position: absolute;
      bottom: -4px;
      right: -20px;
      width: 240px;
      height: 240px;
      opacity: 0.92;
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
      color: #3D3DFF;
      box-shadow: 0 2px 12px rgba(61,61,255,0.18);
      white-space: nowrap;
    }

    .login-buttons {
      display: flex;
      gap: 20px;
      margin-top: 8px;
      margin-bottom: 28px;
    }

    .login-circle {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 120ms, opacity 120ms;
    }

    .login-circle:hover {
      transform: scale(1.07);
    }

    .login-circle:active {
      transform: scale(0.95);
      opacity: 0.85;
    }

    .btn-kakao {
      background: #FEE500;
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
  `;

  @state() private _error = '';

  private _handleKakaoLogin() {
    this._error = '';
    try {
      Kakao.Auth.authorize({
        redirectUri: import.meta.env.VITE_KAKAO_REDIRECT_URI,
      });
    } catch {
      this._error = '카카오 로그인을 시작할 수 없어요.';
    }
  }

  override render() {
    return html`
      <div class="hero">
        <p class="app-name">Todaydoo</p>
        <h1 class="headline">오늘 할 일을<br>깔끔하게</h1>
        <p class="subline">빠르고 간편한<br>할일 관리 앱</p>

        <!-- 일러스트: 체크리스트 SVG -->
        <svg class="illustration" viewBox="0 0 240 240" fill="none" xmlns="http://www.w3.org/2000/svg">
          <!-- 그림자 -->
          <ellipse cx="120" cy="210" rx="72" ry="14" fill="rgba(0,0,0,0.18)"/>
          <!-- 노트 -->
          <rect x="40" y="30" width="160" height="168" rx="16" fill="rgba(255,255,255,0.15)"/>
          <rect x="52" y="44" width="136" height="140" rx="10" fill="rgba(255,255,255,0.12)"/>
          <!-- 체크 아이템 1 (완료) -->
          <rect x="60" y="62" width="20" height="20" rx="6" fill="#fff" opacity="0.95"/>
          <polyline points="64,72 68,77 76,67" stroke="#111111" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="90" y="68" width="88" height="8" rx="4" fill="rgba(255,255,255,0.4)"/>
          <!-- 체크 아이템 2 (완료) -->
          <rect x="60" y="94" width="20" height="20" rx="6" fill="#fff" opacity="0.95"/>
          <polyline points="64,104 68,109 76,99" stroke="#111111" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="90" y="100" width="68" height="8" rx="4" fill="rgba(255,255,255,0.4)"/>
          <!-- 체크 아이템 3 (미완료) -->
          <rect x="60" y="126" width="20" height="20" rx="6" fill="rgba(255,255,255,0.3)"/>
          <rect x="90" y="132" width="96" height="8" rx="4" fill="rgba(255,255,255,0.25)"/>
          <!-- 체크 아이템 4 (미완료) -->
          <rect x="60" y="158" width="20" height="20" rx="6" fill="rgba(255,255,255,0.3)"/>
          <rect x="90" y="164" width="76" height="8" rx="4" fill="rgba(255,255,255,0.25)"/>
        </svg>
      </div>

      <div class="sheet">
        <span class="sheet-label">카카오로 1초 시작</span>

        <div class="login-buttons">
          <button class="login-circle btn-kakao" type="button" @click=${this._handleKakaoLogin} title="카카오로 로그인">
            <!-- 카카오 말풍선 아이콘 -->
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M14 4C8.477 4 4 7.582 4 12c0 2.9 1.82 5.455 4.572 6.99l-1.166 4.306a.35.35 0 0 0 .516.388L13.3 20.94c.23.016.464.025.7.025 5.523 0 10-3.582 10-8s-4.477-8-10-8z" fill="rgba(0,0,0,0.85)"/>
            </svg>
          </button>
        </div>

        ${this._error ? html`<p class="error">${this._error}</p>` : ''}
      </div>
    `;
  }
}

customElements.define('login-page', LoginPage);
