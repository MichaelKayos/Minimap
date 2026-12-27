import type { DiffView } from './diff-lines'
import { isRelativeInside } from '../path-containment'

export interface ReviewDiffRequest {
  path: string
  file: string
  source: 'committed' | 'open'
}

export const REVIEW_REASONS = ['too-large', 'binary', 'unreadable', 'unknown-worktree', 'unknown-base'] as const
export type ReviewDiff = (DiffView & { stamp?: string }) | { reason: (typeof REVIEW_REASONS)[number] }

/** Git nennt Dateien mit /, unbekannte Ordner dagegen mit / am Schluss. */
export function reviewPath(path: string): boolean {
  return isRelativeInside(path) && !path.startsWith('-') && !path.endsWith('/') && !/[\\\0]/.test(path)
}
