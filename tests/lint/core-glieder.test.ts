/**
 * `core` ist eine benannte Ausnahme von Q8 (erweiterungen/19, Kriterium 7): Kern-Erweiterungen bekommen neben der
 * API v1 Teile des Kerns, die die API nicht deckt (Q21: PTY, Provider-Port, rohes Git, Fenster des Kerns). Damit das
 * nicht unbemerkt wächst, hält `ALLOWED` (`core-glieder-erlaubt.ts`) je Kern-Erweiterung fest, welche Glieder sie nutzen darf, jedes mit Grund.
 *
 * Gelesen werden je Haupt-Teil (`src/main/ipc/plugins/<id>/index.ts`) die Zugriffe auf `core`: `core.<glied>`, unter
 * `ports` je Port (`core.ports.<port>`), auch zerlegt (`const { glied } = core`, `({ core: { glied } })`). Geht
 * `core` als Ganzes weiter (Spread, Argument), zählt jedes Glied der Schnittstelle, die der Teil mit
 * `CoreContext<Name>` erklärt. Ein neues Glied gibt es nur mit Eintrag und Grund hier; 30, 31, 32 und 36 pflegen ihre
 * Einträge, 38 hebt Glieder in die API und baut Einträge ab.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { ALLOWED } from './core-glieder-erlaubt'

/** Steht für `core` als Ganzes ohne Schnittstelle hinter `CoreContext<Name>` in derselben Datei. */
const WHOLE = 'core als Ganzes ohne erklärte Schnittstelle'

/**
 * Die Glieder einer Schnittstelle, auch aus `extends` derselben Datei; unter `ports` je Port, auch über eine
 * Schnittstelle derselben Datei.
 */
function membersOf(
  declaration: ts.InterfaceDeclaration,
  interfaces: ReadonlyMap<string, ts.InterfaceDeclaration>
): readonly string[] {
  const nameOf = (member: ts.TypeElement) => (member.name && ts.isIdentifier(member.name) ? member.name.text : '')
  const nested = (type: ts.TypeNode | undefined): readonly ts.TypeElement[] => {
    if (type && ts.isTypeLiteralNode(type)) return type.members
    if (type && ts.isTypeReferenceNode(type) && ts.isIdentifier(type.typeName))
      return interfaces.get(type.typeName.text)?.members ?? []
    return []
  }
  const inherited = (declaration.heritageClauses ?? []).flatMap((clause) =>
    clause.types.flatMap((type) => {
      const base = ts.isIdentifier(type.expression) ? interfaces.get(type.expression.text) : undefined
      // Aus einer anderen Datei nicht zu lesen: Dann gilt `core` als Ganzes ohne Grenze.
      return base ? membersOf(base, interfaces) : [WHOLE]
    })
  )
  const own = declaration.members.flatMap((member) => {
    const name = nameOf(member)
    if (name !== 'ports' || !ts.isPropertySignature(member)) return [name]
    return nested(member.type).map((port) => `ports.${nameOf(port)}`)
  })
  return [...new Set([...inherited, ...own])]
}

/** Die Glieder der Schnittstelle, die der Teil mit `CoreContext<Name>` erklärt; für `core` als Ganzes. */
function declaredMembers(file: ts.SourceFile): readonly string[] {
  const interfaces = new Map(
    file.statements.filter(ts.isInterfaceDeclaration).map((declaration) => [declaration.name.text, declaration])
  )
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
    const declaration = interfaces.get(name)
    return declaration ? membersOf(declaration, interfaces) : []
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

/** Die Glieder von `core`, die der Haupt-Teil in `source` nutzt. */
function coreMembers(source: string): readonly string[] {
  const file = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true)
  const names = coreNames(file)
  // Ohne erklärte Schnittstelle ist `core` als Ganzes nicht zu begrenzen: ein Glied, das nie erlaubt ist.
  const all = () => {
    const declared = declaredMembers(file)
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

/** Was in `members` nicht erlaubt ist, und was erlaubt, aber nicht genutzt ist. */
function check(id: string, members: readonly string[]) {
  const allowed = ALLOWED[id] ?? []
  return {
    forbidden: members.filter((member) => !allowed.some((one) => one.member === member)),
    unused: allowed.filter((one) => !members.includes(one.member)).map(({ member }) => member)
  }
}

const ids = Object.keys(ALLOWED)
const read = (id: string) => readFileSync(resolve(`src/main/ipc/plugins/${id}/index.ts`), 'utf8')

describe('Glieder von core je Kern-Erweiterung (erweiterungen/19)', () => {
  it.each(ids)('%s nutzt nur erlaubte Glieder, und jedes erlaubte wird genutzt', (id) => {
    const members = coreMembers(read(id))
    // Eine reine Ansicht erhält keine Dienste. Auch dort muss jeder Zugriff auffallen.
    if (ALLOWED[id]?.length) expect(members.length).toBeGreaterThan(0)
    else expect(members).toEqual([])
    expect(check(id, members)).toEqual({ forbidden: [], unused: [] })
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

  it('jede Kern-Erweiterung mit Haupt-Teil steht in der Liste', () => {
    const listed = readFileSync(resolve('src/main/ipc/plugins/index.ts'), 'utf8')
    const parts = [...listed.matchAll(/\w+Main \} from '\.\/([a-z-]+)'/g)].map(([, id]) => id)
    expect(parts.sort()).toEqual([...ids].sort())
  })
})
