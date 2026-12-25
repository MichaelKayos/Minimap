/**
 * Zählt Dateien, die einen Ladezustand ohne `ui/LoadingNotice.vue` zeigen (oberflaechen-architektur/75).
 * Aufruf im Stamm: node .scratch/oberflaechen-architektur/research/ladezustaende.cjs [ordner]
 *
 * Ladezustand heißt wie in bestandsaufnahme-ui-muster.md (Abschnitt 5): ein Element, dessen direkter Text
 * einen Ausdruck mit loading, .wait oder pending zeigt, ohne button, option und summary, oder ein Kreis mit
 * der Klasse spinner; beides ohne components/ui/. Der Name im Ausdruck ist eine Heuristik.
 */
const { readFileSync, readdirSync } = require('node:fs')
const { join, resolve, sep } = require('node:path')
const { parse } = require('@vue/compiler-sfc')

const ELEMENT = 1
const INTERPOLATION = 5
const ATTRIBUTE = 6
const LOADING_NAME = /loading|\.wait|pending/i
const SKIPPED_TAGS = new Set(['button', 'option', 'summary'])

const root = resolve(process.argv[2] ?? 'src/renderer/src')
const files = readdirSync(root, { recursive: true })
  .filter((file) => file.endsWith('.vue') && !file.startsWith(join('components', 'ui') + sep))
  .map((file) => join(root, file))

const texts = { count: 0, files: new Set() }
const spinners = { count: 0, files: new Set() }
const notices = { count: 0, files: new Set() }

function add(kind, file) {
  kind.count += 1
  kind.files.add(file)
}

const isSpinner = (element) =>
  element.props.some(
    (prop) => prop.type === ATTRIBUTE && prop.name === 'class' && prop.value?.content.split(/\s+/).includes('spinner')
  )

function walk(node, file) {
  if (node.type === ELEMENT) {
    const shows = (child) => child.type === INTERPOLATION && LOADING_NAME.test(child.content.loc.source)
    if (node.tag === 'LoadingNotice') add(notices, file)
    if (isSpinner(node)) add(spinners, file)
    if (!SKIPPED_TAGS.has(node.tag) && node.children.some(shows)) add(texts, file)
  }
  for (const child of node.children ?? []) walk(child, file)
}

for (const file of files) {
  const template = parse(readFileSync(file, 'utf8')).descriptor.template?.ast
  if (template) walk(template, file)
}

const without = new Set([...texts.files, ...spinners.files])
const both = [...without].filter((file) => notices.files.has(file)).length
console.log(`${without.size} Dateien zeigen einen Ladezustand ohne LoadingNotice, ${both} davon nutzen sie an anderer Stelle`)
console.log(`Ladetexte: ${texts.count} in ${texts.files.size} Dateien`)
console.log(`Kreise (.spinner): ${spinners.count} in ${spinners.files.size} Dateien`)
console.log(`LoadingNotice: ${notices.count} in ${notices.files.size} Dateien`)
