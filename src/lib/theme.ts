import type { SegmentKey } from '../types';

/**
 * Colours derived from the Coherent Market Insights logo
 * (navy #0c3c60, steel blue #3c789c, green #84c03c, purple #6c3c84, magenta #d80c78).
 */
export const SEGMENT_COLOR: Record<SegmentKey, string> = {
  endUser: '#1f6fb0',
  epc: '#5a9e1e',
  oem: '#d6267f',
  channel: '#6b3fa0',
};

export const SEGMENT_ORDER: SegmentKey[] = ['endUser', 'epc', 'oem', 'channel'];

export const PRIORITY_COLOR: Record<string, string> = {
  P1: '#0e3d7e',
  P2: '#2370cd',
  P3: '#84b9f3',
};
