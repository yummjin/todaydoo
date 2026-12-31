import { LitElement, html, css } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { CreateTodoDto, Priority } from '../types';

import { PRIORITY_LABEL } from './priority-sheet';

export class TodoForm extends LitElement {
  static styles = css`
    button:focus,
    button:focus-visible {
      outline: none;
    }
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
      white-space: nowrap;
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

  private handleTitleInput(e: Event) {
    this.inputTitle = (e.target as HTMLInputElement).value;
  }

  private _openSheet() {
    this._sheetOpen = true;
  }

  private _closeSheet() {
    this._sheetOpen = false;
  }

  private _pickPriority(e: CustomEvent<Priority>) {
    this.priority = e.detail;
    this._sheetOpen = false;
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
      <priority-sheet
        .open=${this._sheetOpen}
        .value=${this.priority}
        @priority-pick=${this._pickPriority}
        @sheet-close=${this._closeSheet}
      ></priority-sheet>
    `;
  }
}

customElements.define('todo-form', TodoForm);
