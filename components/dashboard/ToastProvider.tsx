"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type ToastKind = "success" | "error";
interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => {
      setToasts((t) => t.filter((toast) => toast.id !== id));
    }, 4000);
  }, []);

  const value: ToastContextValue = {
    success: (message) => push("success", message),
    error: (message) => push("error", message),
  };

  // Two live regions, always on the page so screen readers are already listening when a
  // toast appears: successes are polite (read after the current sentence, like
  // role="status"), errors interrupt (assertive, like role="alert"). aria-live rather than
  // those roles because the regions are always there: an empty role="status"/"alert" on
  // every page would be found by getByRole in tests and by "jump to alert" commands.
  const successes = toasts.filter((t) => t.kind === "success");
  const errors = toasts.filter((t) => t.kind === "error");

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-6 right-6 z-[200] flex flex-col gap-2 max-w-[360px]">
        <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
          {successes.map((toast) => (
            <div
              key={toast.id}
              className="rounded-[8px] px-4 py-3 shadow-lg border font-body text-[13px] bg-[#f0f5ee] border-[#9ca889] text-[#2c4a34]"
            >
              {toast.message}
            </div>
          ))}
        </div>
        <div aria-live="assertive" className="flex flex-col gap-2 empty:hidden">
          {errors.map((toast) => (
            <div
              key={toast.id}
              className="rounded-[8px] px-4 py-3 shadow-lg border font-body text-[13px] bg-red-50 border-red-200 text-red-700"
            >
              {toast.message}
            </div>
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
