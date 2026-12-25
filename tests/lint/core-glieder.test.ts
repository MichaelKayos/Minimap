/**
 * `core` ist eine benannte Ausnahme von Q8 (erweiterungen/19, Kriterium 7): Kern-Erweiterungen bekommen neben der
 * API v1 Teile des Kerns, die die API nicht deckt (Q21: PTY, Provider-Port, rohes Git, Fenster des Kerns). Damit das
 * nicht unbemerkt wächst, hält `ALLOWED` (`core-glieder-erlaubt.ts`) je Kern-Erweiterung fest, welche Glieder sie nutzen darf, jedes mit Grund.
 *
 * Zwei Prüfungen, und nur die erste ist die Grenze:
 *
 * 1. `fields` des Haupt-Teils, zur Laufzeit gelesen, nennt genau die Glieder der Liste, unter `ports` je Port. Mehr
 *    bekommt der Teil nicht: `coreFields` baut `core` allein daraus. Darum hält sie auch dort, wo sich im Quelltext
 *    ein Typ nicht auflösen lässt oder `core` als Ganzes weitergeht (erweiterungen/63).
 * 2. Die Zugriffe im Quelltext (`src/main/ipc/plugins/<id>/index.ts`) zeigen, ob jedes Glied noch gebraucht wird:
 *    `core.<glied>`, `core.ports.<port>`, auch zerlegt (`const { glied } = core`, `({ core: { glied } })`). Geht `core`
 *    als Ganzes weiter (Spread, Argument), zählt jedes Glied der Schnittstelle, die der Teil mit `CoreContext<Name>`
 *    erklärt, auch aus einer importierten Datei. Das Lesen ist eine Näherung: Nicht jeder Typ, der sich nicht auflösen
 *    lässt, fällt hier auf.
 *
 * Ein neues Glied gibt es nur mit Eintrag und Grund in der Liste; 30, 31, 32 und 36 pflegen ihre Einträge, 38 hebt
 * Glieder in die API und baut Einträge ab.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { mainPlugins } from '@src/main/ipc/plugins'
import { testGitMain } from '../unit/main/ipc/plugins/test-git-main'
import { ALLOWED } from './core-glieder-erlaubt'

/** Steht für `core` als Ganzes ohne Schnittstelle hinter `CoreContext<Name>`, die sich lesen lässt. */
const WHOLE = 'core als Ganzes ohne erklärte Schnittstelle'

/** Liest eine Quelldatei; ohne Datei `undefined`. Proben geben eigene Dateien. */
type ReadSource = (path: string) => string | undefined

/** Eine Schnittstelle mit der Suche in ihrer Datei: Namen in ihr gelten dort, nicht im Haupt-Teil. */
interface Found {
  readonly declaration: ts.InterfaceDeclaration
  readonly lookup: Lookup
}
type Lookup = (name: string) => Found | undefined

const fromDisk: ReadSource = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : undefined)

type Named = ts.ImportSpecifier | ts.ExportSpecifier

/** Die Namen in den Klammern eines Imports oder weitergereichten Exports; sonst keine. */
function namedElements(statement: ts.ImportDeclaration | ts.ExportDeclaration): readonly Named[] {
  const named = ts.isImportDeclaration(statement) ? statement.importClause?.namedBindings : statement.exportClause
  return named && (ts.isNamedImports(named) || ts.isNamedExports(named)) ? [...named.elements] : []
}

/** Unter welchem Namen und aus welchem Modul `name` nach `file` kommt, als Import oder weitergereichter Export. */
function originOf(file: ts.SourceFile, name: string): { name: string; module: string } | undefined {
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue
    const module = statement.moduleSpecifier
    if (!module || !ts.isStringLiteral(module)) continue
    const element = namedElements(statement).find((one) => one.name.text === name)
    if (element) return { name: (element.propertyName ?? element.name).text, module: module.text }
  }
  return undefined
}

/** Sucht Schnittstellen in `file` und, über relative Importe, in den Dateien, aus denen sie kommen. */
function lookupIn(file: ts.SourceFile, readSource: ReadSource): Lookup {
  const lookup: Lookup = (name) => {
    const declaration = file.statements.filter(ts.isInterfaceDeclaration).find((one) => one.name.text === name)
    if (declaration) return { declaration, lookup }
    const origin = originOf(file, name)
    if (!origin?.module.startsWith('.')) return undefined
    const base = resolve(dirname(file.fileName), origin.module)
    for (const path of [`${base}.ts`, resolve(base, 'index.ts')]) {
      const source = readSource(path)
      if (source !== undefined) return lookupIn(parse(path, source), readSource)(origin.name)
    }
    return undefined
  }
  return lookup
}

