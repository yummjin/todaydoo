import type { Todo, CreateTodoDto, UpdateTodoDto } from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export async function fetchTodos(date: string): Promise<Todo[]> {
  const res = await fetch(`${BASE_URL}/todos?date=${date}`);
  if (!res.ok) {
    throw new Error(`할일 목록 조회 실패: ${res.status}`);
  }
  return res.json();
}

export async function createTodo(dto: CreateTodoDto): Promise<Todo> {
  const res = await fetch(`${BASE_URL}/todos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });
  if (!res.ok) {
    throw new Error(`할일 추가 실패: ${res.status}`);
  }
  return res.json();
}

export async function updateTodo(id: number, dto: UpdateTodoDto): Promise<Todo> {
  const res = await fetch(`${BASE_URL}/todos/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });
  if (!res.ok) {
    throw new Error(`할일 수정 실패: ${res.status}`);
  }
  return res.json();
}

export async function deleteTodo(id: number): Promise<void> {
  const res = await fetch(`${BASE_URL}/todos/${id}`, {
    method: 'DELETE',
    keepalive: true, // 실행취소 대기 중 페이지를 닫아도 삭제 요청이 전송되도록
  });
  if (!res.ok) {
    throw new Error(`할일 삭제 실패: ${res.status}`);
  }
}

export async function reorderTodos(ids: number[]): Promise<void> {
  const res = await fetch(`${BASE_URL}/todos/reorder`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) throw new Error(`순서 변경 실패: ${res.status}`);
}

export async function fetchSomedayTodos(): Promise<Todo[]> {
  return fetchTodos('someday');
}

export async function fetchTodosByMonth(month: string): Promise<Todo[]> {
  const res = await fetch(`${BASE_URL}/todos/month?month=${month}`);
  if (!res.ok) throw new Error(`월간 조회 실패: ${res.status}`);
  return res.json();
}
