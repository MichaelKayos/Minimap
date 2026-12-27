/** Eine Sicht auf die aktuelle Projektfassung. Keine Texte oder Eingaben fremder Objekte im Index. */
type ImpactRole = 'uses' | 'checks' | 'documents'
export interface ImpactNode {
  id: string
  role: ImpactRole
  dependencies: readonly string[]
}
type Bucket = Map<string, Set<ImpactNode>>

function change(bucket: Bucket, key: string, node: ImpactNode, add: boolean) {
  const members = bucket.get(key) ?? new Set<ImpactNode>()
  if (add) members.add(node)
  else members.delete(node)
  if (members.size) bucket.set(key, members)
  else bucket.delete(key)
}

function unique(bucket: Set<ImpactNode> | undefined) {
  if (bucket?.size === 1) return bucket.values().next().value
}

// Ein Beitrag ersetzt nur seine eigenen Kanten. Mehrere Beiträge mit derselben
// Kennung sind eine Lücke, keine Entscheidung nach Ankunftsreihenfolge.
export function impactIndex(project: string, canRead: (id: string) => boolean) {
  const contributions = new Map<string, ImpactNode[]>()
  const byId: Bucket = new Map()
  const reverse: Bucket = new Map()

  function index(node: ImpactNode, add: boolean) {
    change(byId, node.id, node, add)
    for (const id of node.dependencies) change(reverse, id, node, add)
  }
  function replace(environment: string, source: string, input: readonly ImpactNode[]) {
    if (environment !== project) return
    const next = input
      .filter((row) => canRead(row.id))
      .map(({ id, role, dependencies }) => ({
        id,
        role,
        dependencies: [...new Set(dependencies.filter(canRead))]
      }))
    for (const old of contributions.get(source) ?? []) index(old, false)
    for (const node of next) index(node, true)
    if (next.length) contributions.set(source, next)
    else contributions.delete(source)
  }

  function follow(row: ImpactNode, missing: Set<string>, pending: Set<string>) {
    for (const target of row.dependencies) if (canRead(target) && byId.get(target)?.size !== 1) missing.add(target)
    for (const user of reverse.get(row.id) ?? []) if (canRead(user.id)) pending.add(user.id)
  }
  function affected(environment: string, start: string) {
    const found = new Map<string, ImpactRole>()
    const missing = new Set<string>()
    const pending = new Set<string>()
    if (environment === project && canRead(start)) pending.add(start)
    // Set fügt neu entdeckte IDs hinten an und besucht sie genau einmal.
    for (const id of pending) {
      const row = unique(byId.get(id))
      if (!row) {
        missing.add(id)
        continue
      }
      found.set(id, row.role)
      follow(row, missing, pending)
    }
    const items = [...found].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([id, role]) => ({ id, role }))
    return { items, gaps: [...missing].sort() }
  }
  return { replace, affected }
}
