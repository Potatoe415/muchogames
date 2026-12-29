"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { Notice } from "@/lib/undercover/types";

const TOAST_MS = 5_000;

/** Give it a new `key` for each message. */
export function Toast({ text }: { text: string }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGone(true), TOAST_MS);
    return () => clearTimeout(timer);
  }, []);
  if (gone) return null;
  return (
    <p
      role="status"
      className="uc-paper pointer-events-none fixed inset-x-6 top-16 z-40 mx-auto max-w-md rounded-xl px-4 py-3 text-center font-bold shadow-xl"
      data-id="undercover-toast"
    >
      {text}
    </p>
  );
}

/** Announces notices that arrive while the page is open, not older ones. */
export function NoticeToast({ notice }: { notice: Notice | null }) {
  const t = useT();
  const [known] = useState(notice?.id);
  if (!notice || notice.id === known) return null;
  return <Toast key={notice.id} text={t(notice.code === "preset_reset" ? "noticePreset" : "noticeWords")} />;
}
