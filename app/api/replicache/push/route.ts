import { NextResponse } from "next/server";
import type { Todo } from "@/app/types";
import {
  getTodo,
  putTodo,
  deleteTodo as deleteFromStore,
  getTodos,
  incrementVersion,
  getLastMutationID,
  setLastMutationID,
} from "@/app/store";

interface Mutation {
  id: number;
  clientID: string;
  name: string;
  args: unknown;
}

interface PushRequest {
  clientGroupID: string;
  mutations: Mutation[];
}

export async function POST(request: Request) {
  const push: PushRequest = await request.json();

  const lastMutationIDChanges: Record<string, number> = {};

  for (const mutation of push.mutations) {
    const { id, clientID, name, args } = mutation;

    const expectedMutationID = getLastMutationID(clientID) + 1;

    if (id < expectedMutationID) {
      // Mutation already processed — skip
      console.log(`Skipping already processed mutation ${id} for ${clientID}`);
      continue;
    }

    if (id > expectedMutationID) {
      // Mutation from the future — error
      throw new Error(
        `Mutation ${id} is from the future. Expected ${expectedMutationID}`,
      );
    }

    // Apply the mutation on the server
    switch (name) {
      case "createTodo": {
        const todo = args as Todo;
        putTodo(todo);
        break;
      }
      case "updateTodo": {
        const update = args as Partial<Todo> & { id: string };
        const existing = getTodo(update.id);
        if (existing) {
          putTodo({ ...existing, ...update });
        }
        break;
      }
      case "deleteTodo": {
        const id = args as string;
        deleteFromStore(id);
        break;
      }
      case "toggleTodo": {
        const id = args as string;
        const existing = getTodo(id);
        if (existing) {
          putTodo({ ...existing, completed: !existing.completed });
        }
        break;
      }
      case "toggleAll": {
        const completed = args as boolean;
        const todos = getTodos();
        for (const todo of todos) {
          putTodo({ ...todo, completed });
        }
        break;
      }
      case "clearCompleted": {
        const todos = getTodos();
        for (const todo of todos) {
          if (todo.completed) {
            deleteFromStore(todo.id);
          }
        }
        break;
      }
      default:
        console.warn(`Unknown mutation: ${name}`);
    }

    setLastMutationID(clientID, id);
    lastMutationIDChanges[clientID] = id;
  }

  incrementVersion();

  return NextResponse.json({});
}
