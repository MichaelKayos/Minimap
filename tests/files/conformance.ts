/**
 * Konformitätssuite für Adapter des Ports `EnvironmentFiles` (architecture/55).
 * Die Fälle stehen als Daten in `fixtures/files/conformance-cases.json` (Lesen,
 * Schreiben, Anlegen, Entfernen, Auflisten, Verweise) und `fixtures/files/resolve.json`
 * (Auflösen); hier steht, wie man sie gegen einen Adapter ausführt. Ein Adapter
 * bringt nur eine Fabrik mit; ein anderer (etwa in Rust) muss dieselben Fälle
 * bestehen. Jeder Fall bekommt einen frischen Temp-Ordner mit der Umgebung `env`
 * und einem Ordner `out` daneben.
 *
 * Ein Fall: ein Ausgangsbaum (Name aus `trees` oder Liste), Aufrufe der Reihe
 * nach und der Baum danach (ohne `after`: unverändert). Ein Aufruf nennt die
 * Methode, ihre Argumente nach der Umgebung und das erwartete Ergebnis als JSON.
 * Bytes stehen als `{ "bytes": [...] }`. Namen mit `$` verbinden Werte: Im
 * Ergebnis bindet `$v` den Wert, wenn er noch frei ist, und verlangt sonst
 * denselben; `!$v` verlangt einen anderen. In Argumenten steht `$v` für den
 * gebundenen Wert. So prüft ein Fall, dass `version` stimmt, ohne zu wissen,
 * wie der Adapter sie bildet.
 */
import { absolutePath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import cases from '../../fixtures/files/conformance-cases.json'
import resolveCases from '../../fixtures/files/resolve.json'
import type { EnvironmentFiles } from '../../src/main/ports/environment-files'
import { buildTree, describeNode, fileLinksWork, onDisk, snapshot, type TreeNode } from './tree'

interface Step {
  call: string
  args?: unknown[]
  /** Statt des zweiten Arguments von `update`: eine Änderung (`append`) oder keine (`none`). */
  change?: { append: string } | { none: true }
  /** Wie oft `change` lief (nur mit `change`). */
  changeCalls?: number
  result: unknown
}

interface ConformanceCase {
  name: string
  tree: string | TreeNode[]
  steps: Step[]
  after?: TreeNode[]
  /** Rechte und Verweise: nicht auf allen Systemen gleich zu prüfen. */
  skipOn?: string[]
}

/** Der Modus, den der Fake kennt: schreibgeschützt. */
const READ_ONLY_MODE = '444'
const WORLD = 'env'
const hidden = [WORLD, 'out']

/** Bytes als `{ bytes }`, Unbestimmtes (`undefined`) wie JSON ohne den Schlüssel; Listen von Einträgen nach Name. */
function plain(value: unknown): unknown {
  if (value instanceof Uint8Array) return { bytes: [...value] }
  if (Array.isArray(value)) {
    const items = value.map(plain)
    return items.every((item) => typeof item === 'object' && item !== null && 'name' in item)
      ? items.sort((a, b) => String((a as { name: string }).name).localeCompare(String((b as { name: string }).name)))
      : items
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, item]) => (item === undefined ? [] : [[key, plain(item)]]))
    )
  }
  return value
}

/** Ersetzt in Argumenten gebundene Namen und macht aus `{ bytes }` Bytes. */
function arrange(value: unknown, vars: Map<string, unknown>): unknown {
  if (typeof value === 'string' && value.startsWith('$')) {
    if (!vars.has(value)) throw new Error(`Fixture: ${value} ist noch nicht gebunden`)
    return vars.get(value)
  }
  if (Array.isArray(value)) return value.map((item) => arrange(item, vars))
  if (typeof value === 'object' && value !== null) {
    const object = value as Record<string, unknown>
    if (Array.isArray(object['bytes'])) return Uint8Array.from(object['bytes'] as number[])
    return Object.fromEntries(Object.entries(object).map(([key, item]) => [key, arrange(item, vars)]))
  }
  return value
}

/** Bindet `want` (`$v`, `!$v`) an `actual`: Gebundene Namen stehen durch ihren Wert, freie binden den des Ergebnisses. */
function bound(want: string, actual: unknown, vars: Map<string, unknown>): unknown {
  expect(actual, `${want}: Wert fehlt im Ergebnis`).not.toBeUndefined()
  if (want.startsWith('!$')) {
    expect(actual, `${want}: anderer Wert als vorher`).not.toBe(vars.get(want.slice(1)))
    return actual
  }
  if (!vars.has(want)) vars.set(want, actual)
  return vars.get(want)
}

