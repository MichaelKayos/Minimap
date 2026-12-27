/**
 * Der Startauftrag für „Aus Beschreibung“ und „Aus dem Projekt ableiten“
 * (design-systems/06, D8, D21) und für „Session starten …“ an „Musterseite
 * fehlt“ (D29): aus dem Katalog in der Sprache der Oberfläche, mit den Pfaden
 * von `DESIGN.md` und `preview.html` des Designsystems und den Regeln. Rein, ohne DOM.
 */
import { designFileOf } from '../../../shared/studio/design-system-link'
import type { DesignSystemEntry } from '../../../shared/studio/design-systems-model'
import { designSystemFolderPath, designSystemPreviewPath } from '../../../shared/studio/prototype-file'
import type { DesignSystemsMessages } from '../../../shared/i18n/de/studio-design-systems'

/** Wie ein Designsystem mit einer Session entsteht. */
export type DesignSystemStartKind = 'describe' | 'derive'

/** Was der Dialog „Neue Session“ für ein neues Designsystem trägt: seine ID (einmal je Dialog) und die Art. */
export interface DesignSystemStart {
  id: string
  from: DesignSystemStartKind
}

/** Der Startauftrag; ohne Namen steht „…“, die Beschreibung folgt am Ende. */
export function designSystemRequest(
  start: DesignSystemStart,
  name: string,
  description: string,
  words: DesignSystemsMessages['start']
): string {
  const extra =
    start.from === 'derive' ? words.deriveExtra : `${words.describeExtra}\n\n${description.trim()}`.trimEnd()
  return words.prompt(name.trim() || '…', designSystemFolderPath(start.id), extra)
}

/** Der Name, mit dem ein Designsystem beginnt, je nach Art. */
export function designSystemStartName(start: DesignSystemStart, words: DesignSystemsMessages['start']): string {
  return start.from === 'derive' ? words.deriveName : words.describeName
}

/**
 * „Session starten …“ an „Musterseite fehlt“ (D21, D29): Gibt es die
 * `DESIGN.md`, baut die Session die Musterseite daraus; sonst schreibt sie erst
 * die `DESIGN.md`. Ohne Namen steht die ID.
 */
export function specimenRequest(
  system: Pick<DesignSystemEntry, 'id' | 'folder' | 'name' | 'linkedFile' | 'invalid'>,
  words: DesignSystemsMessages['start']
): string {
  const design = designFileOf(system)
  const preview = designSystemPreviewPath(system.id)
  const name = system.name ?? system.id
  const missing = system.invalid === 'missing-design' || system.invalid === 'link-missing'
  return missing ? words.designFirstPrompt(name, design, preview) : words.specimenPrompt(name, design, preview)
}
