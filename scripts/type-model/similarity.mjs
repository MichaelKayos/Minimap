/** Vergleich expliziter Objektverträge, ohne Typkompatibilität oder fachliche Gleichheit zu unterstellen. */
import ts from 'typescript'

const printer = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed })
export function contract(node, checker) {
  const body = ts.isTypeAliasDeclaration(node) ? node.type : node
  if (
    !(ts.isInterfaceDeclaration(body) || ts.isTypeLiteralNode(body)) ||
    node.heritageClauses?.length ||
    node.typeParameters?.length
  )
    return
  const members = body.members
  if (members.length < 3) return
  const fields = new Set()
  const signatures = []
  for (const m of members) {
    if (!(ts.isPropertySignature(m) || ts.isMethodSignature(m)) || !m.type || ts.isComputedPropertyName(m.name)) return
    const name = m.name.getText()
    if (fields.has(name)) return
    fields.add(name)
    const refs = []
    function visit(child) {
      if (ts.isTypeReferenceNode(child)) {
        let symbol = checker.getSymbolAtLocation(child.typeName)
        if (symbol?.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
        const decl = symbol?.declarations?.[0]
        if (decl) refs.push(decl.getSourceFile().fileName + ':' + decl.pos)
        else refs.push(node.getSourceFile().fileName + ':' + node.pos)
      }
      ts.forEachChild(child, visit)
    }
    visit(m)
    const text = printer.printNode(ts.EmitHint.Unspecified, m, node.getSourceFile()).replace(/[;,]$/, '')
    signatures.push({ text, key: JSON.stringify([text, refs]) })
  }
  return signatures
}

function countMatches(index, fields, id) {
  const counts = new Map()
  for (const { key } of fields) {
    const earlier = index.get(key) ?? []
    for (const other of earlier) counts.set(other, (counts.get(other) ?? 0) + 1)
    earlier.push(id)
    index.set(key, earlier)
  }
  return counts
}
export function similarity(contracts) {
  const index = new Map(),
    pairs = []
  const minimum = 3,
    threshold = 0.65
  let eligible = 0
  for (const [id, fields] of contracts.entries()) {
    if (!fields) continue
    eligible++
    const counts = countMatches(index, fields, id)
    for (const [other, common] of counts) {
      if (common < minimum) continue
      const left = contracts[other]
      const union = fields.length + left.length - common
      if (common / union < threshold) continue
      const a = new Set(left.map((m) => m.key)),
        b = new Set(fields.map((m) => m.key))
      const pick = (list, set, present) =>
        list
          .filter((m) => set.has(m.key) === present)
          .map((m) => m.text)
          .sort()
      pairs.push({
        left: other,
        right: id,
        common: pick(left, b, true),
        leftOnly: pick(left, b, false),
        rightOnly: pick(fields, a, false),
        score: common / union,
        union
      })
    }
  }
  pairs.sort((a, b) => b.score - a.score || b.common.length - a.common.length || a.left - b.left || a.right - b.right)
  return { minimum, threshold, eligible, pairs }
}
