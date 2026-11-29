import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { offline, resolvePending, sync } from "../lib/offline";
afterEach(async () => {
  await offline.pending.clear();
  vi.unstubAllGlobals();
});
it("quarantines a stale mutation while syncing other records and explicitly rebases the conflict", async () => {
  const owner = "akun-a",
    table = "journal_entries",
    first = {
      id: "a",
      user: owner,
      created: 1,
      payload: {
        table,
        id: "catatan-a",
        version: "lama",
        data: { notes: "Dari perangkat" },
      },
    };
  const second = {
    id: "b",
    user: owner,
    created: 2,
    payload: { table, id: "catatan-b", data: { notes: "Mandiri" } },
  };
  await offline.pending.bulkAdd([
    first,
    second,
    { ...second, id: "c", user: "akun-b" },
  ]);
  const send = vi.fn(async (_url: string, request: RequestInit) => {
    const payload = JSON.parse(String(request.body));
    if (payload.version === "lama")
      return Response.json(
        {
          error: "Catatan berubah.",
          current: { updated_at: "baru", notes: "Dari server" },
        },
        { status: 409 },
      );
    return Response.json({ ok: true });
  });
  vi.stubGlobal("fetch", send);
  await expect(sync(owner)).rejects.toThrow(/perlu ditinjau/);
  expect(send).toHaveBeenCalledTimes(2);
  expect((await offline.pending.get("a"))?.conflict?.current?.notes).toBe(
    "Dari server",
  );
  expect(await offline.pending.get("b")).toBeUndefined();
  expect(await offline.pending.get("c")).toBeDefined();
  await resolvePending("akun-b", "a", "discard");
  expect(await offline.pending.get("a")).toBeDefined();
  await resolvePending(owner, "a", "replace", { notes: "Gabungan" });
  await sync(owner);
  expect(JSON.parse(String(send.mock.calls.at(-1)?.[1].body))).toMatchObject({
    version: "baru",
    data: { notes: "Gabungan" },
    expectedUser: owner,
  });
  expect(await offline.pending.get("a")).toBeUndefined();
});
