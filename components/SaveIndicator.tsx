"use client";

import type { SaveStatus } from "@/lib/useLocalStore";

function hhmm(t: number) {
  const d = new Date(t);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** 自動保存の状態を表示（端末・クラウド） */
export function SaveIndicator({ status }: { status: SaveStatus }) {
  let text = "自動保存オン";
  let color = "rgba(220,180,220,0.7)";
  if (status.kind === "saving") {
    text = "保存中…";
  } else if (status.kind === "cloud" && status.at) {
    text = `☁ クラウドに保存済み ${hhmm(status.at)}`;
    color = "rgba(150,230,180,0.9)";
  } else if (status.kind === "local" && status.at) {
    text = `📱 この端末に保存済み ${hhmm(status.at)}（クラウド未送信）`;
    color = "rgba(255,210,140,0.9)";
  }
  return (
    <div style={{ fontSize: 12, color, marginTop: 4 }} aria-live="polite">
      {text}
    </div>
  );
}
