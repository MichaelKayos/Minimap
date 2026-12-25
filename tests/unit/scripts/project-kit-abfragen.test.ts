// Pull Requests, Workflows, Agenten, Spur und Umgebung im Projekt-Kit (geteilte-domaene/17): Text, `--json` und Unlesbares.
import { mkdir, mkdtemp, readdir, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { pullRequests } from '@src/shared/i18n/de/pull-requests'
import { wertstrom } from '../../../scripts/dev/wertstrom-command.ts'
import { KIT_TEMPLATE } from '../../../scripts/project-kit/bundle.mjs'
import { projectFiles } from '../../../scripts/project-kit/files.ts'
import { STAGE_TITLES } from '../../../scripts/project-kit/pull-requests.ts'
import { runKit } from '../../../scripts/project-kit/run.ts'
import { ask, FIXTURE, projectIn, start } from './project-kit.testutil.ts'

const PLAN = 'arbeit/bestellung/specs/bestellen.md'
const RECORDS = '.minimap/pull-requests'
/** Gültiges YAML, dessen Umwandeln je Ebene ein Vielfaches kostet. Die Tests prüfen die Ablehnung, nicht die Zeit. */
const NESTED_KEYS = `${'{'.repeat(400)}${'}'.repeat(400)}`
let folder: string

const project = (name: string): Promise<string> => projectIn(folder, name)

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-project-kit-'))
})
afterAll(() => rm(folder, { recursive: true, force: true }))

const text = (...args: string[]) => runKit(args, projectFiles(FIXTURE), '')
const json = (root: string, ...args: string[]) => {
  const { out, exitCode } = runKit([...args, '--json'], projectFiles(root), '')
  return { code: exitCode, json: JSON.parse(out) }
}
const ids = (list: { id: string }[]) => list.map(({ id }) => id)

