/**
 * Prototypen und Designsysteme zusammen (design-systems/04, D9, D11, D17,
 * D28): Ein Designsystem hat genau eine Datei unter `prototypes/` (Art
 * `design-system`, Quelle seine Musterseite), ein Prototyp ist mit höchstens
 * einem Designsystem verknüpft. Ob er dessen Leitlinien schon übernommen hat,
 * sagt der Vergleich seines `guidance_hash` mit dem aktuellen des
 * Designsystems. Reine Regeln, ohne Dateien.
 */
import { DESIGN_FILE } from './design-system'
import type { DesignSystemEntry } from './design-systems-model'
import { designSystemPreviewPath, type DesignSystemLink, type Prototype } from './prototype-file'

/**
 * Wie ein verknüpfter Prototyp zu seinem Designsystem steht:
 * - `current`: Leitlinien und Komponenten übernommen (Hash gleich).
 * - `changed`: „Designsystem geändert“; auch gleich nach dem Verknüpfen (D28).
 * „Tokens warten“ (design-systems/08) steht daneben (`tokensWaiting`): Ein
 * Prototyp kann zugleich geändert sein und auf seine Tokens warten (D28).
 */
type DesignSystemRelation = 'current' | 'changed'

/** Ist das die Datei eines Designsystems (D9) und kein Prototyp? */
export function isDesignSystemRecord(prototype: Pick<Prototype, 'prototypeKind'>): boolean {
  return prototype.prototypeKind === 'design-system'
}

/** Die `DESIGN.md` eines Designsystems, relativ zum Projekt: die verknüpfte am Ort oder die eigene im Ordner (D13). */
export function designFileOf(system: Pick<DesignSystemEntry, 'folder' | 'linkedFile'>): string {
  return system.linkedFile ?? `${system.folder}/${DESIGN_FILE}`
}

/**
 * Auf welches Designsystem die Verweiszeile eines Auftrags an `prototype`
 * zeigt (D12): das verknüpfte; keins ohne Verknüpfung und keins für die Datei
 * eines Designsystems selbst. Ob es das Designsystem gibt, prüft der Aufrufer.
 */
export function referencedDesignSystem(
  prototype: Pick<Prototype, 'designSystem' | 'prototypeKind'> | undefined
): string | undefined {
  return prototype && !isDesignSystemRecord(prototype) ? prototype.designSystem?.id : undefined
}

/**
 * Die Datei des Designsystems `designSystem`. Gibt es mehrere (etwa nach
 * einem Merge), gilt die mit der kleinsten ID, also die älteste.
 */
export function designSystemRecordOf<T extends Prototype>(
  prototypes: readonly T[],
  designSystem: string
): T | undefined {
  return prototypes
    .filter((prototype) => isDesignSystemRecord(prototype) && prototype.designSystem?.id === designSystem)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0]
}

/**
 * Wie ein Prototyp zu seinem Designsystem steht. Ohne Hash am Prototyp
 * (eben verknüpft, D28): `changed`. Kennt das Designsystem gerade keinen Hash
 * (Tokens ungültig, D20), bleibt ein gesetzter Hash `current`: Es gibt nichts,
 * das sich übernehmen ließe.
 */
export function designSystemRelation(
  link: DesignSystemLink,
  system: Pick<DesignSystemEntry, 'guidanceHash'> | undefined
): DesignSystemRelation {
  if (link.guidanceHash === null) return 'changed'
  const current = system?.guidanceHash
  return current === undefined || current === link.guidanceHash ? 'current' : 'changed'
}

/** Ein mit dem Designsystem verknüpfter Prototyp und wie er zu ihm steht. */
interface LinkedPrototype<T extends Prototype> {
  prototype: T
  relation: DesignSystemRelation
  /** „Tokens warten“ (D23): Sein Token-Block gleicht noch nicht den gültigen Tokens. */
  tokensWaiting: boolean
}

/**
 * Die Prototypen, die mit `system` verknüpft sind, ohne die Datei des
 * Designsystems selbst. `tokensWaiting`: die IDs aus dem Stand der
 * Designsysteme (`DesignSystemsSnapshot.tokensWaiting`).
 */
export function linkedPrototypes<T extends Prototype>(
  prototypes: readonly T[],
  system: Pick<DesignSystemEntry, 'id' | 'guidanceHash'>,
  tokensWaiting: readonly string[] = []
): LinkedPrototype<T>[] {
  return prototypes.flatMap((prototype) => {
    const link = prototype.designSystem
    if (isDesignSystemRecord(prototype) || link?.id !== system.id) return []
    const waits = tokensWaiting.includes(prototype.id)
    return [{ prototype, relation: designSystemRelation(link, system), tokensWaiting: waits }]
  })
}

/**
 * Die Datei eines neuen Designsystems (D9): Art `design-system`, die
 * Musterseite als Quelle, die Verknüpfung auf sich selbst ohne Hash.
 */
export function designSystemPrototype(
  fields: Pick<Prototype, 'id' | 'name' | 'createdAt'>,
  designSystem: string
): Prototype {
  return {
    ...fields,
    source: { kind: 'file', path: designSystemPreviewPath(designSystem) },
    prototypeKind: 'design-system',
    designSystem: { id: designSystem, guidanceHash: null }
  }
}
