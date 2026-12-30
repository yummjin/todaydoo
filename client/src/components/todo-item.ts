import { LitElement, html, css } from 'lit';
import { property, state, query } from 'lit/decorators.js';
import type { Todo, UpdateTodoDto, Priority } from '../types';

export class TodoItem extends LitElement {
  static styles = css`
    :host {
      display: block;
    }
    .item {
      display: flex;
      align-items: center;
      gap: 0;
      min-height: 40px;
      padding: 0 12px;
      position: relative;
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
      border-top: 1px solid rgba(25, 25, 25, 0.06);
    }
    .item:active {
      cursor: grabbing;
    }
    .item.editing {
      cursor: default;
    }
    :host(.dragging) .item {
      opacity: 0.4;
    }
    /* 커스텀 체크박스 18×18 */
    .checkbox-wrap {
      flex-shrink: 0;
      width: 18px;
      height: 18px;
      margin-right: 10px;
      position: relative;
    }
    .checkbox-wrap input[type="checkbox"] {
      position: absolute;
      opacity: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      cursor: pointer;
      z-index: 1;
    }
    .checkbox-box {
      width: 18px;
      height: 18px;
      border-radius: 5px;
      border: 1.5px solid rgba(25, 25, 25, 0.4);
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: border-color 200ms, background 200ms;
    }
    .checkbox-wrap input:checked ~ .checkbox-box {
      background: #89BC62;
      border-color: #89BC62;
    }
    .priority-HIGH .checkbox-box   { border-color: #DD88C1; }
    .priority-MEDIUM .checkbox-box { border-color: #89BC62; }
    .priority-LOW .checkbox-box    { border-color: #407ADD; }
    .priority-HIGH input:checked ~ .checkbox-box   { background: #DD88C1; border-color: #DD88C1; }
    .priority-MEDIUM input:checked ~ .checkbox-box { background: #89BC62; border-color: #89BC62; }
    .priority-LOW input:checked ~ .checkbox-box    { background: #407ADD; border-color: #407ADD; }
    .check-mark {
      display: none;
      width: 8px;
      height: 5px;
      border-left: 1.5px solid #fff;
      border-bottom: 1.5px solid #fff;
      transform: rotate(-45deg) translateY(-1px);
    }
    .checkbox-wrap input:checked ~ .checkbox-box .check-mark {
      display: block;
    }
    /* 제목 — 기본은 읽기 전용 텍스트, 수정 모드에서만 input */
    .title {
      display: block;
      min-width: 0;
      flex: 1;
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 14px;
      font-weight: 400;
      line-height: 1.4;
      color: #222222;
      padding: 9px 4px;
      outline: none;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    input.title {
      user-select: text;
      -webkit-user-select: text;
      cursor: text;
      text-overflow: clip;
      outline: 1px solid rgba(64, 122, 221, 0.4);
      border-radius: 4px;
    }
    /* 완료 취소선 */
    :host([done]) .title,
    .done .title {
      text-decoration: line-through;
      color: rgba(25, 25, 25, 0.4);
    }
    /* 우선순위 셀렉트 */
    select {
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 13px;
      color: rgba(25, 25, 25, 0.4);
      cursor: pointer;
      outline: none;
      padding: 0 2px;
      opacity: 0;
      transition: opacity 200ms;
    }
    .item:hover select {
      opacity: 1;
    }
    /* 수정 버튼 */
    button {
      flex-shrink: 0;
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 13px;
      color: rgba(25, 25, 25, 0.4);
      cursor: pointer;
      padding: 0 4px;
      border-radius: 6px;
      opacity: 0;
      transition: opacity 200ms, background 200ms;
    }
    .item:hover button,
    .item.editing button {
      opacity: 1;
    }
    button:hover {
      color: #407ADD;
      background: rgba(64, 122, 221, 0.08);
    }
    .item.editing button {
      color: #407ADD;
      font-weight: 600;
    }
    /* 터치 기기는 hover가 없으므로 항상 노출 */
    @media (hover: none) {
      button, select {
        opacity: 1;
      }
    }
  `;

  @property({ type: Object }) todo!: Todo;

  @state() private _editing = false;
  @query('input.title') private _titleInput?: HTMLInputElement;

  private async handleToggle() {
    const { platform, BridgeClient } = await import('@woofer-kit/core');
    if (platform.isInApp()) {
      const bridge = new BridgeClient();
      bridge.call('haptic', 'light').catch(() => {});
    }
    this.dispatchEvent(
      new CustomEvent<{ id: number; dto: UpdateTodoDto }>('todo-toggle', {
        detail: { id: this.todo.id, dto: { done: !this.todo.done } },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private async _startEdit() {
    this._editing = true;
    await this.updateComplete;
    const input = this._titleInput;
    if (!input) return;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }

  /** 저장: 내용이 같으면 무시, 비우면 삭제, 그 외에는 제목을 수정해요 */
  private _commitEdit() {
    if (!this._editing) return;
    const value = this._titleInput?.value.trim() ?? '';
    this._editing = false;
    if (value === this.todo.title) return;
    if (value === '') {
      this.handleDelete();
      return;
    }
    this.dispatchEvent(
      new CustomEvent<{ id: number; dto: UpdateTodoDto }>('todo-update', {
        detail: { id: this.todo.id, dto: { title: value } },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private _cancelEdit() {
    this._editing = false;
  }

  private _onTitleKeydown(e: KeyboardEvent) {
    if (e.isComposing) return; // 한글 조합 중 Enter 무시
    if (e.key === 'Enter') {
      e.preventDefault();
      this._commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this._cancelEdit();
    }
  }

  private _onEditButton() {
    if (this._editing) this._commitEdit();
    else this._startEdit();
  }

  private handlePriorityChange(e: Event) {
    const select = e.target as HTMLSelectElement;
    this.dispatchEvent(
      new CustomEvent<{ id: number; dto: UpdateTodoDto }>('todo-update', {
        detail: { id: this.todo.id, dto: { priority: select.value as Priority } },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handleDelete() {
    this.dispatchEvent(
      new CustomEvent<{ id: number }>('todo-delete', {
        detail: { id: this.todo.id },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    return html`
      <div
        class="item ${this.todo.done ? 'done' : ''} ${this._editing ? 'editing' : ''}"
        draggable=${this._editing ? 'false' : 'true'}
      >
        <label class="checkbox-wrap priority-${this.todo.priority}">
          <input
            type="checkbox"
            .checked=${this.todo.done}
            @change=${this.handleToggle}
          />
          <span class="checkbox-box">
            <span class="check-mark"></span>
          </span>
        </label>
        ${this._editing
          ? html`<input
              class="title"
              name="title"
              type="text"
              .value=${this.todo.title}
              @keydown=${this._onTitleKeydown}
              @blur=${this._commitEdit}
            />`
          : html`<span class="title">${this.todo.title}</span>`}
        <select .value=${this.todo.priority} @change=${this.handlePriorityChange}>
          <option value="HIGH">높음</option>
          <option value="MEDIUM">중간</option>
          <option value="LOW">낮음</option>
        </select>
        <button
          type="button"
          @mousedown=${(e: MouseEvent) => { if (this._editing) e.preventDefault(); }}
          @click=${this._onEditButton}
        >${this._editing ? '저장' : '수정'}</button>
      </div>
    `;
  }
}

customElements.define('todo-item', TodoItem);
