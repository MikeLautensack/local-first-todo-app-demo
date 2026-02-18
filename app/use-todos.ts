"use client";

import { useSubscribe } from "replicache-react";
import { useReplicache } from "./replicache-provider";
import type { Todo } from "./types";

export function useTodos(): Todo[] {
  const rep = useReplicache();

  const todos = useSubscribe(
    rep,
    async (tx) => {
      const entries = await tx.scan({ prefix: "todo/" }).entries().toArray();
      return entries.map(([, value]) => value as unknown as Todo);
    },
    { default: [] },
  );

  return todos.sort((a, b) => a.sortOrder - b.sortOrder);
}
