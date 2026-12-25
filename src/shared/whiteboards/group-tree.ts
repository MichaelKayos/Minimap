/**
 * Der Gruppenbaum der Whiteboards (whiteboards/04, Spec Entscheidungen 6, 13 und 14): reine
 * Entscheidungen über Eltern, Kinder, Pfade und Zähler, für den Hauptprozess (prüft Verschieben
 * und Namen) und die Oberfläche (Seitenleiste, Auswahl der übergeordneten Gruppe).
 *
 * Ein Index nach einem Git-Abgleich kann Gruppen mit fehlendem Elternknoten oder einem Kreis
 * enthalten. Solche Gruppen stehen auf der obersten Ebene; der Baum zeigt jede Gruppe genau
 * einmal und läuft nie im Kreis.
 */

/** Was der Baum von einer Gruppe wissen muss. */
export interface GroupNode {
  id: string
  name: string
  parent?: string | undefined
}

export interface GroupTree<G extends GroupNode = GroupNode> {
  /** Die Gruppe zur ID; fehlt sie, keine. */
  group(id: string): G | undefined
  /** Der wirksame Elternknoten; auf der obersten Ebene keiner. */
  parentOf(id: string): string | undefined
  /** Die Kinder, nach Name sortiert; ohne `id` die oberste Ebene. */
  children(id?: string): G[]
  /** Die Namen von der obersten Ebene bis zur Gruppe; fehlt sie, leer. */
  path(id: string): string[]
  /** Die Gruppe selbst und alle Nachfahren. */
  subtree(id: string): Set<string>
}

const byName = (a: GroupNode, b: GroupNode): number =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/** Die Kette der eingetragenen Eltern ab `start`; sie endet an einer Lücke oder vor einer Wiederholung. */
function rawChain(start: string, raw: ReadonlyMap<string, GroupNode>): Set<string> {
  const seen = new Set<string>()
  let at: string | undefined = start
  while (at !== undefined && raw.has(at) && !seen.has(at)) {
    seen.add(at)
    at = raw.get(at)?.parent
  }
  return seen
}

export function groupTree<G extends GroupNode>(groups: readonly G[]): GroupTree<G> {
  const raw = new Map(groups.map((group) => [group.id, group]))
  // Ein Elternknoten gilt, wenn es ihn gibt und die Gruppe nicht unter seinen eigenen Vorfahren steht.
  const parents = new Map<string, string | undefined>()
  for (const group of raw.values()) {
    const parent = group.parent
    parents.set(
      group.id,
      parent !== undefined && raw.has(parent) && !rawChain(parent, raw).has(group.id) ? parent : undefined
    )
  }
  const kids = new Map<string | undefined, G[]>()
  for (const group of raw.values()) {
    const parent = parents.get(group.id)
    kids.set(parent, [...(kids.get(parent) ?? []), group])
  }
  for (const list of kids.values()) list.sort(byName)

  const path = (id: string): string[] => {
    const names: string[] = []
    for (let at: string | undefined = id; at !== undefined && raw.has(at); at = parents.get(at)) {
      names.unshift(raw.get(at)!.name)
    }
    return names
  }

  const subtree = (id: string): Set<string> => {
    const out = new Set<string>()
    const open = raw.has(id) ? [id] : []
    while (open.length) {
      const next = open.pop()!
      out.add(next)
      for (const child of kids.get(next) ?? []) open.push(child.id)
    }
    return out
  }

  return {
    group: (id) => raw.get(id),
    parentOf: (id) => parents.get(id),
    children: (id) => [...(kids.get(id) ?? [])],
    path,
    subtree
  }
}

/** Der vollständige Pfad als Text, etwa „Produkt / Konzeption“. */
export const groupPathText = (tree: GroupTree, id: string): string => tree.path(id).join(' / ')

/** Name einer Gruppe, wie er verglichen wird: ohne Rand, ohne Unterschied der Schreibweise. */
const nameKey = (name: string): string => name.trim().toLocaleLowerCase()

/**
 * Ob unter `parent` schon eine andere Gruppe so heißt. Gleiche Namen unter verschiedenen
 * Eltern sind erlaubt; der vollständige Pfad unterscheidet sie.
 */
export function nameTaken(tree: GroupTree, name: string, parent: string | undefined, except?: string): boolean {
  const wanted = nameKey(name)
  return tree.children(parent).some((group) => group.id !== except && nameKey(group.name) === wanted)
}

/**
 * Wohin eine Gruppe ziehen darf: jede Gruppe außer ihr selbst und ihren Nachfahren, nach
 * vollständigem Pfad sortiert. Ohne `moving` (eine neue Gruppe) jede.
 */
export function parentChoices<G extends GroupNode>(
  tree: GroupTree<G>,
  groups: readonly G[],
  moving?: string
): { id: string; path: string }[] {
  const excluded = moving === undefined ? new Set<string>() : tree.subtree(moving)
  return groups
    .filter((group) => !excluded.has(group.id))
    .map((group) => ({ id: group.id, path: groupPathText(tree, group.id) }))
    .sort((a, b) => a.path.localeCompare(b.path, undefined, { sensitivity: 'base' }))
}

/** Je Gruppe die Zahl der direkt zugeordneten, nicht archivierten Boards (Entscheidung 14). */
export function directCounts(
  boards: readonly { archived: boolean; group?: string | undefined }[]
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const board of boards) {
    if (board.archived || board.group === undefined) continue
    counts.set(board.group, (counts.get(board.group) ?? 0) + 1)
  }
  return counts
}
