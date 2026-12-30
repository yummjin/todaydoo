import { LitElement, html, css } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { CreateTodoDto, Priority } from '../types';

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'HIGH', label: '높음' },
  { value: 'MEDIUM', label: '중간' },
  { value: 'LOW', label: '낮음' },
];
const PRIORITY_LABEL: Record<Priority, string> = { HIGH: '높음', MEDIUM: '중간', LOW: '낮음' };

export class TodoForm extends LitElement {
  static styles = css`
    :host {
      display: block;
    }
    form {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 52px;
      padding: 0 16px;
    }
    input[name="title"] {
      flex: 1;
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 14px;
      color: #222222;
      outline: none;
      padding: 3px 0 0;
    }
    input[name="title"]::placeholder {
      color: rgba(25, 25, 25, 0.4);
    }
    /* 우선순위 트리거 — 누르면 바텀시트 */
    .priority-trigger {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 6px;
      height: 28px;
      padding: 0 10px;
      border: 1px solid rgba(25, 25, 25, 0.1);
      border-radius: 9999px;
      background: transparent;
      font-family: inherit;
      font-size: 13px;
      color: rgba(25, 25, 25, 0.4);
      cursor: pointer;
      transition: background 200ms, color 200ms;
      -webkit-tap-highlight-color: transparent;
    }
    .priority-trigger:hover {
      color: #222222;
      background: rgba(25, 25, 25, 0.04);
    }
    .pdot {
      width: 8px;
      height: 8px;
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
    .sheet-option .pdot {
      width: 10px;
      height: 10px;
    }
    .sheet-option .label {
      flex: 1;
    }
    .sheet-option .check {
      width: 16px;
      height: 16px;
      color: #407ADD;
    }
    @keyframes fade-in {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes sheet-up {
      from { transform: translateY(100%); }
      to   { transform: translateY(0); }
    }
    button[type="submit"] {
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 13px;
      color: #407ADD;
      font-weight: 600;
      cursor: pointer;
      padding: 0 4px;
      height: 24px;
      line-height: 24px;
      border-radius: 6px;
      transition: opacity 200ms;
      align-self: center;
    }
    button[type="submit"]:disabled {
      cursor: not-allowed;
      opacity: 0.3;
    }
    button[type="submit"]:not(:disabled):hover {
      background: rgba(64, 122, 221, 0.08);
    }
  `;

  @property({ type: String }) date = '';
  @property({ type: String }) placeholder = '할일을 입력하세요';

  @state() private inputTitle = '';
  @state() private priority: Priority = 'MEDIUM';
  @state() private _sheetOpen = false;

  private _onKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') this._closeSheet();
  };

  private handleTitleInput(e: Event) {
    this.inputTitle = (e.target as HTMLInputElement).value;
  }

  private _openSheet() {
    this._sheetOpen = true;
    document.addEventListener('keydown', this._onKeydown);
  }

  private _closeSheet() {
    this._sheetOpen = false;
    document.removeEventListener('keydown', this._onKeydown);
  }

  private _pickPriority(p: Priority) {
    this.priority = p;
    this._closeSheet();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('keydown', this._onKeydown);
  }

  private _renderSheet() {
    if (!this._sheetOpen) return '';
    return html`
      <div class="sheet-backdrop" @click=${this._closeSheet}></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="우선순위 선택">
        <div class="sheet-grabber"></div>
        <p class="sheet-title">우선순위</p>
        ${PRIORITIES.map(({ value, label }) => html`
          <button
            type="button"
            class="sheet-option ${this.priority === value ? 'selected' : ''}"
            @click=${() => this._pickPriority(value)}
          >
            <span class="pdot ${value}"></span>
            <span class="label">${label}</span>
            ${this.priority === value ? html`
              <svg class="check" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 8.5 6.5 12 13 4.5"/>
              </svg>
            ` : ''}
          </button>
        `)}
      </div>
    `;
  }

  private handleSubmit(e: Event) {
    e.preventDefault();
    if (!this.inputTitle.trim()) {
      return;
    }
    const dto: CreateTodoDto = {
      title: this.inputTitle,
      date: this.date,
      priority: this.priority,
    };
    this.dispatchEvent(
      new CustomEvent<CreateTodoDto>('todo-add', {
        detail: dto,
        bubbles: true,
        composed: true,
      }),
    );
    this.inputTitle = '';
    this.priority = 'MEDIUM';
  }

  render() {
    return html`
      <form @submit=${this.handleSubmit}>
        <input
          name="title"
          type="text"
          placeholder=${this.placeholder}
          .value=${this.inputTitle}
          @input=${this.handleTitleInput}
        />
        <button
          type="button"
          class="priority-trigger"
          aria-haspopup="dialog"
          @click=${this._openSheet}
        >
          <span class="pdot ${this.priority}"></span>
          ${PRIORITY_LABEL[this.priority]}
        </button>
        <button type="submit" ?disabled=${!this.inputTitle.trim()}>추가</button>
      </form>
      ${this._renderSheet()}
    `;
  }
}

customElements.define('todo-form', TodoForm);
