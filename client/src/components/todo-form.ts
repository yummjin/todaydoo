import { LitElement, html, css } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { CreateTodoDto, Priority } from '../types';

export class TodoForm extends LitElement {
  static styles = css`
    :host {
      display: block;
      padding-bottom: 16px;
    }
    form {
      display: flex;
      align-items: center;
      gap: 8px;
      height: 39px;
      background: rgba(25, 25, 25, 0.03);
      border-radius: 10px;
      padding: 0 12px;
    }
    input[name="title"] {
      flex: 1;
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 14px;
      color: #191919;
      outline: none;
      padding: 3px 0 0;
    }
    input[name="title"]::placeholder {
      color: rgba(25, 25, 25, 0.4);
    }
    select {
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 13px;
      color: rgba(25, 25, 25, 0.4);
      cursor: pointer;
      outline: none;
      padding: 0;
      height: 24px;
      line-height: 24px;
      align-self: center;
    }
    select:hover {
      color: #191919;
    }
    button[type="submit"] {
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 13px;
      color: #4772fa;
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
      background: rgba(71, 114, 250, 0.08);
    }
  `;

  @property({ type: String }) date = '';

  @state() private inputTitle = '';
  @state() private priority: Priority = 'MEDIUM';

  private handleTitleInput(e: Event) {
    this.inputTitle = (e.target as HTMLInputElement).value;
  }

  private handlePriorityChange(e: Event) {
    this.priority = (e.target as HTMLSelectElement).value as Priority;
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
          placeholder="할일을 입력하세요"
          .value=${this.inputTitle}
          @input=${this.handleTitleInput}
        />
        <select .value=${this.priority} @change=${this.handlePriorityChange}>
          <option value="HIGH">높음</option>
          <option value="MEDIUM">중간</option>
          <option value="LOW">낮음</option>
        </select>
        <button type="submit" ?disabled=${!this.inputTitle.trim()}>추가</button>
      </form>
    `;
  }
}

customElements.define('todo-form', TodoForm);
