/**
 * Port „Produktmodell einer Umgebung“ für die Operationen `ecs.*` der Agenten-API (studio-ecs/33): Lesen und eine
 * geprüfte Änderung. Den Schreibweg besitzt das Design-Studio; es bietet den Port über den Behälter der Beiträge
 * (`ecsModel`), abgeschaltet fehlt er. Den Zugriff prüft das Tor vorher, nicht der Port.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { ProductResponse, ProductView } from '../../shared/studio/product-model'

/** Warum das Modell nicht gelesen oder geändert wurde, wie das Studio es nennt. */
export type EcsModelReason = Extract<ProductResponse, { reason: string }>['reason']

export interface EcsModel {
  read(environment: AbsolutePath): Promise<ProductView | { reason: EcsModelReason }>
  /**
   * Setzt den Mindestabstand der Kopie als neue Revision, nur auf dem erwarteten Stand (sonst `conflict`). Steht er
   * dort schon, schreibt es nichts (`changed: false`). Aktiviert nie.
   */
  setGap(
    environment: AbsolutePath,
    change: { expected: ProductView['expected']; gap: number }
  ): Promise<{ view: ProductView; changed: boolean } | { reason: EcsModelReason }>
}
