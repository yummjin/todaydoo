import { LitElement, html, css } from 'lit';
import { property, state, query } from 'lit/decorators.js';
import type { Todo, UpdateTodoDto, Priority } from '../types';
import { PRIORITIES } from './priority-sheet';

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
    /* 제목 */
    .title {
      display: block;
      min-width: 0;
      flex: 1;
      font-family: inherit;
      font-size: 14px;
      font-weight: 400;
      line-height: 1.4;
      color: #222222;
      padding: 9px 4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    /* 완료 취소선 */
    :host([done]) .title,
    .done .title {
      text-decoration: line-through;
      color: rgba(25, 25, 25, 0.4);
    }
    /* 수정/삭제 버튼 */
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
    .item:hover button {
      opacity: 1;
    }
    button:hover {
      color: #407ADD;
      background: rgba(64, 122, 221, 0.08);
    }
    /* 삭제 버튼 — PC(마우스 환경)에서만 표시. 모바일은 스와이프로 지워요 */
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

    /* ── 편집 시트 ── */
    .edit-backdrop {
      position: fixed;
      inset: 0;
      z-index: 200;
      background: rgba(34, 34, 34, 0.4);
      animation: fade-in 200ms ease;
    }
    .edit-sheet {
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
      margin: 0 auto 16px;
      border-radius: 9999px;
      background: rgba(25, 25, 25, 0.1);
    }
    .sheet-input {
      width: 100%;
      box-sizing: border-box;
      border: 1.5px solid rgba(25, 25, 25, 0.12);
      border-radius: 12px;
      padding: 12px 14px;
      font-family: inherit;
      font-size: 15px;
      color: #222222;
      outline: none;
      margin-bottom: 16px;
      transition: border-color 150ms;
    }
    .sheet-input:focus {
      border-color: #407ADD;
    }
    .sheet-section-title {
      margin: 0 0 4px 4px;
      font-size: 13px;
      font-weight: 600;
      color: rgba(25, 25, 25, 0.5);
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
    .sheet-option {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      height: 48px;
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
      opacity: 1;
      transition: background 150ms;
    }
    .sheet-option:hover {
      background: rgba(25, 25, 25, 0.04);
    }
    .sheet-option.selected {
      font-weight: 600;
      background: rgba(25, 25, 25, 0.04);
    }
    .sheet-option .label { flex: 1; }
    .sheet-option .check {
      width: 16px;
      height: 16px;
      color: #407ADD;
    }
    .sheet-actions {
      display: flex;
      gap: 8px;
      margin-top: 12px;
    }
    .sheet-actions button {
      flex: 1;
      height: 48px;
      border-radius: 12px;
      font-size: 15px;
      font-weight: 600;
      opacity: 1;
      border: none;
      cursor: pointer;
      transition: opacity 150ms;
    }
    .sheet-actions button:hover { opacity: 0.85; }
    .btn-cancel {
      background: rgba(25, 25, 25, 0.06);
      color: #222222;
    }
    .btn-save {
      background: #222222;
      color: #ffffff;
    }
    /* PC에서는 가운데 다이얼로그 */
    @media (min-width: 960px) {
      .edit-sheet {
        top: 50%;
        bottom: auto;
        left: 50%;
        right: auto;
        width: 400px;
        margin: 0;
        padding: 20px;
        border-radius: 16px;
        transform: translate(-50%, -50%);
        animation: dialog-in 180ms ease;
      }
      .sheet-grabber { display: none; }
    }
    @keyframes fade-in {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes sheet-up {
      from { transform: translateY(100%); }
      to   { transform: translateY(0); }
    }
    @keyframes dialog-in {
      from { opacity: 0; transform: translate(-50%, -48%); }
      to   { opacity: 1; transform: translate(-50%, -50%); }
    }
  `;

  @property({ type: Object }) todo!: Todo;

  @state() private _editOpen = false;
  @state() private _draftTitle = '';
  @state() private _draftPriority: Priority = 'MEDIUM';
  @state() private _settling = false;

  @query('.sheet-input') private _sheetInput?: HTMLInputElement;

  /** 행의 가로 이동량(px, 0 이하). 음수일수록 왼쪽으로 밀린 상태 */
  @state() private _offset = 0;

  private _touch: { x: number; y: number; base: number; axis: 'x' | 'y' | null } | null = null;
  private static readonly OPEN_WIDTH = 80;
  private static readonly AXIS_SLOP = 8;

  private get _rowWidth() {
    return this.getBoundingClientRect().width || 320;
  }

  private _onTouchStart(e: TouchEvent) {
    if (this._editOpen) return;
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
    setTimeout(() => { if (this.isConnected) this._closeSwipe(); }, 600);
  }

  private _onItemClickCapture(e: Event) {
    if (this._offset < 0) {
      e.stopPropagation();
      e.preventDefault();
      this._closeSwipe();
    }
  }

  private async handleToggle() {
    const { platform, BridgeClient } = await import('@woofer-kit/core');
    if (platform.isInApp()) {
      new BridgeClient().call('haptic', 'light').catch(() => {});
    }
    this.dispatchEvent(
      new CustomEvent<{ id: number; dto: UpdateTodoDto }>('todo-toggle', {
        detail: { id: this.todo.id, dto: { done: !this.todo.done } },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private _openEdit() {
    this._draftTitle = this.todo.title;
    this._draftPriority = this.todo.priority;
    this._editOpen = true;
  }

  override updated(changed: Map<string, unknown>) {
    if (changed.has('_editOpen') && this._editOpen) {
      requestAnimationFrame(() => {
        const input = this._sheetInput;
        if (!input) return;
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      });
    }
  }

  private _closeEdit() {
    this._editOpen = false;
  }

  private _commitEdit() {
    const title = this._draftTitle.trim();
    this._editOpen = false;
    if (title === '') {
      this.handleDelete();
      return;
    }
    const titleChanged = title !== this.todo.title;
    const priorityChanged = this._draftPriority !== this.todo.priority;
    if (!titleChanged && !priorityChanged) return;
    const dto: UpdateTodoDto = {};
    if (titleChanged) dto.title = title;
    if (priorityChanged) dto.priority = this._draftPriority;
    this.dispatchEvent(
      new CustomEvent<{ id: number; dto: UpdateTodoDto }>('todo-update', {
        detail: { id: this.todo.id, dto },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private _onSheetKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') this._closeEdit();
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      this._commitEdit();
    }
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

  private _renderEditSheet() {
    return html`
      <div class="edit-backdrop" @click=${this._closeEdit}></div>
      <div class="edit-sheet" role="dialog" aria-modal="true" aria-label="할 일 수정" @keydown=${this._onSheetKeydown}>
        <div class="sheet-grabber"></div>
        <input
          class="sheet-input"
          type="text"
          .value=${this._draftTitle}
          @input=${(e: Event) => { this._draftTitle = (e.target as HTMLInputElement).value; }}
        />
        <p class="sheet-section-title">우선순위</p>
        ${PRIORITIES.map(({ value, label }) => html`
          <button
            type="button"
            class="sheet-option ${this._draftPriority === value ? 'selected' : ''}"
            @click=${() => { this._draftPriority = value; }}
          >
            <span class="pdot ${value}"></span>
            <span class="label">${label}</span>
            ${this._draftPriority === value ? html`
              <svg class="check" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 8.5 6.5 12 13 4.5"/>
              </svg>
            ` : ''}
          </button>
        `)}
        <div class="sheet-actions">
          <button type="button" class="btn-cancel" @click=${this._closeEdit}>취소</button>
          <button type="button" class="btn-save" @click=${this._commitEdit}>저장</button>
        </div>
      </div>
    `;
  }

  render() {
    const itemClass = [
      'item',
      this.todo.done ? 'done' : '',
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
          draggable=${this._offset < 0 ? 'false' : 'true'}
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
          <span class="title">${this.todo.title}</span>
          <button type="button" @click=${this._openEdit}>수정</button>
          <button type="button" class="delete-btn" aria-label="할 일 삭제" @click=${this.handleDelete}>삭제</button>
        </div>
      </div>
      ${this._editOpen ? this._renderEditSheet() : ''}
    `;
  }
}

customElements.define('todo-item', TodoItem);
