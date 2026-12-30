import { LitElement, html, css } from 'lit';
import { property } from 'lit/decorators.js';

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getWeekDays(dateStr: string): Date[] {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const sun = new Date(y, m - 1, d - date.getDay());
  return Array.from({ length: 7 }, (_, i) => new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + i));
}

export class WeekStrip extends LitElement {
  static styles = css`
    :host {
      display: block;
      border-bottom: 1px solid rgba(25, 25, 25, 0.05);
    }
    .strip {
      display: flex;
      padding: 10px 16px 14px;
    }
    .day-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      padding: 2px 0;
      -webkit-tap-highlight-color: transparent;
    }
    .day-label {
      font-size: 11px;
      color: rgba(25, 25, 25, 0.4);
      line-height: 1;
    }
    .day-num {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      color: #191919;
      transition: background 200ms, color 200ms;
    }
    .day-col:hover .day-num:not(.selected) {
      background: rgba(25, 25, 25, 0.06);
    }
    .day-num.today:not(.selected) {
      color: #407ADD;
      font-weight: 600;
    }
    .day-num.selected {
      background: #407ADD;
      color: #ffffff;
      font-weight: 600;
    }
    .day-label.today:not(.label-hidden) {
      color: #407ADD;
    }
  `;

  @property({ type: String }) value = '';

  private _select(dateStr: string) {
    this.dispatchEvent(new CustomEvent<string>('date-change', { detail: dateStr, bubbles: true, composed: true }));
  }

  render() {
    if (!this.value) return html``;
    const today = toYMD(new Date());
    const days = getWeekDays(this.value);
    return html`
      <div class="strip">
        ${days.map(d => {
          const ymd = toYMD(d);
          const isSelected = ymd === this.value;
          const isToday = ymd === today;
          const numClass = ['day-num', isSelected ? 'selected' : '', isToday ? 'today' : ''].filter(Boolean).join(' ');
          const labelClass = ['day-label', isToday ? 'today' : ''].filter(Boolean).join(' ');
          return html`
            <div class="day-col" @click=${() => this._select(ymd)}>
              <span class=${labelClass}>${DAY_LABELS[d.getDay()]}</span>
              <span class=${numClass}>${d.getDate()}</span>
            </div>
          `;
        })}
      </div>
    `;
  }
}

customElements.define('week-strip', WeekStrip);
