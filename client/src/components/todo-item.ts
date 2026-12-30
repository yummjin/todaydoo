import { LitElement, html, css } from 'lit';
import { property, state, query } from 'lit/decorators.js';
import type { Todo, UpdateTodoDto, Priority } from '../types';
import { PRIORITY_LABEL } from './priority-sheet';

export class TodoItem extends LitElement {
  static styles = css`
    button:focus,
    button:focus-visible {
      outline: none;
    }
    :host {
      display: block;
    }
    /* 스와이프 삭제 — 행 뒤에 삭제 레이어를 깔고 행을 좌측으로 밀어요 */
    .swipe-wrap {
      position: relative;
      overflow: hidden;
      border-top: 1px solid rgba(25, 25, 25, 0.06);
    }
    .delete-action {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      padding-right: 20px;
      border: none;
      background: #DD88C1;
      font-family: inherit;
      font-size: 14px;
      font-weight: 600;
      color: #ffffff;
      cursor: pointer;
    }
    .item {
      display: flex;
      align-items: center;
      gap: 0;
      min-height: 40px;
      padding: 0 12px;
      position: relative;
      background: #ffffff;
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
      touch-action: pan-y;
      will-change: transform;
    }
    .item.settling {
      transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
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
    /* 우선순위 버튼 — 누르면 바텀시트 (호버/노출 규칙은 아래 button 공통) */
    button.priority-btn {
      display: flex;
      align-items: center;
      gap: 5px;
      height: 24px;
      margin-right: 2px;
    }
    .pdot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .pdot.HIGH   { background: #DD88C1; }
    .pdot.MEDIUM { background: #89BC62; }
    .pdot.LOW    { background: #407ADD; }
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
    /* 삭제 버튼 — PC(마우스 환경)에서만 수정 버튼 옆에 둬요. 모바일은 스와이프로 지워요 */
    .delete-btn {
      display: none;
    }
    .delete-btn:hover {
      color: #DD88C1;
      background: rgba(221, 136, 193, 0.1);
    }
    @media (hover: hover) and (pointer: fine) {
      .delete-btn {
        display: inline-block;
      }
    }
    /* 터치 기기는 hover가 없으므로 항상 노출 */
    @media (hover: none) {
      button {
        opacity: 1;
      }
    }
  `;

  @property({ type: Object }) todo!: Todo;

  @state() private _editing = false;
  @state() private _sheetOpen = false;
  @query('input.title') private _titleInput?: HTMLInputElement;

  /** 행의 가로 이동량(px, 0 이하). 음수일수록 왼쪽으로 밀린 상태 */
  @state() private _offset = 0;
  @state() private _settling = false;

  private _touch: { x: number; y: number; base: number; axis: 'x' | 'y' | null } | null = null;
  private static readonly OPEN_WIDTH = 80;   // 삭제 버튼이 드러나는 폭
  private static readonly AXIS_SLOP = 8;     // 방향 판정 전 허용 이동량

  private get _rowWidth() {
    return this.getBoundingClientRect().width || 320;
  }

  private _onTouchStart(e: TouchEvent) {
    if (this._editing) return;
    const t = e.touches[0];
    this._touch = { x: t.clientX, y: t.clientY, base: this._offset, axis: null };
    this._settling = false;
  }

  private _onTouchMove(e: TouchEvent) {
    const st = this._touch;
    if (!st) return;
    const t = e.touches[0];
    const dx = t.clientX - st.x;
    const dy = t.clientY - st.y;
    if (st.axis === null) {
      if (Math.abs(dx) < TodoItem.AXIS_SLOP && Math.abs(dy) < TodoItem.AXIS_SLOP) return;
      // 닫힌 상태에서 오른쪽으로 미는 건 날짜 이동 제스처라 행은 관여하지 않아요
      const horizontal = Math.abs(dx) > Math.abs(dy) && (dx < 0 || st.base < 0);
      st.axis = horizontal ? 'x' : 'y';
    }
    if (st.axis !== 'x') return;
    this._offset = Math.min(0, Math.max(-this._rowWidth, st.base + dx));
  }

