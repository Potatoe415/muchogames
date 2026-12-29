"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useT } from "@/lib/client/undercover/prefs";

interface DialogProps {
  id: string;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Native modal: focus trap, Escape and top layer come with it. */
export function Dialog({ id, title, onClose, children }: DialogProps) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="uc-dialog"
      data-id={id}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 className="uc-title pt-2">{title}</h2>
        <button type="button" className="uc-icon" onClick={onClose} aria-label={t("close")} data-id={`${id}-close-button`}>
          <X aria-hidden />
        </button>
      </div>
      {children}
    </dialog>
  );
}

interface ConfirmProps {
  id: string;
  title: string;
  hint?: string;
  confirm: string;
  cancel?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function Confirm({ id, title, hint, confirm, cancel, onConfirm, onClose }: ConfirmProps) {
  const t = useT();
  return (
    <Dialog id={id} title={title} onClose={onClose}>
      {hint && <p className="mb-5 text-[var(--muted)]">{hint}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="uc-btn" onClick={onClose} data-id={`${id}-cancel`}>
          {cancel ?? t("cancel")}
        </button>
        <button
          type="button"
          className="uc-btn bg-[var(--accent)] text-[var(--on-accent)]"
          onClick={() => {
            onClose();
            onConfirm();
          }}
          data-id={`${id}-confirm`}
        >
          {confirm}
        </button>
      </div>
    </Dialog>
  );
}
