// Das Projekt-Kit (geteilte-domaene/10): die Vorlage mit Node allein in einer Kopie von `fixtures/project-kit`, dazu der Bau.
import { createHash } from 'node:crypto'
import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkflowReader } from '@src/main/workflow/read'
import { absolutePath } from '@src/shared/brands'
import { messagesFor } from '@src/shared/i18n'
import { KIT_FILE, KIT_VERSION, readKitHead } from '@src/shared/project-kit/head'
import { DEFAULT_COLUMNS } from '../../../scripts/project-kit/board.ts'
import { bundleProjectKit, KIT_TEMPLATE } from '../../../scripts/project-kit/bundle.mjs'
import { commands } from '../../../scripts/project-kit/commands/index.ts'
import { projectFiles } from '../../../scripts/project-kit/files.ts'
import { runKit } from '../../../scripts/project-kit/run.ts'
import { ask, FIXTURE, NEEDED_ARGS, projectIn, start } from './project-kit.testutil.ts'

let folder: string
let template: string
let built: Awaited<ReturnType<typeof bundleProjectKit>>

const project = (name: string): Promise<string> => projectIn(folder, name)

/** Jede Datei mit Inhalt und Zeitstempel, jeder Ordner mit seinem. */
async function snapshot(root: string): Promise<string[]> {
  const names = ['', ...(await readdir(root, { recursive: true }))].sort()
  return Promise.all(
    names.map(async (name) => {
      const path = join(root, name)
      const at = await stat(path)
      return `${name} ${at.mtimeMs} ${at.isFile() ? await readFile(path, 'base64') : 'Ordner'}`
    })
  )
}

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex')

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-project-kit-'))
  template = await readFile(resolve(KIT_TEMPLATE), 'utf8')
  built = await bundleProjectKit()
}, 60_000)
afterAll(() => rm(folder, { recursive: true, force: true }))

