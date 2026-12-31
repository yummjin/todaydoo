import { LitElement, html, css } from 'lit';
import { state } from 'lit/decorators.js';
import { getDevices, getMe, revokeDevice, logout, type DeviceInfo, type UserProfile } from '../auth';

function parseDeviceName(ua: string): string {
  if (!ua) return '알 수 없는 기기';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua) && /Mobile/.test(ua)) return 'Android 스마트폰';
  if (/Android/.test(ua)) return 'Android 태블릿';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows PC';
  if (/Linux/.test(ua)) return 'Linux';
  return '알 수 없는 기기';
}

function parseBrowser(ua: string): string {
  if (!ua) return '';
  if (/SamsungBrowser/.test(ua)) return '삼성 인터넷';
  if (/Whale/.test(ua)) return '네이버 웨일';
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/Chrome/.test(ua)) return 'Chrome';
  if (/Firefox/.test(ua)) return 'Firefox';
  if (/Safari/.test(ua)) return 'Safari';
  return '';
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function formatLastUsed(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (d.toDateString() === today.toDateString()) return `오늘 ${hh}:${mm}`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${hh}:${mm}`;
}

export class SettingsPage extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100dvh;
      background: #f5f5f7;
      font-family: "Color Emoji", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, "Malgun Gothic", Arial, sans-serif;
      color: #222222;
      overflow: hidden;
    }

    button:focus, button:focus-visible { outline: none; }

    .header {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      height: 54px;
      padding: 0 8px 0 4px;
      background: #ffffff;
      border-bottom: 1px solid rgba(25, 25, 25, 0.06);
    }
    .back-btn {
      display: flex;
      align-items: center;
      gap: 2px;
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 15px;
      color: #407ADD;
      font-weight: 500;
      cursor: pointer;
      padding: 8px 12px;
      border-radius: 10px;
      transition: background 150ms;
      -webkit-tap-highlight-color: transparent;
    }
    .back-btn:hover { background: rgba(64, 122, 221, 0.08); }
    .back-btn svg { flex-shrink: 0; }
    .header-title {
      flex: 1;
      text-align: center;
      font-size: 16px;
      font-weight: 700;
      margin-right: 60px;
    }

    .body {
      flex: 1;
      overflow-y: auto;
      padding: 20px 16px 32px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .profile-card {
      background: #ffffff;
      border-radius: 16px;
      padding: 20px 16px;
      display: flex;
      align-items: center;
      gap: 14px;
      border: 1px solid rgba(25, 25, 25, 0.08);
    }
    .avatar {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      object-fit: cover;
      background: rgba(64,122,221,0.12);
      flex-shrink: 0;
    }
    .avatar-placeholder {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: rgba(64,122,221,0.12);
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
    }
    .profile-name {
      font-size: 17px;
      font-weight: 700;
    }

    .section-label {
      font-size: 12px;
      font-weight: 600;
      color: rgba(25,25,25,0.4);
      padding: 0 4px;
      margin-bottom: -12px;
    }

    .device-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .device-card {
      background: #ffffff;
      border-radius: 14px;
      padding: 14px 16px;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      border: 1px solid rgba(25, 25, 25, 0.08);
    }
    .device-icon {
      width: 36px;
      height: 36px;
      background: rgba(64,122,221,0.08);
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .device-info {
      flex: 1;
      min-width: 0;
    }
    .device-name {
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 4px;
    }
    .device-meta {
      font-size: 12px;
      color: rgba(25,25,25,0.45);
      line-height: 1.6;
    }
    .revoke-btn {
      flex-shrink: 0;
      border: 1px solid rgba(229, 62, 62, 0.3);
      background: transparent;
      color: #E53E3E;
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      padding: 5px 10px;
      border-radius: 8px;
      transition: background 150ms;
      margin-top: 2px;
      -webkit-tap-highlight-color: transparent;
    }
    .revoke-btn:hover { background: rgba(229, 62, 62, 0.06); }
    .revoke-btn:disabled { opacity: 0.4; cursor: default; }

    .device-count {
      font-size: 12px;
      color: rgba(25,25,25,0.4);
      padding: 0 4px;
      margin-top: -8px;
    }

    .logout-card {
      background: #ffffff;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid rgba(25, 25, 25, 0.08);
    }
    .logout-btn {
      width: 100%;
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 15px;
      font-weight: 600;
      color: #E53E3E;
      cursor: pointer;
      padding: 16px;
      text-align: center;
      transition: background 150ms;
      -webkit-tap-highlight-color: transparent;
    }
    .logout-btn:hover { background: rgba(229, 62, 62, 0.04); }

    .loading {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      color: rgba(25,25,25,0.4);
      font-size: 14px;
    }
  `;

  @state() private _profile: UserProfile | null = null;
  @state() private _devices: DeviceInfo[] = [];
  @state() private _loading = true;
  @state() private _revoking = new Set<number>();

  override connectedCallback() {
    super.connectedCallback();
    this._load();
  }

  private async _load() {
    this._loading = true;
    const [profile, devices] = await Promise.all([getMe(), getDevices()]);
    this._profile = profile;
    this._devices = devices;
    this._loading = false;
  }

  private async _revoke(id: number) {
    this._revoking = new Set([...this._revoking, id]);
    await revokeDevice(id);
    this._revoking = new Set([...this._revoking].filter(x => x !== id));
    this._devices = this._devices.filter(d => d.id !== id);
  }

  private async _logout() {
    await logout();
    this.dispatchEvent(new CustomEvent('settings-logout', { bubbles: true, composed: true }));
  }

  private _back() {
    this.dispatchEvent(new CustomEvent('settings-back', { bubbles: true, composed: true }));
  }

  private _deviceEmoji(ua: string): string {
    if (/iPhone/.test(ua)) return '📱';
    if (/iPad/.test(ua)) return '📱';
    if (/Android/.test(ua)) return '📱';
    if (/Macintosh/.test(ua)) return '💻';
    if (/Windows/.test(ua)) return '🖥️';
    return '🌐';
  }

  override render() {
    return html`
      <div class="header">
        <button class="back-btn" type="button" @click=${this._back}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          뒤로
        </button>
        <div class="header-title">환경설정</div>
      </div>

      <div class="body">
        ${this._profile ? html`
          <div class="profile-card">
            ${this._profile.profileImage
              ? html`<img class="avatar" src=${this._profile.profileImage} alt="프로필" />`
              : html`<div class="avatar-placeholder">👤</div>`}
            <div class="profile-name">${this._profile.nickname}</div>
          </div>
        ` : ''}

        <div class="section-label">기기 관리</div>
        ${this._loading
          ? html`<div class="loading">불러오는 중...</div>`
          : html`
            <div class="device-count">현재 ${this._devices.length}개 기기 로그인 중 (최대 5개)</div>
            <div class="device-list">
              ${this._devices.map(d => {
                const devName = parseDeviceName(d.userAgent);
                const browser = parseBrowser(d.userAgent);
                const label = browser ? `${devName} · ${browser}` : devName;
                return html`
                  <div class="device-card">
                    <div class="device-icon">${this._deviceEmoji(d.userAgent)}</div>
                    <div class="device-info">
                      <div class="device-name">${label}</div>
                      <div class="device-meta">
                        로그인: ${formatDate(d.createdAt)}<br/>
                        마지막 사용: ${formatLastUsed(d.lastUsedAt)}
                      </div>
                    </div>
                    <button
                      class="revoke-btn"
                      type="button"
                      ?disabled=${this._revoking.has(d.id)}
                      @click=${() => this._revoke(d.id)}
                    >연결 해제</button>
                  </div>
                `;
              })}
            </div>
          `}

        <div class="section-label">계정</div>
        <div class="logout-card">
          <button class="logout-btn" type="button" @click=${this._logout}>로그아웃</button>
        </div>
      </div>
    `;
  }
}

customElements.define('settings-page', SettingsPage);
