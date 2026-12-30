import { LitElement, html, css } from 'lit';
import { property } from 'lit/decorators.js';

export type NavView = 'today' | 'month';

export class BottomNav extends LitElement {
  static styles = css`
    button:focus,
    button:focus-visible {
      outline: none;
    }
    :host {
      display: block;
      border-top: 1px solid rgba(25, 25, 25, 0.05);
      background: #ffffff;
      box-shadow: 0 -2px 12px rgba(34, 34, 34, 0.05);
    }
    nav {
      display: flex;
      height: 60px;
    }
    button {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      border: none;
      background: transparent;
      cursor: pointer;
      color: rgba(25, 25, 25, 0.4);
      font-family: inherit;
      font-size: 11px;
      transition: color 200ms;
      padding: 0;
      -webkit-tap-highlight-color: transparent;
    }
    button.active {
      color: #407ADD;
    }
    button svg {
      width: 20px;
      height: 20px;
      display: block;
    }
  `;

  @property({ type: String }) view: NavView = 'today';

  private _emit(v: NavView) {
    this.dispatchEvent(new CustomEvent<NavView>('view-change', { detail: v, bubbles: true, composed: true }));
  }

  render() {
    return html`
      <nav>
        <button class=${this.view === 'today' ? 'active' : ''} @click=${() => this._emit('today')}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="14" height="14" rx="2"/>
            <line x1="3" y1="8" x2="17" y2="8"/>
            <line x1="7" y1="2" x2="7" y2="6"/>
            <line x1="13" y1="2" x2="13" y2="6"/>
          </svg>
          오늘
        </button>
        <button class=${this.view === 'month' ? 'active' : ''} @click=${() => this._emit('month')}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="2" width="7" height="7" rx="1.5"/>
            <rect x="11" y="2" width="7" height="7" rx="1.5"/>
            <rect x="2" y="11" width="7" height="7" rx="1.5"/>
            <rect x="11" y="11" width="7" height="7" rx="1.5"/>
          </svg>
          월간
        </button>
      </nav>
    `;
  }
}

customElements.define('bottom-nav', BottomNav);