const parse = (path: string, source: string) => ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)

const nameOf = (member: ts.TypeElement) => (member.name && ts.isIdentifier(member.name) ? member.name.text : '')

/** Die Ports hinter dem Typ von `ports`; ist er nicht zu lesen, gilt `ports` als Ganzes ohne Grenze. */
function portsOf(type: ts.TypeNode | undefined, lookup: Lookup): readonly string[] {
  if (type && ts.isTypeLiteralNode(type)) return type.members.map(nameOf)
  const found =
    type && ts.isTypeReferenceNode(type) && ts.isIdentifier(type.typeName) ? lookup(type.typeName.text) : undefined
  return found ? membersOf(found) : [WHOLE]
}

/** Die Glieder einer Schnittstelle, auch aus `extends`; unter `ports` je Port. Beides auch aus einer importierten Datei. */
function membersOf({ declaration, lookup }: Found): readonly string[] {
  const inherited = (declaration.heritageClauses ?? []).flatMap((clause) =>
    clause.types.flatMap((type) => {
      const base = ts.isIdentifier(type.expression) ? lookup(type.expression.text) : undefined
      // Nicht zu lesen: Dann gilt `core` als Ganzes ohne Grenze.
      return base ? membersOf(base) : [WHOLE]
    })
  )
  const own = declaration.members.flatMap((member) => {
    const name = nameOf(member)
    if (name !== 'ports' || !ts.isPropertySignature(member)) return [name]
    return portsOf(member.type, lookup).map((port) => `ports.${port}`)
  })
  return [...new Set([...inherited, ...own])]
}

