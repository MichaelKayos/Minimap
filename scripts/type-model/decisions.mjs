/** Architektururteile sind an beide Deklarationen gebunden. Zusammenhang ist keine transitive Gleichheit. */
import { createHash } from 'node:crypto'
import catalog from './reviews.json' with { type: 'json' }

function fingerprint(items) {
  return createHash('sha256').update(JSON.stringify(items.sort())).digest('hex').slice(0, 16)
}
const decisions = {
  merge: ['P1', 'Zusammenführen'],
  core: ['P2', 'Kern prüfen'],
  review: ['P2', 'Neu bewerten'],
  keep: ['P3', 'Getrennt halten']
}

export function evaluatePairs(comparison, types, analysis) {
  const key = (id) => types[id].path + '#' + types[id].name
  const known = new Map()
  for (const entry of catalog)
    for (const [name, hash] of Object.entries(entry.members)) known.set(name + '@' + hash, entry)
  const parent = new Map()
  function root(id) {
    while (parent.has(id)) id = parent.get(id)
    return id
  }
  for (const { left, right } of comparison.pairs) {
    const a = root(left),
      b = root(right)
    if (a !== b) parent.set(a, b)
  }
  const groups = new Map()
  const pairs = comparison.pairs.map((p) => {
    const lookup = (id, only) => known.get(key(id) + '@' + fingerprint([...p.common, ...only]))
    const a = lookup(p.left, p.leftOnly),
      b = lookup(p.right, p.rightOnly)
    const entry = a && a === b ? a : null
    let decision = entry?.decision ?? 'review'
    let action =
      entry?.action ??
      'Geänderte oder neue Kombination. Bedeutung, Besitzer und erlaubte Importrichtung an beiden Fundstellen prüfen. Vor einer Zusammenführung Tests benennen.'
    if (decision === 'merge' && p.score !== 1) {
      decision = 'keep'
      action = entry?.nearAction ?? 'Die Abweichungen lokal halten und vor einer Zusammenführung erneut prüfen.'
    }
    const [priority, label] = decisions[decision]
    const id = root(p.left)
    if (!groups.has(id)) groups.set(id, { ids: new Set(), names: new Set() })
    const group = groups.get(id)
    group.ids.add(p.left).add(p.right)
    if (entry) group.names.add(entry.family)
    return {
      ...p,
      decision,
      priority,
      label,
      action,
      incoming: [analysis[p.left].metrics.incoming, analysis[p.right].metrics.incoming]
    }
  })
  for (const group of groups.values()) {
    const keys = [...group.ids].map(key)
    group.id = fingerprint(keys)
    group.name = [...group.names].sort().join(' + ') || keys[0]?.split('#').at(-1)
  }
  const ranked = pairs
    .map((p) => {
      const group = groups.get(root(p.left))
      return { ...p, family: group.name, group: group.id }
    })
    .sort(
      (a, b) =>
        a.priority.localeCompare(b.priority) ||
        b.common.length - a.common.length ||
        b.score - a.score ||
        key(a.left).localeCompare(key(b.left), 'de') ||
        key(a.right).localeCompare(key(b.right), 'de')
    )
  return { ...comparison, policy: 1, pairs: ranked }
}
