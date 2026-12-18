// Drei Regeln für die E2E-Suite (testing/41, testing/64, docs/e2e-teststrategie.md), in eslint.config.js als
// lokales Plugin `e2e`. Die ersten beiden hängen an Kommentaren, die `no-restricted-syntax` nicht sieht; die
// dritte steht hier, weil ein eigener Block mit `no-restricted-*` die Optionen der übrigen Blöcke ersetzte.
// - `named-selectors` (nur tests/e2e/jobs/**): Ein fester Selektor-Text mit CSS-Klasse, ID oder XPath
//   als erstes Argument von `find`/`findAll` oder einer Methode `querySelector`, `querySelectorAll`,
//   `locator` oder `closest` nur mit dem Kommentar `// ohne Namen: <warum>` direkt darüber.
//   Text-Selektoren (`button=Speichern`), bloße Elemente und Attribute bleiben erlaubt, `byRole` immer.
//   Ein Selektor aus einer Variablen ist nicht zu prüfen und bleibt unbemerkt.
// - `fixme-with-ticket` (tests/e2e/**): `test.fixme` und `test.describe.fixme` nur mit einer
//   Ticketnummer `<bereich>/<NN>` im Kommentar direkt darüber; `<bereich>` ist ein Ordner unter `.scratch/`.
// - `no-platform-checks` (tests/e2e/jobs/**, tests/e2e/eigenschaften/**): kein `isMac`, `isWindows`,
//   `process.platform` und kein `platform` aus `node:os`. Was der Treiber je System anders tun muss, steht in
//   tests/e2e/support/; Plattformverhalten prüfen Unit-, Komponenten- und PTY-Tests (testing/64, ADR 0023).

import { readdirSync } from 'node:fs'

