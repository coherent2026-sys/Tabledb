import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search, X } from 'lucide-react';
import type { BuyerRecord, Segment, TableColumn } from '../types';
import { PRIORITY_COLOR } from '../lib/theme';
import { downloadCsv, matchesQuery, splitEmails, telHref } from '../lib/utils';
import { Empty, FitScore, PriorityBadge } from './ui';

type SortState = { col: number; dir: 'asc' | 'desc' } | null;

/** Column width class from the column's role and the average length of its content. */
function widthClass(col: TableColumn, avgLen: number): string {
  if (col.core === 'company') return 'w-company';
  if (col.core === 'priority') return 'w-xs';
  if (col.core === 'fit') return 'w-fit';
  if (col.core === 'email') return 'w-email';
  if (avgLen > 90) return 'w-xl';
  if (avgLen > 45) return 'w-lg';
  if (avgLen > 18) return 'w-md';
  return 'w-sm';
}

function renderCell(col: TableColumn, value: string, r: BuyerRecord): ReactNode {
  if (!value) return <span className="muted">—</span>;
  switch (col.core) {
    case 'company':
      return <span className="cell-company">{value}</span>;
    case 'priority':
      return <PriorityBadge p={r.priority} />;
    case 'fit':
      return <FitScore score={r.fitScore} />;
    case 'email':
      return (
        <span className="cell-links">
          {splitEmails(value).map((e) => (
            <a key={e} href={`mailto:${e}`} onClick={(ev) => ev.stopPropagation()}>{e}</a>
          ))}
        </span>
      );
    case 'phone': {
      const tel = telHref(value);
      return tel ? <a href={tel} onClick={(ev) => ev.stopPropagation()} className="nowrap">{value}</a> : <span className="nowrap">{value}</span>;
    }
    default:
      return <span className="clamp" title={value.length > 80 ? value : undefined}>{value}</span>;
  }
}

export function DataTable({
  segment, records, onOpenRecord,
}: {
  segment: Segment;
  records: BuyerRecord[];
  onOpenRecord: (r: BuyerRecord, list: BuyerRecord[]) => void;
}) {
  const [q, setQ] = useState('');
  const [priorities, setPriorities] = useState<string[]>([]);
  const [sort, setSort] = useState<SortState>(null);
  const cols = segment.columns;

  const widths = useMemo(
    () =>
      cols.map((c, i) => {
        const lens = records.map((r) => (r.cells[i] || '').length);
        return widthClass(c, lens.reduce((a, b) => a + b, 0) / Math.max(1, lens.length));
      }),
    [cols, records]
  );

  // Header row 1: grouped columns get a spanning cell, standalone columns span both rows.
  const groups = useMemo(() => {
    const out: { label: string; span: number; start: number; standalone: boolean }[] = [];
    cols.forEach((c, i) => {
      const last = out[out.length - 1];
      if (c.group && last && !last.standalone && last.label === c.group) last.span++;
      else out.push({ label: c.group ?? c.label, span: 1, start: i, standalone: !c.group });
    });
    return out;
  }, [cols]);

  const rows = useMemo(() => {
    let list = records.filter((r) => matchesQuery(r, q) && (!priorities.length || priorities.includes(r.priority ?? '')));
    if (sort) {
      const { col, dir } = sort;
      const core = cols[col].core;
      const key = (r: BuyerRecord): string | number =>
        core === 'fit' ? r.fitScore ?? -1 : core === 'priority' ? r.priority ?? 'P9' : (r.cells[col] || '').toLowerCase();
      const m = dir === 'asc' ? 1 : -1;
      list = [...list].sort((a, b) => {
        const va = key(a), vb = key(b);
        const c = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), undefined, { numeric: true });
        return c * m;
      });
    }
    return list;
  }, [records, q, priorities, sort, cols]);

  const toggleSort = (i: number) =>
    setSort((s) => {
      const firstDir = cols[i].core === 'fit' ? 'desc' : 'asc';
      if (!s || s.col !== i) return { col: i, dir: firstDir };
      if (s.dir === firstDir) return { col: i, dir: firstDir === 'asc' ? 'desc' : 'asc' };
      return null; // third click resets to workbook order
    });

  const sortHeader = (c: TableColumn, i: number) => (
    <button type="button" className="th-sort" onClick={() => toggleSort(i)} title="Sort">
      <span>{c.label}</span>
      {sort?.col === i ? (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} className="th-idle" />}
    </button>
  );

  const exportRows = () => {
    const header = cols.map((c) => (c.group ? `${c.group} › ${c.label}` : c.label));
    const name = segment.short.replace(/[^a-z0-9]+/gi, '-');
    downloadCsv(header, rows.map((r) => r.cells), `India-Buyer-Database_${name}_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const filtered = q || priorities.length;

  return (
    <section className="db">
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input type="search" placeholder={`Search ${segment.label.toLowerCase()} — company, contact, city, notes…`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          {q && <button type="button" className="icon-btn sm" onClick={() => setQ('')} aria-label="Clear search"><X size={14} /></button>}
        </label>
        <div className="chip-group" role="group" aria-label="Priority filter">
          {['P1', 'P2', 'P3'].map((p) => {
            const on = priorities.includes(p);
            return (
              <button key={p} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setPriorities((ps) => (on ? ps.filter((x) => x !== p) : [...ps, p]))}>
                <span className="prio-dot" style={{ background: PRIORITY_COLOR[p] }} />
                {p}
              </button>
            );
          })}
        </div>
        <span className="count">
          {filtered ? <><strong>{rows.length}</strong> of {records.length} records</> : <><strong>{records.length}</strong> records</>}
          {filtered ? <button type="button" className="link-btn" onClick={() => { setQ(''); setPriorities([]); }}>Clear</button> : null}
        </span>
        <div className="toolbar-spacer" />
        <button type="button" className="btn btn-primary" onClick={exportRows} disabled={!rows.length} title="Download the rows shown as CSV">
          <Download size={15} /> Export CSV
        </button>
      </div>

      <div className="table-scroll">
        <table className="grid">
          <thead>
            <tr className="h1">
              <th rowSpan={2} className="sticky-col c-num">#</th>
              {groups.map((g) =>
                g.standalone ? (
                  <th key={g.start} rowSpan={2} className={`${widths[g.start]} ${cols[g.start].core === 'company' ? 'sticky-col c-company' : ''}`} aria-sort={sort?.col === g.start ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {sortHeader(cols[g.start], g.start)}
                  </th>
                ) : (
                  <th key={g.start} colSpan={g.span} className="group">{g.label}</th>
                )
              )}
            </tr>
            <tr className="h2">
              {cols.map((c, i) =>
                c.group ? (
                  <th key={i} className={widths[i]} aria-sort={sort?.col === i ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {sortHeader(c, i)}
                  </th>
                ) : null
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, n) => (
              <tr key={r.id} onClick={() => onOpenRecord(r, rows)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpenRecord(r, rows)} title="Click to open the full record">
                <td className="sticky-col c-num muted">{n + 1}</td>
                {cols.map((c, i) => (
                  <td key={i} className={c.core === 'company' ? 'sticky-col c-company' : undefined}>
                    {renderCell(c, r.cells[i], r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty>No records match your search.</Empty>}
      </div>
    </section>
  );
}
