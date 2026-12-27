/**
 * Der Gruppenbaum im Index eines Speicherbereichs (whiteboards/04, Spec Entscheidungen 6, 9
 * und 14): Anlegen, Umbenennen und Verschieben, Auflösen. Nur Metadaten; keine Datei eines
 * Boards ändert sich. Jede Funktion nimmt den gelesenen Index und gibt den neuen zurück oder
 * den Grund, warum nicht; geprüft wird gegen den Stand der Datei, nicht gegen die Oberfläche.
 *
 * Die ID einer Gruppe vergibt die App und ändert sie nie: Anheftungen und Reihenfolge im
 * Profil (`views.ts`) hängen an ihr und bleiben beim Umbenennen und Verschieben erhalten.
 * Unbekannte Felder eines Eintrags bleiben stehen.
 */
import type { WhiteboardGroupReason } from '../../../../../shared/contract/whiteboard-library'
import { isRecord } from '../../../../../shared/util/as-object'
import { groupTree, nameTaken, type GroupTree } from '../../../../../shared/whiteboards/group-tree'
import { readIndex, sorted } from './index-file'

type Raw = Record<string, unknown>

/** Der neue Index oder warum nicht. */
export type IndexChange = { index: Raw } | { refused: WhiteboardGroupReason }

const refused = (reason: WhiteboardGroupReason): IndexChange => ({ refused: reason })

const section = (raw: Raw, key: string): Raw => (isRecord(raw[key]) ? { ...raw[key] } : {})

const treeOf = (raw: Raw): GroupTree => groupTree(readIndex(raw).groups)

/** Ein Eintrag mit Name und Elternknoten; ohne Elternknoten fällt das Feld weg. */
function withPlace(current: Raw, name: string, parent: string | undefined): Raw {
  const next: Raw = { ...current, name, parent }
  if (parent === undefined) delete next['parent']
  return sorted(next)
}

/** Prüft Name und Ziel: Name nicht leer und unter dem Ziel frei, das Ziel vorhanden und kein Nachfahre. */
function placeProblem(
  tree: GroupTree,
  place: { name: string; parent?: string | undefined },
  moving?: string
): WhiteboardGroupReason | undefined {
  if (!place.name) return 'empty'
  if (place.parent !== undefined && !tree.group(place.parent)) return 'gone'
  if (moving !== undefined && place.parent !== undefined && tree.subtree(moving).has(place.parent)) return 'loop'
  return nameTaken(tree, place.name, place.parent, moving) ? 'taken' : undefined
}

/** Legt die Gruppe `id` an, unter `parent` oder auf der obersten Ebene. */
export function withNewGroup(raw: Raw, group: { id: string; name: string; parent?: string | undefined }): IndexChange {
  const name = group.name.trim()
  const problem = placeProblem(treeOf(raw), { name, parent: group.parent })
  if (problem) return refused(problem)
  const groups = section(raw, 'groups')
  groups[group.id] = withPlace({}, name, group.parent)
  return { index: { ...raw, groups: sorted(groups) } }
}

/** Benennt die Gruppe um und hängt sie unter `parent`; ihre Kinder ziehen mit, die ID bleibt. */
export function withGroupPlace(
  raw: Raw,
  id: string,
  place: { name: string; parent?: string | undefined }
): IndexChange {
  const tree = treeOf(raw)
  if (!tree.group(id)) return refused('gone')
  const name = place.name.trim()
  const problem = placeProblem(tree, { name, parent: place.parent }, id)
  if (problem) return refused(problem)
  const groups = section(raw, 'groups')
  groups[id] = withPlace(isRecord(groups[id]) ? groups[id] : {}, name, place.parent)
  return { index: { ...raw, groups: sorted(groups) } }
}

/**
 * Löst die Gruppe auf: Ihre Kinder rücken zu ihrem Elternknoten, direkt zugeordnete Boards
 * verlieren nur die Zuordnung (danach „Ohne Gruppe“), ihr Eintrag und ihre ID bleiben.
 */
export function withoutGroup(raw: Raw, id: string): IndexChange {
  const tree = treeOf(raw)
  if (!tree.group(id)) return refused('gone')
  const parent = tree.parentOf(id)
  const groups = section(raw, 'groups')
  delete groups[id]
  for (const [key, value] of Object.entries(groups)) {
    if (isRecord(value) && value['parent'] === id) {
      const next: Raw = { ...value, parent }
      if (parent === undefined) delete next['parent']
      groups[key] = sorted(next)
    }
  }
  const boards = section(raw, 'boards')
  for (const [key, value] of Object.entries(boards)) {
    if (isRecord(value) && value['group'] === id) {
      const next: Raw = { ...value }
      delete next['group']
      boards[key] = sorted(next)
    }
  }
  return { index: { ...raw, groups: sorted(groups), ...(isRecord(raw['boards']) ? { boards: sorted(boards) } : {}) } }
}

/** Ob es die Gruppe im Index gibt; eine Zuordnung zu einer verschwundenen Gruppe weist die App ab. */
export const hasGroup = (raw: Raw, id: string): boolean => treeOf(raw).group(id) !== undefined
