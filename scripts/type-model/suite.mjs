/** Testinventar aus dem Syntaxbaum. Deklarationen sind keine ausgeführten Testfälle. */
import ts from 'typescript'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { parseTimings } from '../lib/e2e-timings.mjs'
import { coverageSummary } from '../lib/metriken.mjs'

export function declarations(path, text) {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const names = new Set(['test', 'it'])
  for (const part of file.statements) {
    if (!ts.isImportDeclaration(part)) continue
    const bindings = part.importClause?.namedBindings
    if (bindings && ts.isNamedImports(bindings))
      for (const item of bindings.elements)
        if (['it', 'test'].includes(item.propertyName?.text ?? '')) names.add(item.name.text)
  }
  const counts = { cases: 0, skip: 0, todo: 0, only: 0, each: 0 }
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const { expr, flags } = callee(node)
      record(node, expr, flags)
    }
    ts.forEachChild(node, visit)
  }
  function callee(node) {
    let expr = node.expression
    const flags = []
    while (ts.isPropertyAccessExpression(expr) || ts.isCallExpression(expr) || ts.isTaggedTemplateExpression(expr)) {
      if (ts.isPropertyAccessExpression(expr)) {
        flags.push(expr.name.text)
        expr = expr.expression
      } else expr = ts.isCallExpression(expr) ? expr.expression : expr.tag
    }
    return { expr, flags }
  }
  function record(node, expr, flags) {
    if (
      ts.isIdentifier(expr) &&
      names.has(expr.text) &&
      !flags.some((k) =>
        [
          'describe',
          'step',
          'beforeEach',
          'afterEach',
          'beforeAll',
          'afterAll',
          'use',
          'setTimeout',
          'info',
          'extend',
          'fail',
          'slow',
          'fixme',
          'runIf',
          'skipIf'
        ].includes(k)
      )
    ) {
      const factory =
        ts.isPropertyAccessExpression(node.expression) && ['each', 'for'].includes(node.expression.name.text)
      const modifier = flags.some((k) => ['skip', 'only', 'todo'].includes(k))
      if (
        !factory &&
        node.arguments.length > 0 &&
        (node.arguments.length > 1 || modifier) &&
        !(flags.includes('skip') && node.arguments.length < 2)
      ) {
        counts.cases++
        for (const k of ['skip', 'todo', 'only', 'each']) if (flags.includes(k)) counts[k]++
      }
    }
  }
  visit(file)
  return counts
}

function suiteGroup(path, root) {
  if (path.includes('.e2e.')) return 'E2E'
  if (path.includes('.web.')) return 'Web'
  if (path.startsWith('tests/unit/')) return 'Unit'
  if (path.startsWith('tests/lint/')) return 'Lint'
  return root === 'packages' ? 'Pakete' : 'Weitere'
}
export function suite(roots = ['tests', 'packages', 'src']) {
  const timings = existsSync('tests/e2e/timings.json')
    ? parseTimings(JSON.parse(readFileSync('tests/e2e/timings.json', 'utf8')))
    : {}
  const files = []
  for (const root of roots) {
    if (!existsSync(root)) continue
    for (const name of readdirSync(root, { recursive: true, encoding: 'utf8' }).sort()) {
      const path = root + '/' + name.replaceAll('\\', '/')
      if (!/\.(test|spec|web|e2e)\.[cm]?[jt]sx?$/.test(path) || path.includes('/node_modules/')) continue
      const group = suiteGroup(path, root)
      const source = readFileSync(path, 'utf8')
      files.push({
        path,
        group,
        ...declarations(path, source),
        seconds: timings[path.slice('tests/e2e/'.length)] ?? null
      })
    }
  }
  const totals = Object.fromEntries(
    ['cases', 'skip', 'todo', 'only', 'each'].map((k) => [k, files.reduce((sum, f) => sum + f[k], 0)])
  )
  const coverage = existsSync('coverage/coverage-final.json')
    ? coverageSummary(JSON.parse(readFileSync('coverage/coverage-final.json', 'utf8')))
    : null
  return { files, totals: { ...totals, files: files.length }, coverage }
}
