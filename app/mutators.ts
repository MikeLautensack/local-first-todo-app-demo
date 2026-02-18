import type { WriteTransaction, ReadonlyJSONObject } from "replicache";
import type { Todo, TodoUpdate } from "./types";

function todoToJSON(todo: Todo): ReadonlyJSONObject {
  return { ...todo } as unknown as ReadonlyJSONObject;
}

export const mutators = {
  createTodo: async (tx: WriteTransaction, todo: Todo) => {
    await tx.set(`todo/${todo.id}`, todoToJSON(todo));
  },

  updateTodo: async (tx: WriteTransaction, update: TodoUpdate) => {
    const existing = (await tx.get(`todo/${update.id}`)) as unknown as
      | Todo
      | undefined;
    if (!existing) return;
    const updated = { ...existing, ...update };
    await tx.set(`todo/${update.id}`, todoToJSON(updated));
  },

  deleteTodo: async (tx: WriteTransaction, id: string) => {
    await tx.del(`todo/${id}`);
  },

  toggleTodo: async (tx: WriteTransaction, id: string) => {
    const existing = (await tx.get(`todo/${id}`)) as unknown as
      | Todo
      | undefined;
    if (!existing) return;
    await tx.set(
      `todo/${id}`,
      todoToJSON({ ...existing, completed: !existing.completed }),
    );
  },

  toggleAll: async (tx: WriteTransaction, completed: boolean) => {
    const todos = await tx.scan({ prefix: "todo/" }).entries().toArray();
    for (const [key, value] of todos) {
      const todo = value as unknown as Todo;
      await tx.set(key, todoToJSON({ ...todo, completed }));
    }
  },

  clearCompleted: async (tx: WriteTransaction) => {
    const todos = await tx.scan({ prefix: "todo/" }).entries().toArray();
    for (const [key, value] of todos) {
      const todo = value as unknown as Todo;
      if (todo.completed) {
        await tx.del(key);
      }
    }
  },
};

export type Mutators = typeof mutators;