/** Das Erwartete mit eingesetzten Namen, siehe `bound`. */
function expected(want: unknown, actual: unknown, vars: Map<string, unknown>): unknown {
  if (typeof want === 'string') return want.startsWith('$') || want.startsWith('!$') ? bound(want, actual, vars) : want
  if (typeof want !== 'object' || want === null) return want
  const seen = Object(actual) as Record<string, unknown>
  const entries = Object.entries(want).map(([key, item]) => [key, expected(item, seen[key], vars)] as const)
  return Array.isArray(want) ? entries.map(([, item]) => item) : Object.fromEntries(entries)
}

/** Führt einen Aufruf aus und liefert, was der Port zurückgab, als JSON (kein Ergebnis: `null`). */
async function run(
  files: EnvironmentFiles,
  environment: string,
  step: Step,
  vars: Map<string, unknown>
): Promise<{ result: unknown; changeCalls: number }> {
  const args = (step.args ?? []).map((arg) => arrange(arg, vars))
  let changeCalls = 0
  if (step.change) {
    const change = step.change
    // Mit `create` oder `expect: 'absent'` bekommt `change` für eine fehlende Datei `undefined`.
    args[1] = (text: string | undefined): string | undefined => {
      changeCalls++
      return 'append' in change ? (text ?? '') + change.append : undefined
    }
  }
  const method = files[step.call as keyof EnvironmentFiles] as (...all: unknown[]) => unknown
  const result = plain(await method.call(files, environment, ...args))
  return { result: result === undefined ? null : result, changeCalls }
}

/** Die Knoten als Zeilen zum Vergleichen, nach Pfad; ein Ordner nur, wenn nichts darin liegt (sonst steht er im Pfad seiner Einträge). */
const lines = (nodes: readonly TreeNode[], modes: boolean): string[] =>
  nodes
    .filter((node) => node.kind !== 'folder' || !nodes.some((other) => other.path.startsWith(`${node.path}/`)))
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((node) => describeNode(node, modes))

/** Lassen sich Verweise auf Dateien anlegen? Unter Windows nur mit Rechten; ohne sie fehlen die Fälle, die einen brauchen. */
const fileLinks = await fileLinksWork()

/** Braucht der Fall einen Verweis auf eine Datei, den es hier nicht gibt? Mit `entry` nur, wenn der Eintrag über ihn geht. */
const lacksFileLink = (nodes: readonly TreeNode[], entry?: string): boolean =>
  !fileLinks &&
  nodes.some(
    (node) =>
      node.kind === 'link' && node.type === 'file' && (entry === undefined || `env/${entry}`.startsWith(node.path))
  )

/** Wogegen ein Fall läuft: die Dateien, die Umgebung und der Baum danach. */
interface Subject {
  files: EnvironmentFiles
  environment: string
  tree(modes: boolean): Promise<TreeNode[]>
}

/** Ein Fall: Aufrufe der Reihe nach prüfen, Baum danach vergleichen. */
async function play(example: ConformanceCase, nodes: TreeNode[], subject: Subject): Promise<void> {
  const vars = new Map<string, unknown>()
  for (const step of example.steps) {
    const { result, changeCalls } = await run(subject.files, subject.environment, step, vars)
    expect(result, `${step.call}(${JSON.stringify(step.args ?? [])})`).toEqual(expected(step.result, result, vars))
    if (step.changeCalls !== undefined) expect(changeCalls, 'Aufrufe von change').toBe(step.changeCalls)
  }
  const modes = (example.after ?? nodes).some((node) => node.mode)
  expect(lines(await subject.tree(modes), modes)).toEqual(lines(example.after ?? nodes, modes))
}

const trees = cases.trees as unknown as Record<string, TreeNode[]>
const treeOf = (example: ConformanceCase): TreeNode[] =>
  (typeof example.tree === 'string' ? trees[example.tree] : example.tree) ?? []

/** Ein frischer Ordner mit `env` und `out` und dem Baum darin. */
async function arrangeTree(base: string, name: string, nodes: readonly TreeNode[]): Promise<string> {
  const root = join(base, name)
  for (const folder of hidden) await mkdir(onDisk(root, folder), { recursive: true })
  await buildTree(root, nodes)
  return root
}

/** Ein erwartetes Ergebnis von `resolve` mit Pfaden auf der Platte. */
const onPlatform = (root: string, result: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(result).map(([key, value]) => [
      key,
      key === 'path' || key === 'target' ? onDisk(root, value) : value
    ])
  )

