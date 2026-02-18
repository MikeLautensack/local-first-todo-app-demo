"use client";

import React, {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Replicache } from "replicache";
import { mutators, type Mutators } from "./mutators";

const ReplicacheContext = createContext<Replicache<Mutators> | null>(null);

export function useReplicache(): Replicache<Mutators> {
  const rep = useContext(ReplicacheContext);
  if (!rep) {
    throw new Error("useReplicache must be used within a ReplicacheProvider");
  }
  return rep;
}

// Module-level singleton
let replicacheInstance: Replicache<Mutators> | null = null;

function getOrCreateReplicache(): Replicache<Mutators> {
  if (!replicacheInstance) {
    replicacheInstance = new Replicache({
      name: "local-first-todo",
      licenseKey:
        process.env.NEXT_PUBLIC_REPLICACHE_LICENSE_KEY ||
        "l0000000000000000000000000000000",
      pushURL: "/api/replicache/push",
      pullURL: "/api/replicache/pull",
      mutators,
      pullInterval: 5000,
    });
  }
  return replicacheInstance;
}

const subscribe = () => () => {};
const getSnapshot = () => getOrCreateReplicache();
const getServerSnapshot = (): Replicache<Mutators> | null => null;

export function ReplicacheProvider({ children }: { children: ReactNode }) {
  const rep = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (!rep) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <ReplicacheContext.Provider value={rep}>
      {children}
    </ReplicacheContext.Provider>
  );
}
