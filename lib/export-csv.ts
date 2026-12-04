type CsvCell = string | number | boolean | null | undefined | Date;

function escapeCell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  const stringValue = value instanceof Date ? value.toISOString() : String(value);
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function toCsv<T extends Record<string, CsvCell>>(
  rows: T[],
  columns: Array<keyof T & string>,
): string {
  const header = columns.map(escapeCell).join(",");
  const body = rows
    .map((row) => columns.map((column) => escapeCell(row[column])).join(","))
    .join("\n");
  return `${header}\n${body}`;
}

export function csvFilename(label: string, extension = "csv", date = new Date()): string {
  const stamp = date.toISOString().replace(/[-:.]/g, "").slice(0, 15);
  return `terravyr-${label}-${stamp}.${extension}`;
}

export function csvResponse(filename: string, body: string) {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
