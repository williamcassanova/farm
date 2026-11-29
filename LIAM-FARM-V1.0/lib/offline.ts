import Dexie, { type Table } from "dexie";
export type Pending = {
  id: string;
  user: string;
  payload: Record<string, unknown>;
  created: number;
  conflict?: { message: string; current?: Record<string, unknown> };
};
type Snapshot = { id: string; user: string; data: unknown; updated: number };
class Offline extends Dexie {
  pending!: Table<Pending, string>;
  snapshots!: Table<Snapshot, string>;
  constructor() {
    super("liam-farm");
    this.version(1).stores({ pending: "id,user,created" });
    this.version(2).stores({
      pending: "id,user,created",
      snapshots: "id,user,updated",
    });
  }
}
export const offline = new Offline();
export async function snapshot<T>(
  user: string,
  key: string,
  load?: () => PromiseLike<T>,
): Promise<T | undefined> {
  const id = JSON.stringify([user, key]);
  if (!load) return (await offline.snapshots.get(id))?.data as T | undefined;
  const data = await load();
  await offline.snapshots
    .put({ id, user, data, updated: Date.now() })
    .catch(() => {});
  return data;
}
const active = new Map<string, Promise<void>>();
export function sync(user: string) {
  const existing = active.get(user);
  if (existing) return existing;
  const run = () => replay(user);
  const result = Promise.resolve(
    typeof navigator !== "undefined" && navigator.locks
      ? navigator.locks.request(`liam-sync-${user}`, run)
      : run(),
  )
    .then(() => {})
    .finally(() => active.delete(user));
  active.set(user, result);
  return result;
}
async function replay(user: string) {
  const entries = await offline.pending
    .where("user")
    .equals(user)
    .sortBy("created");
  const blocked = new Set<string>();
  let conflicts = 0;
  for (const entry of entries) {
    const key = JSON.stringify([entry.payload.table, entry.payload.id]);
    if (entry.conflict) {
      conflicts++;
      blocked.add(key);
      continue;
    }
    if (blocked.has(key)) continue;
    const response = await fetch("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...entry.payload, expectedUser: user }),
    });
    if (response.ok) {
      await offline.pending.delete(entry.id);
      continue;
    }
    const body = await response.json().catch(() => ({}));
    if (
      response.status === 409 ||
      response.status === 422 ||
      response.status === 400
    ) {
      await offline.pending.update(entry.id, {
        conflict: {
          message: body.error || "Perubahan ditolak.",
          current: body.current || undefined,
        },
      });
      blocked.add(key);
      conflicts++;
      continue;
    }
    throw new Error(body.error || "Sinkronisasi belum dapat dilanjutkan.");
  }
  if (conflicts)
    throw new Error(
      `${conflicts} perubahan perlu ditinjau di Antrean sinkronisasi.`,
    );
}
export async function resolvePending(
  user: string,
  id: string,
  decision: "discard" | "retry" | "replace",
  data?: Record<string, unknown>,
) {
  await offline.transaction("rw", offline.pending, async () => {
    const entry = await offline.pending.get(id);
    if (!entry || entry.user !== user) return;
    if (decision === "discard") {
      await offline.pending.delete(id);
      return;
    }
    const version = entry.conflict?.current?.updated_at;
    if (decision === "replace" && typeof version !== "string")
      throw new Error("Versi server tidak tersedia.");
    if (decision === "retry" && typeof version === "string")
      throw new Error("Pilih versi server atau terapkan perubahan lokal.");
    await offline.pending.put({
      ...entry,
      conflict: undefined,
      payload: {
        ...entry.payload,
        ...(decision === "replace" ? { version } : {}),
        ...(data ? { data } : {}),
      },
    });
  });
}
