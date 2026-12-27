/** Eine Sperre, die eine laufende Instanz hält; nach einem Absturz gibt das Betriebssystem sie frei (ADR 0048). */
import type { Disposable } from './disposable'

export interface InstanceLock extends Disposable {
  /** `true`, solange diese Instanz sie hält; `false`: Eine andere hält sie, oder sie lässt sich nicht nehmen. */
  acquire(): boolean
}
