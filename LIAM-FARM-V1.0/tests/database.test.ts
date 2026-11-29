import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
const a = "00000000-0000-4000-8000-000000000001",
  b = "00000000-0000-4000-8000-000000000002",
  farm = "00000000-0000-4000-8000-000000000003";
async function as(user: string) {
  await db.exec(
    `reset role; set request.jwt.claim.sub='${user}'; set role authenticated;`,
  );
}
beforeAll(async () => {
  await db.exec(
    `create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated; insert into auth.users values('${a}'),('${b}');`,
  );
  await db.exec(
    "create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert,delete on storage.objects to authenticated;",
  );
  for (const migration of readdirSync("supabase/migrations")
    .filter((x) => x.endsWith(".sql"))
    .sort()) {
    try {
      await db.exec(readFileSync("supabase/migrations/" + migration, "utf8"));
    } catch (error) {
      throw new Error(
        migration +
          " " +
          String(error) +
          " " +
          JSON.stringify({
            position: (error as { position?: string }).position,
            where: (error as { where?: string }).where,
          }),
        { cause: error },
      );
    }
  }
});
afterAll(async () => {
  await db.close();
});
describe("migrations and PostgreSQL workflows", () => {
  it("starts at zero and supports 1, 10, 100 and 1,000 units", async () => {
    await as(a);
    expect(
      (
        await db.query<{ d: { farms: number } }>(
          "select public.farm_dashboard() d",
        )
      ).rows[0].d.farms,
    ).toBe(0);
    await db.query("insert into farms(id,name) values($1,'Kebun uji')", [farm]);
    for (const count of [1, 10, 100, 1000]) {
      await db.query(
        "insert into agricultural_units(farm_id,name,code,kind,length,width) select $1,'Unit '||n,$2::text||'-'||n,'Bedengan',10,1 from generate_series(1,$2::int) n",
        [farm, count],
      );
    }
    expect(
      (
        await db.query<{ d: { units: number; area: string } }>(
          "select public.farm_dashboard() d",
        )
      ).rows[0].d,
    ).toMatchObject({ units: 1111, area: "11110" });
  });
  it("prevents a different account reading, updating or inserting farm records", async () => {
    await as(b);
    expect((await db.query("select * from agricultural_units")).rows).toEqual(
      [],
    );
    expect(
      (await db.query("update agricultural_units set name='ubah' returning id"))
        .rows,
    ).toEqual([]);
    await expect(
      db.query("insert into crops(farm_id,name) values($1,'Terlarang')", [
        farm,
      ]),
    ).rejects.toThrow(/row-level security/);
  });
  it("gives viewers read access without allowing them to change farm data", async () => {
    await as(a);
    await db.query(
      "insert into farm_members(farm_id,user_id,role) values($1,$2,'viewer')",
      [farm, b],
    );
    await as(b);
    expect(
      (await db.query("select id from agricultural_units limit 1")).rows,
    ).toHaveLength(1);
    await expect(
      db.query("insert into crops(farm_id,name) values($1,'Terlarang')", [
        farm,
      ]),
    ).rejects.toThrow(/row-level security/);
    await as(a);
    await db.query("delete from farm_members where farm_id=$1 and user_id=$2", [
      farm,
      b,
    ]);
  });
  it("preserves history on archive and restores the original unit", async () => {
    await as(a);
    const unit = (
      await db.query<{ id: string }>(
        "select id from agricultural_units limit 1",
      )
    ).rows[0].id;
    const crop = (
      await db.query<{ id: string }>(
        "insert into crops(farm_id,name) values($1,'Jagung') returning id",
        [farm],
      )
    ).rows[0].id;
    await db.query(
      "insert into planting_cycles(farm_id,name,unit_id,crop_id,date,population,status) values($1,'Siklus 1',$2,$3,current_date,36,'Pertumbuhan')",
      [farm, unit, crop],
    );
    await db.query(
      "update agricultural_units set archived_at=now() where id=$1",
      [unit],
    );
    expect(
      (await db.query("select * from planting_cycles where unit_id=$1", [unit]))
        .rows,
    ).toHaveLength(1);
    await db.query(
      "update agricultural_units set archived_at=null where id=$1",
      [unit],
    );
  });
  it("moves healthy seedlings atomically and replays a transfer once", async () => {
    await as(a);
    const cycle = (
      await db.query<{ id: string; unit_id: string }>(
        "select id,unit_id from planting_cycles limit 1",
      )
    ).rows[0];
    const tray = (
      await db.query<{ id: string }>(
        "insert into nursery_trays(farm_id,name,unit_id,date,capacity,cells) values($1,'Tray',$2,current_date,72,$3) returning id",
        [
          farm,
          cycle.unit_id,
          JSON.stringify({
            "0": "Bibit sehat",
            "1": "Bibit sehat",
            "2": "Bibit gagal",
          }),
        ],
      )
    ).rows[0].id;
    const mutation = "00000000-0000-4000-8000-000000000004";
    await expect(
      db.query("select public.transfer_seedlings($1,$2,3,$3)", [
        tray,
        cycle.id,
        mutation,
      ]),
    ).rejects.toThrow(/Not enough/);
    for (let i = 0; i < 2; i++)
      await db.query("select public.transfer_seedlings($1,$2,2,$3)", [
        tray,
        cycle.id,
        mutation,
      ]);
    expect(
      (
        await db.query<{ population: number }>(
          "select population from planting_cycles where id=$1",
          [cycle.id],
        )
      ).rows[0].population,
    ).toBe(38);
    expect(
      (
        await db.query<{ cells: Record<string, string> }>(
          "select cells from nursery_trays where id=$1",
          [tray],
        )
      ).rows[0].cells["0"],
    ).toBe("Dipindah tanam");
  });
  it("blocks negative inventory and overselling", async () => {
    await as(a);
    const item = (
      await db.query<{ id: string }>(
        "insert into inventory_items(farm_id,name,kind,measure,minimum) values($1,'Benih','Benih','Biji',1) returning id",
        [farm],
      )
    ).rows[0].id;
    await db.query(
      "insert into inventory_movements(farm_id,name,item_id,kind,quantity,date) values($1,'Pembelian',$2,'Masuk',10,current_date)",
      [farm, item],
    );
    await expect(
      db.query(
        "insert into inventory_movements(farm_id,name,item_id,kind,quantity,date) values($1,'Konsumsi',$2,'Keluar',11,current_date)",
        [farm, item],
      ),
    ).rejects.toThrow(/Insufficient stock/);
    expect(
      (
        await db.query<{ balance: number }>(
          "select balance::int from inventory_balances where id=$1",
          [item],
        )
      ).rows[0].balance,
    ).toBe(10);
    const harvest = (
      await db.query<{ id: string }>(
        "insert into harvests(farm_id,name,unit_id,cycle_id,date,quantity,measure) select $1,'Panen',unit_id,id,current_date,10,'kg' from planting_cycles limit 1 returning id",
        [farm],
      )
    ).rows[0].id;
    await db.query(
      "insert into sales(farm_id,name,harvest_id,quantity,amount,date,status) values($1,'Penjualan',$2,9,45000,current_date,'Lunas')",
      [farm, harvest],
    );
    await expect(
      db.query(
        "insert into sales(farm_id,name,harvest_id,quantity,amount,date,status) values($1,'Kelebihan',$2,2,10000,current_date,'Lunas')",
        [farm, harvest],
      ),
    ).rejects.toThrow(/Insufficient stock/);
  });
  it("sums thousands of paid finance rows as exact IDR", async () => {
    await as(a);
    await db.query(
      "insert into transactions(farm_id,name,date,amount,kind,category,status) select $1,'Biaya',(now() at time zone 'Asia/Makassar')::date,19999,'Pengeluaran','Benih','Lunas' from generate_series(1,3000)",
      [farm],
    );
    expect(
      (
        await db.query<{ d: { expenses: string } }>(
          "select public.farm_dashboard($1) d",
          [farm],
        )
      ).rows[0].d.expenses,
    ).toBe("59997000");
  });
  it("allocates shared expenses exactly without duplicating farm totals", async () => {
    await as(a);
    const units = (
      await db.query<{ id: string }>(
        "select id from agricultural_units order by id limit 3",
      )
    ).rows;
    const expense = (
      await db.query<{ id: string }>(
        "insert into transactions(farm_id,name,date,amount,kind,category,status) values($1,'Berbagi',(now() at time zone 'Asia/Makassar')::date,10,'Pengeluaran','Pupuk','Lunas') returning id",
        [farm],
      )
    ).rows[0].id;
    const weights = Object.fromEntries(units.map((u) => [u.id, 1]));
    await db.query("select public.allocate_expense($1,'equal',$2)", [
      expense,
      JSON.stringify(weights),
    ]);
    expect(
      (
        await db.query<{ amount: number }>(
          "select amount::int from transaction_allocations where transaction_id=$1 order by unit_id",
          [expense],
        )
      ).rows.map((x) => x.amount),
    ).toEqual([4, 3, 3]);
    expect(
      (
        await db.query<{ d: { expenses: string } }>(
          "select public.unit_finances($1) d",
          [units[0].id],
        )
      ).rows[0].d.expenses,
    ).toBe("4");
    expect(
      (
        await db.query<{ d: { expenses: string } }>(
          "select public.farm_dashboard($1) d",
          [farm],
        )
      ).rows[0].d.expenses,
    ).toBe("59997010");
  });
  it("generates occurrences for 200 recurring schedules", async () => {
    await as(a);
    await db.query(
      "insert into schedules(farm_id,name,category,date,kind) select $1,'Aktivitas '||i,'Perawatan',now()+interval '14 days','Mingguan' from generate_series(1,200) i",
      [farm],
    );
    expect(
      (
        await db.query<{ n: number }>(
          "select count(*)::int n from schedule_occurrences",
        )
      ).rows[0].n,
    ).toBe(1800);
  });
  it("generates WITA recurrence and deduplicates push claims", async () => {
    await as(a);
    const schedule = (
      await db.query<{ id: string }>(
        "insert into schedules(farm_id,name,category,date,kind,reminder) values($1,'Siram','Penyiraman',now()-interval '1 minute','Harian',0) returning id",
        [farm],
      )
    ).rows[0].id;
    expect(
      (
        await db.query(
          "select id from schedule_occurrences where schedule_id=$1",
          [schedule],
        )
      ).rows.length,
    ).toBeGreaterThan(55);
    await db.query(
      "insert into push_subscriptions(endpoint,p256dh,auth_key) values('https://fcm.googleapis.com/example','test','test')",
    );
    await db.exec("reset role; set role service_role;");
    const claimed = (
      await db.query<{ job_id: string; attempt: number }>(
        "select * from public.claim_push_jobs()",
      )
    ).rows;
    expect(claimed).toHaveLength(1);
    expect(
      (await db.query("select * from public.claim_push_jobs()")).rows,
    ).toHaveLength(0);
    await db.query("select public.finish_push_job($1,$2,'delivered')", [
      claimed[0].job_id,
      claimed[0].attempt,
    ]);
    expect(
      (await db.query("select * from public.claim_push_jobs()")).rows,
    ).toHaveLength(0);
    expect(
      (await db.query("select * from notification_attempts")).rows,
    ).toHaveLength(1);
  });
  it("keeps uploads private and limits object paths to farm records", async () => {
    await as(a);
    const unit = (
      await db.query<{ id: string }>(
        "select id from agricultural_units limit 1",
      )
    ).rows[0].id;
    const object = `${farm}/agricultural_units/${unit}/00000000-0000-4000-8000-000000000030-foto.jpg`;
    await db.query(
      "insert into storage.objects(bucket_id,name) values('liam-private',$1)",
      [object],
    );
    await expect(
      db.query(
        "insert into storage.objects(bucket_id,name) values('liam-private',$1)",
        [object.replace(".jpg", ".html")],
      ),
    ).rejects.toThrow(/row-level/);
    await as(b);
    expect((await db.query("select name from storage.objects")).rows).toEqual(
      [],
    );
    await expect(
      db.query(
        "insert into storage.objects(bucket_id,name) values('liam-private',$1)",
        [object],
      ),
    ).rejects.toThrow(/row-level/);
    await as(a);
    await db.query("insert into farm_members values($1,$2,'viewer')", [
      farm,
      b,
    ]);
    await as(b);
    expect(
      (await db.query("select name from storage.objects")).rows,
    ).toHaveLength(1);
    expect(
      (await db.query("delete from storage.objects returning id")).rows,
    ).toHaveLength(0);
    await as(a);
    await db.query("delete from farm_members where farm_id=$1 and user_id=$2", [
      farm,
      b,
    ]);
  });
  it("atomically reserves multiple harvests, replays the same sale, and releases stock on archive", async () => {
    await as(a);
    const products = (
      await db.query<{ id: string }>(
        "insert into harvests(farm_id,name,unit_id,cycle_id,date,quantity,measure) select $1,'Panen uji '||i,c.unit_id,c.id,current_date,12,'kg' from (select unit_id,id from planting_cycles limit 1) c cross join generate_series(1,2) i returning id",
        [farm],
      )
    ).rows;
    const order = "00000000-0000-4000-8000-000000000030",
      invalid = "00000000-0000-4000-8000-000000000031";
    const lines = products.map((p, i) => ({
      harvest_id: p.id,
      quantity: i + 2,
      unit_price: 1200,
    }));
    const run = (id: string, items: typeof lines) =>
      db.query(
        "select public.create_sale_order($1,$2,'Uji',null,current_date,'Lunas',$3)",
        [farm, id, JSON.stringify(items)],
      );
    await expect(
      run(invalid, [lines[0], { ...lines[1], quantity: 20 }]),
    ).rejects.toThrow(/Insufficient stock/);
    expect(
      (await db.query("select id from sale_orders where id=$1", [invalid]))
        .rows,
    ).toEqual([]);
    await run(order, lines);
    await run(order, lines);
    expect(
      (
        await db.query<{ n: number; total: number }>(
          "select count(*)::int n,sum(amount)::int total from sales where order_id=$1",
          [order],
        )
      ).rows[0],
    ).toEqual({ n: 2, total: 6000 });
    expect(
      (
        await db.query<{ available: number }>(
          "select available::int from harvest_balances where id=$1",
          [products[0].id],
        )
      ).rows[0].available,
    ).toBe(10);
    await db.query("select public.update_sale_order($1,null,true)", [order]);
    expect(
      (
        await db.query<{ available: number }>(
          "select available::int from harvest_balances where id=$1",
          [products[0].id],
        )
      ).rows[0].available,
    ).toBe(12);
    await as(b);
    await expect(
      db.query("select public.update_sale_order($1,'Lunas',null)", [order]),
    ).rejects.toThrow(/Izin/);
  });
  it("saves separate map layouts with stale-version protection", async () => {
    await as(a);
    const unit = (
      await db.query<{ id: string }>(
        "select id from agricultural_units limit 1",
      )
    ).rows[0].id;
    const layout = (
      await db.query<{ id: string; version: string }>(
        "insert into farm_layouts(farm_id,name) values($1,'Musim hujan') returning id,updated_at::text version",
        [farm],
      )
    ).rows[0];
    const shape = JSON.stringify({
      x: 0,
      y: 15,
      map_width: 120,
      map_height: 45,
      rotation: 90,
    });
    expect(
      (
        await db.query<{ id: string }>(
          "select (public.save_layout_position($1,$2,$3,$4)).id",
          [layout.id, unit, layout.version, shape],
        )
      ).rows[0].id,
    ).toBe(layout.id);
    expect(
      (
        await db.query<{ id: string | null }>(
          "select (public.save_layout_position($1,$2,$3,$4)).id",
          [layout.id, unit, layout.version, shape],
        )
      ).rows[0].id,
    ).toBeNull();
    await as(b);
    expect((await db.query("select * from farm_layouts")).rows).toEqual([]);
  });
  it("persists rescheduling and snooze independently from recurring series and rejects stale edits", async () => {
    await as(a);
    const schedule = (
      await db.query<{ id: string }>(
        "insert into schedules(farm_id,name,category,date,kind,reminder) values($1,'Uji kalender','Perawatan',now()+interval '3 days','Harian',30) returning id",
        [farm],
      )
    ).rows[0].id;
    const item = (
      await db.query<{ id: string; version: string }>(
        "select id,updated_at::text version from schedule_occurrences where schedule_id=$1 order by starts_at limit 1",
        [schedule],
      )
    ).rows[0];
    await db.query(
      "select public.edit_occurrence($1,$2,'move',now()+interval '12 days',null)",
      [item.id, item.version],
    );
    expect(
      (
        await db.query<{ id: string | null }>(
          "select (public.edit_occurrence($1,$2,'rename',null,'Konflik')).id",
          [item.id, item.version],
        )
      ).rows[0].id,
    ).toBeNull();
    await db.query("update schedules set name='Seri baru' where id=$1", [
      schedule,
    ]);
    expect(
      (
        await db.query<{ moved: boolean }>(
          "select moved_to is not null moved from schedule_occurrences where id=$1",
          [item.id],
        )
      ).rows[0].moved,
    ).toBe(true);
    await db.query(
      "select public.edit_occurrence(id,updated_at,'snooze',now()+interval '1 hour',null) from schedule_occurrences where id=$1",
      [item.id],
    );
    expect(
      (
        await db.query<{ rev: number }>(
          "select reminder_revision rev from schedule_occurrences where id=$1",
          [item.id],
        )
      ).rows[0].rev,
    ).toBe(2);
  });
  it("persists map objects and hides them from unrelated accounts", async () => {
    await as(a);
    const row = (
      await db.query<{ id: string }>(
        "insert into layout_objects(farm_id,name,kind) values($1,'Pipa','Drainase') returning id",
        [farm],
      )
    ).rows[0];
    await db.query("update layout_objects set x=50,rotation=45 where id=$1", [
      row.id,
    ]);
    expect(
      (
        await db.query(
          "select id from layout_objects where x=50 and rotation=45",
        )
      ).rows,
    ).toHaveLength(1);
    await as(b);
    expect((await db.query("select id from layout_objects")).rows).toEqual([]);
  });
});
