import { supabase } from "./supabaseClient";
import {
  idbLoadState, idbSaveState,
  idbLoadWallets, idbSaveWallets,
  idbLoadProducts, idbSaveProducts,
} from "./db";
import { defaultState } from "./storage";
import { ArchivedEvent, EventState, Product, Wallet } from "./types";

type TableName = "event_state" | "wallets" | "products";

async function upsertTable(
  table: TableName,
  userId: string,
  data: unknown
): Promise<void> {
  const { error } = await supabase.from(table).upsert(
    { user_id: userId, data, updated_at: new Date().toISOString() },
    { onConflict: "user_id" }
  );
  // 失敗を呼び出し元に伝える（保存表示・再送のため）
  if (error) throw error;
}

/** archivedEventsをidで重複排除してマージ（aを優先、順序保持） */
function mergeArchived(a: ArchivedEvent[], b: ArchivedEvent[]): ArchivedEvent[] {
  const seen = new Set<string>();
  return [...a, ...b].filter((ev) => {
    if (seen.has(ev.id)) return false;
    seen.add(ev.id);
    return true;
  });
}

/* =========================
   IndexedDB → Supabase
   archivedEventsはクラウドとマージしてから保存（消失防止）
========================= */

export async function pushToSupabase(
  userId: string,
  stateOverride?: EventState,
  walletsOverride?: Wallet[],
  productsOverride?: Product[]
): Promise<void> {
  const [idbState, idbWallets, idbProducts] = await Promise.all([
    stateOverride !== undefined ? Promise.resolve(stateOverride) : idbLoadState(),
    walletsOverride !== undefined ? Promise.resolve(walletsOverride) : idbLoadWallets(),
    productsOverride !== undefined ? Promise.resolve(productsOverride) : idbLoadProducts(),
  ]);

  const state = stateOverride ?? idbState ?? defaultState;
  const wallets = walletsOverride ?? idbWallets ?? [];
  const products = productsOverride ?? idbProducts ?? [];

  // クラウドのarchivedEventsを取得してマージ（他デバイスで追加分を消さない）
  const cloudRes = await supabase
    .from("event_state")
    .select("data")
    .eq("user_id", userId)
    .single();
  const cloudArchived: ArchivedEvent[] =
    (cloudRes.data?.data as EventState | undefined)?.archivedEvents ?? [];

  const mergedState: EventState = {
    ...state,
    archivedEvents: mergeArchived(state.archivedEvents ?? [], cloudArchived),
  };

  // IDBへの書き戻しは行わない（state useEffectが担う。競合を防ぐ）

  await Promise.all([
    upsertTable("event_state", userId, mergedState),
    upsertTable("wallets", userId, wallets ?? []),
    upsertTable("products", userId, products ?? []),
  ]);
}

/* =========================
   Supabase → IndexedDB
   archivedEventsはローカルとマージ、現在イベントはローカル優先
========================= */

export async function pullFromSupabase(userId: string): Promise<void> {
  const [stateRes, walletsRes, productsRes] = await Promise.all([
    supabase.from("event_state").select("data").eq("user_id", userId).single(),
    supabase.from("wallets").select("data").eq("user_id", userId).single(),
    supabase.from("products").select("data").eq("user_id", userId).single(),
  ]);

  if (stateRes.data) {
    const cloudState = stateRes.data.data as EventState;
    const localState = (await idbLoadState()) ?? defaultState;

    // archivedEventsはidベースでマージ（どちらの履歴も失わない）
    const mergedArchived = mergeArchived(
      localState.archivedEvents ?? [],
      cloudState.archivedEvents ?? []
    );

    // 現在進行中のイベントはローカルを優先（salesが消えないように）
    const mergedState: EventState = {
      ...defaultState,
      ...cloudState,
      eventName: localState.eventName || cloudState.eventName,
      eventDate: localState.eventDate || cloudState.eventDate,
      startAt: localState.startAt,
      endAt: localState.endAt,
      cashFloat: localState.cashFloat || cloudState.cashFloat,
      cashFloatByWallet:
        Object.keys(localState.cashFloatByWallet ?? {}).length > 0
          ? localState.cashFloatByWallet
          : (cloudState.cashFloatByWallet ?? {}),
      sales: (localState.sales ?? []).length > 0 ? localState.sales : (cloudState.sales ?? []),
      gifts: (localState.gifts ?? []).length > 0 ? localState.gifts : (cloudState.gifts ?? []),
      archivedEvents: mergedArchived,
    };

    await idbSaveState(mergedState);
  }

  if (walletsRes.data) {
    // クラウドを正として上書き（削除・追加ともに同期）
    // setWallets が変更時に即pushするので競合しない
    await idbSaveWallets(walletsRes.data.data as Wallet[]);
  }

  if (productsRes.data) {
    // クラウドを正として上書き（削除・追加ともに同期）
    await idbSaveProducts(productsRes.data.data as Product[]);
  }
}

/* =========================
   products / wallets のみ即時push
   追加・編集・削除から呼ぶ
========================= */

export async function pushProductsToSupabase(userId: string, products?: Product[]): Promise<void> {
  const data = products !== undefined ? products : await idbLoadProducts();
  await upsertTable("products", userId, data ?? []);
}

export async function pushWalletsToSupabase(userId: string, wallets?: Wallet[]): Promise<void> {
  const data = wallets !== undefined ? wallets : await idbLoadWallets();
  await upsertTable("wallets", userId, data ?? []);
}
