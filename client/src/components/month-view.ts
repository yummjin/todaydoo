import { LitElement, html, css } from 'lit';
import { property, state } from 'lit/decorators.js';

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface DayCell { date: Date; currentMonth: boolean; }

function buildGrid(year: number, month: number): DayCell[] {
  const cells: DayCell[] = [];
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  for (let i = 0; i < first.getDay(); i++) {
    cells.push({ date: new Date(year, month, 1 - (first.getDay() - i)), currentMonth: false });
  }
  for (let d = 1; d <= last.getDate(); d++) {
    cells.push({ date: new Date(year, month, d), currentMonth: true });
  }
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let i = 1; i <= trailing; i++) {
    cells.push({ date: new Date(year, month + 1, i), currentMonth: false });
  }
  return cells;
}

export class MonthView extends LitElement {
  static styles = css`
    button:focus,
    button:focus-visible {
      outline: none;
    }
    :host {
      display: block;
      padding: 0 16px 20px;
      border-bottom: 1px solid rgba(25, 25, 25, 0.06);
    }
    .month-nav {
      display: flex;
      align-items: center;
      gap: 2px;
      height: 48px;
      flex-shrink: 0;
    }
    .month-nav .label {
      flex: 1;
      padding-left: 4px; /* 로고(좌측 20px)와 시작선 맞춤 */
      font-size: 16px;
      font-weight: 600;
      color: #222222;
    }
    .nav-btn {
      border: none;
      background: transparent;
      cursor: pointer;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: rgba(25, 25, 25, 0.4);
      transition: background 200ms, color 200ms;
      padding: 0;
    }
    .nav-btn:hover {
      background: rgba(25, 25, 25, 0.06);
      color: #222222;
    }
    .nav-btn svg { width: 18px; height: 18px; display: block; }
    .grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 2px 0;
    }
    .day-label {
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      color: rgba(25, 25, 25, 0.4);
    }
    .day {
      height: 40px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      border: none;
      background: transparent;
      font-family: inherit;
      padding: 0;
      -webkit-tap-highlight-color: transparent;
    }
    .day-num {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      color: #222222;
      transition: background 200ms;
    }
    .day:hover .day-num:not(.selected) {
      background: rgba(25, 25, 25, 0.06);
    }
    .day-num.other-month { color: rgba(25, 25, 25, 0.25); }
    /* 할 일이 있는 날 — 회색 원으로 채움 */
    .day-num.has-todos { background: rgba(25, 25, 25, 0.08); }
    .day:hover .day-num.has-todos:not(.selected) { background: rgba(25, 25, 25, 0.12); }
    .day-num.today:not(.selected) { color: #407ADD; font-weight: 600; }
    .day-num.selected { background: #407ADD; color: #fff; font-weight: 600; }
  `;

  @property({ type: String }) value = '';
  @property({ type: Object }) todosByDate: Record<string, number> = {};

  @state() private _year = 0;
  @state() private _month = 0;

  override connectedCallback() {
    super.connectedCallback();
    this._syncViewToValue();
  }

  updated(changed: Map<string, unknown>) {
    if (!changed.has('value') || !this.value) return;
    if (this._year === 0) {
      this._syncViewToValue();
      return;
    }
    // 선택 날짜가 다른 달로 바뀌면(예: '오늘로') 캘린더도 그 달로 이동해요
    const [y, m] = this.value.split('-').map(Number);
    if (y !== this._year || m - 1 !== this._month) {
      this._year = y;
      this._month = m - 1;
      this._emitMonthChange();
    }
  }

  private _syncViewToValue() {
    if (!this.value) return;
    const [y, m] = this.value.split('-').map(Number);
    this._year = y;
    this._month = m - 1;
  }

  private _emitMonthChange() {
    const ym = `${this._year}-${String(this._month + 1).padStart(2, '0')}`;
    this.dispatchEvent(new CustomEvent<string>('month-change', { detail: ym, bubbles: true, composed: true }));
  }

  private _prevMonth() {
    if (this._month === 0) { this._year--; this._month = 11; }
    else { this._month--; }
    this._emitMonthChange();
  }

  private _nextMonth() {
    if (this._month === 11) { this._year++; this._month = 0; }
    else { this._month++; }
    this._emitMonthChange();
  }

  private _select(d: Date) {
    const ymd = toYMD(d);
    this.dispatchEvent(new CustomEvent<string>('date-change', { detail: ymd, bubbles: true, composed: true }));
  }

  render() {
    if (!this._year) return html``;
    const today = toYMD(new Date());
    const cells = buildGrid(this._year, this._month);
    return html`
      <div class="month-nav">
        <span class="label">${this._year}년 ${this._month + 1}월</span>
        <button class="nav-btn" aria-label="이전 달" @click=${this._prevMonth}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="10 4 6 8 10 12"/>
          </svg>
        </button>
        <button class="nav-btn" aria-label="다음 달" @click=${this._nextMonth}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="6 4 10 8 6 12"/>
          </svg>
        </button>
      </div>
      <div class="grid">
        ${DAY_LABELS.map(l => html`<div class="day-label">${l}</div>`)}
        ${cells.map(cell => {
          const ymd = toYMD(cell.date);
          const isSelected = ymd === this.value;
          const isToday = ymd === today;
          const hasTodos = (this.todosByDate[ymd] ?? 0) > 0;
          const numClass = ['day-num',
            !cell.currentMonth ? 'other-month' : '',
            isSelected ? 'selected' : '',
            isToday ? 'today' : '',
            hasTodos ? 'has-todos' : '',
          ].filter(Boolean).join(' ');
          return html`
            <button class="day" @click=${() => this._select(cell.date)}>
              <span class=${numClass}>${cell.date.getDate()}</span>
            </button>
          `;
        })}
      </div>
    `;
  }
}

customElements.define('month-view', MonthView);
