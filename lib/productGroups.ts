"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_PRODUCT_GROUP, type Product } from "@/lib/types";

const CURRENT_KEY = "mendako_v0_current_group";
const EXTRA_KEY = "mendako_v0_extra_groups";

/** 商品のグループ名（未設定は本庄クラフト扱い） */
export function groupOf(p: Product): string {
  return p.group?.trim() || DEFAULT_PRODUCT_GROUP;
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 保存できなくても動作は続ける
  }
}

/**
 * 商品グループの一覧と「いま使っているグループ」を管理する。
 * - 一覧は商品に付いているグループ＋まだ商品が無い追加グループ
 * - 選択中グループは端末ごとに覚える
 */
export function useProductGroups(products: Product[]) {
  const [current, setCurrent_] = useState<string>(DEFAULT_PRODUCT_GROUP);
  const [extra, setExtra] = useState<string[]>([]);

  useEffect(() => {
    setCurrent_(readJSON<string>(CURRENT_KEY, DEFAULT_PRODUCT_GROUP));
    setExtra(readJSON<string[]>(EXTRA_KEY, []));
  }, []);

  const fromProducts = products.map(groupOf);
  const groups = Array.from(new Set([DEFAULT_PRODUCT_GROUP, ...fromProducts, ...extra]));

  const setCurrent = useCallback((g: string) => {
    setCurrent_(g);
    writeJSON(CURRENT_KEY, g);
  }, []);

  const addGroup = useCallback(
    (name: string) => {
      const g = name.trim();
      if (!g) return;
      setExtra((prev) => {
        if (prev.includes(g)) return prev;
        const next = [...prev, g];
        writeJSON(EXTRA_KEY, next);
        return next;
      });
      setCurrent(g);
    },
    [setCurrent]
  );

  // 選択中グループが一覧から消えていたら既定に戻す
  const safeCurrent = groups.includes(current) ? current : DEFAULT_PRODUCT_GROUP;

  return { groups, current: safeCurrent, setCurrent, addGroup };
}