/** Die Bereiche der Tickets: die Ordner unter `.scratch/` im Wurzelordner. */
const areas = readdirSync(new URL('../../.scratch/', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

/**
 * Ein Muster für eine Ticketnummer `<bereich>/<NN>` aus einem der Bereiche (Namen aus `[a-z-]`),
 * nicht als Teil eines Pfads wie `jobs/05-…` oder `x/technik/2`. Ein Punkt am Satzende bleibt erlaubt.
 * @param {string[]} names
 */
export function ticketPattern(names) {
  return new RegExp(`(?<![\\w./-])(?:${names.join('|')})\\/\\d+(?![\\w/-]|\\.\\w)`)
}

const ticketNumber = ticketPattern(areas)
const unnamedReason = /ohne Namen:\s*\S/
/** Wie `selector()` in tests/e2e/support/harness.mjs einen Text-Selektor erkennt: `tag.klasse[attr]*=Text`. */
const textSelector = /^([a-zA-Z0-9-]*)((?:[.#][\w-]+)*)((?:\[[^\]]+\])*)(\*?)=/
/** @typedef {Parameters<NonNullable<import('eslint').Rule.RuleListener['CallExpression']>>[0]} CallNode */

const xpath = /^(?:\(?\/\/|\.\/)/
const classOrId = /[.#][A-Za-z_\\-]/

/**
 * Der Text der Kommentare direkt über `line`: der zusammenhängende Block, der in der Zeile davor endet.
 * @param {import('eslint').SourceCode} sourceCode
 * @param {number} line
 */
function commentAbove(sourceCode, line) {
  const block = []
  let end = line - 1
  for (const comment of [...sourceCode.getAllComments()].reverse()) {
    const last = comment.loc?.end.line ?? 0
    if (last > end) continue
    if (last < end) break
    block.unshift(comment.value)
    end = (comment.loc?.start.line ?? 0) - 1
  }
  return block.join('\n')
}

/**
 * Ob ein Selektor eine CSS-Klasse, eine ID oder XPath nennt. Im Text eines Text-Selektors zählt nur
 * der Teil vor `=`; in CSS zählen Werte in eckigen Klammern nicht.
 * @param {string} text
 */
function needsName(text) {
  if (xpath.test(text)) return true
  const match = textSelector.exec(text)
  const css = match ? `${match[1]}${match[2]}` : text.replace(/\[[^\]]*\]/g, '')
  return classOrId.test(css)
}

/**
 * Der Text des ersten Arguments, wenn er feststeht; in einem Vorlagen-Text steht `x` für jeden Platzhalter.
 * @param {CallNode['arguments'][number] | undefined} node
 */
function literalText(node) {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value
  if (node?.type === 'TemplateLiteral') return node.quasis.map((quasi) => quasi.value.cooked ?? '').join('x')
  return undefined
}

const selectorMethods = ['querySelector', 'querySelectorAll', 'locator', 'closest']

/**
 * Das erste Argument eines Aufrufs der Methode `querySelector`, `querySelectorAll`, `locator` oder
 * `closest`, sonst `undefined`.
 * @param {CallNode} node
 */
export function methodSelectorArgument(node) {
  const { callee } = node
  if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') return undefined
  if (!selectorMethods.includes(callee.property.name)) return undefined
  const [first] = node.arguments
  return first?.type === 'SpreadElement' ? undefined : first
}

/**
 * Das erste Argument eines Aufrufs von `find` oder `findAll`, sonst `undefined`.
 * @param {CallNode} node
 */
export function selectorArgument(node) {
  if (node.callee.type !== 'Identifier' || !['find', 'findAll'].includes(node.callee.name)) return undefined
  const [first] = node.arguments
  return first?.type === 'SpreadElement' ? undefined : first
}

/** @type {import('eslint').Rule.RuleModule} */
const namedSelectors = {
  meta: {
    type: 'problem',
    messages: {
      unnamed:
        'Eine Journey findet Elemente mit byRole(rolle, name) oder sichtbarem Text. CSS-Klassen, IDs und XPath in find, findAll, querySelector(All), locator und closest nur mit dem Kommentar „// ohne Namen: <warum>“ in der Zeile darüber (docs/e2e-teststrategie.md).'
    },
    schema: []
  },
  create(context) {
    return {
      CallExpression(node) {
        const selector = selectorArgument(node) ?? methodSelectorArgument(node)
        if (!selector?.loc || !needsName(literalText(selector) ?? '')) return
        if (unnamedReason.test(commentAbove(context.sourceCode, selector.loc.start.line))) return
        context.report({ node: selector, messageId: 'unnamed' })
      }
    }
  }
}

/**
 * Der Pfad eines Namens oder einer Kette von Namen wie `test.describe.fixme`, sonst `undefined`.
 * @param {CallNode['callee']} node
 * @returns {string | undefined}
 */
function memberPath(node) {
  if (node.type === 'Identifier') return node.name
  if (node.type !== 'MemberExpression' || node.computed || node.property.type !== 'Identifier') return undefined
  const owner = memberPath(/** @type {CallNode['callee']} */ (node.object))
  return owner && `${owner}.${node.property.name}`
}

/**
 * Ob `callee` `test.fixme` oder `test.describe.fixme` ist.
 * @param {CallNode['callee']} callee
 */
export function isFixme(callee) {
  const path = memberPath(callee)
  return path === 'test.fixme' || path === 'test.describe.fixme'
}

/** @type {import('eslint').Rule.RuleModule} */
const fixmeWithTicket = {
  meta: {
    type: 'problem',
    messages: {
      missing:
        'test.fixme nur mit Ticketnummer (<bereich>/<NN>, etwa testing/41) im Kommentar direkt darüber: Das Ticket repariert den Fall (docs/e2e-teststrategie.md).'
    },
    schema: []
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!isFixme(node.callee) || !node.loc) return
        if (ticketNumber.test(commentAbove(context.sourceCode, node.loc.start.line))) return
        context.report({ node, messageId: 'missing' })
      }
    }
  }
}

const platformFlags = new Set(['isMac', 'isWindows'])
const osModules = new Set(['node:os', 'os'])

/**
 * Der Name eines Schlüssels: `a.name` oder `a['name']`, sonst `undefined`.
 * @param {{ type: string, name?: string, value?: unknown }} key
 */
export function keyName(key) {
  return key.type === 'Identifier' ? key.name : typeof key.value === 'string' ? key.value : undefined
}

/**
 * Ob ein Zugriff `process.platform` (oder `process['platform']`) ist.
 * @param {{ object: { type: string, name?: string }, property: { type: string, name?: string, value?: unknown } }} node
 */
export function isProcessPlatform(node) {
  return node.object.type === 'Identifier' && node.object.name === 'process' && keyName(node.property) === 'platform'
}

/**
 * Ob ein Import aus `node:os` das System verrät: `platform` oder der ganze Modul (Namensraum, Vorgabe).
 * @param {{ type: string, imported?: { type: string, name?: string, value?: unknown } }} specifier
 */
export function revealsPlatform(specifier) {
  return specifier.type !== 'ImportSpecifier' || (!!specifier.imported && keyName(specifier.imported) === 'platform')
}

/** @type {import('eslint').Rule.RuleModule} */
const noPlatformChecks = {
  meta: {
    type: 'problem',
    messages: {
      platform:
        'Journeys und Eigenschaften prüfen das System nicht (isMac, isWindows, process.platform, platform()). Was der Treiber je System anders tun muss, gehört nach tests/e2e/support/; Plattformverhalten prüfen Unit-, Komponenten- und PTY-Tests im Job „Plattform“ (docs/e2e-teststrategie.md, testing/64).'
    },
    schema: []
  },
  create(context) {
    return {
      Identifier(node) {
        if (platformFlags.has(node.name)) context.report({ node, messageId: 'platform' })
      },
      MemberExpression(node) {
        if (isProcessPlatform(node)) context.report({ node, messageId: 'platform' })
      },
      ImportDeclaration(node) {
        if (!osModules.has(String(node.source.value))) return
        for (const specifier of node.specifiers.filter(revealsPlatform)) {
          context.report({ node: specifier, messageId: 'platform' })
        }
      }
    }
  }
}

/** Das Plugin `e2e` für eslint.config.js. */
export const e2ePlugin = {
  meta: { name: 'minimap-e2e' },
  rules: {
    'named-selectors': namedSelectors,
    'fixme-with-ticket': fixmeWithTicket,
    'no-platform-checks': noPlatformChecks
  }
}
