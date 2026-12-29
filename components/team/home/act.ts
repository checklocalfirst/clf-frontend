"use client";

import { useState } from "react";
import { useToast } from "@/components/dashboard/ToastProvider";

/** Does one thing on the board or a list, then loads both again. Throws when it didn't work. */
export type Act = (action: (token: string) => Promise<unknown>, done?: string) => Promise<void>;

/** For buttons and boxes outside a form: one press at a time, and a toast when it fails. */
export function usePress(act: Act) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const press: Act = async (action, done) => {
    setBusy(true);
    try {
      await act(action, done);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't work. Refresh the page and try again.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, press };
}
