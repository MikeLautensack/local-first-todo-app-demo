import { NextResponse } from "next/server";
import type {
  PatchOperation,
  PullResponseOKV1,
  ReadonlyJSONObject,
} from "replicache";
import { getTodos, getVersion } from "@/app/store";
import type { Todo } from "@/app/types";

function todoToJSONValue(todo: Todo): ReadonlyJSONObject {
  return {
    id: todo.id,
    text: todo.text,
    completed: todo.completed,
    sortOrder: todo.sortOrder,
    createdAt: todo.createdAt,
  };
}

export async function POST(request: Request) {
  const pull = await request.json();
  const fromVersion = pull.cookie ?? 0;
  const currentVersion = getVersion();

  const lastMutationIDChanges: Record<string, number> = {};

  const todos = getTodos();

  // Build patch
  const patch: PatchOperation[] = [];

  if (fromVersion === 0) {
    // First pull — send a clear + all data
    patch.push({ op: "clear" });
    for (const todo of todos) {
      patch.push({
        op: "put",
        key: `todo/${todo.id}`,
        value: todoToJSONValue(todo),
      });
    }
  } else if (fromVersion < currentVersion) {
    // Incremental pull — for this in-memory demo, we send everything
    // In production, you'd track changes per version
    for (const todo of todos) {
      patch.push({
        op: "put",
        key: `todo/${todo.id}`,
        value: todoToJSONValue(todo),
      });
    }
  }

  const response: PullResponseOKV1 = {
    cookie: currentVersion,
    lastMutationIDChanges,
    patch,
  };

  return NextResponse.json(response);
}