  private _onTouchEnd(e: TouchEvent) {
    const st = this._touch;
    this._touch = null;
    if (!st || st.axis !== 'x') return;
    // 행이 처리한 가로 스와이프는 날짜 이동으로 전달되지 않게 막아요
    e.stopPropagation();
    this._settling = true;
    const width = this._rowWidth;
    if (this._offset < -width * 0.5) {
      this._offset = -width;
      this._swipeDelete();
    } else if (this._offset < -TodoItem.OPEN_WIDTH / 2) {
      this._offset = -TodoItem.OPEN_WIDTH;
    } else {
      this._offset = 0;
    }
  }

  private _closeSwipe() {
    this._touch = null;
    this._settling = true;
    this._offset = 0;
  }

  private async _swipeDelete() {
    this._settling = true;
    this._offset = -this._rowWidth;
    const { platform, BridgeClient } = await import('@woofer-kit/core');
    if (platform.isInApp()) {
      new BridgeClient().call('haptic', 'light').catch(() => {});
    }
    this.handleDelete();
    // 삭제가 실패해 행이 남아 있으면 제자리로 돌려놔요
    setTimeout(() => { if (this.isConnected) this._closeSwipe(); }, 600);
  }

  private _onItemClickCapture(e: Event) {
    // 삭제 버튼이 열린 상태에서 행을 누르면 닫기만 해요
    if (this._offset < 0) {
      e.stopPropagation();
      e.preventDefault();
      this._closeSwipe();
    }
  }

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

  private _onPriorityPick(e: CustomEvent<Priority>) {
    this._sheetOpen = false;
    if (e.detail === this.todo.priority) return;
    this.dispatchEvent(
      new CustomEvent<{ id: number; dto: UpdateTodoDto }>('todo-update', {
        detail: { id: this.todo.id, dto: { priority: e.detail } },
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
    const itemClass = [
      'item',
      this.todo.done ? 'done' : '',
      this._editing ? 'editing' : '',
      this._settling ? 'settling' : '',
    ].filter(Boolean).join(' ');
    return html`
      <div class="swipe-wrap">
      ${this._offset < 0 ? html`
        <button
          type="button"
          class="delete-action"
          aria-label="할 일 삭제"
          @click=${this._swipeDelete}
        >삭제</button>
      ` : ''}
      <div
        class=${itemClass}
        style=${this._offset ? `transform: translateX(${this._offset}px)` : ''}
        draggable=${this._editing || this._offset < 0 ? 'false' : 'true'}
        @touchstart=${this._onTouchStart}
        @touchmove=${this._onTouchMove}
        @touchend=${this._onTouchEnd}
        @touchcancel=${this._closeSwipe}
        @click=${{ handleEvent: (e: Event) => this._onItemClickCapture(e), capture: true }}
        @transitionend=${() => { this._settling = false; }}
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
        <button
          type="button"
          class="priority-btn"
          aria-haspopup="dialog"
          aria-label="우선순위 ${PRIORITY_LABEL[this.todo.priority]}, 변경"
          @click=${() => { this._sheetOpen = true; }}
        >
          <span class="pdot ${this.todo.priority}"></span>${PRIORITY_LABEL[this.todo.priority]}
        </button>
        <button
          type="button"
          @mousedown=${(e: MouseEvent) => { if (this._editing) e.preventDefault(); }}
          @click=${this._onEditButton}
        >${this._editing ? '저장' : '수정'}</button>
        ${this._editing ? '' : html`
          <button
            type="button"
            class="delete-btn"
            aria-label="할 일 삭제"
            @click=${this.handleDelete}
          >삭제</button>
        `}
      </div>
      </div>
      <priority-sheet
        .open=${this._sheetOpen}
        .value=${this.todo.priority}
        @priority-pick=${this._onPriorityPick}
        @sheet-close=${() => { this._sheetOpen = false; }}
      ></priority-sheet>
    `;
  }
}

customElements.define('todo-item', TodoItem);
