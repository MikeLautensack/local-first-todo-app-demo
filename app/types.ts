export interface Todo {
  id: string;
  text: string;
  completed: boolean;
  sortOrder: number;
  createdAt: number;
}

export type TodoUpdate = Partial<Omit<Todo, "id">> & { id: string };
