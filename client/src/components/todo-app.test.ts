import { fixture, html } from '@open-wc/testing';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { TodoApp } from './todo-app';
import { clearApiCache } from '../api';

import './todo-app';

describe('TodoApp', () => {
  const mockTodos = [
    { id: 1, title: '할일1', date: '2026-12-21', priority: 'HIGH', done: false },
    { id: 2, title: '할일2', date: '2026-12-21', priority: 'MEDIUM', done: false },
  ];

  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    clearApiCache();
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

  it('캐시된 날짜를 다시 불러오다 실패하면 목록은 유지되고 오류 토스트가 표시되어야 한다', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('date=2026-12-22')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve(mockTodos) });
    });

    const el = await fixture<TodoApp>(html`<todo-app date="2026-12-21"></todo-app>`);
    await el.updateComplete;

    el.date = '2026-12-22';
    await el.updateComplete;

    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    el.date = '2026-12-21';
    await el.updateComplete;

    const toast = el.shadowRoot!.querySelector('.toast[data-error]');
    expect(toast).not.toBeNull();
    expect(el.shadowRoot!.querySelector('.error-state')).toBeNull();

    const items = el.shadowRoot!.querySelectorAll('todo-item');
    expect(items).toHaveLength(2);
  });

  it('처음 여는 날짜를 불러오다 실패하면 오류 배너가 표시되어야 한다', async () => {
    // /auth/refresh는 성공 처리해 _authenticated = true로 만들고,
    // 투두 로드만 실패시켜 .error-state 렌더 확인
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('/auth/refresh')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ accessToken: 'tok' }) });
      }
      return Promise.resolve({ ok: false, status: 500 });
    });

    const el = await fixture<TodoApp>(html`<todo-app date="2026-12-21"></todo-app>`);
    await el.updateComplete;

    expect(el.shadowRoot!.querySelector('.error-state')).not.toBeNull();
    expect(el.shadowRoot!.querySelectorAll('todo-item')).toHaveLength(0);
  });
});
