import { LitElement, html, css } from 'lit';
import { property } from 'lit/decorators.js';
import type { Priority } from '../types';

export const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'HIGH', label: '높음' },
  { value: 'MEDIUM', label: '중간' },
  { value: 'LOW', label: '낮음' },
];
export const PRIORITY_LABEL: Record<Priority, string> = { HIGH: '높음', MEDIUM: '중간', LOW: '낮음' };

/**
 * 우선순위 선택 바텀시트 (PC에서는 가운데 다이얼로그).
 * - `open`이 true일 때만 렌더링해요.
 * - 고르면 `priority-pick`(detail: Priority), 닫으면 `sheet-close` 이벤트를 보내요.
 *   두 이벤트 모두 버블링하지 않아서 시트를 띄운 컴포넌트만 받아요.
 */
export class PrioritySheet extends LitElement {
  static styles = css`
    button:focus,
    button:focus-visible {
      outline: none;
    }
    :host {
      display: contents;
    }
    .pdot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .pdot.HIGH   { background: #DD88C1; }
    .pdot.MEDIUM { background: #89BC62; }
    .pdot.LOW    { background: #407ADD; }

    /* ── bottom sheet ── */
    .sheet-backdrop {
      position: fixed;
      inset: 0;
      z-index: 200;
      background: rgba(34, 34, 34, 0.4);
      animation: fade-in 200ms ease;
    }
    .sheet {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 201;
      max-width: 560px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 20px 20px 0 0;
      padding: 8px 16px calc(16px + env(safe-area-inset-bottom, 0px));
      box-sizing: border-box;
      animation: sheet-up 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    .sheet-grabber {
      width: 36px;
      height: 4px;
      margin: 0 auto 12px;
      border-radius: 9999px;
      background: rgba(25, 25, 25, 0.1);
    }
    .sheet-title {
      margin: 0 0 8px 4px;
      font-size: 15px;
      font-weight: 600;
      color: #222222;
    }
    .sheet-option {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      height: 52px;
      padding: 0 12px;
      border: none;
      border-radius: 12px;
      background: transparent;
      font-family: inherit;
      font-size: 15px;
      color: #222222;
      text-align: left;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .sheet-option:hover {
      background: rgba(25, 25, 25, 0.04);
    }
    .sheet-option.selected {
      font-weight: 600;
      background: rgba(25, 25, 25, 0.04);
    }
    .sheet-option .label {
      flex: 1;
    }
    .sheet-option .check {
      width: 16px;
      height: 16px;
      color: #407ADD;
    }
    /* PC에서는 화면 가운데 다이얼로그로 표시 */
    @media (min-width: 960px) {
      .sheet {
        top: 50%;
        bottom: auto;
        left: 50%;
        right: auto;
        width: 360px;
        margin: 0;
        padding: 16px;
        border-radius: 16px;
        transform: translate(-50%, -50%);
        animation: dialog-in 180ms ease;
      }
      .sheet-grabber {
        display: none;
      }
    }
    @keyframes dialog-in {
      from { opacity: 0; transform: translate(-50%, -48%); }
      to   { opacity: 1; transform: translate(-50%, -50%); }
    }
    @keyframes fade-in {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes sheet-up {
      from { transform: translateY(100%); }
      to   { transform: translateY(0); }
    }
  `;

  @property({ type: Boolean }) open = false;
  @property({ type: String }) value: Priority = 'MEDIUM';

  private _onKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') this._close();
  };

  updated(changed: Map<string, unknown>) {
    if (!changed.has('open')) return;
    if (this.open) document.addEventListener('keydown', this._onKeydown);
    else document.removeEventListener('keydown', this._onKeydown);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('keydown', this._onKeydown);
  }

  private _close() {
    this.dispatchEvent(new CustomEvent('sheet-close'));
  }

  private _pick(p: Priority) {
    this.dispatchEvent(new CustomEvent<Priority>('priority-pick', { detail: p }));
  }

  render() {
    if (!this.open) return html``;
    return html`
      <div class="sheet-backdrop" @click=${this._close}></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="우선순위 선택">
        <div class="sheet-grabber"></div>
        <p class="sheet-title">우선순위</p>
        ${PRIORITIES.map(({ value, label }) => html`
          <button
            type="button"
            class="sheet-option ${this.value === value ? 'selected' : ''}"
            @click=${() => this._pick(value)}
          >
            <span class="pdot ${value}"></span>
            <span class="label">${label}</span>
            ${this.value === value ? html`
              <svg class="check" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 8.5 6.5 12 13 4.5"/>
              </svg>
            ` : ''}
          </button>
        `)}
      </div>
    `;
  }
}

customElements.define('priority-sheet', PrioritySheet);
