import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'

const source = readFileSync('src/shared/studio/decision-table.ts', 'utf8')
const forbidden = new Set([
  'Date',
  'performance',
  'crypto',
  'process',
  'globalThis',
  'fetch',
  'XMLHttpRequest',
  'navigator',
  'localStorage',
  'console',
  'setTimeout',
  'setInterval',
  'eval',
  'Function',
  'require',
  'random'
])
const allowed = new Set(['valibot', './decision-operators'])

// Prüft den Auswerter selbst. Ein Adapter darf Fakten bereitstellen, aber kein
// Auswertungsweg darf heimlich einen zweiten Vergleich oder I/O einführen.
function violations(text: string) {
  const file = ts.createSourceFile('decision-table.ts', text, ts.ScriptTarget.Latest, true)
  const found: string[] = []
  const paths: string[] = []
  function checkEffects(node: ts.Node) {
    if (ts.isIdentifier(node) && forbidden.has(node.text)) found.push(node.text)
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      !allowed.has(node.moduleSpecifier.text)
    )
      found.push(node.moduleSpecifier.text)
    if (node.kind === ts.SyntaxKind.ImportKeyword) found.push('import()')
  }
  function visit(node: ts.Node) {
    checkEffects(node)
    if (ts.isPropertyAssignment(node) || ts.isMethodDeclaration(node)) {
      const name = node.name.getText(file)
      if (name === 'decide' || name === 'explain') checkPath(name, node)
    }
    ts.forEachChild(node, visit)
  }
  function directResult(node: ts.Node) {
    if (!ts.isPropertyAssignment(node) || !ts.isArrowFunction(node.initializer)) return false
    const body = node.initializer.body
    if (!ts.isPropertyAccessExpression(body) || body.name.text !== 'result') return false
    const call = body.expression
    return (
      ts.isCallExpression(call) &&
      call.expression.getText(file) === 'first' &&
      call.arguments.length === 1 &&
      call.arguments[0]?.getText(file) === 'facts'
    )
  }
  function checkPath(name: string, root: ts.Node) {
    paths.push(name)
    if (name === 'decide' && !directResult(root)) found.push(name)
    let calls = 0
    function count(node: ts.Node) {
      if (ts.isCallExpression(node) && node.expression.getText(file) === 'first') calls++
      if (ts.isIfStatement(node) || ts.isSwitchStatement(node) || ts.isConditionalExpression(node)) found.push(name)
      ts.forEachChild(node, count)
    }
    count(root)
    if (calls !== 1) found.push(name)
  }
  visit(file)
  if (paths.sort().join() !== 'decide,explain') found.push('Schnittstelle')
  return found
}
it('hält Entscheidung und Erklärung auf demselben reinen Weg', () => {
  expect(violations(source)).toEqual([])
  expect(violations(source + '\nDate.now()')).toContain('Date')
  expect(violations("import { readFile } from 'node:fs'\n" + source)).toContain('node:fs')
  expect(violations(source.replace('first(facts).result', 'other(first(facts).result)'))).toContain('decide')
  expect(violations(source.replace('first(facts).result', 'other(facts).result'))).toContain('decide')
  expect(violations(source.replace('first(facts, trace)', 'first(facts, trace) ? a : b'))).toContain('explain')
})
