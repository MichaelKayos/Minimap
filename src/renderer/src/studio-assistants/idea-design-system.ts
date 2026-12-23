/**
 * Die Auswahl „Designsystem“ im Ideenschritt (design-systems/11, D12, D19,
 * D20): Standard zuerst, dann nach Namen, „Keins“ am Ende (das zeigt die
 * Komponente). Vorbelegt ist der Standard, bei einer Rückmeldung das
 * Designsystem der Ausgangsfassung. Über 24 KB „Designsystem zu groß“, mit
 * ungültigen Tokens „Tokens ungültig“; beides erzeugt nichts.
 */
import type { IdeaVersion } from '../../../shared/contract/ideation'
import { designKb, IDEA_DESIGN_LIMIT_BYTES } from '../../../shared/studio/design-system'
import type { DesignSystemsSnapshot } from '../../../shared/studio/design-systems-model'

type Systems = Pick<DesignSystemsSnapshot, 'default' | 'systems'>

interface IdeaDesignOption {
  id: string
  /** Der Name aus der `DESIGN.md`; liest sie sich nicht, die ID. */
  name: string
  isDefault: boolean
  /** „Tokens ungültig“: ohne gültige Tokens kein Token-Block, darum nicht wählbar (D20). */
  invalid: boolean
}

/** Die Einträge der Auswahl ohne „Keins“: Standard zuerst, dann nach Namen. */
export function ideaDesignOptions(snapshot: Systems): IdeaDesignOption[] {
  return snapshot.systems
    .map((system) => ({
      id: system.id,
      name: system.name ?? system.id,
      isDefault: system.id === snapshot.default,
      invalid: !!system.invalid
    }))
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name))
}

/**
 * Vorbelegt: bei einer Rückmeldung das Designsystem der Ausgangsfassung
 * (ältere Fassungen ohne Angabe: keins), sonst der Standard; gibt es es
 * nicht mehr, „Keins“ (`null`).
 */
export function preselectedDesignSystem(snapshot: Systems, parent?: IdeaVersion): string | null {
  const wanted = parent ? (parent.designSystem ?? null) : snapshot.default
  return wanted !== null && snapshot.systems.some(({ id }) => id === wanted) ? wanted : null
}

/** Warum mit diesem Designsystem nichts entsteht. */
type IdeaDesignProblem = { kind: 'too-large'; size: number; limit: number } | { kind: 'invalid' }

export function ideaDesignProblem(snapshot: Systems, chosen: string | null): IdeaDesignProblem | undefined {
  const system = chosen === null ? undefined : snapshot.systems.find(({ id }) => id === chosen)
  if (!system) return undefined
  if (system.invalid) return { kind: 'invalid' }
  const bytes = system.designBytes ?? 0
  if (bytes > IDEA_DESIGN_LIMIT_BYTES)
    return { kind: 'too-large', size: designKb(bytes), limit: designKb(IDEA_DESIGN_LIMIT_BYTES) }
  return undefined
}
