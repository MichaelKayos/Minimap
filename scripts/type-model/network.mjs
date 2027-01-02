/** Jede Deklaration gehört genau einem sichtbaren Knoten. Die Verdichtung verliert keine Binnenkante. */
/** @param {{left:number,right:number,score:number,common:string[],union:number}[] | null} [pairs] */
export function network(types, ids, depth = 1, limit = 12, pairs = null) {
  function groupNodes() {
    const groups = new Map()
    for (const id of ids) {
      const t = types[id]
      const path = t.path.split('/')
      const key = ids.length <= limit || depth >= path.length ? '#' + id : path[depth]
      const group = groups.get(key) ?? { name: key.startsWith('#') ? t.name : key, ids: [], depth: depth + 1 }
      group.ids.push(id)
      groups.set(key, group)
    }
    return groups
  }
  const groups = groupNodes()
  if (groups.size === 1 && ids.length > 1) return network(types, ids, depth + 1, limit, pairs)
  let nodes = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'de') || a.ids[0] - b.ids[0])
  function batches() {
    const chunks = []
    const size = Math.ceil(nodes.length / Math.min(limit, 7))
    for (let i = 0; i < nodes.length; i += size) {
      const batch = nodes.slice(i, i + size)
      chunks.push({ name: batch[0].name + ' … ' + batch.at(-1).name, ids: batch.flatMap((n) => n.ids), depth })
    }
    return chunks
  }
  if (nodes.length > limit) nodes = batches()
  const owner = new Map(),
    edges = new Map()
  nodes.forEach((node, i) => node.ids.forEach((id) => owner.set(id, i)))
  function add(from, to, label) {
    let source = owner.get(from),
      target = owner.get(to)
    if (source === undefined || target === undefined) return
    if (pairs && source > target) [source, target] = [target, source]
    const key = source + '-' + target
    const edge = edges.get(key) ?? { source, target, links: [] }
    edge.links.push({ from, to, label })
    edges.set(key, edge)
  }
  if (pairs)
    for (const p of pairs)
      add(p.left, p.right, Math.round(p.score * 1000) / 10 + ' % · ' + p.common.length + ' / ' + p.union)
  else for (const from of ids) for (const { to, label } of types[from].links) add(from, to, label)
  return { nodes, edges: [...edges.values()].sort((a, b) => b.links.length - a.links.length) }
}
