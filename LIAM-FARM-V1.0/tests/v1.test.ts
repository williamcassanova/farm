import { expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { workbook, pdf } from "../lib/report";
import { geometry, transform } from "../lib/map";

it("creates an XLSX with escaped literal text and numeric amounts", () => {
  const files = unzipSync(
    workbook([
      ["Nama", "Jumlah (Rp)"],
      ["=1+2 & <tag>", 9000],
    ]),
  );
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  expect(sheet).toContain("=1+2 &amp; &lt;tag&gt;");
  expect(sheet).toContain("<v>9000</v>");
  expect(sheet).not.toContain("<f>");
  expect(files["xl/workbook.xml"]).toBeDefined();
});
it("creates a paginated, downloadable PDF", async () => {
  const document = await pdf("Laporan keuangan", [
    ["Nama", "Rp"],
    ...Array.from({ length: 70 }, (_, i) => ["Sawi", i]),
  ]);
  const data = new TextDecoder().decode(await document.arrayBuffer());
  expect(document.type).toBe("application/pdf");
  expect(data.startsWith("%PDF-")).toBe(true);
  expect(data.match(/\/Type \/Page\b/g)?.length).toBeGreaterThan(1);
});
it("keeps map size independent from farm dimensions and supports rotated resizing", () => {
  const start = geometry({
    id: "p",
    name: "Unit",
    updated_at: "",
    x: 0,
    y: 0,
    length: 5,
    width: 1,
    rotation: 90,
  });
  expect(start.x).toBe(0);
  expect(transform(start, "move", 13, -80)).toMatchObject({ x: 10, y: 0 });
  expect(transform(start, "resize", 0, 10).map_width).toBe(
    start.map_width + 20,
  );
  expect(transform(start, "rotate", 1, 0).rotation).toBe(90);
});

it("filters calendar periods at WITA midnight across month and year boundaries", async () => {
  const { calendarRange } = await import("../lib/calendar");
  expect(calendarRange("Harian", "2026-12-01")).toEqual({
    from: "2026-11-30T16:00:00.000Z",
    until: "2026-12-01T16:00:00.000Z",
  });
  expect(calendarRange("Bulanan", "2026-12-31")).toEqual({
    from: "2026-11-30T16:00:00.000Z",
    until: "2026-12-31T16:00:00.000Z",
  });
});
