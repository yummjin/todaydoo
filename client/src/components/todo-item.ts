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
      height: 40px;
      border-radius: 10px;
      padding: 0 8px;
      transition: background 200ms;
      position: relative;
    }
    .item:hover {
      background: rgba(25, 25, 25, 0.06);
    }
    .item + .item {
      border-top: 1px solid rgba(25, 25, 25, 0.05);
    }
    /* 커스텀 체크박스 17×17 */
    .checkbox-wrap {
      flex-shrink: 0;
      width: 17px;
      height: 17px;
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
      width: 17px;
      height: 17px;
      border-radius: 4px;
      border: 1.5px solid rgba(25, 25, 25, 0.4);
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: border-color 200ms, background 200ms;
    }
    .checkbox-wrap input:checked ~ .checkbox-box {
      background: rgba(25, 25, 25, 0.12);
      border-color: rgba(25, 25, 25, 0.12);
    }
    .priority-HIGH .checkbox-box  { border-color: #e13e39; }
    .priority-MEDIUM .checkbox-box { border-color: #f5a623; }
    .priority-LOW .checkbox-box    { border-color: #4772fa; }
    .priority-HIGH input:checked ~ .checkbox-box  { background: #e13e39; border-color: #e13e39; }
    .priority-MEDIUM input:checked ~ .checkbox-box { background: #f5a623; border-color: #f5a623; }
    .priority-LOW input:checked ~ .checkbox-box    { background: #4772fa; border-color: #4772fa; }
    .check-mark {
      display: none;
      width: 9px;
      height: 6px;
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
      line-height: 40px;
      color: #191919;
      padding: 0 4px;
      outline: none;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .title:focus {
      outline: 1px solid rgba(71, 114, 250, 0.4);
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
      color: #e13e39;
      background: rgba(225, 62, 57, 0.08);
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
