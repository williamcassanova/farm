const dayMs = 86400000;
export function calendarRange(mode: string, day: string) {
  const anchor = Date.parse(day + "T00:00:00+08:00");
  if (!Number.isFinite(anchor))
    throw new Error("Tanggal kalender tidak valid.");
  const iso = (value: number) => new Date(value).toISOString();
  if (mode === "Agenda")
    return { from: iso(anchor - 30 * dayMs), until: undefined };
  if (mode === "Harian")
    return { from: iso(anchor), until: iso(anchor + dayMs) };
  if (mode === "Mingguan")
    return { from: iso(anchor), until: iso(anchor + 7 * dayMs) };
  const [year, month] = day.split("-").map(Number);
  return {
    from: iso(Date.UTC(year, month - 1, 1) - 8 * 3600000),
    until: iso(Date.UTC(year, month, 1) - 8 * 3600000),
  };
}