export function environmentFilesConformance(name: string, create: () => EnvironmentFiles): void {
  describe(`EnvironmentFiles (${name})`, () => {
    let base: string
    let counter = 0

    beforeAll(async () => {
      base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-environment-files-')))
    })
    afterAll(() => rm(base, { recursive: true, force: true }))

    describe('Aufrufe und Bäume (conformance-cases.json)', () => {
      const here = (cases.cases as unknown as ConformanceCase[]).filter(
        (example) => !example.skipOn?.includes(process.platform) && !lacksFileLink(treeOf(example))
      )
      it.for(here)('$name', async (example) => {
        const nodes = treeOf(example)
        if (nodes.length === 0) throw new Error(`Fixture: Baum ${String(example.tree)} fehlt`)
        const root = await arrangeTree(base, `case-${++counter}`, nodes)
        await play(example, nodes, {
          files: create(),
          environment: onDisk(root, WORLD),
          tree: (modes) => snapshot(root, hidden, modes)
        })
      })
    })

    describe('Auflösen (resolve.json)', () => {
      const tree = resolveCases.tree as unknown as TreeNode[]
      let root: string
      beforeAll(async () => {
        root = await arrangeTree(base, 'resolve', tree)
      })
      const here = resolveCases.cases.filter(
        (example) =>
          !('skipOn' in example && example.skipOn.includes(process.platform)) && !lacksFileLink(tree, example.entry)
      )

      describe.each(here)('$entry', (example) => {
        it('resolve', async () => {
          expect(await create().resolve(absolutePath(onDisk(root, 'env')), example.entry)).toEqual(
            onPlatform(root, example.resolve)
          )
        })

        it('checkReference', async () => {
          expect((await create().checkReference(absolutePath(onDisk(root, 'env')), example.entry)) ?? null).toBe(
            example.reference
          )
        })
      })
    })
  })
}

/**
 * Ein Ersatz im Speicher (`tests/fakes/memory-files.ts`): `create` baut ihn aus den
 * Dateien in `env` (Pfad relativ zur Umgebung, Bytes) und liefert danach seinen
 * Inhalt. Es laufen die Fälle, die nur `methods` aufrufen und deren Baum ohne
 * Verweise und Rechte auskommt; der Teil außerhalb (`out`) bleibt, wie er ist.
 */
export function memoryFilesConformance(
  name: string,
  methods: readonly string[],
  create: (
    entries: Record<string, Uint8Array>,
    readOnly: string[],
    folders: string[]
  ) => {
    files: EnvironmentFiles
    contents(): ReadonlyMap<string, Uint8Array>
    /** Ordner, auch leere; ohne die Methode nur die aus den Dateien. */
    folders?(): ReadonlySet<string>
  }
): void {
  const inside = `${WORLD}/`
  const fits = (example: ConformanceCase): boolean =>
    example.steps.every((step) => methods.includes(step.call)) &&
    treeOf(example).every((node) => node.kind !== 'link' && (!node.mode || node.mode === READ_ONLY_MODE))

  describe(`EnvironmentFiles (${name}, Methoden: ${methods.join(', ')})`, () => {
    const here = (cases.cases as unknown as ConformanceCase[]).filter(fits)
    it.for(here)('$name', async (example) => {
      const nodes = treeOf(example)
      const entries = Object.fromEntries(
        nodes
          .filter((node) => node.kind === 'file' && node.path.startsWith(inside))
          .map((node) => [
            node.path.slice(inside.length),
            node.bytes ? Uint8Array.from(node.bytes) : new TextEncoder().encode(node.text ?? node.path)
          ])
      )
      const readOnly = nodes
        .filter((node) => node.mode === READ_ONLY_MODE && node.path.startsWith(inside))
        .map((node) => node.path.slice(inside.length))
      const folders = nodes
        .filter((node) => node.kind === 'folder' && node.path.startsWith(inside))
        .map((node) => node.path.slice(inside.length))
      const memory = create(entries, readOnly, folders)
      await play(example, nodes, {
        files: memory.files,
        environment: `/speicher/${WORLD}`,
        tree: async () => [
          ...nodes.filter((node) => !node.path.startsWith(inside)),
          ...[...memory.contents()].map(([path, data]): TreeNode => ({
            path: `${inside}${path}`,
            kind: 'file',
            bytes: [...data],
            ...(readOnly.includes(path) ? { mode: READ_ONLY_MODE } : {})
          })),
          ...[...(memory.folders?.() ?? [])].map((path): TreeNode => ({ path: `${inside}${path}`, kind: 'folder' }))
        ]
      })
    })
  })
}
