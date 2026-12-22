import type { BuyerRecord } from '../types';

export function fitBand(score: number | null): { label: string; tone: 'strong' | 'good' | 'moderate' | 'weak' } {
  if (score == null) return { label: 'n/a', tone: 'weak' };
  if (score >= 85) return { label: 'Strong', tone: 'strong' };
  if (score >= 75) return { label: 'Good', tone: 'good' };
  if (score >= 60) return { label: 'Moderate', tone: 'moderate' };
  return { label: 'Weak', tone: 'weak' };
}

/** Free-text search across every cell of the record (all terms must match). */
export function matchesQuery(r: BuyerRecord, q: string): boolean {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = r.cells.join(' \u0001 ').toLowerCase();
  return terms.every((t) => hay.includes(t));
}

function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // guard against spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Download rows as a UTF-8 CSV (opens cleanly in Excel). */
export function downloadCsv(header: string[], rows: (string | number | null)[][], filename: string) {
  const csv = '\ufeff' + [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function telHref(phone: string): string | null {
  const first = phone.split(/[\/,;]| or /i)[0];
  const digits = first.replace(/\(.*?\)/g, '').replace(/[^\d+]/g, '');
  if (digits.length < 8) return null;
  return `tel:+${digits.replace(/^\+/, '')}`;
}

export function splitEmails(raw: string): string[] {
  return [...new Set(raw.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [])];
}
