/**
 * Zählt, welche Rolle die Fehlertexte der Oberfläche tragen (oberflaechen-architektur/73).
 * Aufruf im Stamm: node .scratch/oberflaechen-architektur/research/fehlertext-rollen.cjs [ordner]
 *
 * Fehlertext heißt wie in bestandsaufnahme-ui-muster.md (Abschnitt 4): ein Element, dessen direkter
 * Text einen Ausdruck mit error, failure, failed, reason oder problem zeigt, ohne button, template,
 * option, summary, pre und ohne components/ui/. Der Name im Ausdruck ist eine Heuristik.
 */
const { readFileSync, readdirSync } = require('node:fs')
const { join, resolve, sep } = require('node:path')
const { parse } = require('@vue/compiler-sfc')

const ELEMENT = 1
const INTERPOLATION = 5
const ATTRIBUTE = 6
const DIRECTIVE = 7
const ERROR_NAME = /error|failure|failed|reason|problem/i
const SKIPPED_TAGS = new Set(['button', 'template', 'option', 'summary', 'pre'])

const root = resolve(process.argv[2] ?? 'src/renderer/src')
const files = readdirSync(root, { recursive: true })
  .filter((file) => file.endsWith('.vue') && !file.startsWith(join('components', 'ui') + sep))
  .map((file) => join(root, file))

const counts = { alert: 0, status: 0, ohne: 0, gebunden: 0, andere: 0 }
let covered = 0
const hits = new Set()

function roleOf(element) {
  for (const prop of element.props) {
    if (prop.type === ATTRIBUTE && prop.name === 'role') return prop.value?.content
    if (prop.type === DIRECTIVE && prop.name === 'bind' && prop.arg?.content === 'role') return 'gebunden'
  }
  return undefined
}

function walk(node, file, insideRole) {
  const role = node.type === ELEMENT ? roleOf(node) : undefined
  const shows = (child) => child.type === INTERPOLATION && ERROR_NAME.test(child.content.loc.source)
  if (node.type === ELEMENT && !SKIPPED_TAGS.has(node.tag) && node.children.some(shows)) {
    hits.add(file)
    counts[role === undefined ? 'ohne' : role in counts ? role : 'andere'] += 1
    if (role === undefined && insideRole) covered += 1
  }
  const announced = insideRole || ['alert', 'status', 'gebunden'].includes(role)
  for (const child of node.children ?? []) walk(child, file, announced)
}

for (const file of files) {
  const template = parse(readFileSync(file, 'utf8')).descriptor.template?.ast
  if (template) walk(template, file, false)
}

const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
console.log(`${total} Fehlertexte in ${hits.size} Dateien`)
console.log(counts)
console.log(`ohne eigene Rolle, aber in einem Element mit alert, status oder gebundener Rolle: ${covered}`)
