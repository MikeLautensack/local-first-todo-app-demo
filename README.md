# Local-First Todo App

A todo application built with **Next.js** and **[Replicache](https://replicache.dev)** to explore local-first architecture — where data lives on the client first, syncs in the background, and works offline by default.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

> **Note:** Requires Node.js ≥ 20.9.0 (Next.js 16 requirement).

## Project Structure

```
app/
├── types.ts                      # Todo type definitions
├── mutators.ts                   # Shared mutators (run on client AND server)
├── store.ts                      # In-memory server store (demo only)
├── replicache-provider.tsx       # React context for the Replicache instance
├── use-todos.ts                  # useTodos() reactive hook
├── components/
│   └── todo-app.tsx              # Main UI component
├── api/replicache/
│   ├── push/route.ts             # Server endpoint: receives mutations
│   └── pull/route.ts             # Server endpoint: sends state deltas
└── page.tsx                      # App entry point
```

## How Local-First Works

### The Core Idea

In a traditional CRUD app, the server is the source of truth. The client sends a request, waits for the server to respond, and then updates the UI. If the server is slow or offline, the app is broken.

In a local-first app, **the client is the primary data store**. Mutations are applied instantly to a local database (IndexedDB), the UI updates immediately, and sync with the server happens in the background. If the server is unreachable, the app keeps working.

### The Replicache Sync Protocol

Replicache implements this with three concepts:

#### 1. Shared Mutators

Mutators are functions that describe how to change data. The same mutator code runs in two places:

- **On the client (optimistic):** Applied immediately to the local IndexedDB store so the UI updates with zero latency.
- **On the server (authoritative):** Re-applied against the server database when the client pushes its mutations.

```
mutators.ts (shared)
├── Client: runs instantly against IndexedDB
└── Server: runs against Postgres/SQLite when push arrives
```

This is defined in `app/mutators.ts`. The client and server both use the exact same `createTodo`, `toggleTodo`, `deleteTodo`, etc. functions.

#### 2. Push (Client → Server)

When the client mutates data, Replicache queues the mutation and sends it to `/api/replicache/push`. The push payload looks like:

```json
{
  "clientGroupID": "abc-123",
  "mutations": [
    { "id": 1, "clientID": "client-1", "name": "createTodo", "args": { "id": "x", "text": "Buy milk", ... } },
    { "id": 2, "clientID": "client-1", "name": "toggleTodo", "args": "x" }
  ]
}
```

The server processes each mutation sequentially, tracks the `lastMutationID` per client to ensure idempotency, and bumps a global version number.

#### 3. Pull (Server → Client)

Periodically (every 5 seconds by default), Replicache calls `/api/replicache/pull` with a **cookie** (the last version the client saw). The server responds with a **patch** — a list of changes since that version:

```json
{
  "cookie": 42,
  "lastMutationIDChanges": { "client-1": 2 },
  "patch": [
    {
      "op": "put",
      "key": "todo/x",
      "value": { "id": "x", "text": "Buy milk", "completed": true }
    },
    { "op": "del", "key": "todo/y" }
  ]
}
```

When the client receives this, Replicache **rebases** any pending local mutations on top of the server's canonical state — similar to a `git rebase`.

### The Sync Timeline

```
Client                                Server
  │                                      │
  ├─ User adds "Buy milk"               │
  ├─ Mutator runs locally (instant UI)  │
  ├─ Mutation queued                     │
  │                                      │
  ├─── PUSH ──────────────────────────►  │
  │    { name: "createTodo", args: ... } │
  │                                      ├─ Server applies mutation
  │                                      ├─ Bumps version to 42
  │                                      │
  ├─── PULL (cookie: 41) ────────────►   │
  │                                      │
  ◄──── PATCH ────────────────────────   │
  │    { cookie: 42, patch: [...] }      │
  │                                      │
  ├─ Replicache rebases local state      │
  │                                      │
```

## What This Prototype Skips (and Why It Matters)

This app uses an **in-memory `Map`** as the server store (`app/store.ts`). This is intentional — it keeps the demo simple. But it means several production-critical concerns are not addressed:

### 1. Incremental Change Tracking

**The problem:** The pull endpoint currently sends _all_ todos on every pull request, regardless of what changed. This works for 10 todos, not for 10,000.

**What production requires:** A **changelog table** that records every write with a monotonically increasing version number:

```sql
CREATE TABLE replicache_changelog (
  id SERIAL PRIMARY KEY,
  version BIGINT NOT NULL,
  key TEXT NOT NULL,
  value JSONB,
  deleted BOOLEAN DEFAULT false
);
```

On pull, the server queries `WHERE version > $cookie` and returns only what changed. Every single write to your data tables must also insert a corresponding changelog entry.

### 2. Deletion Tracking (Tombstones)

**The problem:** In a normal app, `DELETE FROM todos WHERE id = ?` and you're done. In local-first, if you just delete the row, the pull endpoint has **no way to tell other clients the item was removed**. The deleted todo silently persists in their IndexedDB forever.

**What production requires:** Either:

- **Tombstone records** in the changelog: `{ key: "todo/abc", deleted: true, version: 42 }`
- Or a **separate deletion log** table

This is a concept that simply doesn't exist in normal CRUD.

### 3. Atomic Server Transactions

**The problem:** The push endpoint must do several things for each mutation: apply the data change, log it in the changelog, update the client's `lastMutationID`, and bump the global version. If any of these fail independently, the sync protocol breaks — you'll get duplicate mutations, lost changes, or phantom data.

**What production requires:** All of this in a single atomic transaction:

```sql
BEGIN;
  INSERT INTO todos (id, text, completed, sort_order, created_at)
    VALUES ($1, $2, $3, $4, $5);
  INSERT INTO replicache_changelog (version, key, value, deleted)
    VALUES ($new_version, $key, $value, false);
  UPDATE replicache_clients
    SET last_mutation_id = $mutation_id
    WHERE client_id = $client_id;
  UPDATE replicache_meta
    SET global_version = $new_version;
COMMIT;
```

That's four tables touched atomically for **one todo creation**. In normal CRUD, it's one `INSERT`.

### 4. Conflict Resolution

**The problem:** Two clients can be offline simultaneously and edit the same todo. When they reconnect:

- Client A changed the text to "Buy oat milk"
- Client B marked it as completed

With the current `{ ...existing, ...update }` spread approach, whoever pushes last wins entirely — the other client's changes are silently lost.

**What production requires:** A deliberate merge strategy:

- **Field-level merging:** Text comes from A, completed status from B
- **CRDTs:** For complex data types like rich text (using libraries like Yjs or Automerge)
- **App-specific logic:** Business rules like "completed always wins" or "most recent edit per field wins"

This is arguably the hardest part of local-first and doesn't have a one-size-fits-all solution.

### 5. Authentication & Multi-User Isolation

**The problem:** The current app has no concept of users. All data is in one shared bucket.

**What production requires:**

- Each user gets their own Replicache **client group**
- The server must validate mutations belong to the authenticated user
- Pull must filter data to only what the requesting user should see
- Shared/collaborative data needs careful access control in the sync layer

### Summary: Normal CRUD vs Local-First

| Concern            | Normal CRUD                         | Local-First                                                     |
| ------------------ | ----------------------------------- | --------------------------------------------------------------- |
| Where data lives   | Server only                         | Client (IndexedDB) + Server                                     |
| Read data          | `SELECT *` from server              | Subscribe to local store, pull deltas in background             |
| Write data         | POST to server, wait, update UI     | Mutate locally (instant), push in background                    |
| Delete data        | `DELETE` row                        | Delete + write tombstone to changelog                           |
| Offline support    | App breaks                          | App keeps working                                               |
| Each write touches | 1 table                             | Data table + changelog + client tracking + version (atomically) |
| Conflicts          | Don't happen (server is gatekeeper) | Must define and implement a merge strategy                      |
| Client state       | Stateless                           | Server tracks `lastMutationID` per client                       |

## Going to Production

To take this beyond a prototype:

1. **Replace `store.ts`** with a real database (Postgres, SQLite, Turso, etc.)
2. **Add a changelog table** for incremental pull with tombstones
3. **Make push mutations transactional** (data + changelog + client tracking in one transaction)
4. **Add authentication** and scope data per user
5. **Get a Replicache license key** at [replicache.dev](https://replicache.dev) and set `NEXT_PUBLIC_REPLICACHE_LICENSE_KEY`
6. **Decide on conflict resolution** strategy for your domain

## Learn More

- [Replicache Documentation](https://doc.replicache.dev/)
- [Replicache Design Document](https://doc.replicache.dev/concepts/how-it-works)
- [Local-First Software](https://www.inkandswitch.com/local-first/) — the Ink & Switch paper that started it all
