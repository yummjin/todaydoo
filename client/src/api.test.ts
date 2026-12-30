// @vitest-environment node
import { vi, describe, it, expect, beforeEach } from 'vitest';
import {
  fetchTodos, fetchTodosByMonth, cachedTodos, cachedTodosByMonth,
  createTodo, updateTodo, deleteTodo, reorderTodos, clearApiCache,
} from './api';
import type { Todo } from './types';

const todo = (id: number, date: string): Todo =>
  ({ id, title: `할일${id}`, date, priority: 'MEDIUM', done: false });

const ok = (body: unknown) => ({ ok: true, json: () => Promise.resolve(body) });

describe('api 조회 캐시', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    clearApiCache();
    fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('조회한 날짜 목록을 캐시에 담는다', async () => {
    fetchMock.mockResolvedValue(ok([todo(1, '2026-12-31')]));
    expect(cachedTodos('2026-12-31')).toBeUndefined();
    await fetchTodos('2026-12-31');
    expect(cachedTodos('2026-12-31')).toEqual([todo(1, '2026-12-31')]);
  });

  it('같은 키로 동시에 들어온 조회는 요청 하나로 합친다', async () => {
    fetchMock.mockResolvedValue(ok([]));
    await Promise.all([fetchTodos('2026-12-31'), fetchTodos('2026-12-31')]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('실패한 조회는 캐시에 담지 않는다', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    await expect(fetchTodos('2026-12-31')).rejects.toThrow('500');
    expect(cachedTodos('2026-12-31')).toBeUndefined();
  });

  it('추가하면 그 날짜와 그 달의 캐시를 지운다', async () => {
    fetchMock
      .mockResolvedValueOnce(ok([]))
      .mockResolvedValueOnce(ok([]))
      .mockResolvedValueOnce(ok(todo(9, '2026-12-31')));
    await fetchTodos('2026-12-31');
    await fetchTodosByMonth('2026-12');
    await createTodo({ title: 'x', date: '2026-12-31', priority: 'LOW' });
    expect(cachedTodos('2026-12-31')).toBeUndefined();
    expect(cachedTodosByMonth('2026-12')).toBeUndefined();
  });

  it('날짜를 옮기면 이전 날짜와 새 날짜의 캐시를 모두 지운다', async () => {
    fetchMock
      .mockResolvedValueOnce(ok([todo(1, '2026-12-30')]))
      .mockResolvedValueOnce(ok([todo(2, '2027-01-01')]))
      .mockResolvedValueOnce(ok([todo(3, '2026-12-29')]))
      .mockResolvedValueOnce(ok(todo(1, '2027-01-01')));
    await fetchTodos('2026-12-30');
    await fetchTodos('2027-01-01');
    await fetchTodos('2026-12-29');
    await updateTodo(1, { date: '2027-01-01' });
    expect(cachedTodos('2026-12-30')).toBeUndefined();
    expect(cachedTodos('2027-01-01')).toBeUndefined();
    expect(cachedTodos('2026-12-29')).toEqual([todo(3, '2026-12-29')]);
  });

  it('삭제와 순서 변경은 해당 할 일이 있던 목록만 지운다', async () => {
    fetchMock
      .mockResolvedValueOnce(ok([todo(1, '2026-12-30')]))
      .mockResolvedValueOnce(ok([todo(2, 'someday')]))
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: true });
    await fetchTodos('2026-12-30');
    await fetchTodos('someday');
    await deleteTodo(1);
    expect(cachedTodos('2026-12-30')).toBeUndefined();
    expect(cachedTodos('someday')).toBeDefined();
    await reorderTodos([2]);
    expect(cachedTodos('someday')).toBeUndefined();
  });

  it('무효화 전에 출발한 조회 응답은 캐시에 쓰지 않는다', async () => {
    let resolveList!: (v: unknown) => void;
    fetchMock
      .mockReturnValueOnce(new Promise((r) => { resolveList = r; }))
      .mockResolvedValueOnce(ok(todo(5, '2026-12-31')));
    const stale = fetchTodos('2026-12-31');
    await createTodo({ title: 'x', date: '2026-12-31', priority: 'LOW' });
    resolveList(ok([]));
    await stale;
    expect(cachedTodos('2026-12-31')).toBeUndefined();
  });
});
