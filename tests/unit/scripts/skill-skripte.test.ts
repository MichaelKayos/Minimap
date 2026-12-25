// Die Skripte unter `.claude/` starten wirklich (STATIK-N1): Kein Typcheck und kein Import eines Tests sah, dass
// `pr-record.mjs` einen Export unter altem Namen verlangte. Dazu die Probe, ob jeder Import aus scripts/ und src/ noch etwas findet.
// Am Entwurf wählt die CI nach den Importen eines Tests (scripts/lib/draft-tests.mjs); darum nennt SOURCES die Module, die ein
// Skript hier importiert, und zwei Tests vergleichen die Liste mit den Skripten. Was ein Skript nur als Prozess startet, zählt nicht.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { rolldown } from 'rolldown'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FIELDS, parseRecordFile } from '../../../scripts/lib/pr-record.mjs'

const root = join(process.cwd(), '.claude')
const PROCESSES = 30_000

/** Die Module außerhalb von `.claude/`, die ein Skript darunter importiert. Nichts lädt sie: Der Import macht sie der Auswahl bekannt. */
const SOURCES = {
  fixed: {
    'scripts/lib/pr-record.mjs': () => import('../../../scripts/lib/pr-record.mjs'),
    'scripts/lib/worktree-plan.mjs': () => import('../../../scripts/lib/worktree-plan.mjs')
  },
  // Ihre Pfade setzt idea/context.mjs erst im Lauf zusammen.
  context: {
    'src/main/adapters/node-files/git-files.ts': () => import('../../../src/main/adapters/node-files/git-files'),
    'src/main/adapters/sqlite/work-context-worker.ts': () =>
      import('../../../src/main/adapters/sqlite/work-context-worker'),
    'src/main/ports/work-context-store.ts': () => import('../../../src/main/ports/work-context-store'),
    'src/main/work-contexts/work-contexts.ts': () => import('../../../src/main/work-contexts/work-contexts')
  }
}

/** Ein Modul des Repositorys außerhalb von `.claude/` als Pfad ab der Wurzel, sonst nichts. */
function outside(path: string): string[] {
  const name = relative(process.cwd(), path).split(sep).join('/')
  return /^(\.\.|\.claude|node_modules)\//.test(name) ? [] : [name]
}

let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-skill-skripte-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const node = (args: string[], env = {}): string =>
  execFileSync(process.execPath, args, { cwd: folder, encoding: 'utf8', env: { ...process.env, ...env } })

describe('claim-pr/pr-record.mjs als Prozess', () => {
  const script = join(root, 'skills', 'claim-pr', 'pr-record.mjs')

  it('--fields nennt die Felder für gh', { timeout: PROCESSES }, () => {
    expect(node([script, '--fields'])).toBe(FIELDS)
  })

  it('--new legt eine Akte an, --set liest und ändert sie', { timeout: PROCESSES }, () => {
    const file = node([script, '--new', '--title', 'Probe', '--branch', 'feature/probe', '--dir', folder]).trim()
    const created = parseRecordFile(readFileSync(file, 'utf8'))?.meta
    expect(file.startsWith(folder)).toBe(true)
    expect(created).toMatchObject({ title: 'Probe', branch: 'feature/probe', stage: 'ideation' })

    const id = String(created?.id)
    expect(node([script, '--set', '--id', id, '--stage', 'design', '--dir', folder]).trim()).toBe(file)
    expect(parseRecordFile(readFileSync(file, 'utf8'))?.meta).toMatchObject({ id, title: 'Probe', stage: 'design' })
  })
})

// Der Bündler sieht nur feste Pfade; context.mjs setzt seine Pfade nach src/main zusammen, darum hier ein echter Lauf.
it('idea/context.mjs öffnet die Arbeitsstände mit den Modulen aus src/main', { timeout: PROCESSES }, () => {
  const url = pathToFileURL(join(root, 'skills', 'idea', 'context.mjs')).href
  const program = `import { registerHooks } from 'node:module'
    const loaded = []
    registerHooks({ resolve(name, context, next) {
      const found = next(name, context)
      if (context.parentURL === ${JSON.stringify(url)} && found.url.startsWith('file:')) loaded.push(found.url)
      return found
    } })
    const { withContexts } = await import(${JSON.stringify(url)})
    await withContexts(async (contexts) => process.stdout.write(JSON.stringify({ type: typeof contexts, loaded })))`
  const { type, loaded } = JSON.parse(
    node(['--input-type=module', '-e', program], { MINIMAP_IDEA_PROFILE: folder })
  ) as {
    type: string
    loaded: string[]
  }
  expect(type).toBe('object')
  expect(loaded.flatMap((entry) => outside(fileURLToPath(entry))).sort()).toEqual(Object.keys(SOURCES.context).sort())
})

