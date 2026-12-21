import { fixture, html } from '@open-wc/testing';
import { vi, describe, it, expect } from 'vitest';
import type { TodoForm } from './todo-form';
import './todo-form';

describe('TodoForm', () => {
  // C2
  it('title 입력이 없으면 추가 버튼이 비활성화되어야 한다', async () => {
    // given / when
    const el = await fixture<TodoForm>(html`<todo-form date="2026-12-21"></todo-form>`);
    await el.updateComplete;

    // then
    const btn = el.shadowRoot!.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(btn?.disabled).toBe(true);
  });

  // C3
  it('title을 1자 이상 입력하면 추가 버튼이 활성화되어야 한다', async () => {
    // given
    const el = await fixture<TodoForm>(html`<todo-form date="2026-12-21"></todo-form>`);
    await el.updateComplete;

    // when
    const input = el.shadowRoot!.querySelector<HTMLInputElement>('input[name="title"]')!;
    input.value = '새 할일';
    input.dispatchEvent(new Event('input'));
    await el.updateComplete;

    // then
    const btn = el.shadowRoot!.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(btn?.disabled).toBe(false);
  });
});
