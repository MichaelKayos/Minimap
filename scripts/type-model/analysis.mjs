/** Deterministische Strukturprüfung auf dem vollständigen Graphen. Grenzwerte sind Prüfhinweise. */
export const rules = [
  {
    key: 'cycle',
    name: 'Zyklische Kopplung',
    limit: 2,
    unit: 'Typen im Zyklusverbund',
    advice:
      'Prüfe am gezeigten Pfad, ob die Rückrichtung fachlich notwendig ist. Bei rekursiven Datenstrukturen kann sie gewollt sein. Andernfalls eine Richtung über eine ID oder einen kleineren Vertrag lösen.'
  },
  {
    key: 'outgoing',
    name: 'Viele Abhängigkeiten',
    limit: 10,
    unit: 'verschiedene Zieltypen',
    advice:
      'Ordne die ausgehenden Bezüge nach Aufgabe. Prüfe, welche gemeinsam geändert werden und ob getrennte Verträge die Aufgaben klarer ausdrücken. Ein zentraler Katalog darf viele Ziele bündeln.'
  },
  {
    key: 'members',
    name: 'Große Deklaration',
    limit: 20,
    unit: 'benannte Mitglieder',
    advice:
      'Vergleiche, welche Felder und Methoden gemeinsam verwendet werden. Trenne unabhängige Aufgaben nur bei unterschiedlichen Änderungsgründen. Für vollständige Datenformate kann der Umfang angemessen sein.'
  },
  {
    key: 'folders',
    name: 'Breite Kopplung',
    limit: 5,
    unit: 'andere Zielordner',
    advice:
      'Prüfe die Schnittstellen zwischen den Zielordnern und die zulässigen Abhängigkeitsrichtungen. Bei einem Modul, das Komponenten zusammenfügt, kann diese Breite beabsichtigt sein.'
  },
  {
    key: 'incoming',
    name: 'Hohe Reichweite',
    limit: 20,
    unit: 'verschiedene Quelltypen',
    advice:
      'Prüfe vor Änderungen die eingehenden Bezüge und die Kompatibilität der betroffenen Verträge. Häufig genutzte Basistypen sind oft sinnvoll. Reichweite allein rechtfertigt keine Aufteilung.'
  }
]

/** Kosaraju mit explizitem Stapel, damit lange Abhängigkeitsketten den Aufrufstapel nicht füllen. */
function finishOrder(edges) {
  const seen = new Set(),
    order = []
  for (const start of edges.keys()) {
    if (seen.has(start)) continue
    const stack = [start]
    while (stack.length) {
      const v = stack.pop()
      if (v < 0) {
        order.push(~v)
        continue
      }
      if (seen.has(v)) continue
      seen.add(v)
      stack.push(~v)
      for (const target of edges[v]) stack.push(target)
    }
  }
  return order.reverse()
}
function components(edges, back) {
  const groups = Array(edges.length)
  for (const start of finishOrder(edges)) {
    if (groups[start]) continue
    const group = [start]
    groups[start] = group
    for (const v of group)
      for (const source of back[v]) {
        if (groups[source]) continue
        groups[source] = group
        group.push(source)
      }
  }
  return groups
}

/** Kürzester gerichteter Rückweg ab dem gewählten Typ innerhalb seiner Komponente. */
function witness(start, edges, groups) {
  if (groups[start].length < 2) return []
  function closeCycle(v) {
    const path = [start]
    for (let step = v; step !== start; step = parent.get(step)) path.push(step)
    return [...path, start].reverse()
  }
  const queue = [start],
    parent = new Map([[start, start]])
  for (const v of queue)
    for (const next of edges[v]) {
      if (groups[next] !== groups[start]) continue
      if (next === start) return closeCycle(v)
      if (!parent.has(next)) {
        parent.set(next, v)
        queue.push(next)
      }
    }
  return []
}

export function analyze(types) {
  const edges = types.map((t) => [...new Set(t.links.map((l) => l.to).filter((v) => v !== t.id))])
  const back = types.map(() => [])
  const folders = types.map((t) => t.path.slice(0, t.path.lastIndexOf('/')))
  edges.forEach((targets, id) => {
    for (const target of targets) back[target].push(id)
  })
  const groups = components(edges, back)
  return types.map((t) => {
    const id = t.id
    const targets = edges[id]
    const other = new Set(targets.map((to) => folders[to]))
    other.delete(folders[id])
    const component = groups[id]
    const metrics = {
      outgoing: targets.length,
      incoming: back[id].length,
      members: t.members.length,
      folders: other.size,
      cycle: component.length > 1 ? component.length : 0
    }
    const findings = rules
      .filter((r) => metrics[r.key] >= r.limit && !(t.kind === 'Enum' && r.key === 'members'))
      .map((r) => r.key)
    return { metrics, findings, component: metrics.cycle ? component[0] : null, witness: witness(id, edges, groups) }
  })
}
