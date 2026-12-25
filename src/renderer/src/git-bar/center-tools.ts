export type CenterTool =
  | { kind: 'rebasePlan'; hash: string }
  | { kind: 'resolve'; path: string }
  | { kind: 'compare'; base: string; tip: string }
  | { kind: 'tree'; hash: string; path: string }
  | { kind: 'ignored' }
  | { kind: 'versions'; hash: string | null; path: string }
