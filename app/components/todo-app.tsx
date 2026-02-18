"use client";

import React, { useState } from "react";
import { nanoid } from "nanoid";
import { useReplicache } from "@/app/replicache-provider";
import { useTodos } from "@/app/use-todos";
import type { Todo } from "@/app/types";

type Filter = "all" | "active" | "completed";

function TodoItem({
  todo,
  onToggle,
  onDelete,
  onUpdate,
}: {
  todo: Todo;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(todo.text);

  const handleSubmit = () => {
    const trimmed = editText.trim();
    if (trimmed) {
      onUpdate(todo.id, trimmed);
      setEditing(false);
    } else {
      onDelete(todo.id);
    }
  };

  return (
    <li
      className={`group flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800 transition-colors ${
        todo.completed ? "opacity-60" : ""
      }`}
    >
      <button
        onClick={() => onToggle(todo.id)}
        className={`shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
          todo.completed
            ? "bg-emerald-500 border-emerald-500 text-white"
            : "border-gray-300 dark:border-gray-600 hover:border-emerald-400"
        }`}
        aria-label={todo.completed ? "Mark as incomplete" : "Mark as complete"}
      >
        {todo.completed && (
          <svg
            className="w-3 h-3"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={3}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 13l4 4L19 7"
            />
          </svg>
        )}
      </button>

      {editing ? (
        <input
          type="text"
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          onBlur={handleSubmit}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSubmit();
            if (e.key === "Escape") {
              setEditText(todo.text);
              setEditing(false);
            }
          }}
          className="flex-1 bg-transparent border-b-2 border-emerald-500 outline-none py-0.5 text-foreground"
          autoFocus
        />
      ) : (
        <span
          onDoubleClick={() => {
            setEditing(true);
            setEditText(todo.text);
          }}
          className={`flex-1 cursor-pointer select-none ${
            todo.completed ? "line-through text-gray-400" : ""
          }`}
        >
          {todo.text}
        </span>
      )}

      <button
        onClick={() => onDelete(todo.id)}
        className="shrink-0 opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 transition-opacity p-1"
        aria-label="Delete todo"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </li>
  );
}

export default function TodoApp() {
  const rep = useReplicache();
  const todos = useTodos();
  const [newTodoText, setNewTodoText] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const activeTodos = todos.filter((t) => !t.completed);
  const completedTodos = todos.filter((t) => t.completed);

  const filteredTodos =
    filter === "all"
      ? todos
      : filter === "active"
        ? activeTodos
        : completedTodos;

  const handleAddTodo = async () => {
    const text = newTodoText.trim();
    if (!text) return;

    const todo: Todo = {
      id: nanoid(),
      text,
      completed: false,
      sortOrder:
        todos.length > 0 ? Math.max(...todos.map((t) => t.sortOrder)) + 1 : 0,
      createdAt: Date.now(),
    };

    setNewTodoText("");
    await rep.mutate.createTodo(todo);
  };

  const handleToggle = async (id: string) => {
    await rep.mutate.toggleTodo(id);
  };

  const handleDelete = async (id: string) => {
    await rep.mutate.deleteTodo(id);
  };

  const handleUpdate = async (id: string, text: string) => {
    await rep.mutate.updateTodo({ id, text });
  };

  const handleToggleAll = async () => {
    const allCompleted = activeTodos.length === 0;
    await rep.mutate.toggleAll(!allCompleted);
  };

  const handleClearCompleted = async () => {
    await rep.mutate.clearCompleted();
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900 py-12 px-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-foreground tracking-tight">
            todos
          </h1>
          <p className="text-sm text-gray-400 mt-2 flex items-center justify-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            local-first with Replicache
          </p>
        </div>

        {/* Main card */}
        <div className="bg-white dark:bg-gray-900 rounded-xl shadow-lg border border-gray-200 dark:border-gray-800 overflow-hidden">
          {/* Input area */}
          <div className="flex items-center border-b border-gray-200 dark:border-gray-800">
            {todos.length > 0 && (
              <button
                onClick={handleToggleAll}
                className={`px-4 py-4 transition-colors ${
                  activeTodos.length === 0
                    ? "text-emerald-500"
                    : "text-gray-300 dark:text-gray-600 hover:text-gray-500"
                }`}
                aria-label="Toggle all"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>
            )}
            <input
              type="text"
              value={newTodoText}
              onChange={(e) => setNewTodoText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddTodo();
              }}
              placeholder="What needs to be done?"
              className="flex-1 px-4 py-4 text-lg bg-transparent outline-none placeholder-gray-400 text-foreground"
              autoFocus
            />
          </div>

          {/* Todo list */}
          {filteredTodos.length > 0 && (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {filteredTodos.map((todo) => (
                <TodoItem
                  key={todo.id}
                  todo={todo}
                  onToggle={handleToggle}
                  onDelete={handleDelete}
                  onUpdate={handleUpdate}
                />
              ))}
            </ul>
          )}

          {/* Empty state */}
          {todos.length === 0 && (
            <div className="py-12 text-center text-gray-400">
              <svg
                className="w-12 h-12 mx-auto mb-3 opacity-50"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
              <p>No todos yet. Add one above!</p>
            </div>
          )}

          {/* Footer */}
          {todos.length > 0 && (
            <div className="flex items-center justify-between px-4 py-3 text-sm text-gray-500 border-t border-gray-200 dark:border-gray-800">
              <span>
                {activeTodos.length} item{activeTodos.length !== 1 ? "s" : ""}{" "}
                left
              </span>

              <div className="flex gap-1">
                {(["all", "active", "completed"] as Filter[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-2.5 py-1 rounded-md capitalize transition-colors ${
                      filter === f
                        ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-medium"
                        : "hover:bg-gray-100 dark:hover:bg-gray-800"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <button
                onClick={handleClearCompleted}
                className={`hover:underline transition-opacity ${
                  completedTodos.length > 0
                    ? "opacity-100"
                    : "opacity-0 pointer-events-none"
                }`}
              >
                Clear completed
              </button>
            </div>
          )}
        </div>

        {/* Info */}
        <p className="text-center text-xs text-gray-400 mt-6">
          Double-click a todo to edit • Data syncs locally with Replicache
        </p>
      </div>
    </div>
  );
}
