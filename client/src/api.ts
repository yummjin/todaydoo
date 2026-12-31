import type { Todo, CreateTodoDto, UpdateTodoDto } from './types';
import { authFetch } from './auth';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

// ── 조회 캐시 ──────────────────────────────────────────────────────────────────
// 이미 본 날짜와 달은 캐시로 바로 보여주고, 화면은 뒤에서 새로 받아온 값으로 갱신해요.
// 쓰기 요청이 성공하면 영향을 받는 목록만 지워서 오래된 데이터가 남지 않게 해요.
// 키: `todos:<YYYY-MM-DD | someday>`, `month:<YYYY-MM>`
const cache = new Map<string, Todo[]>();
const inflight = new Map<string, Promise<Todo[]>>();
/** 키별 세대 번호. 무효화되면 올라가고, 그 전에 출발한 응답은 캐시에 쓰지 않아요 */
const generation = new Map<string, number>();

const todosKey = (date: string) => `todos:${date}`;
const monthKey = (month: string) => `month:${month}`;
const monthOf = (date: string) => (date === 'someday' ? null : date.slice(0, 7));

function getList(key: string, url: string, errorLabel: string): Promise<Todo[]> {
  const running = inflight.get(key);
  if (running) return running;

  const gen = generation.get(key) ?? 0;
  const req = authFetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`${errorLabel}: ${res.status}`);
      const data: Todo[] = await res.json();
      if ((generation.get(key) ?? 0) === gen) cache.set(key, data);
      return data;
    })
    .finally(() => {
      if (inflight.get(key) === req) inflight.delete(key);
    });
  inflight.set(key, req);
  return req;
}

function invalidate(key: string) {
  cache.delete(key);
  inflight.delete(key);
  generation.set(key, (generation.get(key) ?? 0) + 1);
}

/** 할 일이 들어있던 목록과 새로 들어갈 날짜의 목록, 그 달의 월간 데이터를 지워요 */
function invalidateTodos(ids: number[], dates: string[] = []) {
  const affected = new Set(dates);
  for (const [key, list] of cache) {
    if (!key.startsWith('todos:')) continue;
    if (list.some((t) => ids.includes(t.id))) affected.add(key.slice('todos:'.length));
  }
  for (const [key, list] of cache) {
    if (!key.startsWith('month:')) continue;
    for (const t of list) if (ids.includes(t.id)) affected.add(t.date);
  }
  for (const date of affected) {
    invalidate(todosKey(date));
    const month = monthOf(date);
    if (month) invalidate(monthKey(month));
  }
}

/** 캐시에 있는 날짜별 목록 (없으면 undefined) */
export function cachedTodos(date: string): Todo[] | undefined {
  return cache.get(todosKey(date));
}

/** 캐시에 있는 월간 목록 (없으면 undefined) */
export function cachedTodosByMonth(month: string): Todo[] | undefined {
  return cache.get(monthKey(month));
}

/** 테스트용: 캐시를 모두 비워요 */
export function clearApiCache() {
  cache.clear();
  inflight.clear();
  generation.clear();
}

// ── API ────────────────────────────────────────────────────────────────────────
export function fetchTodos(date: string): Promise<Todo[]> {
  return getList(todosKey(date), `${BASE_URL}/todos?date=${date}`, '할일 목록 조회 실패');
}

export async function createTodo(dto: CreateTodoDto): Promise<Todo> {
  const res = await authFetch(`${BASE_URL}/todos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });
  if (!res.ok) {
    throw new Error(`할일 추가 실패: ${res.status}`);
  }
  const created: Todo = await res.json();
  invalidateTodos([created.id], [created.date]);
  return created;
}

export async function updateTodo(id: number, dto: UpdateTodoDto): Promise<Todo> {
  const res = await authFetch(`${BASE_URL}/todos/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });
  if (!res.ok) {
    throw new Error(`할일 수정 실패: ${res.status}`);
  }
  const updated: Todo = await res.json();
  invalidateTodos([id], [updated.date]);
  return updated;
}

export async function deleteTodo(id: number): Promise<void> {
  const res = await authFetch(`${BASE_URL}/todos/${id}`, {
    method: 'DELETE',
    keepalive: true, // 실행취소 대기 중 페이지를 닫아도 삭제 요청이 전송되도록
  });
  if (!res.ok) {
    throw new Error(`할일 삭제 실패: ${res.status}`);
  }
  invalidateTodos([id]);
}

export async function reorderTodos(ids: number[]): Promise<void> {
  const res = await authFetch(`${BASE_URL}/todos/reorder`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) throw new Error(`순서 변경 실패: ${res.status}`);
  invalidateTodos(ids);
}

export async function fetchSomedayTodos(): Promise<Todo[]> {
  return fetchTodos('someday');
}

export function fetchTodosByMonth(month: string): Promise<Todo[]> {
  return getList(monthKey(month), `${BASE_URL}/todos/month?month=${month}`, '월간 조회 실패');
}