/** Die Glieder der Schnittstelle, die der Teil mit `CoreContext<Name>` erklärt; für `core` als Ganzes. */
function declaredMembers(file: ts.SourceFile, readSource: ReadSource): readonly string[] {
  const lookup = lookupIn(file, readSource)
  const names: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName) && node.typeName.text === 'CoreContext') {
      const [first] = node.typeArguments ?? []
      if (first && ts.isTypeReferenceNode(first) && ts.isIdentifier(first.typeName)) names.push(first.typeName.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return names.flatMap((name) => {
    const found = lookup(name)
    return found ? membersOf(found) : []
  })
}

/** Die Namen in einem Muster wie `{ glied, ports: { port } }`; `ports` zerlegt je Port. */
function patternMembers(pattern: ts.ObjectBindingPattern, all: () => readonly string[]): readonly string[] {
  return pattern.elements.flatMap((element) => {
    const key = element.propertyName ?? element.name
    const name = ts.isIdentifier(key) ? key.text : ''
    if (element.dotDotDotToken) return all()
    if (name === 'ports' && ts.isObjectBindingPattern(element.name))
      return patternMembers(element.name, all).map((port) => `ports.${port}`)
    if (name === 'ports') return all().filter((member) => member.startsWith('ports.'))
    return [name]
  })
}

/** Was ein Zugriff auf `core` an `node` nutzt: ein Glied, ein Port oder, als Ganzes, alles Erklärte. */
function accessAt(node: ts.Expression, all: () => readonly string[]): readonly string[] {
  const parent = node.parent
  if (ts.isPropertyAccessExpression(parent) && parent.expression === node) {
    const name = parent.name.text
    if (name !== 'ports') return [name]
    const port = parent.parent
    if (ts.isPropertyAccessExpression(port) && port.expression === parent) return [`ports.${port.name.text}`]
    return all().filter((member) => member.startsWith('ports.'))
  }
  if (ts.isVariableDeclaration(parent) && parent.initializer === node && ts.isObjectBindingPattern(parent.name))
    return patternMembers(parent.name, all)
  return all()
}

/** Die Stellen, an denen ein Name nur erklärt wird (Parameter, Zerlegen, Eigenschaft), kein Zugriff. */
const DECLARING: readonly ((parent: ts.Node, node: ts.Identifier) => boolean)[] = [
  (parent, node) => ts.isParameter(parent) && parent.name === node,
  (parent, node) => ts.isBindingElement(parent) && (parent.name === node || parent.propertyName === node),
  (parent, node) => ts.isPropertyAccessExpression(parent) && parent.name === node,
  (parent, node) => ts.isPropertyAssignment(parent) && parent.name === node,
  (parent, node) => ts.isPropertySignature(parent) && parent.name === node
]

/** Ist `node` die Stelle, an der ein Name nur erklärt wird, kein Zugriff? */
const declares = (node: ts.Identifier): boolean => DECLARING.some((is) => is(node.parent, node))

/** Der erste Parameter jeder Funktion unter `idle` (`idle: { ownSessions: (core) => … }`): Er ist `core`. */
function idleParameters(file: ts.SourceFile): readonly ts.ParameterDeclaration[] {
  const found: ts.ParameterDeclaration[] = []
  const visit = (node: ts.Node): void => {
    if (
      ts.isPropertyAssignment(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'idle' &&
      ts.isObjectLiteralExpression(node.initializer)
    )
      for (const entry of node.initializer.properties) {
        const fn = ts.isPropertyAssignment(entry) ? entry.initializer : entry
        const first = ts.isFunctionLike(fn) ? fn.parameters[0] : undefined
        if (first) found.push(first)
      }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

/** Die Namen, unter denen `core` im Teil steht: `core`, jeder umbenannte (`{ core: c }`) und der unter `idle`. */
function coreNames(file: ts.SourceFile): ReadonlySet<string> {
  const names = new Set(['core'])
  for (const parameter of idleParameters(file)) if (ts.isIdentifier(parameter.name)) names.add(parameter.name.text)
  const visit = (node: ts.Node): void => {
    if (
      ts.isBindingElement(node) &&
      node.propertyName &&
      ts.isIdentifier(node.propertyName) &&
      node.propertyName.text === 'core' &&
      ts.isIdentifier(node.name)
    )
      names.add(node.name.text)
    ts.forEachChild(node, visit)
  }
  visit(file)
  return names
}

/** `({ core: { glied } })`: `core` schon im Parameter zerlegt; die Glieder dort. */
function destructuredCore(node: ts.Node, all: () => readonly string[]): readonly string[] {
  if (!ts.isBindingElement(node)) return []
  const key = node.propertyName ?? node.name
  return ts.isIdentifier(key) && key.text === 'core' && ts.isObjectBindingPattern(node.name)
    ? patternMembers(node.name, all)
    : []
}

/** `context.core` oder einer der Namen `names` von `core`, wo er gelesen wird; die Glieder dort. */
function readCore(node: ts.Node, names: ReadonlySet<string>, all: () => readonly string[]): readonly string[] {
  if (ts.isPropertyAccessExpression(node) && node.name.text === 'core') return accessAt(node, all)
  if (ts.isIdentifier(node) && names.has(node.text) && !declares(node)) return accessAt(node, all)
  return []
}

/** Der Haupt-Teil einer Erweiterung; von hier gelten seine relativen Importe. */
const mainPart = (id: string) => resolve(`src/main/ipc/plugins/${id}/index.ts`)

/** Die Glieder von `core`, die der Haupt-Teil in `source` nutzt; `path` ist sein Ort für die Importe. */
function coreMembers(source: string, path = mainPart('probe'), readSource = fromDisk): readonly string[] {
  const file = parse(path, source)
  const names = coreNames(file)
  // Ohne erklärte Schnittstelle ist `core` als Ganzes nicht zu begrenzen: ein Glied, das nie erlaubt ist.
  const all = () => {
    const declared = declaredMembers(file, readSource)
    return declared.length > 0 ? declared : [WHOLE]
  }
  const used: string[] = []
  // `idle: { ownSessions: ({ ports }) => … }`: zerlegt schon im Parameter.
  for (const parameter of idleParameters(file))
    if (ts.isObjectBindingPattern(parameter.name)) used.push(...patternMembers(parameter.name, all))
  const visit = (node: ts.Node): void => {
    used.push(...destructuredCore(node, all), ...readCore(node, names, all))
    ts.forEachChild(node, visit)
  }
  visit(file)
  return [...new Set(used)]
}

/** Die Glieder, die `fields` eines Haupt-Teils auswählt; `ports` je Port, als Ganzes (`ports: true`) nie erlaubt. */
function selectedMembers(fields: object = {}): readonly string[] {
  return Object.entries(fields).flatMap(([name, selection]: [string, unknown]) =>
    name === 'ports' && typeof selection === 'object' && selection
      ? Object.keys(selection).map((port) => `ports.${port}`)
      : [name]
  )
}

/** Was in `members` nicht erlaubt ist, und was erlaubt, aber nicht genutzt ist. */
function check(id: string, members: readonly string[]) {
  const allowed = ALLOWED[id] ?? []
  return {
    forbidden: members.filter((member) => !allowed.some((one) => one.member === member)),
    unused: allowed.filter((one) => !members.includes(one.member)).map(({ member }) => member)
  }
}

const ids = Object.keys(ALLOWED)
const read = (id: string) => coreMembers(readFileSync(mainPart(id), 'utf8'), mainPart(id))

describe('Glieder von core je Kern-Erweiterung (erweiterungen/19)', () => {
  it.each(ids)('%s nutzt nur erlaubte Glieder, und jedes erlaubte wird genutzt', (id) => {
    const members = read(id)
    // Eine reine Ansicht erhält keine Dienste. Auch dort muss jeder Zugriff auffallen.
    if (ALLOWED[id]?.length) expect(members.length).toBeGreaterThan(0)
    else expect(members).toEqual([])
    expect(check(id, members)).toEqual({ forbidden: [], unused: [] })
  })

  it.each(ids)('%s bekommt über fields genau die erlaubten Glieder', (id) => {
    const part = mainPlugins(createTraceStore().ports, testGitMain()).find(({ plugin }) => plugin.id === id)
    expect(part).toBeDefined()
    expect(check(id, selectedMembers(part?.fields))).toEqual({ forbidden: [], unused: [] })
  })

  it('ein Glied oder Port in fields ohne Eintrag scheitert, auch ports als Ganzes (Probe)', () => {
    const given = { registry: { environmentOf: true }, shell: true, ports: { processMetrics: true, pty: true } }
    expect(check('system-monitor', selectedMembers(given)).forbidden).toEqual(['shell', 'ports.pty'])
    expect(check('system-monitor', selectedMembers({ ports: true })).forbidden).toEqual(['ports'])
    expect(selectedMembers()).toEqual([])
  })

  it('jeder Eintrag hat einen Grund', () => {
    const empty = Object.entries(ALLOWED).flatMap(([id, list]) =>
      list.filter(({ reason }) => reason.trim().length < 10).map(({ member }) => `${id}:${member}`)
    )
    expect(empty).toEqual([])
  })

  it('ein Glied, das nicht erlaubt ist, lässt die Prüfung scheitern: Zugriff, Zerlegen und Ganzes (Probe)', () => {
    const access = `
      export const probe = defineMainPlugin(plugin, {
        provides: ({ core }: CoreContext<ProbeCore>) => core.ports.pty.spawn(core.shell),
        routes: (router, { core }) => ({ probe: route(router, core.registry, core.ports.processMetrics) })
      })
    `
    expect(check('system-monitor', coreMembers(access)).forbidden).toEqual(['ports.pty', 'shell'])
    const destructured = `
      export const probe = defineMainPlugin(plugin, {
        routes: (router, { core: { registry, gitCli } }: CoreContext<ProbeCore>) => ({ probe: route(registry, gitCli) })
      })
    `
    expect(check('system-monitor', coreMembers(destructured)).forbidden).toEqual(['gitCli'])
    const whole = `
      interface ProbeCore { ports: { processMetrics: unknown; pty: unknown }; registry: unknown }
      export const probe = defineMainPlugin(plugin, {
        provides: (context: CoreContext<ProbeCore>) => build({ ...context.core })
      })
    `
    expect(check('system-monitor', coreMembers(whole)).forbidden).toEqual(['ports.pty'])
    const undeclared = `
      export const probe = defineMainPlugin(plugin, {
        provides: (context: CoreContext<Fremd>) => build(context.core)
      })
    `
    expect(check('system-monitor', coreMembers(undeclared)).forbidden).toEqual([WHOLE])
  })

  it('umbenannt zerlegt (`{ core: c }`) zählt jeder Zugriff über den neuen Namen (Probe)', () => {
    const renamed = `
      export const probe = defineMainPlugin(plugin, {
        routes: (router, { core: c }: CoreContext<ProbeCore>) => ({ probe: route(c.registry, c.ports.pty) })
      })
    `
    expect(check('system-monitor', coreMembers(renamed)).forbidden).toEqual(['ports.pty'])
    const inBody = `
      export const probe = defineMainPlugin(plugin, {
        provides: (context: CoreContext<ProbeCore>) => {
          const { core: kern } = context
          return kern.shell
        }
      })
    `
    expect(check('system-monitor', coreMembers(inBody)).forbidden).toEqual(['shell'])
  })

  it('unter idle ist der erste Parameter jeder Funktion core, auch umbenannt oder zerlegt (Probe)', () => {
    const renamed = `
      export const probe = defineMainPlugin(plugin, {
        idle: { ownSessions: (kern) => kern.ports.pty }
      })
    `
    expect(check('system-monitor', coreMembers(renamed)).forbidden).toEqual(['ports.pty'])
    const destructured = `
      export const probe = defineMainPlugin(plugin, {
        idle: { ownSessions: ({ shell }) => shell }
      })
    `
    expect(check('system-monitor', coreMembers(destructured)).forbidden).toEqual(['shell'])
  })

  it('als Ganzes zählen auch die Glieder aus extends der Schnittstelle; aus einer fremden Datei ist es unbegrenzt (Probe)', () => {
    const extended = `
      interface Basis { shell: unknown }
      interface ProbeCore extends Basis { registry: unknown }
      export const probe = defineMainPlugin(plugin, {
        provides: (context: CoreContext<ProbeCore>) => build(context.core)
      })
    `
    expect(check('system-monitor', coreMembers(extended)).forbidden).toEqual(['shell'])
    const foreign = `
      interface ProbeCore extends Fremd { registry: unknown }
      export const probe = defineMainPlugin(plugin, {
        provides: (context: CoreContext<ProbeCore>) => build(context.core)
      })
    `
    expect(check('system-monitor', coreMembers(foreign)).forbidden).toEqual([WHOLE])
  })

  it('eine importierte Schnittstelle zählt wie eine eigene; ein Glied daraus ohne Eintrag scheitert (Probe)', () => {
    const files: Record<string, string> = {
      [resolve('src/main/ipc/plugins/probe/parts.ts')]: `
        export type { ProbePorts as Ports } from '../../../ports/probe'
        interface Basis { registry: unknown }
        export interface Fremd extends Basis { log: unknown }
      `,
      [resolve('src/main/ports/probe/index.ts')]:
        'export interface ProbePorts { processMetrics: unknown; pty?(): unknown }'
    }
    const members = (module: string) =>
      coreMembers(
        `
          import type { Fremd, Ports as ProbePorts } from '${module}'
          interface ProbeCore extends Fremd { ports: ProbePorts }
          export const probe = defineMainPlugin(plugin, {
            provides: (context: CoreContext<ProbeCore>) => build(context.core)
          })
        `,
        undefined,
        (path) => files[path]
      )
    expect(members('./parts')).toEqual(['registry', 'log', 'ports.processMetrics', 'ports.pty'])
    // Gut: `registry`, `log` und `processMetrics` stehen in der Liste. Schlecht: `pty` nicht.
    expect(check('system-monitor', members('./parts')).forbidden).toEqual(['ports.pty'])
    // Nicht zu finden heißt ohne Grenze, nicht ohne Glieder.
    expect(check('system-monitor', members('./fehlt')).forbidden).toEqual([WHOLE, `ports.${WHOLE}`])
  })

  it('der Typ hinter CoreContext darf selbst importiert sein (Probe)', () => {
    const source = `
      import type { ProbeCore } from './parts'
      export const probe = defineMainPlugin(plugin, {
        provides: (context: CoreContext<ProbeCore>) => build(context.core)
      })
    `
    const parts = 'export interface ProbeCore { ports: { processMetrics: unknown }; shell: unknown }'
    expect(
      check(
        'system-monitor',
        coreMembers(source, undefined, () => parts)
      ).forbidden
    ).toEqual(['shell'])
  })

  it('jede Kern-Erweiterung mit Haupt-Teil steht in der Liste', () => {
    const listed = readFileSync(resolve('src/main/ipc/plugins/index.ts'), 'utf8')
    const parts = [...listed.matchAll(/\w+Main \} from '\.\/([a-z-]+)'/g)].map(([, id]) => id)
    expect(parts.sort()).toEqual([...ids].sort())
  })
})
