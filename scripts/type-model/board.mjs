/** Eine Seite um einen Typ, als JSON Canvas und zugleich als Minimap-Whiteboard. */
export function board(types, id, incoming = false, page = 0) {
  const center = types[id]
  const links = incoming
    ? types.flatMap((t) => t.links.filter((l) => l.to === id).map((l) => ({ to: t.id, label: l.label })))
    : center.links
  const pages = Math.max(1, Math.ceil(links.length / 6))
  const slice = links.slice(page * 6, page * 6 + 6)
  const title = center.name + ' · ' + (incoming ? 'Verwendung' : 'Bezüge') + ' · ' + (page + 1) + '/' + pages
  const nodes = [],
    edges = [],
    strokes = []
  function note(key, x, y, text, color) {
    nodes.push({ id: key, type: 'text', x, y, width: 200, height: 120, text, color, minimap: { kind: 'sticky' } })
  }
  note(
    'root',
    400,
    222,
    [center.name, center.kind, ...center.members.slice(0, 2).map((m) => m.split(' : ')[0])].join('\n'),
    '5'
  )
  slice.forEach(({ to, label }, i) => {
    const right = i % 2 === 1
    const x = right ? 776 : 24
    const y = 222 + (Math.floor(i / 2) - (Math.ceil(slice.length / 2) - 1) / 2) * 190
    const key = 'node' + i
    const other = types[to]
    note(key, x, y, [other.name, other.kind, label].join('\n'), '3')
    const points = [right ? 606 : 394, 282 + (y - 222) * 0.18, right ? 770 : 230, y + 60]
    edges.push({
      id: 'edge' + i,
      fromNode: incoming ? key : 'root',
      toNode: incoming ? 'root' : key,
      fromSide: right !== incoming ? 'right' : 'left',
      toSide: right !== incoming ? 'left' : 'right',
      toEnd: 'arrow',
      label
    })
    strokes.push({
      id: 'arrow' + i,
      tool: 'arrow',
      points: incoming ? [...points.slice(2), ...points.slice(0, 2)] : points,
      color: label === 'extends' || label === 'implements' ? '#ff747d' : '#548fe8',
      width: 4
    })
  })
  return { nodes, edges, metadata: { minimap: { version: 1, page: { title }, strokes } }, pages }
}
