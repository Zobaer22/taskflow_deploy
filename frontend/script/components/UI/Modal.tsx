"use client";
import React, { useEffect } from "react";
interface ModalProps {
  open: boolean;
  onClose: () => void;
  size?: "md" | "lg" | "xl";
  children: React.ReactNode;
}
export function Modal({ open, onClose, size = "lg", children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className={`modal-panel modal-${size}`}>{children}</div>
    </div>
  );
}