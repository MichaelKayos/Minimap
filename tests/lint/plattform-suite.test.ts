// Wächter der Plattform-Suite (testarchitektur/103): Überspringt ein Test nach dem echten Betriebssystem, zeigt sein
// Ergebnis nur dieses System. Er heißt darum `*.platform.test.ts` und läuft auch unter Windows und macOS
// (`npx vitest run --project platform`). Tests mit echtem node-pty heißen weiter `*.pty.test.ts`.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const SKIPS = new Set(['skip', 'skipIf', 'runIf', 'skipAllIf'])
/** Schnelle Vorauswahl: Geparst wird nur, was ein Überspringen und das echte System nennt. */
const MENTIONS_SKIP = /\b(?:skip|skipIf|runIf|skipAllIf)\s*\(/
const MENTIONS_SYSTEM = /\bprocess\s*\??\.\s*(?:platform|getuid)\b|\bplatform\(\)|\btryFileSymlink\b/

/** Der Name, unter dem ein Ausdruck aufgerufen wird: `skip`, `it.skipIf`, `context.skip`. */
function calledName(call: ts.CallExpression): string | undefined {
  const { expression } = call
  if (ts.isIdentifier(expression)) return expression.text
  return ts.isPropertyAccessExpression(expression) ? expression.name.text : undefined
}

/**
 * `process.platform`, `process.getuid` und `platform()` aus `node:os`: das echte System, kein Fake. Dazu
 * `tryFileSymlink` (`tests/file-symlink.ts`): Es scheitert nur unter Windows.
 */
function readsSystem(node: ts.Node): boolean {
  if (ts.isPropertyAccessExpression(node))
    return node.expression.getText() === 'process' && ['platform', 'getuid'].includes(node.name.text)
  if (ts.isCallExpression(node)) return /^(?:(?:os\.)?platform|tryFileSymlink)$/.test(node.expression.getText())
  return false
}

/** Wovon ein Überspringen abhängt: sein erstes Argument und die Bedingungen der `if` darum, bis zur Funktion. */
function conditionsOf(call: ts.CallExpression): ts.Expression[] {
  const found = call.arguments.slice(0, 1)
  for (let node: ts.Node = call.parent; node && !ts.isFunctionLike(node); node = node.parent)
    if (ts.isIfStatement(node)) found.push(node.expression)
  return found
}

/** Die Zeilen, die nach dem echten System überspringen, auch über Konstanten der Datei (`const windows = …`). */
export function systemSkips(text: string): number[] {
  if (!MENTIONS_SKIP.test(text) || !MENTIONS_SYSTEM.test(text)) return []
  const file = ts.createSourceFile('probe.ts', text, ts.ScriptTarget.Latest, true)
  const constants = new Map<string, ts.Expression>()
  const calls: ts.CallExpression[] = []
  const collect = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer)
      constants.set(node.name.text, node.initializer)
    if (ts.isCallExpression(node) && SKIPS.has(calledName(node) ?? '')) calls.push(node)
    ts.forEachChild(node, collect)
  }
  collect(file)

  const depends = (node: ts.Node, seen: ReadonlySet<string>): boolean => {
    if (readsSystem(node)) return true
    // Ein Funktionsrumpf entscheidet nicht über die Konstante, die ihn hält.
    if (ts.isFunctionLike(node)) return false
    if (ts.isIdentifier(node) && !seen.has(node.text)) {
      const value = constants.get(node.text)
      if (value && depends(value, new Set([...seen, node.text]))) return true
    }
    // Von `a.b` zählt nur `a`: `b` ist kein Name dieser Datei.
    if (ts.isPropertyAccessExpression(node)) return depends(node.expression, seen)
    return ts.forEachChild(node, (child) => depends(child, seen) || undefined) ?? false
  }
  return calls
    .filter((call) => conditionsOf(call).some((condition) => depends(condition, new Set())))
    .map((call) => file.getLineAndCharacterOfPosition(call.getStart()).line + 1)
}

const ownSuite = /\.(?:platform|pty)\.test\.ts$/

describe('Plattform-Suite (testarchitektur/103)', { timeout: 30_000 }, () => {
  it('enthält jeden Unit-Test, der nach dem echten Betriebssystem überspringt', () => {
    const root = process.cwd()
    const found = readdirSync(join(root, 'tests/unit'), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.test.ts') && !ownSuite.test(entry.name))
      .flatMap((entry) => {
        const path = join(entry.parentPath, entry.name)
        const file = relative(root, path).split(sep).join('/')
        return systemSkips(readFileSync(path, 'utf8')).map((line) => `${file}:${line}`)
      })
    expect(found, 'Datei in `*.platform.test.ts` umbenennen').toEqual([])
  })

  it.each([
    ['skipIf direkt', "it.skipIf(process.platform === 'win32')('x', () => {})"],
    [
      'runIf über eine Konstante',
      "const windows = process.platform === 'win32'\ndescribe.runIf(windows)('x', () => {})"
    ],
    ['skip aus dem Kontext', "it('x', ({ skip }) => { skip(process.platform !== 'win32', 'nur unter Windows') })"],
    [
      'skipAllIf über zwei Konstanten',
      "const id = process.platform\nconst posix = id !== 'win32'\nskipAllIf(!posix, 'nur unter POSIX')"
    ],
    ['den Nutzer des Systems', "it.skipIf(process.getuid?.() === 0)('x', () => {})"],
    ['ein if um skip', "it('x', ({ skip }) => { if (process.platform === 'win32') skip('nur unter POSIX') })"],
    [
      'fehlende Rechte für Verweise',
      "it('x', async ({ skip }) => { if (!(await tryFileSymlink(a, b))) skip('Rechte') })"
    ],
    ['platform aus node:os', "it.skipIf(platform() === 'darwin')('x', () => {})"]
  ])('meldet %s', (_name, text) => {
    expect(systemSkips(text)).toHaveLength(1)
  })

  it.each([
    ['eine Umgebungsvariable', "it('x', ({ skip }) => { skip(process.env['ECHT'] !== '1', 'nur auf Wunsch') })"],
    ['das echte System ohne Überspringen', "const platform = pathPlatformFor(process.platform)\nit('x', () => {})"],
    ['ein gewähltes System', "const platform = { id: 'win32' }\nit.skipIf(platform.id === 'win32')('x', () => {})"]
  ])('lässt %s zu', (_name, text) => {
    expect(systemSkips(text)).toEqual([])
  })
})
