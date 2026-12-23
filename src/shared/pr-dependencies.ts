import * as v from 'valibot'
import { isSafeRefName } from './git/ref-name'

const reference = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512), v.regex(/^[^\r\n\0]+$/))
export const prDependencySchema = v.union([
  v.object({ op: v.literal('retarget'), base: reference }),
  v.object({ op: v.literal('blockers'), refs: v.pipe(v.array(reference), v.maxLength(200)) })
])
export type PrDependency = v.InferOutput<typeof prDependencySchema>

interface Node {
  id: string
  base: string | null
  branch: string | null
  blockers: string[]
  github: { number: number } | null
}

type Index = Map<string, Node | null>
function register(table: Index, key: string, item: Node) {
  table.set(key, table.has(key) ? null : item)
}
function graph(items: readonly Node[]) {
  const branches: Index = new Map()
  const refs: Index = new Map()
  for (const item of items) {
    if (item.branch) register(branches, item.branch, item)
    register(refs, item.id, item)
    if (item.github) register(refs, '#' + item.github.number, item)
  }
  return (item: Node) => {
    const parents = item.blockers.map((ref) => refs.get(ref))
    if (item.base) parents.push(branches.get(item.base))
    return parents
  }
}

/** Nur der vom bearbeiteten PR erreichbare Teil zählt. Externe Blocker ohne lokale Zuordnung sind zulässig. */
export function validDependencies(pr: Node, items: readonly Node[], request: PrDependency): boolean {
  if (request.op === 'retarget' && !isSafeRefName(request.base)) return false
  const changed = request.op === 'retarget' ? { ...pr, base: request.base } : { ...pr, blockers: request.refs }
  return acyclic(changed, graph(items))
}
function acyclic(start: Node, parents: ReturnType<typeof graph>) {
  const pending: [Node, boolean][] = [[start, false]]
  const active = new Set<string>()
  const done = new Set<string>()
  while (pending.length) {
    const [item, leave] = pending.pop()!
    if (leave) {
      active.delete(item.id)
      done.add(item.id)
      continue
    }
    if (active.has(item.id)) return false
    if (done.has(item.id)) continue
    active.add(item.id)
    pending.push([item, true])
    for (const dependency of parents(item)) {
      if (dependency === null) return false
      if (dependency) pending.push([dependency, false])
    }
  }
  return true
}
