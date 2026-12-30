import { LitElement, html, css } from 'lit';
import { property } from 'lit/decorators.js';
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
      cursor: default;
      border-top: 1px solid rgba(25, 25, 25, 0.06);
    }
    :host(.dragging) .item {
      opacity: 0.4;
    }
    /* 드래그 핸들 — 절대 위치로 레이아웃 흐름 밖에 배치 */
    .drag-handle {
      position: absolute;
      left: 2px;
      top: 50%;
      transform: translateY(-50%);
      width: 16px;
      height: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: rgba(25, 25, 25, 0.25);
      opacity: 0;
      transition: opacity 200ms;
      cursor: grab;
      user-select: none;
      -webkit-user-drag: element;
    }
    .item:hover .drag-handle {
      opacity: 1;
    }
    .drag-handle:active {
      cursor: grabbing;
    }
    .drag-handle svg {
      width: 10px;
      height: 10px;
      display: block;
      pointer-events: none;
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
    .title:focus {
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
    /* 삭제 버튼 */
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
      color: #DD88C1;
      background: rgba(221, 136, 193, 0.08);
    }
  `;

  @property({ type: Object }) todo!: Todo;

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

  private handleTitleChange(e: Event) {
    const input = e.target as HTMLInputElement;
    this.dispatchEvent(
      new CustomEvent<{ id: number; dto: UpdateTodoDto }>('todo-update', {
        detail: { id: this.todo.id, dto: { title: input.value } },
        bubbles: true,
        composed: true,
      }),
    );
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
      <div class="item ${this.todo.done ? 'done' : ''}">
        <span class="drag-handle" draggable="true" aria-hidden="true">
          <svg viewBox="0 0 10 10" fill="currentColor">
            <circle cx="3" cy="2.5" r="1"/><circle cx="7" cy="2.5" r="1"/>
            <circle cx="3" cy="5" r="1"/><circle cx="7" cy="5" r="1"/>
            <circle cx="3" cy="7.5" r="1"/><circle cx="7" cy="7.5" r="1"/>
          </svg>
        </span>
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
        <input
          class="title"
          name="title"
          type="text"
          .value=${this.todo.title}
          @change=${this.handleTitleChange}
        />
        <select .value=${this.todo.priority} @change=${this.handlePriorityChange}>
          <option value="HIGH">높음</option>
          <option value="MEDIUM">중간</option>
          <option value="LOW">낮음</option>
        </select>
        <button type="button" @click=${this.handleDelete}>삭제</button>
      </div>
    `;
  }
}

customElements.define('todo-item', TodoItem);
