import { zipSync, strToU8 } from "fflate";
export type ReportRow = (string | number)[];
const escape = (value: string) =>
  value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export function workbook(rows: ReportRow[]) {
  const files = {
    "[Content_Types].xml":
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels":
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml":
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Laporan" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/worksheets/sheet1.xml":
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      rows
        .map(
          (row) =>
            "<row>" +
            row
              .map((value) =>
                typeof value === "number" && Number.isFinite(value)
                  ? `<c><v>${value}</v></c>`
                  : `<c t="inlineStr"><is><t xml:space="preserve">${escape(String(value))}</t></is></c>`,
              )
              .join("") +
            "</row>",
        )
        .join("") +
      "</sheetData></worksheet>",
  };
  return zipSync(
    Object.fromEntries(
      Object.entries(files).map(([name, xml]) => [name, strToU8(xml)]),
    ),
  );
}
export async function pdf(title: string, rows: ReportRow[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape" });
  let y = 18;
  const header = () => {
    doc.setFontSize(14);
    doc.text(title, 12, 12);
    doc.setFontSize(9);
    y = 23;
  };
  header();
  const columns = rows[0]?.length || 1,
    width = 270 / columns;
  const write = (row: ReportRow) => {
    const cells = row.map(
      (value) => doc.splitTextToSize(String(value), width - 4) as string[],
    );
    const height = Math.max(1, ...cells.map((cell) => cell.length)) * 4 + 3;
    cells.forEach((cell, index) => doc.text(cell, 12 + width * index, y));
    y += height;
    doc.setDrawColor(215);
    doc.line(12, y - 2, 282, y - 2);
  };
  if (rows[0]) write(rows[0]);
  for (const row of rows.slice(1)) {
    const height =
      Math.max(
        ...row.map(
          (value) =>
            (doc.splitTextToSize(String(value), width - 4) as string[]).length,
        ),
      ) *
        4 +
      3;
    if (y + height > 195) {
      doc.addPage();
      header();
      if (rows[0]) write(rows[0]);
    }
    write(row);
  }
  return doc.output("blob");
}
