/** Paare unabhängig von Reihenfolge und Zeilennummer zwischen Ständen vergleichen. */
export function comparePairs(current, previous, args) {
  const key = (p) =>
    [p.left, p.right]
      .map((t) => t.path + '#' + t.name)
      .sort()
      .join('|')
  const before = new Map(previous?.pairs.map((p) => [key(p), p]))
  const query = (args.query ?? '').toLowerCase()
  const matches = (p) =>
    (!args.priority || p.priority === args.priority) &&
    (!args.decision || p.decision === args.decision) &&
    (!args.group || p.group === args.group) &&
    (!args.query ||
      [p.family, p.left.name, p.left.path, p.right.name, p.right.path].some((s) => s.toLowerCase().includes(query)))
  const pairs = current.pairs
    .map((p) => {
      const old = before.get(key(p))
      before.delete(key(p))
      return previous
        ? {
            ...p,
            change: !old ? 'neu' : old.decision !== p.decision || old.score !== p.score ? 'geändert' : 'gleich',
            previousDecision: old?.decision,
            previousScore: old?.score
          }
        : p
    })
    .filter(matches)
  return { pairs, removed: [...before.values()].filter(matches) }
}
