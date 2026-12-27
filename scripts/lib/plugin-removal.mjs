// Probe „Entfernen“ (erweiterungen/22), reine Logik: die Liste der eigenen Dateien (`scripts/quality/plugin-removal.json`),
// Import und Eintrag einer Kern-Erweiterung aus den drei Listen nehmen, `uses` aus ihren Daten lesen und die Fehler
// einer Typprüfung ihren Dateien zuordnen. Den Lauf in der Wegwerf-Kopie macht plugin-removal-run.mjs.
//
// Ergebnisse statt Ausnahmen: `{ reason }` aus `invalid-list`, `list-entry-missing`, `uses-unreadable`.
import { globSync, statSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import * as v from 'valibot'

const nonEmpty = v.pipe(v.string(), v.minLength(1))

/** Eine Ausnahme: ohne `followUp` bleibt die Datei beim Kern, mit `followUp` ist eine fremde Datei bis dahin geduldet. */
const exceptSchema = v.strictObject({
  pattern: nonEmpty,
  why: nonEmpty,
  followUp: v.optional(v.pipe(v.string(), v.regex(/^\d+$/)))
})

const entrySchema = v.strictObject({
  files: v.pipe(v.array(nonEmpty), v.minLength(1)),
  except: v.optional(v.array(exceptSchema), [])
})

const listSchema = v.record(v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)), entrySchema)

/** Liest die Liste der eigenen Dateien aus dem Text von `plugin-removal.json`. */
export function readRemovalList(text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return { reason: 'invalid-list' }
  }
  const parsed = v.safeParse(listSchema, raw)
  return parsed.success ? { list: parsed.output } : { reason: 'invalid-list', issues: v.flatten(parsed.issues) }
}

/** Die Dateien (keine Ordner) unter `root`, die eines der Muster trifft, als Pfade mit `/`, sortiert. */
export function matchFiles(root, patterns) {
  const found = new Set()
  for (const pattern of patterns)
    for (const path of globSync(pattern, { cwd: root }))
      if (statSync(join(root, path)).isFile()) found.add(path.replaceAll('\\', '/'))
  return [...found].sort()
}

/** Die eigenen Dateien einer Erweiterung: was `files` trifft, ohne die Ausnahmen ohne `followUp`. */
export function ownFiles(root, entry) {
  const kept = new Set(
    matchFiles(
      root,
      entry.except.filter((except) => except.followUp === undefined).map(({ pattern }) => pattern)
    )
  )
  return matchFiles(root, entry.files).filter((file) => !kept.has(file))
}

/** Die fremden Dateien, die bis zu einem Folgeticket brechen dürfen, je mit dem Ticket. */
export function toleratedFiles(root, entry) {
  return entry.except
    .filter((except) => except.followUp !== undefined)
    .flatMap(({ pattern, followUp }) => matchFiles(root, [pattern]).map((file) => ({ file, followUp })))
}

const sourceOf = (text) => ts.createSourceFile('list.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)

/** Der Bereich eines Elements einer Liste samt Komma: das folgende, sonst beim letzten das davor. */
function itemRange(text, list, index) {
  const item = list[index]
  let at = item.getEnd()
  while (/\s/.test(text[at] ?? '')) at += 1
  if (text[at] === ',') return [item.getFullStart(), at + 1]
  return index > 0 ? [list[index - 1].getEnd(), item.getEnd()] : [item.getFullStart(), item.getEnd()]
}

/** Schneidet die Bereiche aus dem Text; überlappende fasst es zusammen. */
function cut(text, ranges) {
  const merged = []
  for (const [from, to] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1)
    if (last && from <= last[1]) last[1] = Math.max(last[1], to)
    else merged.push([from, to])
  }
  return merged.reduceRight((out, [from, to]) => out.slice(0, from) + out.slice(to), text)
}

/** Der Bereich eines Imports samt Zeilenende, ohne den Kommentar davor (der Kopf der Datei). */
function importRange(text, node) {
  const end = node.getEnd()
  return [node.getStart(), text.slice(end, end + 2) === '\r\n' ? end + 2 : text[end] === '\n' ? end + 1 : end]
}

const keyOf = (name) => (ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : undefined)

/**
 * Ist das Element eines Arrays oder die Eigenschaft eines Objekt-Literals der Eintrag einer Bindung aus `names`? Bei
 * einer Eigenschaft zählt der Wert, nicht der Schlüssel: Ein Schlüssel gleich der `id` mit fremdem Wert bleibt.
 */
function isEntry(node, names) {
  if (ts.isIdentifier(node)) return names.has(node.text)
  if (ts.isShorthandPropertyAssignment(node)) return names.has(node.name.text)
  if (!ts.isPropertyAssignment(node)) return false
  const value = node.initializer
  const binding = ts.isCallExpression(value) ? value.expression : value
  return ts.isIdentifier(binding) && names.has(binding.text)
}

