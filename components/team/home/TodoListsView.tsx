"use client";

import Link from "next/link";
import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { linkClass, PLANNER_PATH, primaryButton } from "@/components/team/social/shared";
import { lookTitle } from "@/components/admin/look/styles";
import { addTodo, removeTodo, setTodoDone, type Todo, type TodoLists } from "@/lib/team/messageBoard";
import { formatDay, todayInReno } from "@/lib/team/socialPlanner";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { usePress, type Act } from "./act";

const card = "flex flex-col gap-4 rounded-[16px] border border-[#dbe0d9] bg-white p-5";

/** Your own to-do list, shut until your messages are ticked. Admins also see and add to everyone's. */
export default function TodoListsView({ lists, toRead, act }: { lists: TodoLists; toRead: number; act: Act }) {
  return (
    <>
      <section aria-labelledby="todo-title" className={card}>
        <h3 id="todo-title" className={lookTitle}>
          Your To-Do List
        </h3>
        {lists.locked ? (
          <p className="rounded-[8px] bg-[#f1ede4] px-4 py-3 font-body text-[15px] text-[#423926]">
            <span aria-hidden="true">🔒 </span>
            Read and tick {toRead === 1 ? "the message" : `the ${toRead} messages`} above and your list opens.
            {lists.open_count > 0 && ` ${lists.open_count} ${lists.open_count === 1 ? "thing is" : "things are"} waiting on it.`}
          </p>
        ) : (
          <>
            <TodoItems todos={lists.mine} empty="Nothing on your list." act={act} />
            <AddTodo id="mine" label="Add to your list" act={act} />
          </>
        )}
      </section>

      {lists.others.length > 0 && (
        <section aria-labelledby="team-todo-title" className={card}>
          <h3 id="team-todo-title" className={lookTitle}>
            Everyone&apos;s To-Do Lists
          </h3>
          {lists.others.map(({ user_id, name, todos }) => {
            const open = todos.filter((todo) => !todo.done_at).length;
            return (
              <details key={user_id} className="border-t border-[#dbe0d9] pt-3">
                <summary className="cursor-pointer font-body text-[15px] text-[#423926]">
                  <span className="font-semibold">{name}</span> <span className="text-[#596155]">({open} to do)</span>
                </summary>
                <div className="flex flex-col gap-4 pt-3">
                  <TodoItems todos={todos} empty={`Nothing on ${name}'s list.`} act={act} />
                  <AddTodo id={user_id} label={`Add to ${name}'s list`} assignedTo={user_id} act={act} />
                </div>
              </details>
            );
          })}
        </section>
      )}
    </>
  );
}

function TodoItems({ todos, empty, act }: { todos: Todo[]; empty: string; act: Act }) {
  if (todos.length === 0) return <p className="font-body text-[14px] text-[#596155]">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {todos.map((todo) => (
        <TodoItem key={todo.id} todo={todo} act={act} />
      ))}
    </ul>
  );
}

/** `canTick` is false for someone else's job, which only they or an admin can tick. */
export function TodoItem({ todo, act, canTick = true }: { todo: Todo; act: Act; canTick?: boolean }) {
  const { busy, press } = usePress(act);
  const done = todo.done_at !== null;
  const late = !done && todo.due_date !== null && todo.due_date < todayInReno();
  return (
    <li className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-1">
      <label className={`flex items-start gap-3 font-body text-[15px] text-[#423926] ${canTick ? "cursor-pointer" : ""}`}>
        <input type="checkbox" checked={busy ? !done : done} disabled={busy || !canTick} onChange={() => press((t) => setTodoDone(t, todo.id, !done))} className="mt-[3px] size-4 flex-shrink-0 accent-[#2c4a34]" />
        <span>
          <span className={done ? "text-[#7a6a4d] line-through" : ""}>{todo.title}</span>
          <span className="flex flex-wrap gap-x-2 text-[13px] text-[#596155]">
            {todo.due_date && <span className={late ? "font-semibold text-red-700" : ""}>{late ? "Was due" : "Due"} {formatDay(todo.due_date)}</span>}
            {todo.from && <span>From {todo.from}</span>}
          </span>
        </span>
      </label>
      {todo.posts.length > 0 && (
        <ul aria-label="Posts it's for" className="flex flex-wrap gap-x-4 gap-y-1 pl-7 font-body text-[13px]">
          {todo.posts.map((post) => (
            <li key={post.id}>
              <Link href={`${PLANNER_PATH}?post=${post.id}${todo.campaign_id ? `&view=campaign&campaign=${todo.campaign_id}` : ""}`} className={linkClass}>
                {post.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
      </div>
      {todo.can_remove && (
        <button type="button" disabled={busy} aria-label={`Remove: ${todo.title}`} onClick={() => press((t) => removeTodo(t, todo.id))} className={`${linkClass} cursor-pointer font-body text-[13px]`}>
          Remove
        </button>
      )}
    </li>
  );
}

function AddTodo({ id, label, assignedTo, act }: { id: string; label: string; assignedTo?: string; act: Act }) {
  const form = useFormSubmit({ idPrefix: `todo-${id}-`, fields: { title: "What needs doing", due_date: "Due" } });
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  return (
    <form
      aria-label={label}
      onSubmit={form.handleSubmit(async () => {
        await act((t) => addTodo(t, { title, due_date: due || undefined, assigned_to: assignedTo }));
        setTitle("");
        setDue("");
      })}
      className="flex flex-col gap-3 rounded-[10px] bg-[#faf6e9] p-4"
    >
      <ErrorSummary {...form.summary} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <FormField label={label} {...form.field("title")} value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} className="flex-1" />
        <FormField label="Due (optional)" type="date" {...form.field("due_date")} value={due} onChange={(e) => setDue(e.target.value)} className="sm:w-[180px]" />
      </div>
      <button type="submit" disabled={form.submitting} className={`${primaryButton} self-start`}>
        {form.submitting ? "Adding…" : "Add"}
      </button>
    </form>
  );
}
