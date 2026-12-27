import type { Disposable } from './disposable'

/** Eine Sperre pro echtem Ordner, auch über mehrere Prozesse hinweg (ADR 0030). */
export interface AutopilotLocks extends Disposable {
  acquire(root: string): boolean
  busy(root: string): boolean
  release(root: string): void
}
