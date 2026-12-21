import { LitElement, html, css } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { Todo, CreateTodoDto, UpdateTodoDto } from '../types';
import { fetchTodos, createTodo, updateTodo, deleteTodo } from '../api';
import './todo-form';
import './todo-item';

export class TodoApp extends LitElement {
  static styles = css`
    :host {
      display: block;
      max-width: 834px;
      margin: 0 auto;
      padding: 0 20px;
      font-family: "Color Emoji", system-ui, -apple-system, "Segoe UI", Roboto,
        Helvetica, "Malgun Gothic", Arial, sans-serif;
      color: #191919;
      background: #fff;
      min-height: 100dvh;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 12px;
      height: 54px;
    }
    h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 600;
      line-height: 1;
      flex: 1;
    }
    input[type="date"] {
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 14px;
      color: rgba(25, 25, 25, 0.4);
      cursor: pointer;
      outline: none;
    }
    input[type="date"]:hover {
      color: #191919;
    }
    .list {
      padding-top: 8px;
    }
    [data-empty] {
      padding: 32px 0;
      text-align: center;
      font-size: 14px;
      color: rgba(25, 25, 25, 0.4);
    }
    [data-error] {
      padding: 8px 12px;
      margin-bottom: 8px;
      font-size: 14px;
      color: #e13e39;
      background: rgba(225, 62, 57, 0.06);
      border-radius: 10px;
    }
  `;

  @property({ type: String }) date = new Date().toISOString().slice(0, 10);

  @state() private todos: Todo[] = [];
  @state() private error: string | null = null;

  // 진행 중인 fetch를 추적해 updateComplete가 fetch 완료 후까지 기다리게 합니다
  private _pendingLoad: Promise<void> = Promise.resolve();

  override get updateComplete(): Promise<boolean> {
    return super.updateComplete.then((result) =>
      this._pendingLoad.then(() => super.updateComplete).then(() => result),
    );
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('date')) {
      this._pendingLoad = this.loadTodos();
    }
  }

  private async loadTodos() {
    try {
      this.todos = await fetchTodos(this.date);
      this.error = null;
    } catch (e) {
      this.error = e instanceof Error ? e.message : '오류가 발생했습니다';
      // 기존 todos는 유지합니다
    }
  }

  private async handleTodoAdd(e: CustomEvent<CreateTodoDto>) {
    try {
      const created = await createTodo(e.detail);
      this.todos = [...this.todos, created];
      this.error = null;
    } catch (err) {
      this.error = err instanceof Error ? err.message : '추가 실패';
    }
  }

  private async handleTodoToggle(e: CustomEvent<{ id: number; dto: UpdateTodoDto }>) {
    try {
      const updated = await updateTodo(e.detail.id, e.detail.dto);
      this.todos = this.todos.map((t) => (t.id === updated.id ? updated : t));
      this.error = null;
    } catch (err) {
      this.error = err instanceof Error ? err.message : '수정 실패';
    }
  }

  private async handleTodoUpdate(e: CustomEvent<{ id: number; dto: UpdateTodoDto }>) {
    try {
      const updated = await updateTodo(e.detail.id, e.detail.dto);
      this.todos = this.todos.map((t) => (t.id === updated.id ? updated : t));
      this.error = null;
    } catch (err) {
      this.error = err instanceof Error ? err.message : '수정 실패';
    }
  }

  private async handleTodoDelete(e: CustomEvent<{ id: number }>) {
    try {
      await deleteTodo(e.detail.id);
      this.todos = this.todos.filter((t) => t.id !== e.detail.id);
      this.error = null;
    } catch (err) {
      this.error = err instanceof Error ? err.message : '삭제 실패';
    }
  }

  private renderList() {
    if (this.error !== null) {
      return html`
        <p data-error>${this.error}</p>
        ${this.todos.map((todo) => html`<todo-item .todo=${todo}></todo-item>`)}
      `;
    }
    if (this.todos.length === 0) {
      return html`<p data-empty>할일이 없습니다</p>`;
    }
    return html`
      ${this.todos.map(
        (todo) => html`<todo-item .todo=${todo}></todo-item>`,
      )}
    `;
  }

  render() {
    return html`
      <div class="header">
        <h1>Todo</h1>
        <input
          type="date"
          .value=${this.date}
          @change=${(e: Event) => {
            this.date = (e.target as HTMLInputElement).value;
          }}
        />
      </div>
      <todo-form
        .date=${this.date}
        @todo-add=${this.handleTodoAdd}
      ></todo-form>
      <div
        class="list"
        @todo-toggle=${this.handleTodoToggle}
        @todo-update=${this.handleTodoUpdate}
        @todo-delete=${this.handleTodoDelete}
      >
        ${this.renderList()}
      </div>
    `;
  }
}

customElements.define('todo-app', TodoApp);
