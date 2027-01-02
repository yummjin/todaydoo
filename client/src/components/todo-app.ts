import { LitElement, html, css } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { styleMap } from 'lit/directives/style-map.js';
import calendarIconUrl from '../assets/calendar-bulk.svg';
import settingsIconUrl from '../assets/settings-bulk.svg';
import type { Todo, CreateTodoDto, UpdateTodoDto } from '../types';
import { fetchTodos, fetchSomedayTodos, fetchTodosByMonth, cachedTodos, cachedTodosByMonth, createTodo, updateTodo, deleteTodo, reorderTodos } from '../api';
import { initAuth, logout } from '../auth';
import './todo-form';
import './todo-item';
import './week-strip';
import './month-view';

// 첫 화면에 필요 없는 페이지는 따로 나눠서 불러와요
const lazyPages = {
  login: () => import('./login-page'),
  settings: () => import('./settings-page'),
};
type LazyPage = keyof typeof lazyPages;

type NavView = 'today' | 'month';

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export class TodoApp extends LitElement {
  static styles = css`
    button:focus,
    button:focus-visible {
      outline: none;
    }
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
      width: 36px;
      height: 36px;
      padding: 0;
      justify-content: center;
      border-radius: 10px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 600;
      color: #222222;
      transition: background 200ms, color 200ms;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .view-toggle:hover {
      background: rgba(25, 25, 25, 0.06);
    }
    .view-toggle.active {
      color: #407ADD;
      background: rgba(64, 122, 221, 0.08);
    }
    /* Figma coolicons — bulk 아이콘을 mask로 써서 팔레트 색으로 칠해요 */
    .cal-icon, .settings-icon {
      display: block;
      background-color: currentColor;
    }
    .cal-icon {
      width: 24px;
      height: 24px;
      -webkit-mask: var(--icon) center / 18px 20px no-repeat;
      mask: var(--icon) center / 18px 20px no-repeat;
    }
    .settings-icon {
      width: 22px;
      height: 22px;
      -webkit-mask: var(--icon) center / contain no-repeat;
      mask: var(--icon) center / contain no-repeat;
    }

    /* ── desktop (≥960px) ── */
    .app-header.desktop {
      height: 60px;
      padding: 0 24px;
      border-bottom: 1px solid rgba(25, 25, 25, 0.06);
    }
    .desktop-body {
      flex: 1;
      min-height: 0;
      display: flex;
    }
    .sidebar {
      flex-shrink: 0;
      width: 340px;
      padding: 12px 8px 24px;
      box-sizing: border-box;
      overflow-y: auto;
      border-right: 1px solid rgba(25, 25, 25, 0.06);
    }
    .sidebar month-view {
      border-bottom: none;
    }
    .desktop-body .scroll-area {
      padding: 28px 32px 48px;
    }
    .desktop-main {
      max-width: 720px;
      margin: 0 auto;
    }
    .date-head {
      display: flex;
      align-items: baseline;
      gap: 10px;
      margin: 0 4px 16px;
    }
    .date-head h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      line-height: 1.2;
      color: #222222;
    }
    .date-head .weekday {
      font-size: 15px;
      color: rgba(25, 25, 25, 0.4);
    }
    .date-head .today-badge {
      margin-left: auto; /* '오늘로' 버튼과 같은 우측 끝 위치 */
      align-self: center;
      display: inline-flex;
      align-items: center;
      box-sizing: border-box;
      height: 28px;
      padding: 0 10px; /* 할 일 입력줄 우선순위 칩과 동일 */
      border: 1px solid transparent;
      justify-content: center;
      line-height: 1;
      border-radius: 9999px;
      background: rgba(64, 122, 221, 0.08);
      font-size: 12px;
      font-weight: 600;
      color: #407ADD;
    }
    .date-head .go-today {
      margin-left: auto;
      align-self: center;
      border: 1px solid rgba(25, 25, 25, 0.1);
      background: #ffffff;
      border-radius: 9999px;
      padding: 6px 12px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 600;
      color: #407ADD;
      cursor: pointer;
      transition: background 200ms;
    }
    .date-head .go-today:hover {
      background: rgba(64, 122, 221, 0.08);
    }
    .columns {
      display: grid;
      grid-template-columns: 1fr;
      gap: 16px;
      align-items: start;
    }
    .columns .card + .card {
      margin-top: 0;
    }
    @media (min-width: 1200px) {
      .desktop-main {
        max-width: 1120px;
      }
      .columns {
        grid-template-columns: 1fr 1fr;
      }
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

    /* ── 하단 고정 입력 바 (모바일) ── */
    .bottom-input-bar {
      flex-shrink: 0;
      background: #ffffff;
      border-top: 1px solid rgba(25, 25, 25, 0.1);
      padding-bottom: calc(8px + env(safe-area-inset-bottom, 0px));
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
    .error-state.page-error {
      margin: auto 16px;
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

    /* 하단 알림 영역 — 오류 토스트와 삭제 스낵바를 위로 쌓아요 */
    .toast-stack {
      position: fixed;
      left: 50%;
      bottom: calc(24px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%);
      z-index: 100;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      width: max-content;
      max-width: calc(100vw - 32px);
      pointer-events: none;
    }
    .toast {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      max-width: 100%;
      min-width: 280px;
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
    .toast button.undo {
      color: #ffffff;
    }
    .toast button.undo:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    @keyframes toast-in {
      from { transform: translateY(12px); opacity: 0; }
      to   { transform: translateY(0);    opacity: 1; }
    }

    /* ── loader ── */
    .loader {
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 24px 0;
    }
    :host > .loader {
      flex: 1;
      padding: 0;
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

  @state() private _authenticated: boolean | null = null;
  @state() private _view: NavView = 'today';
  @state() private _page: 'main' | 'settings' = 'main';
  @state() private _lazyState: Partial<Record<LazyPage, 'loading' | 'ready' | 'error'>> = {};
  @state() private _isDesktop = false;
  @state() private todos: Todo[] = [];
  @state() private somedayTodos: Todo[] = [];
  @state() private monthTodos: Todo[] = [];
  @state() private _loading = false;
  @state() private _somedayOpen = false;
  @state() private _slideDir: 'slide-next' | 'slide-prev' | null = null;
  @state() private _loadError: string | null = null;
  @state() private _toast: string | null = null;
  /** 실행취소 대기 중인 삭제. 타이머가 끝나야 서버에서 실제로 지워요 */
  @state() private _pendingDelete: {
    todo: Todo;
    section: 'today' | 'someday';
    index: number;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private static readonly UNDO_MS = 4000;
  @state() private _dragId: number | null = null;
  @state() private _dragOverId: number | null = null;
  @state() private _insertBefore = true;

  // ── 터치 DnD ──
  @state() private _tdActive = false;
  private _tdTimer: ReturnType<typeof setTimeout> | null = null;
  private _tdStart = { x: 0, y: 0 };
  private _tdClone: HTMLDivElement | null = null;
  private _tdOffsetY = 0;

  private _touchStartX = 0;
  private _shownMonth = '';
  private _desktopMq = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(min-width: 960px)')
    : null;
  private _onMqChange = (e: MediaQueryListEvent | MediaQueryList) => {
    this._isDesktop = e.matches;
  };
  private _pendingLoad: Promise<void> = Promise.resolve();
  private _toastTimer: ReturnType<typeof setTimeout> | undefined;

  override get updateComplete(): Promise<boolean> {
    return super.updateComplete.then(r =>
      this._pendingLoad.then(() => super.updateComplete).then(() => r),
    );
  }

  override connectedCallback() {
    super.connectedCallback();
    if (this._desktopMq) {
      this._onMqChange(this._desktopMq);
      this._desktopMq.addEventListener('change', this._onMqChange);
    }
    window.addEventListener('pagehide', this._onPageHide);
    window.addEventListener('pageshow', this._onPageShow);
    this.addEventListener('settings-back', () => { this._page = 'main'; });
    this.addEventListener('settings-logout', () => { this._authenticated = false; this._page = 'main'; });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this._onVvChange);
      window.visualViewport.addEventListener('scroll', this._onVvChange);
    }
    this._init();
  }

  // iOS 키보드 대응: visualViewport 크기/스크롤 변화에 맞춰 호스트 높이와 위치를 고정해요.
  // 키보드가 올라올 때 iOS가 페이지 전체를 스크롤시키는 현상을 막아요.
  private _onVvChange = () => {
    const vv = window.visualViewport;
    if (!vv) return;
    this.style.height = `${vv.height}px`;
    this.style.transform = vv.offsetTop ? `translateY(${vv.offsetTop}px)` : '';
  };

  private _onPageShow = (e: PageTransitionEvent) => {
    if (e.persisted) this._init();
  };

  private async _init() {
    const ok = await initAuth();
    this._authenticated = ok;
    if (ok) {
      this._loadSomeday();
      lazyPages.settings().catch(() => {}); // 설정을 눌렀을 때 바로 열리도록 미리 받아둬요
    }
  }

  private async _loadPage(page: LazyPage) {
    if (this._lazyState[page]) return;
    this._lazyState = { ...this._lazyState, [page]: 'loading' };
    try {
      await lazyPages[page]();
      this._lazyState = { ...this._lazyState, [page]: 'ready' };
    } catch {
      this._lazyState = { ...this._lazyState, [page]: 'error' };
    }
  }

  private async _handleLogout() {
    await logout();
    this._authenticated = false;
  }

  /** 월간 캘린더가 화면에 보이는지 (모바일 월간 모드 또는 PC 사이드바) */
  private get _calendarVisible() {
    return this._isDesktop || this._view === 'month';
  }

  updated(changed: Map<string, unknown>) {
    if (this._authenticated === false) this._loadPage('login');
    else if (this._page === 'settings') this._loadPage('settings');
    if (changed.has('date')) {
      this._pendingLoad = this._loadToday();
    }
    if ((changed.has('_view') || changed.has('_isDesktop')) && this._calendarVisible) {
      this._loadMonth();
    }
  }

  /** 캐시가 있으면 바로 보여주고, 뒤에서 새로 받아온 값으로 바꿔요 */
  private async _loadToday() {
    const date = this.date;
    const cached = cachedTodos(date);
    this._loading = !cached;
    this.todos = cached ? this._withoutPending(cached) : [];
    if (cached) this._loadError = null;
    try {
      const fresh = await fetchTodos(date);
      if (this.date !== date) return; // 그 사이 다른 날짜로 넘어갔으면 버려요
      this.todos = this._withoutPending(fresh);
      this._loadError = null;
    } catch (e) {
      if (this.date !== date) return;
      // 캐시를 보여주는 중이면 목록은 그대로 두고 토스트로만 알려요
      if (cached) this._showError(e, '할 일을 새로 불러오지 못했어요');
      else this._loadError = this._errorMessage(e, '할 일을 불러오지 못했어요');
    } finally {
      if (this.date === date) this._loading = false;
    }
  }

  private async _loadSomeday() {
    const cached = cachedTodos('someday');
    if (cached) this.somedayTodos = this._withoutPending(cached);
    try {
      this.somedayTodos = this._withoutPending(await fetchSomedayTodos());
    } catch (e) {
      if (!cached) this._showError(e, '언젠가 목록을 불러오지 못했어요');
    }
  }

  private async _loadMonth(ym = this.date.slice(0, 7)) {
    this._shownMonth = ym;
    const cached = cachedTodosByMonth(ym);
    if (cached) this.monthTodos = cached;
    try {
      const fresh = await fetchTodosByMonth(ym);
      if (this._shownMonth === ym) this.monthTodos = fresh;
    } catch (e) {
      if (!cached) this._showError(e, '월간 일정을 불러오지 못했어요');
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
      return `${fallback}. 네트워크 연결을 확인해 주세요`;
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
    this._desktopMq?.removeEventListener('change', this._onMqChange);
    window.removeEventListener('pagehide', this._onPageHide);
    window.removeEventListener('pageshow', this._onPageShow);
    window.visualViewport?.removeEventListener('resize', this._onVvChange);
    window.visualViewport?.removeEventListener('scroll', this._onVvChange);
    this._commitPendingDelete();
  }

  /** 할 일 개수가 바뀌면 캘린더의 회색 표시도 갱신해요 */
  private _refreshMonth() {
    if (this._calendarVisible) this._loadMonth(this._shownMonth || undefined);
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
    let dstHint: 'today' | 'someday' | null = null;
    if (targetId === null) {
      const path = e.composedPath() as HTMLElement[];
      const sectEl = path.find(el => (el as HTMLElement).dataset?.section);
      if (sectEl) dstHint = (sectEl as HTMLElement).dataset.section as 'today' | 'someday';
    }
    await this._performDrop(dragId, targetId, insertBefore, dstHint);
  }

  private async _performDrop(
    dragId: number,
    targetId: number | null,
    insertBefore: boolean,
    dstHint: 'today' | 'someday' | null,
  ) {
    const srcSection = this._sectionOf(dragId);
    if (!srcSection) return;

    let dstSection: 'today' | 'someday' = dstHint ?? srcSection;
    if (targetId !== null) dstSection = this._sectionOf(targetId) ?? dstSection;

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
        this._refreshMonth();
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
    // 터치 DnD 롱프레스 시작
    const touch = e.touches[0];
    this._tdStart = { x: touch.clientX, y: touch.clientY };
    const item = this._findItemAt(touch.clientX, touch.clientY);
    if (!item) return;
    this._tdTimer = setTimeout(() => {
      this._tdTimer = null;
      this._startTouchDrag(item, touch);
    }, 300);
  }

  private _onTouchMove(e: TouchEvent) {
    const touch = e.touches[0];
    if (!this._tdActive) {
      // 조금이라도 움직이면 롱프레스 취소
      const dx = Math.abs(touch.clientX - this._tdStart.x);
      const dy = Math.abs(touch.clientY - this._tdStart.y);
      if ((dx > 8 || dy > 8) && this._tdTimer) {
        clearTimeout(this._tdTimer);
        this._tdTimer = null;
      }
      return;
    }
    e.preventDefault();
    if (this._tdClone) {
      this._tdClone.style.top = `${touch.clientY - this._tdOffsetY}px`;
    }
    const target = this._findItemAt(touch.clientX, touch.clientY);
    if (target && target.todo.id !== this._dragId) {
      const rect = target.getBoundingClientRect();
      this._dragOverId = target.todo.id;
      this._insertBefore = touch.clientY < rect.top + rect.height / 2;
    }
  }

  private _onTouchEnd(e: TouchEvent) {
    if (this._tdTimer) {
      clearTimeout(this._tdTimer);
      this._tdTimer = null;
    }
    if (this._tdActive) {
      e.stopPropagation();
      const dragId = this._dragId;
      const targetId = this._dragOverId;
      const insertBefore = this._insertBefore;
      this._endTouchDrag();
      if (dragId !== null) this._performDrop(dragId, targetId, insertBefore, null);
      return;
    }
    const dx = e.changedTouches[0].clientX - this._touchStartX;
    if (Math.abs(dx) > 50) this._shiftDate(dx < 0 ? 1 : -1);
  }

  // ── 터치 DnD 헬퍼 ──────────────────────────────────────────────────────────
  private _findItemAt(x: number, y: number): (HTMLElement & { todo: Todo }) | undefined {
    if (this._tdClone) this._tdClone.style.pointerEvents = 'none';
    const result = document.elementsFromPoint(x, y).find(
      el => el.tagName?.toLowerCase() === 'todo-item',
    ) as (HTMLElement & { todo: Todo }) | undefined;
    if (this._tdClone) this._tdClone.style.pointerEvents = '';
    return result;
  }

  private _startTouchDrag(item: HTMLElement & { todo: Todo }, touch: Touch) {
    this._tdActive = true;
    this._dragId = item.todo.id;
    const rect = item.getBoundingClientRect();
    this._tdOffsetY = touch.clientY - rect.top;

    const clone = document.createElement('div');
    Object.assign(clone.style, {
      position: 'fixed',
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      background: '#ffffff',
      borderRadius: '8px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
      opacity: '0.96',
      zIndex: '999',
      display: 'flex',
      alignItems: 'center',
      padding: '0 16px',
      fontSize: '14px',
      fontFamily: 'inherit',
      color: '#222222',
      boxSizing: 'border-box',
      pointerEvents: 'none',
    } as unknown as CSSStyleDeclaration);
    clone.textContent = item.todo.title;
    document.body.appendChild(clone);
    this._tdClone = clone;
    item.style.opacity = '0.3';
  }

  private _endTouchDrag() {
    this._tdClone?.remove();
    this._tdClone = null;
    if (this._dragId !== null) {
      const items = this.renderRoot.querySelectorAll('todo-item') as NodeListOf<HTMLElement & { todo: Todo }>;
      for (const item of Array.from(items)) {
        if (item.todo?.id === this._dragId) { item.style.opacity = ''; break; }
      }
    }
    this._tdActive = false;
    this._dragId = null;
    this._dragOverId = null;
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
      this._refreshMonth();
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

  private _withoutPending(list: Todo[]): Todo[] {
    const id = this._pendingDelete?.todo.id;
    return id === undefined ? list : list.filter(t => t.id !== id);
  }

  /** 목록에서 먼저 빼고 스낵바를 띄운 뒤, 실행취소가 없으면 서버에서 삭제해요 */
  private handleTodoDelete(e: CustomEvent<{ id: number }>) {
    const id = e.detail.id;
    const section = this._sectionOf(id);
    if (!section) return;
    // 이전 대기 중인 삭제는 바로 확정해요
    this._commitPendingDelete();

    const list = section === 'today' ? this.todos : this.somedayTodos;
    const index = list.findIndex(t => t.id === id);
    const todo = list[index];
    const next = list.filter(t => t.id !== id);
    if (section === 'today') this.todos = next;
    else this.somedayTodos = next;

    const timer = setTimeout(() => this._commitPendingDelete(), TodoApp.UNDO_MS);
    this._pendingDelete = { todo, section, index, timer };
  }

  private async _commitPendingDelete() {
    const pending = this._pendingDelete;
    if (!pending) return;
    clearTimeout(pending.timer);
    this._pendingDelete = null;
    try {
      await deleteTodo(pending.todo.id);
      this._refreshMonth();
    } catch (err) {
      this._restore(pending);
      this._showError(err, '삭제 실패');
    }
  }

  private _undoDelete() {
    const pending = this._pendingDelete;
    if (!pending) return;
    clearTimeout(pending.timer);
    this._pendingDelete = null;
    this._restore(pending);
  }

  /** 지운 할 일을 원래 자리에 되돌려요 (다른 날짜를 보고 있으면 목록에 넣지 않아요) */
  private _restore(p: { todo: Todo; section: 'today' | 'someday'; index: number }) {
    if (p.section === 'today') {
      if (p.todo.date !== this.date || this.todos.some(t => t.id === p.todo.id)) return;
      const arr = [...this.todos];
      arr.splice(Math.min(p.index, arr.length), 0, p.todo);
      this.todos = arr;
    } else {
      if (this.somedayTodos.some(t => t.id === p.todo.id)) return;
      const arr = [...this.somedayTodos];
      arr.splice(Math.min(p.index, arr.length), 0, p.todo);
      this.somedayTodos = arr;
    }
  }

  private _onPageHide = () => {
    // 탭을 닫거나 백그라운드로 갈 때 대기 중인 삭제를 확정해요
    this._commitPendingDelete();
  };

  // ── render helpers ───────────────────────────────────────────────────────────
  private _indicator(id: number, before: boolean) {
    return this._dragOverId === id && this._insertBefore === before
      ? html`<div class="drop-indicator"></div>`
      : '';
  }

  private _renderTodaySection(showForm = true) {
    return html`
      <div class="card" data-section="today">
        ${showForm ? html`<todo-form .date=${this.date} @todo-add=${this.handleTodoAdd}></todo-form>` : ''}
        ${this._loading && this._dragId === null
          ? html`<div class="loader"><div class="loader-track"></div></div>`
          : this._loadError
            ? this._renderLoadError()
          : this.todos.length === 0
            ? html`<p data-empty>오늘 할 일을 추가해 보세요 ✍️</p>`
            : repeat(this.todos, t => t.id, t => html`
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
    if (!this._toast && !this._pendingDelete) return '';
    return html`
      <div class="toast-stack">
        ${this._pendingDelete ? html`
          <div class="toast" role="status" aria-live="polite">
            <span class="toast-msg">할 일을 삭제했어요</span>
            <button type="button" class="undo" @click=${this._undoDelete}>실행취소</button>
          </div>
        ` : ''}
        ${this._toast ? html`
          <div class="toast" data-error role="alert" aria-live="assertive">
            <svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span class="toast-msg">${this._toast}</span>
            <button type="button" aria-label="닫기" @click=${this._dismissToast}>닫기</button>
          </div>
        ` : ''}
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
            : repeat(this.somedayTodos, t => t.id, t => html`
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

  private _onStripDateChange(e: CustomEvent<string>) {
    const prev = this.date;
    const next = e.detail;
    const [py, pm, pd] = prev.split('-').map(Number);
    const [ny, nm, nd] = next.split('-').map(Number);
    const diff = new Date(ny, nm - 1, nd).getTime() - new Date(py, pm - 1, pd).getTime();
    this._slideDir = diff > 0 ? 'slide-next' : diff < 0 ? 'slide-prev' : null;
    this.date = next;
  }

  private _renderMonthView() {
    return html`
      <month-view
        .value=${this.date}
        .todosByDate=${this._todosByDate}
        @date-change=${this._onStripDateChange}
        @month-change=${(e: CustomEvent<string>) => { this._loadMonth(e.detail); }}
      ></month-view>
    `;
  }

  /** 목록 스크롤 영역 — DnD, 스와이프, 할 일 이벤트를 모두 여기서 받아요 */
  private _renderScrollArea(content: unknown) {
    const scrollClass = ['scroll-area', this._slideDir].filter(Boolean).join(' ');
    return html`
      <div
        class=${scrollClass}
        @animationend=${() => { this._slideDir = null; }}
        @touchstart=${this._onTouchStart}
        @touchmove=${this._onTouchMove}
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
        ${content}
      </div>
    `;
  }

  private _renderDateHead() {
    const [y, m, d] = this.date.split('-').map(Number);
    const weekday = ['일', '월', '화', '수', '목', '금', '토'][new Date(y, m - 1, d).getDay()];
    const today = toYMD(new Date());
    return html`
      <div class="date-head">
        <h2>${m}월 ${d}일</h2>
        <span class="weekday">${weekday}요일</span>
        ${this.date === today ? html`<span class="today-badge">오늘</span>` : ''}
        ${this.date !== today ? html`
          <button class="go-today" type="button" @click=${() => {
            this._onStripDateChange(new CustomEvent('date-change', { detail: today }));
          }}>오늘로</button>
        ` : ''}
      </div>
    `;
  }

  private _renderDesktop() {
    return html`
      <div class="app-header desktop">
        <h1>TodayDoo</h1>
        <button class="view-toggle" type="button" @click=${() => { this._page = 'settings'; }} aria-label="환경설정">
          <span class="settings-icon" style=${styleMap({ '--icon': `url("${settingsIconUrl}")` })} aria-hidden="true"></span>
        </button>
      </div>
      <div class="desktop-body">
        <aside class="sidebar">${this._renderMonthView()}</aside>
        ${this._renderScrollArea(html`
          <div class="desktop-main">
            ${this._renderDateHead()}
            <div class="columns">
              ${this._renderTodaySection()}
              ${this._renderSomedaySection()}
            </div>
          </div>
        `)}
      </div>
      ${this._renderToast()}
    `;
  }

  private _renderLazy(page: LazyPage, content: unknown) {
    if (this._lazyState[page] === 'ready') return content;
    if (this._lazyState[page] === 'error') {
      // 새 버전이 배포되면 옛 파일이 사라질 수 있어서, 다시 시도할 때는 앱을 새로고침해요
      return html`
        <div class="error-state page-error" data-error role="alert">
          <p class="error-title">화면을 불러오지 못했어요</p>
          <p class="error-desc">네트워크 상태를 확인하고 다시 시도해 주세요.</p>
          <button class="retry-btn" type="button" @click=${() => window.location.reload()}>다시 시도</button>
        </div>
      `;
    }
    return html`<div class="loader"><div class="loader-track"></div></div>`;
  }

  render() {
    if (this._authenticated === null) {
      return html`<div class="loader"><div class="loader-track"></div></div>`;
    }

    if (!this._authenticated) {
      return this._renderLazy('login', html`<login-page></login-page>`);
    }

    if (this._page === 'settings') return this._renderLazy('settings', html`<settings-page></settings-page>`);

    if (this._isDesktop) return this._renderDesktop();

    return html`
      <div class="app-header">
        <h1>TodayDoo</h1>
        <button
          class="view-toggle ${this._view === 'month' ? 'active' : ''}"
          aria-label=${this._view === 'month' ? '주간 보기로 전환' : '월간 보기로 전환'}
          aria-pressed=${this._view === 'month' ? 'true' : 'false'}
          @click=${() => { this._view = this._view === 'today' ? 'month' : 'today'; }}
        >
          <span class="cal-icon" style=${styleMap({ '--icon': `url("${calendarIconUrl}")` })} aria-hidden="true"></span>
        </button>
        <button class="view-toggle" type="button" @click=${() => { this._page = 'settings'; }} aria-label="환경설정">
          <span class="settings-icon" style=${styleMap({ '--icon': `url("${settingsIconUrl}")` })} aria-hidden="true"></span>
        </button>
      </div>

      ${this._view === 'today'
        ? html`<week-strip .value=${this.date} @date-change=${this._onStripDateChange}></week-strip>`
        : this._renderMonthView()}

      ${this._renderScrollArea(html`
        ${this._renderTodaySection(false)}
        ${this._renderSomedaySection()}
      `)}

      <div class="bottom-input-bar">
        <todo-form .date=${this.date} @todo-add=${this.handleTodoAdd}></todo-form>
      </div>

      ${this._renderToast()}
    `;
  }
}

customElements.define('todo-app', TodoApp);