/**
 * Nimmt Import und Eintrag der Erweiterung `id` aus dem Text einer Liste: den Import aus `./<id>` (oder `./<id>/contract`,
 * die Liste samt Vertrag, oder `./<id>/messages`, die Texte) und jedes Element
 * eines Array-Literals (auch als Argument eines Aufrufs wie `checkedPlugins([...])`) oder jede Eigenschaft eines
 * Objekt-Literals nach `id` (`'system-monitor': systemMonitorMain`), die eine Bindung des Imports nennt.
 */
export function withoutPlugin(text, id) {
  const source = sourceOf(text)
  const ranges = []
  const names = new Set()
  let imports = 0
  for (const statement of source.statements)
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      [`./${id}`, `./${id}/contract`, `./${id}/messages`].includes(statement.moduleSpecifier.text)
    ) {
      imports += 1
      ranges.push(importRange(text, statement))
      const bindings = statement.importClause?.namedBindings
      if (bindings && ts.isNamedImports(bindings)) for (const element of bindings.elements) names.add(element.name.text)
    }
  // Der gebundene Haupt-Teil einer festen Erweiterung kann als Parameter
  // seines importierten Typs in die Liste eingehen. Die Bindung gilt nur dort.
  let entries = 0
  const visit = (node, bindings = names) => {
    if (ts.isFunctionDeclaration(node)) {
      bindings = new Set(bindings)
      for (const { name, type } of node.parameters) {
        if (ts.isIdentifier(name) && type && ts.isTypeReferenceNode(type) && names.has(type.typeName.getText(source)))
          bindings.add(name.text)
      }
    }
    const list = ts.isArrayLiteralExpression(node)
      ? node.elements
      : ts.isObjectLiteralExpression(node)
        ? node.properties
        : undefined
    for (const [index, item] of (list ?? []).entries())
      if (isEntry(item, bindings)) {
        entries += 1
        ranges.push(itemRange(text, list, index))
      }
    ts.forEachChild(node, (child) => visit(child, bindings))
  }
  visit(source)
  if (imports === 0 || entries === 0) return { reason: 'list-entry-missing' }
  return { text: cut(text, ranges) }
}

/** Ohne `as const` und `satisfies`. */
const bare = (node) => (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) ? bare(node.expression) : node)

/** Die Zeichenketten eines Literal-Arrays an der Eigenschaft `uses`; sonst `uses-unreadable`. */
function literalIds(uses) {
  const value = ts.isPropertyAssignment(uses) ? bare(uses.initializer) : undefined
  if (!value || !ts.isArrayLiteralExpression(value)) return { reason: 'uses-unreadable' }
  const ids = value.elements.flatMap((element) => (ts.isStringLiteral(element) ? [element.text] : []))
  return ids.length === value.elements.length ? { uses: ids } : { reason: 'uses-unreadable' }
}

/** Die IDs aus `uses` in den Daten einer Erweiterung (`definePlugin({ uses: [...] })`); ohne `uses` keine. */
export function usesOf(text) {
  let found
  const visit = (node) => {
    if (
      found === undefined &&
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'definePlugin'
    ) {
      const options = node.arguments[0] && bare(node.arguments[0])
      const uses =
        options && ts.isObjectLiteralExpression(options)
          ? options.properties.find((p) => p.name !== undefined && keyOf(p.name) === 'uses')
          : undefined
      found = uses ? literalIds(uses) : { uses: [] }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceOf(text))
  return found ?? { uses: [] }
}

/** Die ID und jede Kern-Erweiterung, die sie über `uses` nutzt, transitiv, in der Folge von `order`. */
export function withUsers(id, usesById, order) {
  const gone = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const other of order)
      if (!gone.has(other) && (usesById[other] ?? []).some((used) => gone.has(used))) {
        gone.add(other)
        grew = true
      }
  }
  return order.filter((other) => gone.has(other))
}

const ERROR_LINE = /^(.+?)\(\d+,\d+\): error TS\d+:/

/** Die Dateien mit Fehlern aus der Ausgabe von tsc oder vue-tsc mit `--pretty false`, je mit ihren Fehlerzeilen. */
export function foreignErrors(output) {
  const byFile = new Map()
  for (const line of output.split(/\r?\n/)) {
    const match = ERROR_LINE.exec(line)
    if (!match) continue
    const file = (match[1] ?? '').replaceAll('\\', '/')
    byFile.set(file, [...(byFile.get(file) ?? []), line])
  }
  return [...byFile].map(([file, lines]) => ({ file, lines }))
}
