import { fixture, html } from '@open-wc/testing';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { TodoApp } from './todo-app';
import './todo-app';

describe('TodoApp', () => {
  const mockTodos = [
    { id: 1, title: '할일1', date: '2026-12-21', priority: 'HIGH', done: false },
    { id: 2, title: '할일2', date: '2026-12-21', priority: 'MEDIUM', done: false },
  ];

  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    global.fetch = fetchMock;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('API가 할일 2개를 반환하면 아이템 2개가 렌더링되어야 한다', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockTodos),
    });

    const el = await fixture<TodoApp>(html`<todo-app date="2026-12-21"></todo-app>`);
    await el.updateComplete;

    const items = el.shadowRoot!.querySelectorAll('todo-item');
    expect(items).toHaveLength(2);
  });

  it('해당 날짜에 할일이 없으면 빈 상태 메시지가 표시되어야 한다', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([]),
    });

    const el = await fixture<TodoApp>(html`<todo-app date="2026-12-21"></todo-app>`);
    await el.updateComplete;

    const empty = el.shadowRoot!.querySelector('[data-empty]');
    expect(empty).not.toBeNull();
  });

  it('API 오류 시 오류 메시지가 표시되고 기존 목록이 유지되어야 한다', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockTodos),
      })
      .mockResolvedValueOnce({ ok: false, status: 500 });

    const el = await fixture<TodoApp>(html`<todo-app date="2026-12-21"></todo-app>`);
    await el.updateComplete;

    el.date = '2026-12-22';
    await el.updateComplete;

    const error = el.shadowRoot!.querySelector('[data-error]');
    expect(error).not.toBeNull();

    const items = el.shadowRoot!.querySelectorAll('todo-item');
    expect(items).toHaveLength(2);
  });
});
