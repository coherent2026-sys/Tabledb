import type { ReactNode } from 'react';
import type { Priority, SegmentKey } from '../types';
import { PRIORITY_COLOR, SEGMENT_COLOR } from '../lib/theme';
import { fitBand } from '../lib/utils';

export function PriorityBadge({ p }: { p: Priority | null }) {
  if (!p) return <span className="muted">—</span>;
  return (
    <span className={`prio prio-${p}`} title={`Priority ${p}`}>
      <span className="prio-dot" style={{ background: PRIORITY_COLOR[p] }} />
      {p}
    </span>
  );
}

export function SegmentBadge({ segment, label }: { segment: SegmentKey; label: string }) {
  return (
    <span className="seg-badge">
      <span className="seg-dot" style={{ background: SEGMENT_COLOR[segment] }} />
      {label}
    </span>
  );
}

export function FitScore({ score, compact = false }: { score: number | null; compact?: boolean }) {
  const band = fitBand(score);
  return (
    <span className={`fit fit-${band.tone}`} title={`Fit score ${score ?? 'n/a'}/100 · ${band.label}`}>
      <span className="fit-num">{score ?? '—'}</span>
      {!compact && (
        <span className="fit-track" aria-hidden>
          <span className="fit-bar" style={{ width: `${score ?? 0}%` }} />
        </span>
      )}
    </span>
  );
}

export function FitGauge({ score }: { score: number | null }) {
  const s = score ?? 0;
  const r = 34;
  const c = 2 * Math.PI * r;
  const band = fitBand(score);
  return (
    <div className={`gauge fit-${band.tone}`} role="img" aria-label={`Fit score ${s} out of 100`}>
      <svg viewBox="0 0 84 84" width="84" height="84">
        <circle cx="42" cy="42" r={r} className="gauge-track" />
        <circle cx="42" cy="42" r={r} className="gauge-bar" strokeDasharray={`${(s / 100) * c} ${c}`} transform="rotate(-90 42 42)" />
      </svg>
      <div className="gauge-label">
        <strong>{score ?? '—'}</strong>
        <span>{band.label}</span>
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
