// Excel (XLSX) generation/parsing with ExcelJS, loaded lazily so it never weighs on the storefront bundle.
export interface Col { header: string; key: string; width?: number }

export async function downloadXlsx(filename: string, sheet: string, cols: Col[], rows: Record<string, unknown>[]) {
  const { Workbook } = await import('exceljs');
  const wb = new Workbook(); const ws = wb.addWorksheet(sheet.slice(0, 30), { views: [{ rightToLeft: false, state: 'frozen', ySplit: 1 }] });
  ws.columns = cols.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
  rows.forEach((r) => ws.addRow(r));
  const head = ws.getRow(1); head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF28C28' } }; c.alignment = { vertical: 'middle', horizontal: 'center' }; });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a'); a.href = url; a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`; a.click(); URL.revokeObjectURL(url);
}

/** Reads the first worksheet as an array of objects keyed by the header row. */
export async function readXlsx(file: File): Promise<Record<string, string>[]> {
  if (file.size > 2 * 1024 * 1024) throw new Error('File too large (max 2 MB)');
  const { Workbook } = await import('exceljs');
  const wb = new Workbook(); await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0]; if (!ws) return [];
  const headers: string[] = []; ws.getRow(1).eachCell((c, i) => { headers[i - 1] = String(c.value ?? '').trim(); });
  const out: Record<string, string>[] = [];
  ws.eachRow((row, n) => { if (n === 1) return; const o: Record<string, string> = {}; headers.forEach((h, i) => { const v = row.getCell(i + 1).value; o[h] = v == null ? '' : typeof v === 'object' && 'result' in v ? String(v.result ?? '') : String(v); }); out.push(o); });
  return out;
}
