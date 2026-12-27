/**
 * Was „Designsystem löschen“ braucht (design-systems/12, D15, D34): die
 * verknüpften Prototypen mit dem gelesenen Stand ihrer Datei, die Datei des
 * Designsystems und worauf umgehängt wird. Vorbelegt ist der Standard; ist das
 * zu löschende selbst Standard (der Hauptprozess lehnt das ohnehin ab), das
 * erste andere. Reine Regeln, ohne Store.
 */
import { designSystemRecordOf, linkedPrototypes } from '../../../shared/studio/design-system-link'
import type { StudioEntry } from '../../../shared/studio/model'

type Editable = Extract<StudioEntry, { kind: 'editable' }>

/** Ein Prototyp, der umgehängt wird, mit dem Stand, gegen den der Hauptprozess schreibt. */
interface AffectedPrototype {
  prototype: string
  version: string
  name: string
}

interface DeletePlan {
  /** Die Datei des Designsystems unter `prototypes/`; `null`, wenn es keine hat. */
  record: { prototype: string; version: string } | null
  affected: AffectedPrototype[]
}

const isEditable = (entry: StudioEntry): entry is Editable => entry.kind === 'editable'

/** Die verknüpften Prototypen und die Datei des Designsystems `id`, nach Namen. */
export function deletePlan(entries: readonly StudioEntry[], id: string): DeletePlan {
  const editable = entries.filter(isEditable)
  const found = designSystemRecordOf(editable, id)
  const affected = linkedPrototypes(editable, { id })
    .map(({ prototype }) => ({ prototype: prototype.id, version: prototype.version, name: prototype.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { record: found ? { prototype: found.id, version: found.version } : null, affected }
}

/**
 * Die Vorbelegung der Auswahl „n Prototypen umhängen auf“: der Standard, nie
 * das zu löschende selbst; ohne passenden Standard das erste andere, ohne
 * andere „Keins“ (`null`).
 */
export function deleteTarget(
  others: readonly { id: string }[],
  defaultId: string | null,
  deleting: string
): string | null {
  if (defaultId !== null && defaultId !== deleting && others.some(({ id }) => id === defaultId)) return defaultId
  return others.find(({ id }) => id !== deleting)?.id ?? null
}
