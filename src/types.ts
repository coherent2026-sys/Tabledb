export type SegmentKey = 'endUser' | 'epc' | 'oem' | 'channel';
export type Priority = 'P1' | 'P2' | 'P3';
export type FacetValue = string | string[] | null;

export interface FacetDef {
  key: string;
  label: string;
  multi: boolean;
}

export interface TableColumn {
  label: string;
  group: string | null;
  /** Semantic role of core columns (company, priority, fit, email, phone, ...). */
  core: string | null;
}

export interface Segment {
  key: SegmentKey;
  code: string;
  label: string;
  short: string;
  sheet: string;
  title: string;
  description: string;
  count: number;
  facets: FacetDef[];
  columns: TableColumn[];
}

export interface Field {
  label: string;
  value: string;
}

export interface Section {
  title: string;
  fields: Field[];
}

export interface BuyerRecord {
  id: string;
  /** Cell values aligned with Segment.columns (full workbook row). */
  cells: string[];
  segment: SegmentKey;
  company: string;
  hq: string;
  city: string;
  state: string;
  established: number | null;
  priority: Priority | null;
  fitScore: number | null;
  why: string;
  pitch: string;
  next: string;
  notes: string;
  contact: { name: string; designation: string; emails: string[]; phone: string };
  facets: Record<string, FacetValue>;
  sections: Section[];
}

export interface Dataset {
  meta: {
    title: string;
    subtitle: string;
    publisher: string;
    source: string;
    generatedAt: string;
    total: number;
  };
  segments: Segment[];
  records: BuyerRecord[];
}
