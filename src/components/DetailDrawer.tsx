import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Copy, Lightbulb, Mail, MapPin, Phone, Rocket, Target, User, X, Calendar } from 'lucide-react';
import type { BuyerRecord, Segment } from '../types';
import { SEGMENT_COLOR } from '../lib/theme';
import { telHref } from '../lib/utils';
import { FitGauge, PriorityBadge, SegmentBadge } from './ui';

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="icon-btn"
      title="Copy"
      aria-label={`Copy ${text}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        } catch { /* clipboard unavailable */ }
      }}
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

export function DetailDrawer({
  record, segment, list, onClose, onNavigate,
}: {
  record: BuyerRecord;
  segment: Segment;
  list: BuyerRecord[];
  onClose: () => void;
  onNavigate: (r: BuyerRecord) => void;
}) {
  const idx = list.findIndex((r) => r.id === record.id);
  const prev = idx > 0 ? list[idx - 1] : null;
  const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft' && prev) onNavigate(prev);
      if (e.key === 'ArrowRight' && next) onNavigate(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, onClose, onNavigate]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [record.id]);

  useEffect(() => {
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prevOverflow; };
  }, []);

  const tel = telHref(record.contact.phone);
  const insights = [
    { icon: <Lightbulb size={16} />, title: 'Why a fit', text: record.why },
    { icon: <Target size={16} />, title: 'Suggested pitch angle', text: record.pitch },
    { icon: <Rocket size={16} />, title: 'Next action', text: record.next },
    { icon: <AlertTriangle size={16} />, title: 'Notes / risks', text: record.notes, warn: true },
  ].filter((i) => i.text);

  return (
    <div className="drawer-root" role="dialog" aria-modal="true" aria-label={`${record.company} profile`}>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" style={{ '--seg': SEGMENT_COLOR[record.segment] } as React.CSSProperties}>
        <header className="drawer-head">
          <div className="drawer-nav">
            <button type="button" className="icon-btn" disabled={!prev} onClick={() => prev && onNavigate(prev)} title="Previous (←)" aria-label="Previous buyer"><ChevronLeft size={18} /></button>
            <span className="muted small">{idx + 1} / {list.length}</span>
            <button type="button" className="icon-btn" disabled={!next} onClick={() => next && onNavigate(next)} title="Next (→)" aria-label="Next buyer"><ChevronRight size={18} /></button>
          </div>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} title="Close (Esc)" aria-label="Close"><X size={18} /></button>
        </header>

        <div className="drawer-body" ref={bodyRef}>
          <div className="drawer-title">
            <div>
              <div className="drawer-badges">
                <SegmentBadge segment={record.segment} label={segment.short} />
                <PriorityBadge p={record.priority} />
                <span className="muted small">{record.id}</span>
              </div>
              <h2>{record.company}</h2>
              <div className="drawer-facts">
                {record.hq && <span><MapPin size={14} /> {record.hq}</span>}
                {record.established && <span><Calendar size={14} /> Est. {record.established}</span>}
              </div>
            </div>
            <FitGauge score={record.fitScore} />
          </div>

          <div className="contact-card">
            <div className="contact-avatar"><User size={20} /></div>
            <div className="contact-main">
              <div className="contact-label">Key contact</div>
              <div className="contact-name">{record.contact.name || '—'}</div>
              <div className="muted">{record.contact.designation}</div>
            </div>
            <div className="contact-lines">
              {record.contact.emails.map((e) => (
                <div key={e} className="contact-line">
                  <Mail size={14} />
                  <a href={`mailto:${e}`}>{e}</a>
                  <CopyBtn text={e} />
                </div>
              ))}
              {record.contact.phone && (
                <div className="contact-line">
                  <Phone size={14} />
                  {tel ? <a href={tel}>{record.contact.phone}</a> : <span>{record.contact.phone}</span>}
                  <CopyBtn text={record.contact.phone} />
                </div>
              )}
            </div>
          </div>

          <div className="insights">
            {insights.map((i) => (
              <div key={i.title} className={`insight ${i.warn ? 'warn' : ''}`}>
                <div className="insight-head">{i.icon}{i.title}</div>
                <p>{i.text}</p>
              </div>
            ))}
          </div>

          {record.sections.map((s) => (
            <section key={s.title} className="detail-section">
              <h4>{s.title}</h4>
              <dl>
                {s.fields.map((f) => (
                  <div key={f.label} className="detail-row">
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </aside>
    </div>
  );
}