describe('Pull Requests im Projekt-Kit', () => {
  it('prs zeigt den Stand des letzten Abgleichs mit Datum und sagt, dass der lebende Stand fehlt', async () => {
    const { code, out } = await start(await project('prs'), 'prs')
    expect(code).toBe(0)
    expect(out).toContain(
      'Letzter Abgleich mit GitHub vom 2026-12-22 09:30 UTC. Der lebende Stand von GitHub fehlt.\n\n' +
        '- Versand am selben Tag · Idee · offen · nur im Projekt, nicht bei GitHub · pr-versand-9a8b7c6\n' +
        '- #12 Kasse am Tisch · Entwicklung · offen, Entwurf · zugewiesen an ada · claimed · wartet auf arbeit/lager/issues/01-bestand.md, #7 · Abgleich 2026-12-22 09:30 UTC · pr-kasse-1a2b3c4\n' +
        '- #7 Lager zählen · Review · gemergt · wartet auf Inventur · Abgleich 2026-12-19 10:05 UTC · pr-lager-5d6e7f8\n'
    )
  })

  it('prs filtert nach Stufe und offenen und nennt das Datum je Pull Request', () => {
    const all = json(FIXTURE, 'prs')
    expect(all).toMatchObject({ code: 0, json: { syncedAt: '2026-12-22T09:30:00.000Z', live: false, problems: [] } })
    expect(all.json.pullRequests[2]).toMatchObject({ number: 7, state: 'merged', syncedAt: '2026-12-19T10:05:00.000Z' })
    expect(ids(json(FIXTURE, 'prs', '--offen').json.pullRequests)).toEqual(['pr-versand-9a8b7c6', 'pr-kasse-1a2b3c4'])
    expect(ids(json(FIXTURE, 'prs', '--stufe', 'in-review').json.pullRequests)).toEqual(['pr-lager-5d6e7f8'])
    expect(text('prs', '--stufe', 'x')).toMatchObject({
      exitCode: 2,
      err: expect.stringContaining('Stufen: ideation,')
    })
  })

  it('pr nennt Blocker mit Grund und die Tickets mit ihrem Status, nach Kennung und Nummer', () => {
    const { out } = text('pr', '#12')
    expect(out).toContain('- Stand: Abgleich 2026-12-22 09:30 UTC; der lebende Stand von GitHub fehlt\n')
    expect(out).toContain(
      '- arbeit/lager/issues/01-bestand.md · Ticket · Bestand muss stimmen · seit 2026-12-21 08:00 UTC\n- #7 · Pull Request\n'
    )
    expect(out).toContain(
      '- arbeit/bestellung/issues/02-kasse.md · Kasse · claimed\n- arbeit/bestellung/issues/09-trinkgeld.md · nicht auf dem Board\n'
    )
    const { json: byId } = json(FIXTURE, 'pr', 'pr-kasse-1a2b3c4')
    expect(byId.pullRequests).toMatchObject([
      {
        number: 12,
        claim: { status: 'claimed', since: '2026-12-20T08:00:00.000Z' },
        blockers: [
          { kind: 'ticket', reason: 'Bestand muss stimmen' },
          { ref: '#7', kind: 'pr' }
        ],
        tickets: [{ title: 'Kasse', status: 'claimed', unreadable: false }, { unreadable: false }]
      }
    ])
  })

  it('stand zählt die offenen Pull Requests je Stufe', () => {
    const { json: data } = json(FIXTURE, 'stand')
    expect(data.pullRequests.open).toBe(2)
    expect(data.pullRequests.stages.map((one: { pullRequests: number }) => one.pullRequests)).toEqual([1, 0, 0, 1, 0])
    expect(text('stand').out).toContain('## Offene Pull Requests je Stufe (2)\n\n- Idee: 1\n- Design: 0\n')
  })

  it('stand nennt die Spanne der Abgleiche seiner offenen Akten, nicht nur den jüngsten', async () => {
    expect(text('stand').out).toContain('\n\nOffene Akten mit GitHub abgeglichen am 2026-12-22 09:30 UTC. Der lebende')
    const root = await project('spanne')
    const record = await readFile(join(root, RECORDS, 'pr-kasse-1a2b3c4.md'), 'utf8')
    const older = record.replace('id: "pr-kasse-1a2b3c4"', 'id: "pr-alt"').replace('number: 12', 'number: 13')
    await writeFile(
      join(root, RECORDS, 'pr-alt.md'),
      older.replace(/synced_at: .+/, 'synced_at: "2026-12-20T07:15:00Z"')
    )
    expect(runKit(['stand'], projectFiles(root), '').out).toContain(
      'Offene Akten mit GitHub abgeglichen zwischen 2026-12-20 07:15 UTC und 2026-12-22 09:30 UTC. Der lebende Stand von GitHub fehlt.'
    )
    // In derselben Minute ist es für den Leser ein Zeitpunkt, keine Spanne.
    await writeFile(
      join(root, RECORDS, 'pr-alt.md'),
      older.replace(/synced_at: .+/, 'synced_at: "2026-12-22T09:30:41Z"')
    )
    expect(runKit(['stand'], projectFiles(root), '').out).toContain('abgeglichen am 2026-12-22 09:30 UTC. Der lebende')
    await writeFile(
      join(root, RECORDS, 'pr-alt.md'),
      older.replace(/synced_at: .+/, 'synced_at: "2026-12-20T07:15:00Z"')
    )
    // Der gemergte Pull Request vom 19.12. zählt nicht: Die Stufen zählen nur offene.
    expect(json(root, 'stand').json.pullRequests).toMatchObject({
      syncedAt: '2026-12-22T09:30:00.000Z',
      oldestSyncedAt: '2026-12-20T07:15:00.000Z'
    })
    await rm(join(root, RECORDS, 'pr-alt.md'))
    await rm(join(root, RECORDS, 'pr-kasse-1a2b3c4.md'))
    expect(json(root, 'stand').json.pullRequests).toMatchObject({ open: 1, oldestSyncedAt: null })
    expect(runKit(['stand'], projectFiles(root), '').out).toContain('Letzter Abgleich mit GitHub vom 2026-12-19')
  })

  it('blocker nennt je offenem Pull Request seine Blocker, mit einem Bereich nur Tickets', () => {
    expect(json(FIXTURE, 'blocker').json.pullRequests).toMatchObject([
      { id: 'pr-kasse-1a2b3c4', number: 12, blockers: [{ ref: 'arbeit/lager/issues/01-bestand.md' }, { ref: '#7' }] }
    ])
    expect(text('blocker').out).toContain(
      '# Blockierte Pull Requests (1)\n\n## #12 Kasse am Tisch · pr-kasse-1a2b3c4\n\n- arbeit/lager/issues/01-bestand.md · Ticket'
    )
    expect(json(FIXTURE, 'blocker', 'lager').json.pullRequests).toBeNull()
  })

  it('nennt unlesbare Akten mit Grund und weist eine Angabe nur ab, wenn keine davon gemeint sein kann', async () => {
    const root = await project('akten-kaputt')
    await writeFile(join(root, RECORDS, 'pr-kein-kopf.md'), '# Ohne Kopf\n')
    await writeFile(join(root, RECORDS, 'pr-latin.md'), Buffer.from([0xff, 0xfe]))
    await rename(join(root, RECORDS, 'pr-lager-5d6e7f8.md'), join(root, RECORDS, 'pr-umbenannt.md'))
    await symlink(join(folder, 'nirgends'), join(root, RECORDS, 'pr-verweis.md'), 'junction')
    const problems = [
      { file: `${RECORDS}/pr-kein-kopf.md`, reason: 'invalid' },
      { file: `${RECORDS}/pr-latin.md`, reason: 'not-text' },
      { file: `${RECORDS}/pr-umbenannt.md`, reason: 'id-mismatch' },
      { file: `${RECORDS}/pr-verweis.md`, reason: 'missing' }
    ]
    for (const args of [['prs'], ['stand'], ['blocker'], ['pr', '12'], ['pr', '7'], ['pr', 'pr-latin']])
      expect(json(root, ...args), args.join(' ')).toMatchObject({ code: 1, json: { problems } })
    expect(json(root, 'pr', '7').json.error).toContain('ist offen')
    expect(json(root, 'pr', 'pr-x').code).toBe(2)
  })

  // Die App liest, was sich lesen ließ; im Kit hieße das „ohne Stufe“, „nicht bei GitHub“ oder „gibt es nicht“.
  it.each([
    [
      'Konfliktmarken',
      'stage: "in-development"\n',
      '<<<<<<< HEAD\nstage: "in-development"\n=======\nstage: "in-review"\n>>>>>>> main\n'
    ],
    ['einem doppelten Schlüssel', 'stage: "in-development"\n', 'stage: "in-development"\nstage: "in-review"\n']
  ])('nennt eine Akte mit %s im Kopf als unlesbar, statt aus dem Rest zu antworten', async (what, from, to) => {
    const root = await project(`akten-${what.split(' ').at(-1)}`)
    const file = `${RECORDS}/pr-kasse-1a2b3c4.md`
    const record = await readFile(join(root, file), 'utf8')
    await writeFile(join(root, file), record.replace(from, to))
    const problems = [{ file, reason: 'invalid-frontmatter' }]
    for (const args of [['prs'], ['pr', '12'], ['pr', 'pr-kasse-1a2b3c4'], ['stand'], ['blocker']])
      expect(json(root, ...args), args.join(' ')).toMatchObject({ code: 1, json: { problems } })
    expect(ids(json(root, 'prs').json.pullRequests)).toEqual(['pr-versand-9a8b7c6', 'pr-lager-5d6e7f8'])
    expect(json(root, 'pr', '12').json.error).toContain('ist offen')
  })

  // Das Kit kennt nur GitHub; gelesen hieße die Akte „nur im Projekt, nicht bei GitHub“.
  it('nennt eine mit Azure DevOps gekoppelte Akte (Fassung 4) als unbekannte Fassung', async () => {
    const root = await project('akten-azure')
    const file = `${RECORDS}/pr-azure.md`
    const block =
      'azure_devops:\n  repository: nordlicht/App/app\n  number: 12\n  state: open\n  draft: false\n  head_sha: null\n'
    await writeFile(
      join(root, file),
      `---\nschema_version: 4\nid: pr-azure\ntitle: Azure\ngithub: null\n${block}---\n\n# Azure\n`
    )
    const problems = [{ file, reason: 'unsupported-version' }]
    for (const args of [['prs'], ['pr', 'pr-azure'], ['stand'], ['blocker']])
      expect(json(root, ...args), args.join(' ')).toMatchObject({ code: 1, json: { problems } })
    expect(ids(json(root, 'prs').json.pullRequests)).not.toContain('pr-azure')
  })

  // Rund 1 KB hielt `stand` und `blocker` sekundenlang auf und galt danach als gelesen.
  it('stand und blocker lehnen eine Akte mit verschachtelten Schlüsseln ab, statt daran zu hängen', async () => {
    const root = await project('akten-tief')
    const file = `${RECORDS}/pr-tief.md`
    const head = 'schema_version: 3\nid: pr-tief\ntitle: Tief\n'
    await writeFile(join(root, file), `---\n${head}x: ${NESTED_KEYS}\n---\n\n# Tief\n`)
    for (const command of ['stand', 'blocker'])
      expect(json(root, command), command).toMatchObject({ code: 1, json: { problems: [{ file, reason: 'invalid' }] } })
  })

  it('kommt ohne Akten aus und schreibt jede Angabe in eine Zeile', async () => {
    const root = await project('akten-fremd')
    const path = join(root, RECORDS, 'pr-versand-9a8b7c6.md')
    const record = await readFile(path, 'utf8')
    await writeFile(path, record.replace('"Versand am selben Tag"', '"Rot\\e[31m\\n## Nicht lesbar"'))
    expect((await start(root, 'prs')).out).toContain('\n- Rot[31m ## Nicht lesbar · Idee')
    // Windows erlaubt keinen Umbruch im Dateinamen.
    if (process.platform !== 'win32') {
      await writeFile(join(root, RECORDS, 'a\n\n## Falsch.md'), '')
      const { out } = runKit(['prs'], projectFiles(root), '')
      expect(out).toContain('## Nicht lesbar\n\n- .minimap/pull-requests/a ## Falsch.md ist nicht gültig')
      expect(out).not.toMatch(/^## Falsch/m)
    }
    await rm(join(root, RECORDS), { recursive: true })
    expect(json(root, 'prs')).toMatchObject({ code: 0, json: { syncedAt: null, pullRequests: [] } })
    expect(runKit(['stand'], projectFiles(root), '').out).toContain('Keine Akten unter .minimap/pull-requests.')
    expect(json(root, 'pr', '12').code).toBe(2)
  })
})

describe('Workflows und Agenten im Projekt-Kit', () => {
  it('workflows nennt Fassung und Zustand als Wort', async () => {
    const root = await project('workflows')
    const { json: data } = await ask(root, 'workflows')
    expect(data.workflows).toMatchObject([
      { id: 'kasse-abschluss', version: '1.0.0', state: 'published' },
      { id: 'inventur', version: null, state: 'archived' },
      { id: 'kasse-abschluss', version: null, state: 'draft' }
    ])
    const { out } = await start(root, 'workflows')
    expect(out).toContain('- Kassenabschluss · Fassung 1.0.0 · veröffentlicht · kasse-abschluss · ')
    expect(out).toContain('- Inventur · archiviert · inventur · .minimap/workflows/inventur.bpmn\n')
  })

  it('workflows liest eine veröffentlichte Fassung auch mit den Zeilenenden eines Windows-Klons', async () => {
    const root = await project('workflows-windows')
    const at = join(root, '.minimap/workflows')
    for (const name of await readdir(at))
      await writeFile(join(at, name), (await readFile(join(at, name), 'utf8')).replaceAll('\n', '\r\n'))
    expect(json(root, 'workflows')).toEqual(json(FIXTURE, 'workflows'))
  })

  it('workflows nennt unlesbare Dateien und geänderte Fassungen mit Grund', async () => {
    const root = await project('workflows-kaputt')
    const at = join(root, '.minimap/workflows')
    const xml = await readFile(join(at, 'inventur.bpmn'), 'utf8')
    await writeFile(join(at, 'a.bpmn'), '<')
    await writeFile(join(at, 'b.bpmn'), xml.replace('userTask', 'fremd').replace('</process>', '<fremd/></process>'))
    await writeFile(join(at, 'c.published.bpmn'), xml)
    const { code, json: data } = json(root, 'workflows')
    expect(code).toBe(1)
    expect(data.workflows).toHaveLength(3)
    expect(data.problems).toEqual([
      { file: '.minimap/workflows/a.bpmn', reason: 'xml' },
      { file: '.minimap/workflows/b.bpmn', reason: 'unsupported' },
      { file: '.minimap/workflows/c.published.bpmn', reason: 'integrity' }
    ])
  })

  it('agenten nennt Anbieter, Modell und Aktivierung und ungültige Profile mit Grund', async () => {
    const root = await project('agenten')
    expect((await start(root, 'agenten')).out).toContain(
      '- Kassen-Helfer · kassen-helfer · codex · Modell gpt-5 · Aktivierung manuell\n'
    )
    const at = join(root, '.minimap/agents')
    const profile = await readFile(join(at, 'kassen-helfer.md'), 'utf8')
    await writeFile(join(at, 'anders.md'), profile)
    await writeFile(join(at, 'neuer.md'), profile.replace('schema_version: 2', 'schema_version: 9'))
    await writeFile(join(at, 'ohne-kopf.md'), 'Hallo\n')
    await writeFile(join(at, 'ohne-namen.md'), profile.replace('name: Kassen-Helfer\n', ''))
    const { code, json: data } = json(root, 'agenten')
    expect(code).toBe(1)
    expect(data.agents).toMatchObject([{ id: 'kassen-helfer', provider: 'codex', activation: 'manual' }])
    expect(data.problems).toEqual([
      { file: '.minimap/agents/anders.md', reason: 'id-mismatch' },
      { file: '.minimap/agents/neuer.md', reason: 'unsupported-version' },
      { file: '.minimap/agents/ohne-kopf.md', reason: 'invalid-frontmatter' },
      { file: '.minimap/agents/ohne-namen.md', reason: 'invalid-fields' }
    ])
  })

  it('ein Ordner, der aus dem Projekt führt, ist ein Problem und kein leerer Ordner', async () => {
    const root = await project('ordner-draussen')
    const outside = join(folder, 'draussen-ordner')
    await mkdir(outside)
    for (const [name, command] of [
      ['pull-requests', 'prs'],
      ['workflows', 'workflows'],
      ['agents', 'agenten']
    ] as const) {
      await rm(join(root, '.minimap', name), { recursive: true })
      await symlink(outside, join(root, '.minimap', name), 'junction')
      expect(json(root, command)).toMatchObject({
        code: 1,
        json: { problems: [{ file: `.minimap/${name}`, reason: 'outside' }] }
      })
    }
  })
})

describe('Spur im Projekt-Kit', () => {
  it('nennt Tickets, belegte Kriterien, Gates und Lücken', async () => {
    const root = await project('spur')
    const { code, out } = await start(root, 'spur', PLAN)
    expect(code).toBe(0)
    expect(out).toContain('| A1 | muss | arbeit/bestellung/02-kasse | 1 von 2 |')
    expect(out).toContain('- A3: hat kein Ticket')
    const strict = await ask(root, 'spur', PLAN, '--streng')
    expect(strict).toMatchObject({ code: 1, json: { problems: [], gaps: [{ kind: 'ticket', where: 'A3' }] } })
  })

  // Über 2000 Tickets, viermal gelesen: Frist weiter als die Vorgabe von 5 s.
  it('gibt für den Plan dieses Repositorys dasselbe aus wie npm run wertstrom:spur', { timeout: 60_000 }, () => {
    const plan = '.scratch/architecture/specs/zielarchitektur.md'
    const kit = runKit(['spur', plan], projectFiles(process.cwd()), '')
    const spur = wertstrom([plan], process.cwd())
    expect(spur.out).toContain('| A13 | muss |')
    expect(kit.out.split('\n\nMinimap nötig für:\n')[0]).toBe(spur.out.trimEnd())
    expect(kit.exitCode).toBe(spur.exitCode)
    expect(json(process.cwd(), 'spur', plan).json).toMatchObject(
      JSON.parse(wertstrom([plan, '--json'], process.cwd()).out)
    )
  })

  it('unterscheidet einen unlesbaren Plan von einem falschen Aufruf', async () => {
    const root = await project('spur-kaputt')
    const outside = join(folder, 'draussen-plan')
    await mkdir(outside)
    await writeFile(join(outside, 'geheim.md'), '# Geheim\n')
    await symlink(outside, join(root, 'arbeit/plaene'), 'junction')
    await writeFile(join(root, 'arbeit/latin.md'), Buffer.from([0xff, 0xfe]))
    await symlink(join(folder, 'nirgends'), join(root, 'arbeit/leer.md'), 'junction')
    for (const [file, reason] of [
      ['arbeit/plaene/geheim.md', 'outside'],
      ['arbeit/latin.md', 'not-text'],
      ['arbeit/leer.md', 'missing']
    ] as const) {
      const answer = json(root, 'spur', file)
      expect(answer, file).toMatchObject({ code: 1, json: { problems: [{ file, reason }] } })
      expect(JSON.stringify(answer.json)).not.toContain('Geheim')
    }
    for (const wrong of ['fehlt.md', 'arbeit', '../x.md', '/etc/hosts'])
      expect(json(root, 'spur', wrong).code, wrong).toBe(2)
  })
})

describe('Umgebung im Projekt-Kit', () => {
  it('nennt die Felder von ENVIRONMENT.md', async () => {
    const root = await project('umgebung')
    const { json: data } = await ask(root, 'umgebung')
    expect(data).toMatchObject({
      state: 'valid',
      fields: { name: 'Ladenkasse', docs: { product: 'docs/produkt.md' }, backlog: 'arbeit', setup: ['npm install'] },
      invalid: []
    })
    expect((await start(root, 'umgebung')).out).toContain('# Umgebung: Ladenkasse\n\n- Backlog: arbeit\n')
  })

  it('nennt jedes Feld ohne gültigen Wert mit seinem leeren Wert, wie in docs/breaking-changes.md', async () => {
    const root = await project('umgebung-leer')
    const empty = { name: null, docs: {}, backlog: null, whiteboards: null, setup: [] }
    await writeFile(join(root, 'ENVIRONMENT.md'), '---\nversion: 1\n---\n')
    expect(json(root, 'umgebung').json).toMatchObject({ state: 'valid', invalid: [] })
    expect(json(root, 'umgebung').json.fields).toEqual(empty)
    await writeFile(
      join(root, 'ENVIRONMENT.md'),
      '---\nname: 5\ndocs:\n  product: a.md\n  design: ../x\nsetup: x\n---\n'
    )
    expect(json(root, 'umgebung').json.invalid).toEqual(['name', 'docs', 'setup'])
    expect(json(root, 'umgebung').json.fields).toEqual({ ...empty, docs: { product: 'a.md' } })
    await rm(join(root, 'ENVIRONMENT.md'))
    expect(json(root, 'umgebung').json.fields).toEqual(empty)
  })

  it('kommt ohne die Datei aus und nennt eine ungültige mit Grund', async () => {
    const root = await project('umgebung-kaputt')
    const file = 'ENVIRONMENT.md'
    const cases = [
      ['# Ohne Kopf\n', 'invalid-frontmatter', 'invalid'],
      ['---\nversion: 9\n---\n', 'version', 'invalid'],
      ['---\nname: Laden\nbacklog: ../weg\n---\n', 'invalid-fields', 'valid']
    ] as const
    for (const [source, reason, state] of cases) {
      await writeFile(join(root, file), source)
      expect(json(root, 'umgebung'), reason).toMatchObject({ code: 1, json: { state, problems: [{ file, reason }] } })
    }
    expect(json(root, 'umgebung').json).toMatchObject({
      fields: { name: 'Laden', backlog: null },
      invalid: ['backlog']
    })
    // Hielt `umgebung` sekundenlang auf und galt danach als gültig.
    await writeFile(join(root, file), `---\nname: Laden\nx: ${NESTED_KEYS}\n---\n`)
    expect(json(root, 'umgebung')).toMatchObject({
      code: 1,
      json: { state: 'invalid', problems: [{ file, reason: 'invalid-frontmatter' }] }
    })
    await rm(join(root, file))
    expect(json(root, 'umgebung')).toMatchObject({ code: 0, json: { state: 'missing', problems: [] } })
    await symlink(join(folder, 'nirgends'), join(root, file), 'junction')
    expect(json(root, 'umgebung')).toMatchObject({ code: 1, json: { problems: [{ file, reason: 'missing' }] } })
  })
})

it('Stufen heißen wie in der App', () => {
  expect(STAGE_TITLES).toEqual(pullRequests.stages)
})

it('die lesbare Datei bleibt unter 700 KB', async () => {
  const bytes = (await readFile(resolve(KIT_TEMPLATE))).byteLength
  expect(bytes).toBeLessThan(700_000)
})
