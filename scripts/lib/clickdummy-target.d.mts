export type ClickdummyTarget =
  | { ok: true; folder: string; entry: string }
  | { ok: false; failure: 'usage' | 'missing-folder' | 'missing-entry'; message: string }

export function clickdummyTarget(argv: string[], root: string, exists: (path: string) => boolean): ClickdummyTarget
