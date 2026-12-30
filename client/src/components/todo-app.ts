import { LitElement, html, css } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { Todo, CreateTodoDto, UpdateTodoDto } from '../types';
import { fetchTodos, fetchSomedayTodos, fetchTodosByMonth, createTodo, updateTodo, deleteTodo, reorderTodos } from '../api';
import './todo-form';
import './todo-item';
import './week-strip';
import './month-view';

type NavView = 'today' | 'month';

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export class TodoApp extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100dvh;
      font-family:
        "Color Emoji", system-ui, -apple-system,
        "Segoe UI", Roboto, Helvetica, "Malgun Gothic", Arial, sans-serif;
      color: #222222;
      background: #ffffff;
      overflow: hidden;
    }

    /* ── header ── */
    .app-header {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      padding: 0 20px;
      height: 54px;
    }
    h1 {
      margin: 0;
      font-family: "Lilita One", system-ui, sans-serif;
      font-size: 22px;
      font-weight: 400;
      letter-spacing: -0.25px;
      line-height: 1;
      flex: 1;
    }
    .view-toggle {
      border: none;
      background: transparent;
      cursor: pointer;
      padding: 6px 10px;
      border-radius: 8px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 600;
      color: #407ADD;
      transition: background 200ms;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .view-toggle:hover {
      background: rgba(64, 122, 221, 0.08);
    }
    .view-toggle svg {
      width: 15px;
      height: 15px;
      display: block;
    }

    /* ── calendar area (week-strip or month-view) ── */
    week-strip, month-view {
      flex-shrink: 0;
    }

    /* ── scroll area ── */
    .scroll-area {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 12px 16px 24px;
      background: rgba(25, 25, 25, 0.03);
    }
    /* ── section card ── */
    .card {
      background: #ffffff;
      border: 1px solid rgba(25, 25, 25, 0.06);
      border-radius: 16px;
      overflow: hidden;
    }
    .card + .card {
      margin-top: 12px;
    }
    .card [data-empty] {
      margin: 0;
      padding: 20px 16px;
      text-align: center;
      border-top: 1px solid rgba(25, 25, 25, 0.06);
    }
    .card .loader {
      padding: 16px 0;
    }
    .card .error-state {
      margin: 4px 12px 12px;
    }
    .section-title {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      padding: 14px 16px 4px;
      font-size: 13px;
      font-weight: 600;
      line-height: 1.2;
      color: #222222;
      cursor: pointer;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
    }
    .section-title.daisy {
      color: #DD88C1;
    }
    .section-title.collapsed {
      padding-bottom: 14px;
    }
    .section-title svg {
      width: 12px;
      height: 12px;
      flex-shrink: 0;
      transition: transform 200ms;
    }
    .section-title svg.open {
      transform: rotate(90deg);
    }
    .section-title .count {
      min-width: 18px;
      height: 16px;
      padding: 0 5px;
      background: rgba(221, 136, 193, 0.12);
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 600;
      color: #DD88C1;
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
    }


    /* ── section header ── */
    .section-header {
      display: flex;
      align-items: center;
      gap: 6px;
      height: 44px;
      cursor: pointer;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
    }
    .section-header:hover .title {
      color: #DD88C1;
    }
    .section-header .arrow {
      width: 14px;
      height: 14px;
      color: rgba(221, 136, 193, 0.7);
      transition: transform 200ms;
      flex-shrink: 0;
    }
    .section-header .arrow.open {
      transform: rotate(90deg);
    }
    .section-header .title {
      font-size: 13px;
      font-weight: 600;
      color: #DD88C1;
      letter-spacing: 0.02em;
      transition: color 200ms;
      flex: 1;
    }
    .section-header .count {
      min-width: 20px;
      height: 18px;
      padding: 0 6px;
      background: rgba(25, 25, 25, 0.06);
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 600;
      color: rgba(25, 25, 25, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
    }

    /* ── drag & drop ── */
    .drop-indicator {
      height: 2px;
      background: #407ADD;
      border-radius: 1px;
      margin: 1px 0;
      pointer-events: none;
    }

    /* ── slide animation ── */
    @keyframes slide-in-from-right {
      from { transform: translateX(48px); opacity: 0; }
      to   { transform: translateX(0);    opacity: 1; }
    }
    @keyframes slide-in-from-left {
      from { transform: translateX(-48px); opacity: 0; }
      to   { transform: translateX(0);     opacity: 1; }
    }
    .scroll-area.slide-next { animation: slide-in-from-right 200ms ease; }
    .scroll-area.slide-prev { animation: slide-in-from-left 200ms ease; }

    /* ── empty / error ── */
    [data-empty] {
      padding: 24px 4px 16px;
      font-size: 14px;
      color: rgba(25, 25, 25, 0.4);
      line-height: 1.6;
    }
    /* 목록 로드 실패 — 인라인 상태 카드 */
    .error-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      margin: 16px 0;
      padding: 24px 16px;
      text-align: center;
      background: rgba(221, 136, 193, 0.04);
      border: 1px solid rgba(221, 136, 193, 0.12);
      border-radius: 12px;
    }
    .error-state svg {
      width: 28px;
      height: 28px;
      color: #DD88C1;
    }
    .error-state .error-title {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      color: #222222;
    }
    .error-state .error-desc {
      margin: 0;
      font-size: 13px;
      color: rgba(25, 25, 25, 0.5);
      line-height: 1.5;
    }
    .retry-btn {
      margin-top: 4px;
      border: none;
      background: #222222;
      color: #fff;
      font-family: inherit;
      font-size: 13px;
      font-weight: 600;
      padding: 8px 16px;
      border-radius: 9999px;
      cursor: pointer;
      transition: opacity 200ms;
    }
    .retry-btn:hover { opacity: 0.85; }

    /* 작업 실패 — 하단 토스트 */
    .toast {
      position: fixed;
      left: 50%;
      bottom: calc(24px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%);
      z-index: 100;
      display: flex;
      align-items: center;
      gap: 10px;
      width: max-content;
      max-width: calc(100vw - 32px);
      box-sizing: border-box;
      padding: 10px 8px 10px 14px;
      background: #222222;
      color: #fff;
      font-size: 14px;
      line-height: 1.4;
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(34, 34, 34, 0.18);
      animation: toast-in 200ms ease;
    }
    .toast .toast-icon {
      flex-shrink: 0;
      width: 18px;
      height: 18px;
      color: #DD88C1;
    }
    .toast .toast-msg { flex: 1; }
    .toast button {
      flex-shrink: 0;
      border: none;
      background: transparent;
      color: rgba(255, 255, 255, 0.6);
      font-family: inherit;
      font-size: 13px;
      font-weight: 600;
      padding: 4px 8px;
      border-radius: 6px;
      cursor: pointer;
    }
    .toast button:hover { color: #fff; background: rgba(255, 255, 255, 0.1); }
    @keyframes toast-in {
      from { transform: translate(-50%, 12px); opacity: 0; }
      to   { transform: translate(-50%, 0);    opacity: 1; }
    }

    /* ── loader ── */
    .loader {
      display: flex;
      justify-content: center;
      padding: 24px 0;
    }
    .loader-track {
      width: 20px;
      height: 20px;
      border: 2px solid rgba(25, 25, 25, 0.1);
      border-top-color: #407ADD;
      border-radius: 50%;
      animation: spin 600ms linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `;

  @property({ type: String }) date = toYMD(new Date());

  @state() private _view: NavView = 'today';
  @state() private todos: Todo[] = [];
  @state() private somedayTodos: Todo[] = [];
  @state() private monthTodos: Todo[] = [];
  @state() private _loading = false;
  @state() private _somedayOpen = true;
  @state() private _slideDir: 'slide-next' | 'slide-prev' | null = null;
  @state() private _loadError: string | null = null;
  @state() private _toast: string | null = null;
  @state() private _dragId: number | null = null;
  @state() private _dragOverId: number | null = null;
  @state() private _insertBefore = true;

  private _touchStartX = 0;
  private _pendingLoad: Promise<void> = Promise.resolve();
  private _toastTimer: ReturnType<typeof setTimeout> | undefined;

  override get updateComplete(): Promise<boolean> {
    return super.updateComplete.then(r =>
      this._pendingLoad.then(() => super.updateComplete).then(() => r),
    );
  }

  override connectedCallback() {
    super.connectedCallback();
    this._loadSomeday();
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('date')) {
      this._pendingLoad = this._loadToday();
    }
    if (changed.has('_view') && this._view === 'month') {
      this._loadMonth();
    }
  }

  private async _loadToday() {
    this._loading = true;
    this.todos = [];
    try {
      this.todos = await fetchTodos(this.date);
      this._loadError = null;
    } catch (e) {
      this._loadError = this._errorMessage(e, '할 일을 불러오지 못했어요');
    } finally {
      this._loading = false;
    }
  }

  private async _loadSomeday() {
    try {
      this.somedayTodos = await fetchSomedayTodos();
    } catch (e) {
      this._showError(e, '언젠가 목록을 불러오지 못했어요');
    }
  }

  private async _loadMonth(ym = this.date.slice(0, 7)) {
    try {
      this.monthTodos = await fetchTodosByMonth(ym);
    } catch (e) {
      this._showError(e, '월간 일정을 불러오지 못했어요');
    }
  }

  // ── error toast ─────────────────────────────────────────────────────────────
  private _showError(err: unknown, fallback: string) {
    this._toast = this._errorMessage(err, fallback);
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { this._toast = null; }, 4000);
  }

  /** fetch 네트워크 실패(TypeError: Failed to fetch 등) 원문은 숨기고 안내 문구로 바꿔요 */
  private _errorMessage(err: unknown, fallback: string): string {
    if (err instanceof TypeError || !(err instanceof Error)) {
      return `${fallback} · 네트워크 연결을 확인해 주세요`;
    }
    return err.message;
  }

  private _dismissToast() {
    clearTimeout(this._toastTimer);
    this._toast = null;
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this._toastTimer);
  }

  // ── drag & drop ──────────────────────────────────────────────────────────────
  private _findTodoItem(path: EventTarget[]): (HTMLElement & { todo: Todo }) | undefined {
    return path.find((el): el is HTMLElement & { todo: Todo } =>
      (el as HTMLElement).tagName?.toLowerCase() === 'todo-item'
    );
  }

  private _sectionOf(id: number): 'today' | 'someday' | null {
    if (this.todos.some(t => t.id === id)) return 'today';
    if (this.somedayTodos.some(t => t.id === id)) return 'someday';
    return null;
  }

  private _onDragStart(e: DragEvent) {
    const item = this._findTodoItem(e.composedPath());
    if (!item) return;
    this._dragId = item.todo.id;
    item.classList.add('dragging');
    e.dataTransfer!.effectAllowed = 'move';
  }

  private _onDragOver(e: DragEvent) {
    e.preventDefault();
    if (this._dragId === null) return;
    const item = this._findTodoItem(e.composedPath());
    if (!item || item.todo.id === this._dragId) return;
    const rect = item.getBoundingClientRect();
    this._dragOverId = item.todo.id;
    this._insertBefore = e.clientY < rect.top + rect.height / 2;
  }

  private _onDragLeave(e: DragEvent) {
    // only clear when leaving the scroll-area entirely
    const related = e.relatedTarget as HTMLElement | null;
    if (!related || !(e.currentTarget as HTMLElement).contains(related)) {
      this._dragOverId = null;
    }
  }

  private _onDragEnd(e: DragEvent) {
    const item = this._findTodoItem(e.composedPath());
    item?.classList.remove('dragging');
    this._dragId = null;
    this._dragOverId = null;
  }

  private async _onDrop(e: DragEvent) {
    e.preventDefault();
    const dragId = this._dragId;
    const targetId = this._dragOverId;
    const insertBefore = this._insertBefore;
    this._dragId = null;
    this._dragOverId = null;

    if (dragId === null) return;

    const srcSection = this._sectionOf(dragId);
    if (!srcSection) return;

    // determine target section from drop element or data-section attribute
    let dstSection: 'today' | 'someday' = srcSection;
    if (targetId !== null) {
      dstSection = this._sectionOf(targetId) ?? srcSection;
    } else {
      const path = e.composedPath() as HTMLElement[];
      const sectEl = path.find(el => el.dataset?.section);
      if (sectEl) dstSection = sectEl.dataset.section as 'today' | 'someday';
    }

    // 1. section change
    if (srcSection !== dstSection) {
      const newDate = dstSection === 'today' ? this.date : 'someday';
      try {
        const updated = await updateTodo(dragId, { date: newDate });
        if (srcSection === 'today') {
          this.todos = this.todos.filter(t => t.id !== dragId);
          this.somedayTodos = [...this.somedayTodos, updated];
        } else {
          this.somedayTodos = this.somedayTodos.filter(t => t.id !== dragId);
          this.todos = [...this.todos, updated];
        }
      } catch (err) {
        this._showError(err, '이동 실패');
        return;
      }
    }

    // 2. reorder within destination section
    const arr = dstSection === 'today' ? [...this.todos] : [...this.somedayTodos];
    const movedIdx = arr.findIndex(t => t.id === dragId);
    if (movedIdx !== -1 && targetId !== null) {
      const [moved] = arr.splice(movedIdx, 1);
      const targetIdx = arr.findIndex(t => t.id === targetId);
      if (targetIdx === -1) { arr.push(moved); }
      else { arr.splice(insertBefore ? targetIdx : targetIdx + 1, 0, moved); }
    }
    if (dstSection === 'today') this.todos = arr;
    else this.somedayTodos = arr;

    // persist order
    reorderTodos(arr.map(t => t.id)).catch(err => this._showError(err, '순서 변경 실패'));
  }

  // ── date shift ──────────────────────────────────────────────────────────────
  private _shiftDate(delta: number) {
    const [y, m, d] = this.date.split('-').map(Number);
    const next = new Date(y, m - 1, d + delta);
    this._slideDir = delta > 0 ? 'slide-next' : 'slide-prev';
    this.date = toYMD(next);
  }

  private _onTouchStart(e: TouchEvent) {
    this._touchStartX = e.touches[0].clientX;
  }

  private _onTouchEnd(e: TouchEvent) {
    const dx = e.changedTouches[0].clientX - this._touchStartX;
    if (Math.abs(dx) > 50) this._shiftDate(dx < 0 ? 1 : -1);
  }

  // ── mutations ────────────────────────────────────────────────────────────────
  private async handleTodoAdd(e: CustomEvent<CreateTodoDto>) {
    try {
      const created = await createTodo(e.detail);
      if (created.date === 'someday') {
        this.somedayTodos = [...this.somedayTodos, created];
      } else {
        this.todos = [...this.todos, created];
      }
    } catch (err) {
      this._showError(err, '추가 실패');
    }
  }

  private _applyUpdate(updated: Todo) {
    if (this.todos.some(t => t.id === updated.id)) {
      this.todos = this.todos.map(t => t.id === updated.id ? updated : t);
    } else {
      this.somedayTodos = this.somedayTodos.map(t => t.id === updated.id ? updated : t);
    }
  }

  private async handleTodoToggle(e: CustomEvent<{ id: number; dto: UpdateTodoDto }>) {
    try {
      this._applyUpdate(await updateTodo(e.detail.id, e.detail.dto));
    } catch (err) { this._showError(err, '수정 실패'); }
  }

  private async handleTodoUpdate(e: CustomEvent<{ id: number; dto: UpdateTodoDto }>) {
    try {
      this._applyUpdate(await updateTodo(e.detail.id, e.detail.dto));
    } catch (err) { this._showError(err, '수정 실패'); }
  }

  private async handleTodoDelete(e: CustomEvent<{ id: number }>) {
    try {
      await deleteTodo(e.detail.id);
      if (this.todos.some(t => t.id === e.detail.id)) {
        this.todos = this.todos.filter(t => t.id !== e.detail.id);
      } else {
        this.somedayTodos = this.somedayTodos.filter(t => t.id !== e.detail.id);
      }
    } catch (err) { this._showError(err, '삭제 실패'); }
  }

  // ── render helpers ───────────────────────────────────────────────────────────
  private _indicator(id: number, before: boolean) {
    return this._dragOverId === id && this._insertBefore === before
      ? html`<div class="drop-indicator"></div>`
      : '';
  }

  private _renderTodaySection() {
    return html`
      <div class="card" data-section="today">
        <todo-form .date=${this.date} @todo-add=${this.handleTodoAdd}></todo-form>
        ${this._loading && this._dragId === null
          ? html`<div class="loader"><div class="loader-track"></div></div>`
          : this._loadError
            ? this._renderLoadError()
          : this.todos.length === 0
            ? html`<p data-empty>오늘 할 일을 추가해 보세요 ✍️</p>`
            : this.todos.map(t => html`
                ${this._indicator(t.id, true)}
                <todo-item .todo=${t}></todo-item>
                ${this._indicator(t.id, false)}
              `)
        }
      </div>
    `;
  }

  private _renderLoadError() {
    return html`
      <div class="error-state" data-error role="alert">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <p class="error-title">할 일을 불러오지 못했어요</p>
        <p class="error-desc">네트워크 상태를 확인하고 다시 시도해 주세요.</p>
        <button class="retry-btn" type="button" @click=${() => { this._pendingLoad = this._loadToday(); }}>다시 시도</button>
      </div>
    `;
  }

  private _renderToast() {
    if (!this._toast) return '';
    return html`
      <div class="toast" data-error role="alert" aria-live="assertive">
        <svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <span class="toast-msg">${this._toast}</span>
        <button type="button" aria-label="닫기" @click=${this._dismissToast}>닫기</button>
      </div>
    `;
  }

  private _renderSomedaySection() {
    return html`
      <div class="card" data-section="someday">
        <p class="section-title daisy ${this._somedayOpen ? '' : 'collapsed'}" @click=${() => { this._somedayOpen = !this._somedayOpen; }}>
          <svg class=${this._somedayOpen ? 'open' : ''} viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="6 4 10 8 6 12"/>
          </svg>
          언젠가
          ${this.somedayTodos.length > 0 ? html`<span class="count">${this.somedayTodos.length}</span>` : ''}
        </p>
        ${this._somedayOpen ? html`
          <todo-form .date=${'someday'} placeholder="언젠가 할 일을 입력하세요" @todo-add=${this.handleTodoAdd}></todo-form>
          ${this.somedayTodos.length === 0
            ? html`<p data-empty>언젠가 하고 싶은 일을 적어 두세요 💭</p>`
            : this.somedayTodos.map(t => html`
                ${this._indicator(t.id, true)}
                <todo-item .todo=${t}></todo-item>
                ${this._indicator(t.id, false)}
              `)
          }
        ` : ''}
      </div>
    `;
  }

  private get _todosByDate(): Record<string, number> {
    const map: Record<string, number> = {};
    for (const t of this.monthTodos) {
      if (t.date && t.date !== 'someday') map[t.date] = (map[t.date] ?? 0) + 1;
    }
    return map;
  }

  render() {
    const scrollClass = ['scroll-area', this._slideDir].filter(Boolean).join(' ');

    return html`
      <div class="app-header">
        <h1>TodayDoo</h1>
        <button class="view-toggle" @click=${() => { this._view = this._view === 'today' ? 'month' : 'today'; }}>
          ${this._view === 'today' ? html`
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="3" width="12" height="11" rx="2"/>
              <line x1="2" y1="7" x2="14" y2="7"/>
              <line x1="5" y1="1" x2="5" y2="4"/>
              <line x1="11" y1="1" x2="11" y2="4"/>
            </svg>
            월간
          ` : html`
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="10 4 6 8 10 12"/>
            </svg>
            오늘
          `}
        </button>
      </div>

      ${this._view === 'today' ? html`
        <week-strip
          .value=${this.date}
          @date-change=${(e: CustomEvent<string>) => {
            const prev = this.date;
            const next = e.detail;
            const [py, pm, pd] = prev.split('-').map(Number);
            const [ny, nm, nd] = next.split('-').map(Number);
            const diff = new Date(ny, nm - 1, nd).getTime() - new Date(py, pm - 1, pd).getTime();
            this._slideDir = diff > 0 ? 'slide-next' : diff < 0 ? 'slide-prev' : null;
            this.date = next;
          }}
        ></week-strip>
      ` : html`
        <month-view
          .value=${this.date}
          .todosByDate=${this._todosByDate}
          @date-change=${(e: CustomEvent<string>) => { this.date = e.detail; }}
          @month-change=${(e: CustomEvent<string>) => { this._loadMonth(e.detail); }}
        ></month-view>
      `}

      <div
        class=${scrollClass}
        @animationend=${() => { this._slideDir = null; }}
        @touchstart=${this._onTouchStart}
        @touchend=${this._onTouchEnd}
        @dragstart=${this._onDragStart}
        @dragover=${this._onDragOver}
        @dragleave=${this._onDragLeave}
        @dragend=${this._onDragEnd}
        @drop=${this._onDrop}
        @todo-toggle=${this.handleTodoToggle}
        @todo-update=${this.handleTodoUpdate}
        @todo-delete=${this.handleTodoDelete}
      >
        ${this._renderTodaySection()}
        ${this._renderSomedaySection()}
      </div>

      ${this._renderToast()}

    `;
  }
}

customElements.define('todo-app', TodoApp);
