"use client";

import { useState } from "react";

type Props = {
  groups: string[];
  current: string;
  onSelect: (g: string) => void;
  onAdd?: (g: string) => void;
  size?: "small" | "normal";
};

/** 商品グループの切り替えボタン列（＋で新しいグループを追加） */
export function GroupPicker({ groups, current, onSelect, onAdd, size = "normal" }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const small = size === "small";

  const chip = (active: boolean): React.CSSProperties => ({
    padding: small ? "5px 10px" : "8px 14px",
    borderRadius: 20,
    fontSize: small ? 12 : 14,
    fontWeight: active ? 700 : 400,
    background: active ? "rgba(220,100,220,0.4)" : "rgba(255,255,255,0.06)",
    border: active ? "1px solid rgba(220,120,220,0.6)" : "1px solid rgba(220,160,220,0.2)",
    color: active ? "white" : "rgba(220,180,220,0.85)",
    cursor: "pointer",
    fontFamily: "inherit",
  });

  function submit() {
    const g = name.trim();
    if (g && onAdd) onAdd(g);
    setName("");
    setAdding(false);
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
      {groups.map((g) => (
        <button key={g} onClick={() => onSelect(g)} style={chip(g === current)}>
          {g}
        </button>
      ))}
      {onAdd &&
        (adding ? (
          <span style={{ display: "inline-flex", gap: 6 }}>
            <input
              autoFocus
              value={name}
              placeholder="例：コミティア158"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
                if (e.key === "Escape") setAdding(false);
              }}
              style={{
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(220,160,220,0.35)",
                borderRadius: 12,
                color: "white",
                padding: "7px 12px",
                fontSize: 14,
                fontFamily: "inherit",
                outline: "none",
                width: 170,
              }}
            />
            <button onClick={submit} style={chip(true)}>作る</button>
            <button onClick={() => setAdding(false)} style={chip(false)}>やめる</button>
          </span>
        ) : (
          <button onClick={() => setAdding(true)} style={{ ...chip(false), borderStyle: "dashed" }}>
            ＋ グループ追加
          </button>
        ))}
    </div>
  );
}
