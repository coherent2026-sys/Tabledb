/**
 * Build step: converts the CMI Excel workbook into the JSON dataset served by the API.
 *
 *   node scripts/build-data.mjs [path/to/workbook.xlsx]
 *
 * Defaults to data/source.xlsx. Output: public/data/buyers.json (loaded by the web app).
 *
 * Each segment sheet uses a two-row header (row 4 = group, row 5 = field) with data
 * from row 6 down, column B onward. Raw cell text is preserved for display; a
 * normalised copy of key categorical fields ("facets") is produced for charts/filters.
 */
import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.resolve(process.argv[2] || path.join(ROOT, 'data', 'source.xlsx'));
const OUT = path.join(ROOT, 'public', 'data', 'buyers.json');

const SEGMENTS = [
  { key: 'endUser', sheet: 'End User', code: 'EU', label: 'End Users', short: 'End User' },
  { key: 'epc', sheet: 'EPC', code: 'EPC', label: 'EPC / Engineering Firms', short: 'EPC' },
  { key: 'oem', sheet: 'OEM', code: 'OEM', label: 'OEMs / System Integrators', short: 'OEM / SI' },
  { key: 'channel', sheet: 'Channel Partner', code: 'CP', label: 'Channel Partners', short: 'Channel Partner' },
];

// ---------------------------------------------------------------- cell helpers
function cellText(cell) {
  let v = cell?.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (Array.isArray(v.richText)) v = v.richText.map((r) => r.text).join('');
    else if ('result' in v) v = v.result ?? '';
    else if ('text' in v) v = typeof v.text === 'object' ? (v.text.richText || []).map((r) => r.text).join('') : v.text;
    else if ('error' in v) v = '';
  }
  return String(v).replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function cleanLabel(raw) {
  let s = raw.replace(/\s+/g, ' ').trim();
  const fixes = {
    'IInstalled base indicator': 'Installed base indicator',
    'PrimaryApplications': 'Primary applications',
    'CompanyName': 'Company',
    'Fit score /100': 'Fit Score',
    'Plant capacity band': 'Plant capacity',
    'Plant Capacity Band*': 'Capacity band',
  };
  for (const [a, b] of Object.entries(fixes)) if (s.startsWith(a)) s = s.replace(a, b);
  // Drop option hints such as "(Plant / Utility / Cluster)"; keep meaningful qualifiers like "(Months)".
  s = s.replace(/\s*\(([^)]*)\)?/g, (m, inner) => (/months|sub-segment/i.test(inner) ? m : ''));
  s = s.replace(/\s+\*$|\*$/, '').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------------------------------------------------------------- normalisers
/** Strip qualifiers: "Min—Provisional" -> "Min", "Medium – M" -> "Medium". En-dash ranges ("Min–Optimal") are kept. */
const base = (v) => (v || '').split(/\s*—\s*|\s+–\s+/)[0].trim();
const splitMulti = (v) => base(v).split(/\s*[\/;]\s*/).map((s) => s.trim()).filter(Boolean);
const HML = { H: 'High', M: 'Medium', L: 'Low' };
const hml = (v) => HML[base(v).toUpperCase()] || base(v) || null;
const uniq = (a) => [...new Set(a)];

function mapTokens(v, dict) {
  const out = [];
  const low = (v || '').toLowerCase();
  for (const [label, re] of dict) if (re.test(low)) out.push(label);
  return out;
}

const STATE_OVERRIDES = { 'new delhi': 'Delhi', delhi: 'Delhi' };
function parseHQ(raw) {
  const first = (raw || '').split(/\s*[—;]\s*|\s+–\s+/)[0].trim();
  const parts = first.split(',').map((s) => s.trim()).filter((p) => p && !/^india$/i.test(p));
  const city = parts[0] || '';
  let state = parts.length > 1 ? parts[parts.length - 1] : STATE_OVERRIDES[city.toLowerCase()] || city;
  if (STATE_OVERRIDES[state.toLowerCase()]) state = STATE_OVERRIDES[state.toLowerCase()];
  return { city, state };
}