describe('Vorlage des Projekt-Kits', () => {
  it('passt zum Quelltext (sonst: npm run kit:build)', () => {
    expect(template === built.code).toBe(true)
  })

  it('trägt im Kopf Fassung, Prüfsumme und die Lizenz jedes gebündelten Pakets', async () => {
    const head = readKitHead(template)
    expect(head).toMatchObject({ version: KIT_VERSION, checksum: sha256(head?.content ?? '') })
    const comment = template.slice(0, template.search(/^(?!\/\/|\/\*)/m))
    const packages = new Set(
      built.modules.flatMap((id) => /.*\/node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(id)?.[1] ?? [])
    )
    expect([...packages]).toContain('valibot')
    for (const name of packages) {
      expect(comment).toContain(`// Lizenz: ${name} `)
      const license = await readFile(
        resolve('node_modules', name, name === 'valibot' ? 'LICENSE.md' : 'LICENSE'),
        'utf8'
      )
      for (const line of license.split(/\r?\n/)) expect(comment).toContain(line.trim())
    }
    expect(comment).toContain('// Lizenz: Minimap\n')
  })

  it('ist lesbar und importiert nur Module von Node', () => {
    const imports = [...template.matchAll(/^import .* from "(.+)";$/gm)].map(([, name]) => name)
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter((name) => !name?.startsWith('node:'))).toEqual([])
    expect(template).not.toMatch(/\brequire\(/)
    expect(template.split('\n').length).toBeGreaterThan(1000)
  })

  it('enthält keinen Pfad des Baurechners und kein Modul des Katalogs der Texte', () => {
    expect(built.modules.filter((id) => id.includes('/src/shared/i18n/'))).toEqual([])
    const slashed = template.replaceAll('\\', '/')
    for (const path of [process.cwd(), homedir(), tmpdir()])
      expect(slashed.includes(`${path.replaceAll('\\', '/')}/`), path).toBe(false)
    expect(template).not.toMatch(/node_modules|\/home\/|\/Users\/|[A-Z]:\\+Users|\.\.\/\.\.\/|#region/)
  })

  it('liegt in jedem Paket der App', async () => {
    const builder = parse(await readFile(resolve('electron-builder.yml'), 'utf8'))
    for (const options of [builder, builder.mac, builder.win, builder.linux])
      expect(options.fileOptions.files).toContain(KIT_TEMPLATE)
  })
})

describe('Befehle des Projekt-Kits', () => {
  it('stand zählt Bereiche und Tickets je Spalte', async () => {
    const root = await project('stand')
    expect(await ask(root, 'stand')).toMatchObject({
      code: 0,
      json: {
        kit: KIT_VERSION,
        project: 'stand',
        areas: { total: 3, sunset: 1 },
        tickets: { open: 4, blocked: 2, closed: 1, archived: 1 },
        columns: [
          { id: 'offen', title: 'Offen', tickets: 3 },
          { id: 'bau', title: 'Im Bau', tickets: 1 },
          { id: 'fertig', title: 'Fertig', tickets: 1 }
        ],
        problems: []
      }
    })
    expect((await start(root, 'stand')).out).toContain('- Tickets: 4 offen (2 blockiert), 1 geschlossen, 1 archiviert')
  })

  it('board zeigt die Spalten des Projekts mit ihren Karten, auch je Bereich und Spalte', async () => {
    const root = await project('board')
    const { out, code } = await start(root, 'board')
    expect(code).toBe(0)
    expect(out).toContain('## Im Bau (1)\n\n- bestellung/02 Kasse · claimed\n')
    expect(out).not.toContain('per Fax')
    const { json } = await ask(root, 'board', 'lager', '--spalte', 'offen')
    expect(json).toMatchObject({ source: 'project', area: 'lager' })
    expect(json.columns.map(({ tickets }: { tickets: { id: string }[] }) => tickets.map(({ id }) => id))).toEqual([
      ['lager/01', 'lager/02']
    ])
  })

  it('tickets listet alle und filtert nach Bereich, Status und Blockade', async () => {
    const root = await project('tickets')
    const ids = async (...args: string[]) =>
      (await ask(root, 'tickets', ...args)).json.tickets.map(({ id }: { id: string }) => id)
    expect(await ids()).toEqual([
      'bestellung/01',
      'bestellung/02',
      'bestellung/03',
      'bestellung/04',
      'lager/01',
      'lager/02'
    ])
    expect(await ids('--status', 'ready-for-agent')).toEqual(['bestellung/03', 'lager/02'])
    expect(await ids('lager', '--blockiert')).toEqual(['lager/02'])
    expect((await start(root, 'tickets')).out).toContain('- bestellung/04 Bestellung per Fax · archived · Archiv')
  })

  it('ticket zeigt Kriterien mit Haken und Beleg, Blocker und Verweise', async () => {
    const root = await project('ticket')
    const { out } = await start(root, 'ticket', 'bestellung/2')
    expect(out).toContain('## Kriterien (1 von 2 erfüllt)')
    expect(out).toContain('- [x] Der Betrag stimmt.\n  - Beleg: test · Kassentest grün · 0123abc\n- [ ] Die Quittung')
    expect(out).toContain('- Verweise: docs/kasse.md')
    expect((await ask(root, 'ticket', 'bestellung/03')).json.tickets).toMatchObject([
      { id: 'bestellung/03', column: 'offen', blockers: [{ id: 'bestellung/02' }, { id: 'lager/01' }] }
    ])
  })

  it('blocker nennt offene und fehlende Abhängigkeiten, keine erledigten', async () => {
    const { json } = await ask(await project('blocker'), 'blocker')
    expect(json.tickets).toMatchObject([
      {
        id: 'bestellung/03',
        blockers: [
          { id: 'bestellung/02', missing: false, status: 'claimed' },
          { id: 'lager/01', missing: false, status: 'needs-info' }
        ]
      },
      { id: 'lager/02', blockers: [{ id: 'lager/09', missing: true }] }
    ])
  })

  it('version nennt Fassung und Prüfsumme und erkennt eine geänderte Datei', async () => {
    const root = await project('version')
    const checksum = readKitHead(template)?.checksum
    expect(await ask(root, 'version')).toMatchObject({
      code: 0,
      json: { version: KIT_VERSION, checksum, state: 'unchanged' }
    })
    await writeFile(join(root, KIT_FILE), template.replaceAll('\n', '\r\n'))
    expect((await ask(root, 'version')).json.state).toBe('unchanged')
    await writeFile(join(root, KIT_FILE), `${template}// von Hand\n`)
    expect((await ask(root, 'version')).json.state).toBe('changed')
  })

  it('hilfe nennt jeden Befehl', async () => {
    const { out, code } = await start(await project('hilfe'), 'hilfe')
    expect(code).toBe(0)
    for (const name of ['stand', 'board', 'tickets', 'ticket', 'blocker', 'version', 'hilfe'])
      expect(out).toContain(`\n  ${name}`)
  })

  const ownNeeds: Record<string, string[]> = {
    stand: ['github'],
    blocker: ['github'],
    prs: ['github', 'pull-request-notes'],
    pr: ['github', 'pull-request-notes'],
    workflows: ['workflow-runs'],
    agenten: ['agent-rights']
  }
  it('nennt mit --json in jeder Antwort, wofür Minimap nötig ist, im Text nur in hilfe und stand', async () => {
    const root = await project('minimap')
    for (const { name } of commands) {
      const args = [name, ...(NEEDED_ARGS[name] ?? [])]
      const { json } = await ask(root, ...args)
      // Hinter dem, was immer fehlt, steht, was nur diesem Befehl fehlt.
      expect(json.needsMinimap.splice(4).map(({ what }: { what: string }) => what)).toEqual(ownNeeds[name] ?? [])
      expect(json.needsMinimap.map(({ what }: { what: string }) => what)).toEqual([
        'sessions',
        'terminals',
        'autopilot',
        'harness'
      ])
      const { out } = await start(root, ...args)
      const block = /Minimap nötig für:\n- Sessions: .+\n- Terminals: .+\n- Autopilot: /
      if (name === 'hilfe' || name === 'stand') expect(out, name).toMatch(block)
      else expect(out, name).not.toContain('Minimap nötig')
    }
    const asked = await start(root, 'sessions')
    expect(asked).toMatchObject({ code: 2, out: '' })
    expect(asked.err).toContain('Sessions: Minimap nötig')
    expect((await start(root, 'harness')).err).toContain('Harness: Minimap nötig')
  }, 30_000)

  it('lässt das Projekt nach jedem Befehl unverändert', async () => {
    const root = await project('unberuehrt')
    const before = await snapshot(root)
    for (const { name } of commands)
      for (const json of [[], ['--json']]) {
        const { code } = await start(root, name, ...(NEEDED_ARGS[name] ?? []), ...json)
        expect(code, name).toBe(0)
        expect(await snapshot(root), name).toEqual(before)
      }
  }, 30_000)

  it('endet bei falschem Aufruf mit 2, auch als JSON', async () => {
    const files = projectFiles(FIXTURE)
    const wrong = [
      [],
      ['x'],
      ['board', 'x'],
      ['board', '--spalte', 'x'],
      ['tickets', '--x'],
      ['ticket'],
      ['ticket', '02'],
      ['ticket', 'lager/99'],
      ['stand', 'zuviel']
    ]
    for (const args of wrong) {
      expect(runKit(args, files, template), args.join(' ')).toMatchObject({ exitCode: 2, out: '' })
      expect(JSON.parse(runKit([...args, '--json'], files, template).out).error).not.toBe('')
    }
    expect((await start(await project('falsch'), 'x')).code).toBe(2)
  })
})

describe('Das Projekt-Kit in einem schwierigen Projekt', () => {
  it('nennt unlesbare Dateien mit Grund, zeigt den Rest und endet mit 1', async () => {
    const root = await project('kaputt')
    const issues = join(root, 'arbeit/lager/issues')
    await writeFile(join(issues, '03-latin1.md'), Buffer.from([0x23, 0x20, 0xe4]))
    await writeFile(join(issues, '04-riesig.md'), 'x'.repeat(1_000_001))
    const { code, json } = await ask(root, 'tickets', 'lager')
    expect(code).toBe(1)
    expect(json.problems).toEqual([
      { file: 'arbeit/lager/issues/03-latin1.md', reason: 'not-text' },
      { file: 'arbeit/lager/issues/04-riesig.md', reason: 'too-large' }
    ])
    expect(json.tickets).toHaveLength(2)
    expect((await start(root, 'ticket', 'lager/03')).out).toContain('ist kein Text in UTF-8')
  })

  it('liest nichts, was über einen Verweis außerhalb des Projekts liegt', async () => {
    const root = await project('verweis')
    const outside = join(folder, 'draussen')
    await mkdir(join(outside, 'issues'), { recursive: true })
    await writeFile(join(outside, 'issues/01-geheim.md'), '# Geheim\n')
    // `junction` braucht unter Windows keine Rechte; anderswo zählt die Angabe nicht.
    await symlink(outside, join(root, 'arbeit/fremd'), 'junction')
    await symlink(join(root, 'arbeit/lager'), join(root, 'arbeit/zweitlager'), 'junction')
    const { code, json } = await ask(root, 'tickets')
    expect(code).toBe(1)
    expect(json.problems).toEqual([{ file: 'arbeit/fremd', reason: 'outside' }])
    expect(JSON.stringify(json)).not.toContain('Geheim')
    expect(json.tickets.map(({ id }: { id: string }) => id)).toContain('zweitlager/01')
  })

  it('zeigt ohne workflow.json die Vorgabe der App und sagt, dass eigene Spalten Minimap brauchen', async () => {
    const root = await project('vorgabe')
    await rm(join(root, '.minimap/workflow.json'))
    await cp(join(root, 'arbeit'), join(root, '.scratch'), { recursive: true })
    const { code, json } = await ask(root, 'board')
    expect(code).toBe(0)
    expect(json.source).toBe('default')
    expect(json.columns.map(({ title }: { title: string }) => title)).toEqual(Object.values(DEFAULT_COLUMNS))
    expect(json.needsMinimap).toContainEqual(expect.objectContaining({ what: 'board-config' }))
    expect(DEFAULT_COLUMNS).toEqual(messagesFor('de').workflow.defaultColumns)
  })

  it('meldet eine kaputte workflow.json und einen fehlenden Basisordner', async () => {
    const root = await project('ohne-basis')
    await writeFile(join(root, '.minimap/workflow.json'), '{')
    const { code, json } = await ask(root, 'stand')
    expect(code).toBe(1)
    expect(json.problems).toEqual([
      { file: '.minimap/workflow.json', reason: 'invalid' },
      { file: '.scratch', reason: 'missing' }
    ])
  })

  it('nennt eine kaputte workflow.json, statt Bereich, Spalte oder Ticket als falschen Aufruf abzuweisen', async () => {
    const root = await project('kaputte-spalten')
    await writeFile(join(root, '.minimap/workflow.json'), '{')
    const calls = [
      ['board', 'bestellung'],
      ['tickets', 'bestellung'],
      ['blocker', 'bestellung'],
      ['ticket', 'bestellung/02']
    ]
    const missingBase = { file: '.scratch', reason: 'missing' }
    for (const args of calls) {
      const { code, json } = await ask(root, ...args)
      expect(code, args.join(' ')).toBe(1)
      expect(json.problems).toEqual([{ file: '.minimap/workflow.json', reason: 'invalid' }, missingBase])
      expect(json.error).toContain('ist offen')
      const text = await start(root, ...args)
      expect(text).toMatchObject({ code: 1, err: '' })
      expect(text.out).toContain('- .minimap/workflow.json ist nicht gültig')
      expect(text.out).not.toContain('gibt es nicht')
    }
    await cp(join(root, 'arbeit'), join(root, '.scratch'), { recursive: true })
    const column = await ask(root, 'board', '--spalte', 'bau')
    expect(column).toMatchObject({ code: 1, json: { problems: [{ file: '.minimap/workflow.json' }] } })
    expect(await ask(root, 'board', '--spalte', 'build')).toMatchObject({ code: 1, json: { source: 'default' } })
  })

  it('nennt einen Bereich, der aus dem Projekt führt, statt ihn als unbekannt abzuweisen', async () => {
    const root = await project('bereich-draussen')
    const outside = join(folder, 'draussen-bereich')
    await mkdir(join(outside, 'issues'), { recursive: true })
    await symlink(outside, join(root, 'arbeit/fremd'), 'junction')
    await mkdir(join(root, 'arbeit/halb'))
    await symlink(join(outside, 'issues'), join(root, 'arbeit/halb/issues'), 'junction')
    const fremd = { file: 'arbeit/fremd', reason: 'outside' }
    const halb = { file: 'arbeit/halb/issues', reason: 'outside' }
    for (const args of [
      ['tickets', 'fremd'],
      ['board', 'halb'],
      ['ticket', 'fremd/01'],
      ['ticket', 'halb/01']
    ])
      expect(await ask(root, ...args), args.join(' ')).toMatchObject({ code: 1, json: { problems: [fremd, halb] } })
    // Was mit dem Unlesbaren nichts zu tun hat, bleibt ein falscher Aufruf.
    for (const args of [
      ['tickets', 'x'],
      ['ticket', 'lager/99'],
      ['board', '--spalte', 'x']
    ])
      expect((await ask(root, ...args)).code, args.join(' ')).toBe(2)
  })

  it('unterscheidet einen unlesbaren Blocker von einem fehlenden', async () => {
    const root = await project('blocker-unlesbar')
    const issues = join(root, 'arbeit/lager/issues')
    await writeFile(join(issues, '05-latin.md'), Buffer.from([0xff, 0xfe]))
    await writeFile(join(issues, '04-wartet.md'), '# 04: Wartet\n\n**Blocked by:** 05, 06, fremd/01\n')
    await symlink(folder, join(root, 'arbeit/fremd'), 'junction')
    const { json } = await ask(root, 'ticket', 'lager/04')
    expect(json.tickets[0].blockers).toEqual([
      { id: 'lager/05', missing: false, unreadable: true },
      { id: 'lager/06', missing: true, unreadable: false },
      { id: 'fremd/01', missing: false, unreadable: true }
    ])
    const { out } = await start(root, 'blocker', 'lager')
    expect(out).toContain('wartet auf lager/05 (nicht lesbar), lager/06 (fehlt), fremd/01 (nicht lesbar)')
  })

  it('gibt keine Steuerzeichen aus dem Projekt ans Terminal weiter', async () => {
    const root = await project('steuerzeichen')
    await writeFile(join(root, 'arbeit/lager/issues/01-bestand.md'), '# 01: Rot\u001b[31m\u009b2J\n')
    const { out } = await start(root, 'tickets', 'lager')
    expect(out).toContain('- lager/01 Rot[31m2J · ohne Status')
    const title = 'Rot\u001b[31m\u009b2J\u007f \u202etsok\u2066'
    await writeFile(join(root, 'arbeit/lager/issues/01-bestand.md'), `# 01: ${title}\n`)
    const shown = await start(root, 'tickets', 'lager')
    expect(shown.out).toContain('- lager/01 Rot[31m2J tsok · ohne Status')
    const raw = await start(root, 'tickets', 'lager', '--json')
    for (const output of [shown.out, raw.out]) expect(output).not.toMatch(/[^\P{Cc}\n]|\p{Bidi_Control}/u)
    expect(raw.out).toContain('\\u202etsok')
    expect(JSON.parse(raw.out).tickets[0].title).toBe(title)
  })
})

it('das Kit liest dieselben Bereiche und Tickets wie das Board der App', async () => {
  const board = await createWorkflowReader()(environmentFiles, absolutePath(FIXTURE), 'arbeit')
  const answer = (name: string) => JSON.parse(runKit([name, '--json'], projectFiles(FIXTURE), template).out)
  expect(answer('stand').areas.total).toBe(board.features.length)
  expect(answer('tickets').tickets.map(({ path }: { path: string }) => path)).toEqual(
    board.tickets.map(({ path }) => path)
  )
})
