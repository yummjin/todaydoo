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

  // C1
  it('API가 할일 2개를 반환하면 아이템 2개가 렌더링되어야 한다', async () => {
    // given
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockTodos),
    });

    // when
    const el = await fixture<TodoApp>(html`<todo-app date="2026-12-21"></todo-app>`);
    await el.updateComplete;

    // then
    const items = el.shadowRoot!.querySelectorAll('todo-item');
    expect(items).toHaveLength(2);
  });

  // C4
  it('해당 날짜에 할일이 없으면 빈 상태 메시지가 표시되어야 한다', async () => {
    // given
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([]),
    });

    // when
    const el = await fixture<TodoApp>(html`<todo-app date="2026-12-21"></todo-app>`);
    await el.updateComplete;

    // then
    const empty = el.shadowRoot!.querySelector('[data-empty]');
    expect(empty).not.toBeNull();
  });

  // C5
  it('API 오류 시 오류 메시지가 표시되고 기존 목록이 유지되어야 한다', async () => {
    // given — 첫 번째 호출은 성공
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockTodos),
      })
      // 두 번째 호출(날짜 변경)은 실패
      .mockResolvedValueOnce({ ok: false, status: 500 });

    const el = await fixture<TodoApp>(html`<todo-app date="2026-12-21"></todo-app>`);
    await el.updateComplete;

    // when
    el.date = '2026-12-22';
    await el.updateComplete;

    // then
    const error = el.shadowRoot!.querySelector('[data-error]');
    expect(error).not.toBeNull();

    const items = el.shadowRoot!.querySelectorAll('todo-item');
    expect(items).toHaveLength(2); // 기존 목록 유지
  });
});
