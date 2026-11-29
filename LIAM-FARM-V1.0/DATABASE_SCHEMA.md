# Database schema

The versioned source of truth is [supabase/migrations](supabase/migrations). All entities use UUIDs. Farm children use composite farm-and-record foreign keys where needed. Farm ownership and memberships govern RLS. Archiving sets a timestamp and preserves references.

| Domain | Tables |
| --- | --- |
| Farm | farms, farm_members, agricultural_units, farm_layouts, layout_objects |
| Crops | crops, planting_cycles, nursery_trays, seedling_transfers, greenhouse_records |
| Finance | transactions, budgets, transaction_allocations |
| Stock and commerce | inventory_items, inventory_movements, harvests, customers, sale_orders, sales, harvest_balances (view) |
| Calendar | schedules, schedule_occurrences |
| Push | push_subscriptions, notification_jobs, notification_attempts, push_test_limits |
| Notes and calculations | journal_entries, formula_definitions |

Nursery cell states are stored sparsely as a JSONB map by cell index. The transfer function locks a tray and updates its healthy cells and the destination cycle population in a single transaction. Inventory movements and sales enforce availability with source-row locks. Transaction money uses integer IDR and aggregate responses use text to preserve precision. Shared expense allocations preserve the original amount using deterministic remainder distribution. The farm totals aggregate the original transaction and unit totals aggregate the unit's allocated share. The stock and farm ownership invariants are tested on embedded PostgreSQL.


## Migrasi tambahan V1

- `202611290008` menambahkan geometri, header pesanan dan fungsi pembuatan, sisa panen, waktu efektif kejadian, versi pengingat, dan preferensi perangkat.
- `202611290009` membuat bucket privat dan kebijakan objek dengan validasi lingkup kebun dan catatan.
- `202611290010` menambahkan tata letak bernama, perubahan pesanan atomik, perhitungan agenda berdasarkan waktu efektif, dan pembatasan penulisan langsung pada baris pesanan.
- `202611290011` menambahkan objek peta yang dibatasi pada satu kebun dan satu tata letak.