function parseYear(raw) {
  const m = (raw || '').match(/\b(1[89]\d{2}|20\d{2})\b/);
  return m ? Number(m[1]) : null;
}

function splitEmails(raw) {
  return uniq((raw || '').match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []);
}

// Facet definitions per segment: [key, label, columnMatcher(regex on cleaned label), normaliser, multi?]
const FACETS = {
  endUser: [
    ['siteType', 'Site type', /^Site type/i, (v) => base(v)],
    ['waterSource', 'Water source', /^Water source/i, (v) => splitMulti(v)[0]],
    ['treatment', 'Treatment objective', /^Treatment objective/i, (v) => base(v)],
    ['capacityBand', 'Capacity band', /^Capacity band/i, (v) => base(v)],
    ['consumption', 'Membrane consumption', /^Membrane consumption/i,
      (v) => { const t = mapTokens(v, [['Replacement', /replacement/], ['Expansion', /expansion/], ['New', /\bnew\b/]]); return t.length ? t : ['Not confirmed']; }, true],
    ['applications', 'Primary applications', /^Primary applications/i,
      (v) => mapTokens(v, [['Desalination', /desal/], ['Industrial Reuse', /industrial ?reuse/], ['Municipal Reuse', /municipal/]]), true],
    ['buyingRole', 'Buying role', /^Buying Role/i,
      (v) => mapTokens(v, [['Buyer', /buyer/], ['Specifier', /specifier/], ['Influencer', /influencer/]]), true],
    ['painPoints', 'Operational pain points', /^Current operational pain points/i,
      (v) => mapTokens(base(v.split(/[:.]/)[0]), [['Cost', /cost/], ['Performance', /performance/], ['Lead time', /lead[- ]?time/], ['Fouling', /fouling/]]), true],
    ['procurementRoute', 'Procurement route', /^Procurement route/i,
      (v) => mapTokens(v, [['Direct', /direct/], ['EPC', /\bepc\b/], ['OEM', /\boem\b/], ['Channel', /channel/]]), true],
    ['volumeFit', 'Volume fit', /^Estimated Volume Fit/i, (v) => base(v)],
    ['prepayment', 'Prepayment feasibility', /^Prepayment/i, hml],
    ['leadTime', 'Lead-time tolerance', /^Lead-time Tolerance/i, (v) => base(v)],
    ['openness', 'Openness to new brands', /^Openness to New Brand/i, hml],
  ],
  epc: [
    ['coreSegments', 'Core project segments', /^Core project segments/i,
      (v) => uniq(base(v.split(';')[0]).split(/\s*\/\s*/).map((s) => (/desal/i.test(s) ? 'Desalination' : s.trim())).filter(Boolean)), true],
    ['decisionStage', 'Decision influence stage', /^Decision influence stage/i,
      (v) => mapTokens(v, [['Design', /design/], ['Bid', /\bbid\b/], ['Procurement', /procurement/]]), true],
    ['brandRigidity', 'Brand rigidity', /^Brand rigidity/i, (v) => (/element level/i.test(v) ? 'Medium–High' : base(v))],
    ['openness', 'Openness to new brands', /^Openness to new brands/i, hml],
    ['volumeFit', 'Volume band', /^Estimated volume band/i, (v) => base(v)],
    ['prepayment', 'Prepayment practicality', /^Prepayment/i, hml],
  ],
  oem: [
    ['installedBase', 'Installed base', /^Installed base indicator/i, (v) => base(v)],
    ['replacementCycle', 'Replacement cycle (months)', /^Replacement Cycle/i, (v) => base(v)],
    ['afterSales', 'After-sales network', /^After-sales network/i, hml],
    ['volumeFit', 'Volume band', /^Volume Band Compatibility/i, (v) => base(v)],
    ['prepayment', 'Prepayment feasibility', /^Prepayment/i, hml],
    ['partnershipFit', 'Partnership fit', /^Partnership Fit/i, (v) => (/lifecycle/i.test(v) ? 'Supply + Lifecycle/O&M' : 'Standard Supply')],
    ['trialReadiness', 'Trial readiness', /^Trial Readiness/i, (v) => base(v)],
  ],
  channel: [
    ['applications', 'Application focus', /^Application focus/i,
      (v) => mapTokens(v.replace(/desalination not specifically evidenced/i, ''), [['Desalination', /desal/], ['Industrial Reuse', /industrial/], ['Municipal', /municipal/]]), true],
    ['businessModel', 'Business model', /^Business model/i,
      (v) => mapTokens(v, [['Distributor', /distributor/], ['Integrator', /integrator/], ['Technical Marketing Rep', /technical marketing/]]), true],
    ['volumeFit', 'Volume absorption', /^Estimated volume absorption/i, (v) => (base(v) === 'Minimum' ? 'Min' : base(v))],
    ['prepayment', 'Prepayment comfort', /^Prepayment comfort/i, hml],
    ['leadTime', 'Logistics tolerance', /^Logistics tolerance/i, (v) => base(v)],
    ['margin', 'Margin expectation', /^Margin expectation/i, (v) => base(v)],
    ['importCapable', 'Import capability', /^Import capability/i, (v) => (/^yes/i.test(v) ? 'Yes' : 'Not confirmed')],
    ['warehousing', 'Warehousing & stocking', /^Warehousing/i, (v) => (/not confirmed/i.test(v) ? 'Not confirmed' : base(v))],
    ['amc', 'Installation & AMC', /^Installation & AMC/i, (v) => hml(v)],
  ],
};

