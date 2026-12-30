export type Priority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface Todo {
  id: number;
  title: string;
  date: string;
  priority: Priority;
  done: boolean;
}

export interface CreateTodoDto {
  title: string;
  date: string;
  priority: Priority;
}

export interface UpdateTodoDto {
  title?: string;
  priority?: Priority;
  done?: boolean;
  date?: string;
}
