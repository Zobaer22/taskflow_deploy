"use client";
import React, { createContext, useCallback, useContext, useState } from "react";
import { IconAlert, IconBell, IconCheckCircle, IconClose } from "@/components/Icons";
type ToastType = "success" | "error" | "info";
interface ToastItem {
  id: string;
  title: string;
  message?: string;
  type: ToastType;
}
interface ToastContextValue {
  showToast: (title: string, message?: string, type?: ToastType) => void;
}
const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const showToast = useCallback(
    (title: string, message?: string, type: ToastType = "info") => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, message, type }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );
  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toast-root" aria-live="polite">
        {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.type}`}>
            <span
              className="toast-icon"
              style={{
                background:
                  t.type === "success"
                    ? "rgba(16, 185, 129, 0.14)"
                    : t.type === "error"
                    ? "rgba(244, 63, 94, 0.14)"
                    : "rgba(99, 102, 241, 0.14)",
                color:
                  t.type === "success"
                    ? "#059669"
                    : t.type === "error"
                    ? "#e11d48"
                    : "#4f46e5",
              }}
            >
              {t.type === "success" ? (
                <IconCheckCircle className="icon-sm" />
              ) : t.type === "error" ? (
                <IconAlert className="icon-sm" />
              ) : (
                <IconBell className="icon-sm" />
              )}
            </span>
            <div className="min-w-0">
              <p className="toast-title">{t.title}</p>
              {t.message && <p className="toast-msg">{t.message}</p>}
            </div>
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
            >
              <IconClose className="icon-xs" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}