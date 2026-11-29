import { expect, test } from "@playwright/test";
test("dashboard navigation, calculator, and PWA help", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Ringkasan Kebun" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.getByRole("button", { name: "Buat kebun pertama" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Daftar akun" }).click();
  await expect(
    page.getByRole("heading", { name: "Daftar akun" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tutup", exact: true }).click();
  await page
    .locator("nav")
    .getByRole("button", { name: "Kalkulator", exact: true })
    .filter({ visible: true })
    .click();
  await page
    .getByRole("button", { name: "Luas bedengan", exact: true })
    .click();
  await page.getByLabel("Panjang (m)", { exact: true }).fill("12");
  await page.getByLabel("Lebar (m)", { exact: true }).fill("1.2");
  await expect(page.getByText("14,4 m²")).toBeVisible();
  await page.getByRole("button", { name: "Notifikasi", exact: true }).click();
  await expect(page.getByText(/iOS 16.4/)).toBeVisible();
  const manifest = await page.request.get("/manifest.webmanifest");
  expect((await manifest.json()).display).toBe("standalone");
  expect(errors).toEqual([]);
});
test("a previously installed shell can calculate after an offline reload", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
  await context.setOffline(true);
  await page.goto("/?view=kalkulator");
  await expect(
    page.getByRole("heading", { name: "Kalkulator Pertanian" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Luas bedengan", exact: true })
    .click();
  await page.getByLabel("Panjang (m)", { exact: true }).fill("5");
  await page.getByLabel("Lebar (m)", { exact: true }).fill("2");
  await expect(page.getByText("10 m²")).toBeVisible();
});

test("pengaturan tema dan panduan instalasi tersedia dalam Bahasa Indonesia", async ({
  page,
}) => {
  await page.goto("/");
  const mobile = await page
    .getByRole("button", { name: "Buka menu navigasi" })
    .isVisible();
  if (mobile) {
    await page.getByRole("button", { name: "Buka menu navigasi" }).click();
    const drawer = page.getByRole("dialog");
    await expect(
      drawer.getByRole("heading", { name: "Navigasi LIAM FARM" }),
    ).toBeVisible();
    await drawer.getByRole("button", { name: "Pengaturan" }).click();
  } else
    await page.getByRole("button", { name: "Pengaturan", exact: true }).click();
  await page.getByRole("button", { name: "Tema gelap" }).click();
  await expect(page.locator(".app")).toHaveClass(/dark/);
  await page
    .getByRole("button", { name: "Instal aplikasi", exact: true })
    .click();
  const guide = page.getByRole("dialog");
  await expect(guide.getByText("iPhone dan iPad")).toBeVisible();
  await expect(guide.getByText("Android", { exact: true })).toBeVisible();
  await expect(guide.getByText("Komputer")).toBeVisible();
  await guide.getByRole("button", { name: "Tutup", exact: true }).click();
  await page.reload();
  await expect(page.locator(".app")).toHaveClass(/dark/);
});

test("semua halaman modul dapat dibuka tanpa melampaui lebar layar", async ({
  page,
}) => {
  const pages = [
    ["farms", "Kebun"],
    ["agricultural_units", "Unit pertanian"],
    ["crops", "Tanaman"],
    ["planting_cycles", "Siklus tanam"],
    ["nursery_trays", "Pembibitan"],
    ["greenhouse_records", "Rumah kaca"],
    ["transactions", "Keuangan"],
    ["budgets", "Anggaran"],
    ["inventory_items", "Inventaris"],
    ["inventory_movements", "Pergerakan stok"],
    ["schedules", "Kalender"],
    ["harvests", "Panen"],
    ["customers", "Pelanggan"],
    ["sales", "Penjualan"],
    ["journal_entries", "Jurnal"],
    ["formula_definitions", "Rumus kustom"],
    ["peta", "Peta Kebun"],
  ];
  const uncaught: string[] = [];
  page.on("pageerror", (error) => uncaught.push(error.message));
  for (const [route, title] of pages) {
    await page.goto(`/?view=${route}`);
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  }
  expect(uncaught).toEqual([]);
});
