"use client";

import { useToast } from "@/components/dashboard/ToastProvider";
import { LoadError } from "@/components/team/social/shared";
import { useToken } from "@/lib/auth";
import { getBoard, getTodoLists, notifyBoardChanged } from "@/lib/team/messageBoard";
import { useApiResource } from "@/lib/useApiResource";
import type { Act } from "./act";
import MessageBoardView from "./MessageBoardView";
import TodoListsView from "./TodoListsView";

async function load(token: string) {
  const [board, todos] = await Promise.all([getBoard(token), getTodoLists(token)]);
  return { board, todos };
}

/**
 * The top of Team home: messages to read and tick, then your to-do list. The two load
 * together after every change, because the last tick is what opens the list.
 */
export default function TeamToday() {
  const token = useToken();
  const toast = useToast();
  const { data, loading, error, refetch, setData } = useApiResource(load);

  const act: Act = async (action, done) => {
    if (!token) return;
    await action(token);
    if (done) toast.success(done);
    notifyBoardChanged();
    // Waited for, so a box stays ticked until the new lists are on screen.
    await load(token).then(setData, refetch);
  };

  if (!data) return error ? <LoadError message={error} retry={refetch} /> : <p className="font-body text-[14px] text-[#596155]">Loading…</p>;
  return (
    <>
      {error && !loading && <LoadError message={error} retry={refetch} />}
      <div className="grid grid-cols-1 items-start gap-8 min-[1600px]:grid-cols-[1.6fr_1fr]">
        <MessageBoardView board={data.board} act={act} />
        <div className="flex min-w-0 flex-col gap-6">
          <TodoListsView lists={data.todos} toRead={data.board.to_read.length} act={act} />
        </div>
      </div>
    </>
  );
}