// Core field matchers (shared across segments)
const CORE = [
  ['company', /^Company$/i],
  ['hq', /^(Headquarters|HQ City\/State)/i],
  ['established', /^Established/i],
  ['legal', /^Legal entity details/i],
  ['why', /^Why a Fit/i],
  ['pitch', /^Suggested pitch angle/i],
  ['next', /^Next action/i],
  ['priority', /^Priority/i],
  ['fit', /^Fit Score/i],
  ['notes', /^Notes \/ risks/i],
  ['contactName', /^Key Contact Person/i],
  ['designation', /^Designation/i],
  ['email', /^Email ID/i],
  ['phone', /^Contact Number/i],
];

// ---------------------------------------------------------------- main
if (!fs.existsSync(SRC)) {
  console.error(`\n✖ Workbook not found: ${path.relative(ROOT, SRC)}\n  Place the CMI Excel file at data/source.xlsx (it is not stored in git) and run again.\n`);
  process.exit(1);
}
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(SRC);

const records = [];
const segments = [];

for (const seg of SEGMENTS) {
  const ws = wb.getWorksheet(seg.sheet);
  if (!ws) throw new Error(`Sheet "${seg.sheet}" not found in ${SRC}`);

  // Title + description live in merged B1
  const [titleLine, ...descLines] = cellText(ws.getCell('B1')).split('\n').map((s) => s.trim()).filter(Boolean);

  // Build column map from the two header rows
  const columns = [];
  let group = null;
  const lastCol = ws.columnCount;
  for (let c = 2; c <= lastCol; c++) {
    const top = cellText(ws.getRow(4).getCell(c));
    const sub = cellText(ws.getRow(5).getCell(c));
    if (top) group = top;
    if (!top && !sub) continue;
    // Vertically merged headers (row 4:5) repeat their text in row 5 - treat as standalone.
    const standalone = !sub || sub === top;
    const label = cleanLabel(standalone ? top : sub);
    columns.push({ col: c, label, group: standalone ? null : cleanLabel(group) });
  }
  const coreCol = {};
  for (const [key, re] of CORE) {
    const hit = columns.find((col) => re.test(col.label));
    if (hit) { coreCol[key] = hit.col; hit.core = key; }
  }
  for (const req of ['company', 'priority', 'fit']) {
    if (!coreCol[req]) throw new Error(`Required column "${req}" missing on sheet ${seg.sheet}`);
  }
  // Empty placeholder columns (e.g. "Decision Governance") are skipped automatically below.

  const facetDefs = FACETS[seg.key].map(([key, label, re, fn, multi]) => {
    const col = columns.find((c) => re.test(c.label));
    if (!col) throw new Error(`Facet column for "${key}" not found on sheet ${seg.sheet}`);
    return { key, label, col: col.col, fn, multi: !!multi };
  });

  let n = 0;
  const segRecords = [];
  for (let r = 6; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const get = (c) => (c ? cellText(row.getCell(c)) : '');
    const company = get(coreCol.company);
    if (!company) continue;
    n++;

    const hqRaw = get(coreCol.hq);
    const { city, state } = parseHQ(hqRaw);
    const fitRaw = get(coreCol.fit);
    const fitNum = Number((fitRaw.match(/\d+(\.\d+)?/) || [])[0]);
    const priority = (get(coreCol.priority).match(/P[1-3]/i) || [''])[0].toUpperCase() || null;
    const establishedRaw = get(coreCol.established) || get(coreCol.legal);

    const facets = {};
    for (const f of facetDefs) {
      const raw = get(f.col);
      const val = raw ? f.fn(raw) : null;
      facets[f.key] = f.multi ? (Array.isArray(val) ? val : val ? [val] : []) : val || null;
    }

    // Detailed sections, mirroring the workbook's grouped headers
    const sections = [];
    const profile = { title: 'Company Profile', fields: [] };
    sections.push(profile);
    for (const col of columns) {
      if (col.core && !['established', 'legal', 'hq'].includes(col.core)) continue;
      const value = get(col.col);
      if (!value) continue;
      const title = col.group || 'Company Profile';
      if (/decision governance/i.test(title)) continue;
      let sec = sections.find((s) => s.title === title);
      if (!sec) { sec = { title, fields: [] }; sections.push(sec); }
      sec.fields.push({ label: col.label, value });
    }

    segRecords.push({
      cells: columns.map((c) => get(c.col)),
      id: `${seg.code}-${String(n).padStart(3, '0')}`,
      segment: seg.key,
      company,
      hq: hqRaw,
      city,
      state,
      established: parseYear(establishedRaw),
      priority,
      fitScore: Number.isFinite(fitNum) ? fitNum : null,
      why: get(coreCol.why),
      pitch: get(coreCol.pitch),
      next: get(coreCol.next),
      notes: get(coreCol.notes),
      contact: {
        name: get(coreCol.contactName),
        designation: get(coreCol.designation),
        emails: splitEmails(get(coreCol.email)),
        phone: get(coreCol.phone),
      },
      facets,
      sections: sections.filter((s) => s.fields.length),
    });
  }

  // Full-sheet table: keep every column that has data in at least one row
  const keep = columns.map((_, i) => segRecords.some((rec) => rec.cells[i]));
  const tableColumns = columns
    .map((c, i) => ({ label: c.label, group: c.group, core: c.core || null }))
    .filter((_, i) => keep[i]);
  for (const rec of segRecords) {
    rec.cells = rec.cells.filter((_, i) => keep[i]);
    records.push(rec);
  }

  segments.push({
    key: seg.key,
    columns: tableColumns,
    code: seg.code,
    label: seg.label,
    short: seg.short,
    sheet: seg.sheet,
    title: titleLine || seg.label,
    description: descLines.join(' '),
    count: n,
    facets: facetDefs.map(({ key, label, multi }) => ({ key, label, multi })),
  });
  console.log(`  ${seg.sheet.padEnd(16)} ${String(n).padStart(3)} records`);
}

const payload = {
  meta: {
    title: 'India Buyer Ecosystem Intelligence Platform',
    subtitle: 'India Target Buyer Database — RO Seawater Membranes (4" & 8")',
    publisher: 'Coherent Market Insights',
    source: path.basename(SRC),
    generatedAt: new Date().toISOString(),
    total: records.length,
  },
  segments,
  records,
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload));
console.log(`✔ ${records.length} records -> ${path.relative(ROOT, OUT)}`);
