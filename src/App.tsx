import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BuyerRecord, Dataset, SegmentKey } from './types';
import { SEGMENT_COLOR, SEGMENT_ORDER } from './lib/theme';
import { DataTable } from './components/DataTable';
import { DetailDrawer } from './components/DetailDrawer';

const TAB_LABEL: Record<SegmentKey, string> = {
  endUser: 'End Users',
  epc: 'EPC / Engineering Firms',
  oem: 'OEMs / System Integrators',
  channel: 'Channel Partners',
};

function segmentFromHash(): SegmentKey {
  const k = window.location.hash.replace(/^#\/?/, '') as SegmentKey;
  return SEGMENT_ORDER.includes(k) ? k : 'endUser';
}

export default function App() {
  const [data, setData] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<SegmentKey>(segmentFromHash);
  const [showDesc, setShowDesc] = useState(false);
  const [drawer, setDrawer] = useState<{ record: BuyerRecord; list: BuyerRecord[] } | null>(null);

  const load = useCallback(() => {
    setError(null);
    fetch('/data/buyers.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Could not load data (${r.status})`))))
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    const onHash = () => { setActive(segmentFromHash()); setDrawer(null); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const segMap = useMemo(() => Object.fromEntries((data?.segments ?? []).map((s) => [s.key, s])), [data]);
  const byKey = useMemo(() => {
    const m: Record<string, BuyerRecord[]> = {};
    for (const r of data?.records ?? []) (m[r.segment] ??= []).push(r);
    return m;
  }, [data]);

  if (!data) {
    return (
      <div className="splash">
        <img src="/logo.png" alt="Coherent Market Insights" />
        {error ? (
          <>
            <p className="form-error">{error}</p>
            <button className="btn btn-primary" onClick={load}>Retry</button>
          </>
        ) : (
          <div className="spinner" aria-label="Loading" />
        )}
      </div>
    );
  }

  const segment = segMap[active];

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <a href="#/endUser" className="brand" aria-label="Home">
            <img src="/logo.png" alt="Coherent Market Insights" />
          </a>
          <div className="brand-divider" />
          <div className="brand-title">
            <strong>{data.meta.title}</strong>
            <span>India Target Buyer Database · RO Seawater Membranes (4″ &amp; 8″)</span>
          </div>
          <div className="topbar-spacer" />
          <span className="total-pill"><strong>{data.records.length}</strong> entries</span>
        </div>
        <nav className="tabs" aria-label="Buyer segments">
          <div className="tabs-inner">
            {SEGMENT_ORDER.map((k) => (
              <a key={k} href={`#/${k}`} className={`tab ${active === k ? 'active' : ''}`} aria-current={active === k ? 'page' : undefined} style={{ '--seg': SEGMENT_COLOR[k] } as React.CSSProperties}>
                <span className="seg-dot" style={{ background: SEGMENT_COLOR[k] }} />
                {TAB_LABEL[k]}
                <span className="tab-count">{segMap[k]?.count ?? 0}</span>
              </a>
            ))}
          </div>
        </nav>
      </header>

      <main className="main">
        <div className="sheet-head" style={{ '--seg': SEGMENT_COLOR[active] } as React.CSSProperties}>
          <h1>{segment.title}</h1>
          {segment.description && (
            <p className={showDesc ? '' : 'one-line'}>
              {segment.description}
            </p>
          )}
          {segment.description && (
            <button type="button" className="link-btn desc-toggle" onClick={() => setShowDesc((v) => !v)} aria-expanded={showDesc}>
              {showDesc ? 'Less' : 'More'}
            </button>
          )}
        </div>
        <DataTable key={active} segment={segment} records={byKey[active] ?? []} onOpenRecord={(record, list) => setDrawer({ record, list })} />
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <span>© {new Date().getFullYear()} Coherent Market Insights Pvt. Ltd. All rights reserved.</span>
        </div>
      </footer>

      {drawer && (
        <DetailDrawer
          record={drawer.record}
          segment={segMap[drawer.record.segment]}
          list={drawer.list}
          onClose={() => setDrawer(null)}
          onNavigate={(r) => setDrawer((d) => (d ? { ...d, record: r } : d))}
        />
      )}
    </div>
  );
}
