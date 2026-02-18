// In-memory server-side store for demo purposes.
// In production, replace with a real database (Postgres, SQLite, etc.).

import type { Todo } from "./types";

interface ServerState {
  todos: Map<string, Todo>;
  version: number;
  lastMutationIDs: Map<string, number>;
}

const state: ServerState = {
  todos: new Map(),
  version: 0,
  lastMutationIDs: new Map(),
};

export function getTodos(): Todo[] {
  return Array.from(state.todos.values());
}

export function getTodo(id: string): Todo | undefined {
  return state.todos.get(id);
}

export function putTodo(todo: Todo): void {
  state.todos.set(todo.id, todo);
}

export function deleteTodo(id: string): void {
  state.todos.delete(id);
}

export function getVersion(): number {
  return state.version;
}

export function incrementVersion(): number {
  return ++state.version;
}

export function getLastMutationID(clientID: string): number {
  return state.lastMutationIDs.get(clientID) ?? 0;
}

export function setLastMutationID(clientID: string, id: number): void {
  state.lastMutationIDs.set(clientID, id);
}
