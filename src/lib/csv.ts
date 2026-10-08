/** Échappe une valeur pour une cellule CSV (RFC 4180 — guillemets doublés). */
function escapeCsvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  // BOM UTF-8 : Excel (très utilisé pour la compta) affiche mal les accents sans lui.
  return `﻿${lines.join('\r\n')}`;
}
