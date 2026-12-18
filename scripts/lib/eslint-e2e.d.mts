import type { ESLint } from 'eslint'

/** Ein Knoten in der Form, die ESLint liefert; nur die gelesenen Felder. */
interface Node {
  type: string
  name?: string
  computed?: boolean
  object?: Node
  property?: Node
}

/** Das erste Argument eines Aufrufs von `find` oder `findAll`, sonst `undefined`. */
export function selectorArgument(node: { callee: Node; arguments: { type: string }[] }): { type: string } | undefined

/** Das erste Argument eines Aufrufs von `querySelector`, `querySelectorAll`, `locator` oder `closest`, sonst `undefined`. */
export function methodSelectorArgument(node: {
  callee: Node
  arguments: { type: string }[]
}): { type: string } | undefined

/** Ob `callee` `test.fixme` oder `test.describe.fixme` ist. */
export function isFixme(callee: Node): boolean

/** Ein Muster für eine Ticketnummer `<bereich>/<NN>` aus einem der Bereiche, nicht als Teil eines Pfads. */
export function ticketPattern(names: string[]): RegExp

/** Ein Schlüssel eines Zugriffs oder Imports; nur die gelesenen Felder. */
interface Key {
  type: string
  name?: string
  value?: unknown
}

/** Der Name eines Schlüssels: `a.name` oder `a['name']`, sonst `undefined`. */
export function keyName(key: Key): string | undefined

/** Ob ein Zugriff `process.platform` (oder `process['platform']`) ist. */
export function isProcessPlatform(node: { object: { type: string; name?: string }; property: Key }): boolean

/** Ob ein Import aus `node:os` das System verrät: `platform` oder das ganze Modul. */
export function revealsPlatform(specifier: { type: string; imported?: Key }): boolean

/** Das Plugin `e2e` für eslint.config.js. */
export const e2ePlugin: ESLint.Plugin