/** Alle Skripte unter `.claude/`, ohne die Worktrees anderer Sessions und ohne Typdateien. */
function scripts(): string[] {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'worktrees')
    .flatMap(({ name }) =>
      readdirSync(join(root, name), { recursive: true, encoding: 'utf8' }).map((entry) => join(root, name, entry))
    )
    .filter((path) => /\.[cm]?[jt]s$/.test(path) && !/\.d\.[cm]?ts$/.test(path))
}

/**
 * Ein Ablauf für Claude Code ist der Rumpf einer Funktion mit `meta` davor: `return` auf oberster Ebene ist nur in dieser
 * Hülle gültig. Statische Importe kennt er nicht.
 */
const inFunction = (code: string): string =>
  `export default async function () {${code.replace(/^export (?=const meta\b)/m, '')}\n}`

const BROKEN = new Set(['MISSING_EXPORT', 'IMPORT_IS_UNDEFINED', 'UNRESOLVED_IMPORT'])

/**
 * Was beim Verbinden der Module von `input` fehlt, sonst leer. Führt nichts aus und schreibt nichts. `used` nimmt auf, was
 * `input` selbst importiert.
 */
async function brokenImports(input: string, used = new Set<string>()): Promise<string[]> {
  const found: string[] = []
  const bundle = await rolldown({
    input,
    platform: 'node',
    external: (id) => !/^(\.|\/|[a-z]:[\\/])/i.test(id),
    onLog: (_level, log) => void (BROKEN.has(log.code ?? '') && found.push(log.message)),
    plugins: [
      {
        name: 'skill-scripts',
        moduleParsed: ({ isEntry, importedIds, dynamicallyImportedIds }) => {
          if (isEntry) for (const path of [...importedIds, ...dynamicallyImportedIds]) used.add(path)
        },
        transform: (code, id) => (/[\\/]workflows[\\/][^\\/]+\.js$/.test(id) ? inFunction(code) : null)
      }
    ]
  })
  try {
    await bundle.generate()
  } catch (error) {
    found.push(String(error))
  } finally {
    await bundle.close()
  }
  return found.map((message) => `${input}: ${message}`)
}

describe('Importe der Skripte unter .claude/', () => {
  it('jeder Name und jede Datei ist vorhanden', { timeout: PROCESSES }, async () => {
    const files = scripts()
    expect(files.length).toBeGreaterThan(0)
    const used = new Set<string>()
    expect((await Promise.all(files.map((file) => brokenImports(file, used)))).flat()).toEqual([])
    const modules = [...used].filter((id) => isAbsolute(id)).flatMap(outside)
    expect(modules.sort(), 'SOURCES oben nennt andere Module als die Skripte').toEqual(
      Object.keys(SOURCES.fixed).sort()
    )
  })

  it('nimmt `return` auf oberster Ebene eines Ablaufs an, auch eingerückt, und in seinen Funktionen', async () => {
    mkdirSync(join(folder, 'workflows'))
    const probe = async (code: string): Promise<string> => {
      const file = join(folder, 'workflows', 'probe.js')
      writeFileSync(file, `export const meta = { name: 'probe' }\n${code}`)
      return (await brokenImports(file)).join('\n')
    }
    expect(await probe('if (args.length === 0) {\n  return\n}\nreturn await agent(args)')).toBe('')
    expect(
      await probe('const twice = (n) => {\n  return { n: n * 2 }\n}\nfunction f() {\nreturn twice(1)\n}\nf()')
    ).toBe('')
    expect(await probe('if (args) {\n  return\n')).not.toBe('')
    expect(await probe("if (args) {\n  return import('./fehlt.mjs')\n}")).toContain('fehlt.mjs')
  })

  it('nimmt `return` auf oberster Ebene außerhalb eines Ablaufs nicht an', async () => {
    const file = join(folder, 'probe.mjs')
    writeFileSync(file, 'if (process.argv.length > 9) {\n  return\n}\nexport {}')
    expect(await brokenImports(file)).not.toEqual([])
  })

  it('meldet einen fehlenden Export, auch über den Namensraum, und eine fehlende Datei', async () => {
    mkdirSync(join(folder, 'lib'))
    writeFileSync(join(folder, 'lib', 'a.mjs'), 'export const neu = 1\n')
    const probe = async (code: string): Promise<string> => {
      const file = join(folder, 'probe.mjs')
      writeFileSync(file, code)
      return (await brokenImports(file)).join('\n')
    }
    expect(await probe("import { neu } from './lib/a.mjs'\nconsole.log(neu)")).toBe('')
    expect(await probe("import { alt } from './lib/a.mjs'\nconsole.log(alt)")).toContain('alt')
    expect(await probe("import * as a from './lib/a.mjs'\nconsole.log(a.alt)")).toContain('alt')
    expect(await probe("import { neu } from './lib/b.mjs'\nconsole.log(neu)")).toContain('b.mjs')
  })
})
