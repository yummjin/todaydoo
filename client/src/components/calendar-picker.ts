import { LitElement, html, css } from 'lit';
import { property, state } from 'lit/decorators.js';

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

function toYMD(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseYMD(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatLabel(value: string): string {
  const [y, m, d] = value.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

interface DayCell {
  date: Date;
  currentMonth: boolean;
}

function buildGrid(year: number, month: number): DayCell[] {
  const cells: DayCell[] = [];
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);

  // leading days from prev month
  for (let i = 0; i < first.getDay(); i++) {
    cells.push({
      date: new Date(year, month, 1 - (first.getDay() - i)),
      currentMonth: false,
    });
  }
  // current month
  for (let d = 1; d <= last.getDate(); d++) {
    cells.push({ date: new Date(year, month, d), currentMonth: true });
  }
  // trailing days from next month
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let i = 1; i <= trailing; i++) {
    cells.push({ date: new Date(year, month + 1, i), currentMonth: false });
  }
  return cells;
}

export class CalendarPicker extends LitElement {
  static styles = css`
    button:focus,
    button:focus-visible {
      outline: none;
    }
    :host {
      position: relative;
      display: inline-block;
    }
    .trigger {
      border: none;
      background: transparent;
      font-family: inherit;
      font-size: 14px;
      color: rgba(25, 25, 25, 0.4);
      cursor: pointer;
      outline: none;
      padding: 0;
      transition: color 200ms;
    }
    .trigger:hover {
      color: #222222;
    }

    /* popover */
    .popover {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      z-index: 100;
      background: #ffffff;
      border: 1px solid rgba(25, 25, 25, 0.1);
      border-radius: 12px;
      box-shadow: 0 5px 18px rgba(34, 34, 34, 0.2);
      padding: 12px;
      width: 280px;
      box-sizing: border-box;
    }

    /* month nav */
    .month-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 34px;
      margin-bottom: 8px;
    }
    .month-nav .label {
      font-size: 14px;
      font-weight: 600;
      color: #222222;
    }
    .nav-btn {
      border: none;
      background: transparent;
      cursor: pointer;
      width: 28px;
      height: 28px;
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
    .nav-btn svg {
      width: 16px;
      height: 16px;
      display: block;
    }

    /* grid */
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
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      color: #222222;
      cursor: pointer;
      border-radius: 50%;
      border: none;
      background: transparent;
      font-family: inherit;
      transition: background 200ms;
    }
    .day:hover:not(.selected) {
      background: rgba(25, 25, 25, 0.06);
    }
    .day.other-month {
      color: rgba(25, 25, 25, 0.4);
    }
    .day.today:not(.selected) {
      color: #407ADD;
      font-weight: 600;
    }
    .day.selected {
      background: #407ADD;
      color: #ffffff;
      font-weight: 600;
    }
  `;

  @property({ type: String }) value = toYMD(new Date());

  @state() private open = false;
  @state() private viewYear = 0;
  @state() private viewMonth = 0;

  private _outsideHandler = (e: MouseEvent) => {
    if (!e.composedPath().includes(this)) {
      this.open = false;
    }
  };

  override connectedCallback() {
    super.connectedCallback();
    document.addEventListener('click', this._outsideHandler);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('click', this._outsideHandler);
  }

  private openCalendar() {
    if (this.open) {
      this.open = false;
      return;
    }
    const d = parseYMD(this.value);
    this.viewYear = d.getFullYear();
    this.viewMonth = d.getMonth();
    this.open = true;
  }

  private prevMonth() {
    if (this.viewMonth === 0) {
      this.viewYear--;
      this.viewMonth = 11;
    } else {
      this.viewMonth--;
    }
  }

  private nextMonth() {
    if (this.viewMonth === 11) {
      this.viewYear++;
      this.viewMonth = 0;
    } else {
      this.viewMonth++;
    }
  }

  private selectDay(date: Date) {
    const val = toYMD(date);
    this.value = val;
    this.open = false;
    this.dispatchEvent(
      new CustomEvent<string>('date-change', {
        detail: val,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private renderPopover() {
    const today = toYMD(new Date());
    const cells = buildGrid(this.viewYear, this.viewMonth);

    return html`
      <div class="popover" @click=${(e: Event) => e.stopPropagation()}>
        <div class="month-nav">
          <button class="nav-btn" @click=${this.prevMonth}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="10 4 6 8 10 12"/>
            </svg>
          </button>
          <span class="label">${this.viewYear}년 ${this.viewMonth + 1}월</span>
          <button class="nav-btn" @click=${this.nextMonth}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="6 4 10 8 6 12"/>
            </svg>
          </button>
        </div>
        <div class="grid">
          ${DAY_LABELS.map((l) => html`<div class="day-label">${l}</div>`)}
          ${cells.map((cell) => {
            const ymd = toYMD(cell.date);
            const isSelected = ymd === this.value;
            const isToday = ymd === today;
            const cls = [
              'day',
              !cell.currentMonth ? 'other-month' : '',
              isToday ? 'today' : '',
              isSelected ? 'selected' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return html`
              <button class=${cls} @click=${() => this.selectDay(cell.date)}>
                ${cell.date.getDate()}
              </button>
            `;
          })}
        </div>
      </div>
    `;
  }

  render() {
    return html`
      <button class="trigger" @click=${this.openCalendar}>
        ${formatLabel(this.value)}
      </button>
      ${this.open ? this.renderPopover() : ''}
    `;
  }
}

customElements.define('calendar-picker', CalendarPicker);
