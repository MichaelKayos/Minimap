import { mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { workflow } from '../../../../src/shared/contract/workflow'
import { columnOf } from '../../../../src/shared/workflow/board'
import { defaultConfig, normalizeConfig } from '../../../../src/shared/workflow/config'
import type { Ticket } from '../../../../src/shared/workflow/model'
import { bugCriteria } from '../../../../src/shared/workflow/prompt'
import { environmentFiles } from '../../../../src/main/adapters/node-files/text-files'
import { sha256OfText } from '../../../../src/main/adapters/node-hash'
import { createAppData } from '../../../../src/main/adapters/app-data'
import type { AppData } from '../../../../src/main/ports/app-data'
import { workflowConfig, saveWorkflowConfig, workflowDefaults } from '../../../../src/main/workflow/config-store'
import { readTicketImage } from '../../../../src/main/workflow/images'
import { readRepoConfig, workflowConfigState, writeRepoConfig } from '../../../../src/main/workflow/repo-config'
import { repoConfigText } from '../../../../src/shared/workflow/repo-config'
import { createWorkflowReader, resolveRoot } from '../../../../src/main/workflow/read'
import { createSerially, type BoardState } from '../../../../src/main/workflow/board'
import { checkReference } from '../../../../src/main/workflow/entries'
import { createFeature } from '../../../../src/main/workflow/write-feature'
import { assignEpic, editFeature } from '../../../../src/main/workflow/write-spec'
import { setFeatureSunset } from '../../../../src/main/workflow/write-sunset'
import { createTicket, updateTicket } from '../../../../src/main/workflow/write-ticket'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
/** Gedächtnis und Warteschlange des Boards, wie sie der Zusammenbau baut; für alle Fälle dieser Datei dieselben. */
const readWorkflow = createWorkflowReader()
const board: BoardState = { readWorkflow, serially: createSerially() }
const config = defaultConfig(titles, 'P', 'F', 'B')

let temp: string
let environment: string

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-workflow-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))
afterEach(() => {
  vi.restoreAllMocks()
})

let counter = 0
beforeEach(async () => {
  environment = join(temp, `env-${++counter}`)
  await mkdir(join(environment, '.minimap'), { recursive: true })
})

async function put(path: string, text: string): Promise<void> {
  await mkdir(join(environment, path, '..'), { recursive: true })
  await writeFile(join(environment, path), text)
}

const ticketText = (status: string, extra = ''): string =>
  `# 01: Eins\n\n**What to build:** Etwas.\n\n**Status:** ${status}\n${extra}\n## Abnahmekriterien\n\n- [ ] a\n- [ ] b\n\n## Comments\n\nalt\n`

async function ticketAt(path: string): Promise<Ticket> {
  const snapshot = await readWorkflow(environmentFiles, environment, '.scratch')
  return snapshot.tickets.find((ticket) => ticket.path === path)!
}

describe('Einlesen', () => {
  it('findet Features mit spec.md, map.md oder issues/ und ihre nummerierten Tickets', async () => {
    await put('.scratch/a/spec.md', '---\ntitle: Alpha\ndescription: Beschreibung A.\n---\n# Egal\n\nNur Text.\n')
    await put('.scratch/a/issues/01-eins.md', ticketText('resolved'))
    await put('.scratch/a/issues/02-zwei.md', '# 02: Zwei\n\n**Blocked by:** 01\n')
    await put('.scratch/a/issues/notiz.md', '# keine Nummer')
    await put('.scratch/b/map.md', '# Karte')
    await put('.scratch/c/readme.md', '# kein Feature')
    await mkdir(join(environment, '.scratch/d/issues'), { recursive: true })
    await mkdir(join(environment, '.scratch/.versteckt/issues'), { recursive: true })
    const snapshot = await readWorkflow(environmentFiles, environment, '.scratch')
    expect(snapshot.problem).toBeUndefined()
    expect(snapshot.features.map(({ id, title, description, path }) => ({ id, title, description, path }))).toEqual([
      { id: 'a', title: 'Alpha', description: 'Beschreibung A.', path: '.scratch/a' },
      { id: 'b', title: 'B', description: '', path: '.scratch/b' },
      { id: 'd', title: 'D', description: '', path: '.scratch/d' }
    ])
    expect(snapshot.tickets.map(({ path, status, blockedBy }) => ({ path, status, blockedBy }))).toEqual([
      { path: '.scratch/a/issues/01-eins.md', status: 'resolved', blockedBy: [] },
      { path: '.scratch/a/issues/02-zwei.md', status: '', blockedBy: ['01'] }
    ])
    // Ohne Status landet die Karte in der Auffangspalte.
    expect(columnOf(snapshot.tickets[1]!, config)).toBe('inbox')
  })

  it('liest das Epic eines Features aus spec.md; ohne die Zeile oder ohne spec.md hat es keins (workflow-board/48)', async () => {
    await put('.scratch/a/spec.md', '---\ntitle: Alpha\nepic: "farm"\n---\n# Alpha\n')
    await put('.scratch/b/spec.md', '---\ntitle: Beta\n---\n# Beta\n')
    await mkdir(join(environment, '.scratch/c/issues'), { recursive: true })
    const snapshot = await readWorkflow(environmentFiles, environment, '.scratch')
    expect(snapshot.features.map(({ id, epic }) => ({ id, epic }))).toEqual([
      { id: 'a', epic: 'farm' },
      { id: 'b', epic: '' },
      { id: 'c', epic: '' }
    ])
  })

  it('meldet unlesbare Dateien mit Pfad und zeigt die übrigen', async () => {
    await put('.scratch/a/issues/01-eins.md', ticketText('ready-for-agent'))
    await writeFile(join(environment, '.scratch/a/issues/02-binaer.md'), Buffer.from([0x23, 0, 0xff]))
    const snapshot = await readWorkflow(environmentFiles, environment, '.scratch')
    expect(snapshot.tickets).toHaveLength(1)
    expect(snapshot.unreadable).toEqual(['.scratch/a/issues/02-binaer.md'])
  })

  it('weist Pfade außerhalb der Umgebung ab, auch über Verweise', async () => {
    await mkdir(join(temp, 'draussen'), { recursive: true })
    // Unter Windows braucht ein Ordner-Symlink Rechte, eine Junction nicht.
    await symlink(join(temp, 'draussen'), join(environment, 'link'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await resolveRoot(environmentFiles, environment, '../draussen')).toEqual({ problem: 'invalid' })
    expect(await resolveRoot(environmentFiles, environment, 'link')).toEqual({ problem: 'outside' })
    expect(await resolveRoot(environmentFiles, environment, 'fehlt')).toEqual({ problem: 'missing' })
    await put('datei', 'x')
    expect(await resolveRoot(environmentFiles, environment, 'datei')).toEqual({ problem: 'not-folder' })
    expect((await readWorkflow(environmentFiles, environment, 'link')).problem).toBe('outside')
    expect(await checkReference(environmentFiles, environment, 'link/x.md')).toBeUndefined()
    expect(await checkReference(environmentFiles, environment, 'docs/fehlt.md')).toBe('docs/fehlt.md')
    expect(await checkReference(environmentFiles, environment, '../x.md')).toBeUndefined()
  })

  it('liest alle Tracker-Dateien dieses Repos ohne Fehler', async () => {
    const repo = process.cwd()
    const snapshot = await readWorkflow(environmentFiles, repo, '.scratch')
    expect(snapshot.problem).toBeUndefined()
    expect(snapshot.unreadable).toEqual([])
    expect(snapshot.features.map(({ id }) => id)).toContain('workflow-board')
    const own = snapshot.tickets.filter(({ feature }) => feature === 'workflow-board')
    expect(own.find(({ number }) => number === '03')).toMatchObject({
      blockedBy: ['02'],
      title: 'Feature-Übersicht, Board und Ticket-Details anzeigen'
    })
    // Abhängigkeit über Bereiche (früher windows-terminal/10 an windows-terminal/06).
    expect(
      snapshot.tickets.find(({ path }) => path === '.scratch/terminal/issues/12-abnahme-auf-beiden-systemen.md')
        ?.blockedBy
    ).toContain('sessions/28')
    // Jede Datei mit Nummer ist eine Karte.
    let files = 0
    for (const feature of snapshot.features.filter(({ hasIssues }) => hasIssues)) {
      files += (await readdir(join(repo, feature.path, 'issues'))).filter((name) => /^\d+-.+\.md$/i.test(name)).length
    }
    expect(snapshot.tickets).toHaveLength(files)
    // Statuskommentare: Das Wort vorn zählt.
    expect(snapshot.tickets.every(({ status }) => /^[a-z-]*$/.test(status))).toBe(true)
  })
})

describe('Schreiben', () => {
  const path = '.scratch/a/issues/01-eins.md'

  it('setzt stage und lässt den übrigen Inhalt stehen', async () => {
    await put(path, `---\nunbekannt: bleibt\n---\n${ticketText('ready-for-agent')}`)
    const ticket = await ticketAt(path)
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      path,
      ticket.hash,
      { kind: 'stage', stage: 'build' },
      'de'
    )
    expect(result.kind).toBe('saved')
    const text = await readFile(join(environment, path), 'utf8')
    expect(text).toBe(`---\nunbekannt: bleibt\nstage: build\n---\n${ticketText('ready-for-agent')}`)
  })

  it('meldet einen Schreibfehler, lässt die Datei stehen und räumt die Temp-Datei weg', async () => {
    await put(path, ticketText('ready-for-agent'))
    const ticket = await ticketAt(path)
    // Das Schreiben lässt sich so scheitern lassen, ohne `chmod` (das unter Windows und als Administrator nicht sperrt).
    // Dass dabei keine Temp-Datei bleibt, prüft der Test des Adapters.
    vi.spyOn(environmentFiles, 'writeText').mockResolvedValueOnce({ reason: 'failed' })
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      path,
      ticket.hash,
      { kind: 'stage', stage: 'build' },
      'de'
    )
    // Der Grund und der Eintrag, keine Meldung des Systems (technik/109).
    expect(result).toEqual({ kind: 'failed', reason: 'failed', entry: path })
    expect(await readFile(join(environment, path), 'utf8')).toBe(ticketText('ready-for-agent'))
    expect(await readdir(join(environment, '.scratch/a/issues'))).toEqual(['01-eins.md'])
    // Nach dem Fehler geht dasselbe Speichern wieder.
    expect(
      (
        await updateTicket(
          board,
          environmentFiles,
          environment,
          config,
          path,
          ticket.hash,
          { kind: 'stage', stage: 'build' },
          'de'
        )
      ).kind
    ).toBe('saved')
  })

  it('schreibt nicht über eine parallele Änderung', async () => {
    await put(path, ticketText('ready-for-agent'))
    const ticket = await ticketAt(path)
    await put(path, ticketText('needs-info'))
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      path,
      ticket.hash,
      { kind: 'stage', stage: 'build' },
      'de'
    )
    expect(result).toMatchObject({ kind: 'changed', ticket: { status: 'needs-info' } })
    expect(await readFile(join(environment, path), 'utf8')).toBe(ticketText('needs-info'))
  })

  it('schließt erst mit allen Kriterien und ohne offene Abhängigkeit', async () => {
    await put(path, ticketText('ready-for-agent', '**Blocked by:** 02\n'))
    await put('.scratch/a/issues/02-zwei.md', ticketText('ready-for-agent'))
    let ticket = await ticketAt(path)
    expect(
      await updateTicket(board, environmentFiles, environment, config, path, ticket.hash, { kind: 'resolve' }, 'de')
    ).toEqual({ kind: 'refused', reason: 'criteria' })
    for (const index of [0, 1]) {
      const result = await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        ticket.hash,
        { kind: 'criterion', index, label: ['a', 'b'][index]!, checked: true },
        'de'
      )
      if (result.kind !== 'saved') throw new Error(result.kind)
      ticket = result.ticket
    }
    expect(
      await updateTicket(board, environmentFiles, environment, config, path, ticket.hash, { kind: 'resolve' }, 'de')
    ).toEqual({ kind: 'refused', reason: 'blocked' })
    await put('.scratch/a/issues/02-zwei.md', ticketText('resolved'))
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      path,
      ticket.hash,
      { kind: 'resolve' },
      'de'
    )
    expect(result).toMatchObject({ kind: 'saved', ticket: { status: 'resolved' } })
    expect(await readFile(join(environment, path), 'utf8')).toContain('**Status:** resolved\n')
  })

  it('verweigert die geschlossene Spalte, Pfade draußen und fremde Dateien', async () => {
    await put(path, ticketText('ready-for-agent'))
    const { hash } = await ticketAt(path)
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        hash,
        { kind: 'stage', stage: 'closed' },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'column' })
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        hash,
        { kind: 'addReference', path: '../x' },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'outside' })
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        hash,
        { kind: 'addReference', path: 'notes: 1.md' },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'unsupported' })
    await put('.scratch/a/spec.md', '# A')
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        '.scratch/a/spec.md',
        sha256OfText('# A'),
        { kind: 'stage', stage: 'build' },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'outside' })
  })

  it('speichert Referenzen ohne Doppel und verknüpft Sessions samt Spalte', async () => {
    await put(path, ticketText('ready-for-agent'))
    let { hash } = await ticketAt(path)
    for (const reference of ['docs/a.md', './docs/a.md', 'b.md']) {
      const result = await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        hash,
        { kind: 'addReference', path: reference },
        'de'
      )
      if (result.kind !== 'saved') throw new Error(result.kind)
      hash = result.ticket.hash
    }
    expect((await ticketAt(path)).references).toEqual(['docs/a.md', 'b.md'])
    const removed = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      path,
      hash,
      { kind: 'removeReference', path: 'docs/a.md' },
      'de'
    )
    if (removed.kind !== 'saved') throw new Error(removed.kind)
    expect(removed.ticket.references).toEqual(['b.md'])
    hash = removed.ticket.hash
    const linked = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      path,
      hash,
      { kind: 'linkSession', sessionId: 's-1', stage: 'build' },
      'de'
    )
    expect(linked).toMatchObject({ kind: 'saved', ticket: { sessions: ['s-1'], stage: 'build' } })
  })

  it('schreibt gleichzeitige Änderungen nacheinander und verliert keine', async () => {
    await put(path, ticketText('ready-for-agent'))
    const { hash } = await ticketAt(path)
    const [tick, link] = await Promise.all([
      updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        hash,
        { kind: 'criterion', index: 0, label: 'a', checked: true },
        'de'
      ),
      updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        hash,
        { kind: 'linkSession', sessionId: 's-1' },
        'de'
      )
    ])
    // Welche zuerst drankommt, ist offen (das Auflösen des Pfads davor ist asynchron).
    // Die zweite sieht den neuen Stand und schreibt nicht darüber.
    expect([tick.kind, link.kind].sort()).toEqual(['changed', 'saved'])
    const text = await readFile(join(environment, path), 'utf8')
    expect(text.includes('- [x] a')).toBe(tick.kind === 'saved')
    expect(text.includes('sessions:')).toBe(link.kind === 'saved')
  })

  it('findet ein verschobenes Kriterium am Namen und weist ein fehlendes ab', async () => {
    await put(path, ticketText('ready-for-agent'))
    const before = await ticketAt(path)
    await put(path, ticketText('ready-for-agent').replace('- [ ] a\n', '- [ ] neu\n- [ ] a\n'))
    const { hash } = await ticketAt(path)
    // Gemeint war „b“ an Stelle 1; dort steht jetzt „a“.
    const removed = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      path,
      hash,
      { kind: 'removeCriterion', index: 1, label: before.criteria[1]!.label },
      'de'
    )
    if (removed.kind !== 'saved') throw new Error(removed.kind)
    expect(removed.ticket.criteria.map(({ label }) => label)).toEqual(['neu', 'a'])
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        removed.ticket.hash,
        { kind: 'criterion', index: 0, label: 'weg', checked: true },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'gone' })
  })

  it('legt Tickets mit freier Nummer an, ohne etwas zu überschreiben', async () => {
    await put('.scratch/a/spec.md', '# A')
    await put('.scratch/a/issues/07-alt.md', '# 07: Alt')
    const results = await Promise.all(
      [1, 2, 3].map(() =>
        createTicket(
          board,
          environmentFiles,
          environment,
          config,
          { feature: 'a', title: 'Neu', type: 'task', description: 'D' },
          'de'
        )
      )
    )
    expect(results.map(({ kind }) => kind)).toEqual(['created', 'created', 'created'])
    expect((await readdir(join(environment, '.scratch/a/issues'))).sort()).toEqual([
      '07-alt.md',
      '08-neu.md',
      '09-neu.md',
      '10-neu.md'
    ])
    // Auch mit verschiedenen Namen gleichzeitig: jede Nummer nur einmal.
    await Promise.all(
      ['Eins', 'Zwei', 'Drei'].map((title) =>
        createTicket(
          board,
          environmentFiles,
          environment,
          config,
          { feature: 'a', title, type: 'task', description: '' },
          'de'
        )
      )
    )
    const numbers = (await readdir(join(environment, '.scratch/a/issues'))).map((name) => name.slice(0, 2))
    expect(new Set(numbers).size).toBe(numbers.length)
    const created = await ticketAt('.scratch/a/issues/08-neu.md')
    expect(created).toMatchObject({ status: 'needs-triage', title: 'Neu', description: 'D', type: 'task' })
    expect(columnOf(created, config)).toBe('inbox')
  })

  it('legt einen Bug mit seinen Abschnitten und Kriterien für die Behebung an', async () => {
    await put('.scratch/a/spec.md', '# A')
    const bug = { actual: 'Stürzt ab.', expected: 'Öffnet die Datei.', steps: '1. Datei öffnen' }
    expect(
      await createTicket(
        board,
        environmentFiles,
        environment,
        config,
        { feature: 'a', title: 'Absturz', type: 'bug', description: bug.actual, bug },
        'de'
      )
    ).toEqual({ kind: 'created', path: '.scratch/a/issues/01-absturz.md' })
    const text = await readFile(join(environment, '.scratch/a/issues/01-absturz.md'), 'utf8')
    expect(text).toContain(
      '## Was passiert\n\nStürzt ab.\n\n## Was passieren sollte\n\nÖffnet die Datei.\n\n## Schritte zum Nachstellen\n\n1. Datei öffnen\n'
    )
    const created = await ticketAt('.scratch/a/issues/01-absturz.md')
    expect(created).toMatchObject({ type: 'bug', status: 'needs-triage', description: 'Stürzt ab.' })
    expect(created.criteria.map(({ label }) => label)).toEqual(bugCriteria.de)
    // Englisch: englische Überschriften.
    await createTicket(
      board,
      environmentFiles,
      environment,
      config,
      { feature: 'a', title: 'Crash', type: 'bug', description: '', bug },
      'en'
    )
    expect(await readFile(join(environment, '.scratch/a/issues/02-crash.md'), 'utf8')).toContain(
      '## Steps to reproduce'
    )
    // Erwartet und Schritte sind optional: ohne sie keine Abschnitte und kein Kriterium zu den Schritten.
    await createTicket(
      board,
      environmentFiles,
      environment,
      config,
      {
        feature: 'a',
        title: 'Kurz',
        type: 'bug',
        description: 'Hängt.',
        bug: { actual: 'Hängt.', expected: '', steps: ' ' }
      },
      'de'
    )
    const short = await readFile(join(environment, '.scratch/a/issues/03-kurz.md'), 'utf8')
    expect(short).toContain('## Was passiert\n\nHängt.\n\n## Abnahmekriterien')
    expect(short).not.toContain('Was passieren sollte')
    expect((await ticketAt('.scratch/a/issues/03-kurz.md')).criteria.map(({ label }) => label)).toEqual(
      bugCriteria.de.slice(0, 1)
    )
  })

  it('legt mit Session zum Feature das Ticket „Erstes Konzept“ an, ohne Session nicht', async () => {
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        config,
        { slug: 'mit', title: 'Mit', description: '' },
        'de'
      )
    ).toEqual({ kind: 'created', path: '.scratch/mit', ticket: '.scratch/mit/issues/01-erstes-konzept.md' })
    const first = await ticketAt('.scratch/mit/issues/01-erstes-konzept.md')
    expect(first).toMatchObject({ title: 'Erstes Konzept', type: 'grilling', status: 'needs-triage' })
    expect(first.criteria.map(({ checked }) => checked)).toEqual([false, false, false])
    // Beim Ergänzen eines Teilzustands entsteht kein zweites.
    const again = await createFeature(
      board,
      environmentFiles,
      environment,
      config,
      { slug: 'mit', title: 'Mit', description: '', complete: true },
      'en'
    )
    expect(again).toEqual({ kind: 'created', path: '.scratch/mit' })
    expect(await readdir(join(environment, '.scratch/mit/issues'))).toEqual(['01-erstes-konzept.md'])

    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        { ...config, featureSession: false },
        { slug: 'ohne', title: 'Ohne', description: '' },
        'en'
      )
    ).toEqual({ kind: 'created', path: '.scratch/ohne' })
    expect(await readdir(join(environment, '.scratch/ohne/issues'))).toEqual([])
  })

  it('legt ein Feature an, auch mit fehlendem Basisordner, und lässt Vorhandenes stehen', async () => {
    const other = { ...config, root: 'docs/features', featureSession: false }
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        other,
        { slug: 'neu', title: 'Neu', description: 'Kurz.' },
        'de'
      )
    ).toEqual({ kind: 'created', path: 'docs/features/neu' })
    const spec = await readFile(join(environment, 'docs/features/neu/spec.md'), 'utf8')
    expect(spec).toContain('title: "Neu"')
    expect(spec).toContain('Kurz.')
    expect((await readWorkflow(environmentFiles, environment, 'docs/features')).features.map(({ id }) => id)).toEqual([
      'neu'
    ])

    await put('docs/features/alt/notiz.md', 'bleibt')
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        other,
        { slug: 'alt', title: 'Alt', description: '' },
        'de'
      )
    ).toEqual({ kind: 'exists', path: 'docs/features/alt' })
    expect(await readdir(join(environment, 'docs/features/alt'))).toEqual(['notiz.md'])
    // Der Weg aus einem Teilzustand ergänzt nur.
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        other,
        { slug: 'alt', title: 'Alt', description: '', complete: true },
        'de'
      )
    ).toEqual({ kind: 'created', path: 'docs/features/alt' })
    expect((await readdir(join(environment, 'docs/features/alt'))).sort()).toEqual(['issues', 'notiz.md', 'spec.md'])
    expect(await readFile(join(environment, 'docs/features/alt/notiz.md'), 'utf8')).toBe('bleibt')

    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        other,
        { slug: 'Groß', title: 'x', description: '' },
        'de'
      )
    ).toEqual({ kind: 'invalid', reason: 'name' })
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        other,
        { slug: 'con', title: 'x', description: '' },
        'de'
      )
    ).toEqual({ kind: 'invalid', reason: 'reserved' })
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        { ...config, root: '../x' },
        { slug: 'a', title: 'x', description: '' },
        'de'
      )
    ).toEqual({ kind: 'invalid', reason: 'root' })
  })
})

describe('Archiv und eingestellte Features', () => {
  it('archiviert jedes Ticket und stellt den vorherigen Status samt Kommentar wieder her', async () => {
    const path = '.scratch/a/issues/01-eins.md'
    const original = ticketText('needs-info — wartet auf Nutzer')
    await put(path, original)
    let ticket = await ticketAt(path)
    const archived = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      path,
      ticket.hash,
      { kind: 'archive' },
      'de'
    )
    expect(archived).toMatchObject({
      kind: 'saved',
      ticket: { status: 'archived', archivedFrom: 'needs-info — wartet auf Nutzer' }
    })
    ticket = await ticketAt(path)
    // Archiviert: weder verschieben noch schließen.
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        ticket.hash,
        { kind: 'stage', stage: 'build' },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'column' })
    expect(
      await updateTicket(board, environmentFiles, environment, config, path, ticket.hash, { kind: 'resolve' }, 'de')
    ).toEqual({ kind: 'refused', reason: 'closed' })
    expect(
      await updateTicket(board, environmentFiles, environment, config, path, ticket.hash, { kind: 'restore' }, 'de')
    ).toMatchObject({ kind: 'saved', ticket: { status: 'needs-info' } })
    expect(await readFile(join(environment, path), 'utf8')).toBe(original)
  })

  it('stellt ein Feature ein: offene Tickets werden wontfix, dann bekommt spec.md den Status', async () => {
    await put('.scratch/a/spec.md', '# Alpha\n\nText.\n')
    await put('.scratch/a/issues/01-eins.md', ticketText('needs-triage'))
    await put('.scratch/a/issues/02-zwei.md', ticketText('resolved').replace('01: Eins', '02: Zwei'))
    await put('.scratch/a/issues/03-drei.md', ticketText('archived').replace('01: Eins', '03: Drei'))
    const result = await setFeatureSunset(
      board,
      environmentFiles,
      environment,
      config,
      { feature: 'a', reason: 'Ersetzt  durch B' },
      'de'
    )
    expect(result).toEqual({ kind: 'saved', tickets: 1 })
    const one = await readFile(join(environment, '.scratch/a/issues/01-eins.md'), 'utf8')
    expect(one).toContain('**Status:** wontfix')
    expect(one).toMatch(
      /## Comments\n\nalt\n- \d{4}-\d{2}-\d{2}: Auf wontfix gesetzt, weil das Feature eingestellt wurde \(Ersetzt durch B\)\. Status vorher: needs-triage\.\n$/
    )
    expect((await ticketAt('.scratch/a/issues/02-zwei.md')).status).toBe('resolved')
    expect((await ticketAt('.scratch/a/issues/03-drei.md')).status).toBe('archived')
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8')).toBe(
      '# Alpha\n\n**Status:** sunset\n**Sunset reason:** Ersetzt durch B\n\nText.\n'
    )
    const feature = (await readWorkflow(environmentFiles, environment, '.scratch')).features[0]!
    expect(feature).toMatchObject({ sunset: true, sunsetReason: 'Ersetzt durch B' })

    // Keine neue Arbeit im eingestellten Feature.
    expect(
      await createTicket(
        board,
        environmentFiles,
        environment,
        config,
        { feature: 'a', title: 'Neu', type: 'task', description: '' },
        'de'
      )
    ).toEqual({ kind: 'invalid', reason: 'sunset' })

    // Wiederbeleben: aktiv, ohne Grund; wontfix bleibt.
    expect(await setFeatureSunset(board, environmentFiles, environment, config, { feature: 'a' }, 'de')).toEqual({
      kind: 'saved',
      tickets: 0
    })
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8')).toBe(
      '# Alpha\n\n**Status:** active\n\nText.\n'
    )
    expect((await readWorkflow(environmentFiles, environment, '.scratch')).features[0]).toMatchObject({
      sunset: false,
      sunsetReason: ''
    })
    expect((await ticketAt('.scratch/a/issues/01-eins.md')).status).toBe('wontfix')
  })

  it('legt beim Einstellen eine fehlende spec.md an und weist fremde Features ab', async () => {
    await put('.scratch/b/issues/01-eins.md', ticketText('ready-for-agent'))
    expect(
      await setFeatureSunset(board, environmentFiles, environment, config, { feature: 'b', reason: '' }, 'en')
    ).toEqual({
      kind: 'saved',
      tickets: 1
    })
    const spec = await readFile(join(environment, '.scratch/b/spec.md'), 'utf8')
    expect(spec).toContain('**Status:** sunset')
    expect(spec).not.toContain('Sunset reason')
    expect(await readFile(join(environment, '.scratch/b/issues/01-eins.md'), 'utf8')).toContain(
      'Previous status: ready-for-agent.'
    )
    expect(
      await setFeatureSunset(board, environmentFiles, environment, config, { feature: 'fehlt', reason: '' }, 'de')
    ).toEqual({ kind: 'refused', reason: 'gone' })
    expect(
      await setFeatureSunset(board, environmentFiles, environment, config, { feature: '../x', reason: '' }, 'de')
    ).toEqual({ kind: 'refused', reason: 'outside' })
  })

  it('verliert keine Änderung an spec.md zwischen Lesen und Schreiben (technik/57)', async () => {
    const spec = join(environment, '.scratch/a/spec.md')
    await put('.scratch/a/spec.md', '# Alpha\n\nText.\n')
    const writeText = environmentFiles.writeText
    // Jemand ändert spec.md, nachdem die App sie gelesen hat, und bevor sie ersetzt.
    vi.spyOn(environmentFiles, 'writeText').mockImplementationOnce(async (at, entry, text, expect) => {
      await writeFile(spec, '# Alpha\n\nText.\n\nVon außen.\n')
      return writeText(at, entry, text, expect)
    })
    expect(
      await setFeatureSunset(board, environmentFiles, environment, config, { feature: 'a', reason: 'Alt' }, 'de')
    ).toEqual({ kind: 'saved', tickets: 0 })
    expect(await readFile(spec, 'utf8')).toBe(
      '# Alpha\n\n**Status:** sunset\n**Sunset reason:** Alt\n\nText.\n\nVon außen.\n'
    )
  })

  it('gibt beim Einstellen auf, wenn sich spec.md bei jedem Versuch ändert, und lässt sie stehen', async () => {
    const spec = join(environment, '.scratch/a/spec.md')
    await put('.scratch/a/spec.md', '# Alpha\n\nText.\n')
    const writeText = environmentFiles.writeText
    let round = 0
    vi.spyOn(environmentFiles, 'writeText').mockImplementation(async (at, entry, text, expect) => {
      await writeFile(spec, `# Alpha\n\nText ${++round}.\n`)
      return writeText(at, entry, text, expect)
    })
    expect(
      await setFeatureSunset(board, environmentFiles, environment, config, { feature: 'a', reason: '' }, 'de')
    ).toEqual({
      kind: 'failed',
      reason: 'changed',
      entry: '.scratch/a/spec.md',
      tickets: 0
    })
    expect(await readFile(spec, 'utf8')).toBe(`# Alpha\n\nText ${round}.\n`)
    expect(round).toBe(3)
  })
})

describe('Rückgängig: Schließen, Einstellen, Triage', () => {
  it('merkt beim Schließen den Status und holt ihn mit „Wieder öffnen“ zurück', async () => {
    const path = '.scratch/a/issues/01-eins.md'
    const original = ticketText('ready-for-agent — mit Kommentar').replace(/- \[ \]/g, '- [x]')
    await put(path, original)
    let ticket = await ticketAt(path)
    expect(
      await updateTicket(board, environmentFiles, environment, config, path, ticket.hash, { kind: 'resolve' }, 'de')
    ).toMatchObject({ kind: 'saved', ticket: { status: 'resolved', resolvedFrom: 'ready-for-agent — mit Kommentar' } })
    ticket = await ticketAt(path)
    expect(
      await updateTicket(board, environmentFiles, environment, config, path, ticket.hash, { kind: 'reopen' }, 'de')
    ).toMatchObject({ kind: 'saved', ticket: { status: 'ready-for-agent', resolvedFrom: '' } })
    expect(await readFile(join(environment, path), 'utf8')).toBe(original)
    // Ohne gemerkten Status: needs-triage. Ein offenes Ticket bleibt, wie es ist.
    await put(path, ticketText('resolved'))
    ticket = await ticketAt(path)
    expect(
      await updateTicket(board, environmentFiles, environment, config, path, ticket.hash, { kind: 'reopen' }, 'de')
    ).toMatchObject({ kind: 'saved', ticket: { status: 'needs-triage' } })
    ticket = await ticketAt(path)
    const before = await readFile(join(environment, path), 'utf8')
    expect(
      await updateTicket(board, environmentFiles, environment, config, path, ticket.hash, { kind: 'reopen' }, 'de')
    ).toMatchObject({ kind: 'saved' })
    expect(await readFile(join(environment, path), 'utf8')).toBe(before)
  })

  it('lässt ein Ticket in der Triage in der Spalte seines Status (workflow-board/44)', async () => {
    const path = '.scratch/a/issues/01-eins.md'
    await put(path, ticketText('needs-triage'))
    let ticket = await ticketAt(path)
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        ticket.hash,
        { kind: 'stage', stage: 'build' },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'triage' })
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        ticket.hash,
        { kind: 'stage', stage: 'clarify' },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'triage' })
    // Auch die Spalte beim Verknüpfen einer Session bleibt.
    ticket = await ticketAt(path)
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        ticket.hash,
        { kind: 'linkSession', sessionId: 's1', stage: 'build' },
        'de'
      )
    ).toMatchObject({ kind: 'saved', ticket: { stage: '', sessions: ['s1'] } })
  })

  it('merkt beim Einstellen den Status je Ticket und setzt ihn beim Wiederbeleben auf Wunsch zurück', async () => {
    await put('.scratch/a/spec.md', '# Alpha\n\nText.\n')
    const one = ticketText('needs-info — fragt')
    await put('.scratch/a/issues/01-eins.md', one)
    await put('.scratch/a/issues/02-zwei.md', ticketText('ready-for-agent').replace('01: Eins', '02: Zwei'))
    await put('.scratch/a/issues/03-drei.md', ticketText('wontfix').replace('01: Eins', '03: Drei'))
    expect(
      await setFeatureSunset(board, environmentFiles, environment, config, { feature: 'a', reason: '' }, 'de')
    ).toEqual({
      kind: 'saved',
      tickets: 2
    })
    expect(await ticketAt('.scratch/a/issues/01-eins.md')).toMatchObject({
      status: 'wontfix',
      sunsetFrom: 'needs-info — fragt'
    })
    expect((await ticketAt('.scratch/a/issues/03-drei.md')).sunsetFrom).toBe('')
    // Ohne Zurücksetzen bleiben die Tickets wontfix und behalten sunset_from.
    expect(await setFeatureSunset(board, environmentFiles, environment, config, { feature: 'a' }, 'de')).toEqual({
      kind: 'saved',
      tickets: 0
    })
    expect((await ticketAt('.scratch/a/issues/02-zwei.md')).sunsetFrom).toBe('ready-for-agent')
    await setFeatureSunset(board, environmentFiles, environment, config, { feature: 'a', reason: '' }, 'de')
    expect(
      await setFeatureSunset(board, environmentFiles, environment, config, { feature: 'a', restoreTickets: true }, 'de')
    ).toEqual({ kind: 'saved', tickets: 2 })
    const restored = await ticketAt('.scratch/a/issues/01-eins.md')
    expect(restored).toMatchObject({ status: 'needs-info', sunsetFrom: '' })
    expect(restored.markdown).toMatch(
      /Status needs-info — fragt wiederhergestellt, weil das Feature wiederbelebt wurde\.\n$/
    )
    expect((await ticketAt('.scratch/a/issues/02-zwei.md')).status).toBe('ready-for-agent')
    // Was schon vorher wontfix war, bleibt es.
    expect((await ticketAt('.scratch/a/issues/03-drei.md')).status).toBe('wontfix')
    expect((await readWorkflow(environmentFiles, environment, '.scratch')).features[0]).toMatchObject({ sunset: false })
  })

  it('legt „Erstes Konzept“ nach dem Haken im Dialog an, nicht nach der Einstellung', async () => {
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        { ...config, featureSession: false },
        { slug: 'mit', title: 'Mit', description: '', startSession: true },
        'de'
      )
    ).toEqual({ kind: 'created', path: '.scratch/mit', ticket: '.scratch/mit/issues/01-erstes-konzept.md' })
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        config,
        { slug: 'ohne', title: 'Ohne', description: '', startSession: false },
        'de'
      )
    ).toEqual({ kind: 'created', path: '.scratch/ohne' })
  })
})

describe('Feature bearbeiten', () => {
  it('schreibt Name und Beschreibung nur auf den gelesenen Stand und legt eine fehlende spec.md an', async () => {
    await put('.scratch/a/spec.md', '# Alpha\n\nErstes Feature.\n')
    let feature = (await readWorkflow(environmentFiles, environment, '.scratch')).features[0]!
    const input = { feature: 'a', hash: feature.specHash, title: 'Alpha 2', description: 'Neu.' }
    // Inzwischen geändert: bleibt, wie es ist.
    await put('.scratch/a/spec.md', '# Alpha\n\nErstes Feature.\n\nVon außen.\n')
    expect(await editFeature(board, environmentFiles, environment, config, input, 'de')).toEqual({ kind: 'changed' })
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8')).toContain('Von außen.')
    feature = (await readWorkflow(environmentFiles, environment, '.scratch')).features[0]!
    expect(
      await editFeature(board, environmentFiles, environment, config, { ...input, hash: feature.specHash }, 'de')
    ).toEqual({ kind: 'saved' })
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8')).toBe(
      '---\ntitle: "Alpha 2"\ndescription: Neu.\n---\n\n# Alpha 2\n\nErstes Feature.\n\nVon außen.\n'
    )

    await put('.scratch/b/issues/01-eins.md', ticketText('needs-triage'))
    expect(
      await editFeature(
        board,
        environmentFiles,
        environment,
        config,
        { feature: 'b', hash: '', title: 'Beta', description: '' },
        'de'
      )
    ).toEqual({ kind: 'saved' })
    expect(
      (await readWorkflow(environmentFiles, environment, '.scratch')).features.find(({ id }) => id === 'b')
    ).toMatchObject({ title: 'Beta', hasSpec: true })
    expect(
      await editFeature(
        board,
        environmentFiles,
        environment,
        config,
        { feature: 'fehlt', hash: '', title: 'X', description: '' },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'gone' })
  })
})

describe('Epics zuordnen (workflow-board/50)', () => {
  const specOf = (id: string): Promise<string> => readFile(join(environment, '.scratch', id, 'spec.md'), 'utf8')
  const hashesOf = async (): Promise<Record<string, string>> =>
    Object.fromEntries(
      (await readWorkflow(environmentFiles, environment, '.scratch')).features.map(({ id, specHash }) => [id, specHash])
    )
  const noSession = { ...config, featureSession: false }

  it('setzt nur die Zeile epic: und lässt Titel, Beschreibung und den Rest der Datei, wie sie sind', async () => {
    const original = '---\ntitle:   "Alpha  eins"\ndescription: Erstes Feature.\n---\n\n# Alpha eins\n\nText.\n'
    await put('.scratch/a/spec.md', original)
    const hashes = await hashesOf()
    const results = await assignEpic(
      board,
      environmentFiles,
      environment,
      config,
      { epic: 'welt', features: [{ feature: 'a', hash: hashes['a']! }] },
      'de'
    )
    expect(results).toEqual([{ feature: 'a', result: { kind: 'saved' } }])
    expect(await specOf('a')).toBe(
      '---\ntitle:   "Alpha  eins"\ndescription: Erstes Feature.\nepic: "welt"\n---\n\n# Alpha eins\n\nText.\n'
    )
    expect((await readWorkflow(environmentFiles, environment, '.scratch')).features[0]!.epic).toBe('welt')

    // Ein anderes Epic ersetzt die Zeile, „kein Epic“ entfernt sie: danach steht die Datei wieder wie am Anfang.
    await assignEpic(
      board,
      environmentFiles,
      environment,
      config,
      { epic: 'meer', features: [{ feature: 'a', hash: (await hashesOf())['a']! }] },
      'de'
    )
    expect(await specOf('a')).toContain('epic: "meer"')
    await assignEpic(
      board,
      environmentFiles,
      environment,
      config,
      { epic: '', features: [{ feature: 'a', hash: (await hashesOf())['a']! }] },
      'de'
    )
    expect(await specOf('a')).toBe(original)
  })

  it('ändert eine spec.md ohne title: nicht (die Überschrift bleibt Quelle des Namens)', async () => {
    await put('.scratch/a/spec.md', '# Nur Überschrift\n\nText.\n')
    await assignEpic(
      board,
      environmentFiles,
      environment,
      config,
      { epic: 'welt', features: [{ feature: 'a', hash: (await hashesOf())['a']! }] },
      'de'
    )
    expect(await specOf('a')).toBe('---\nepic: "welt"\n---\n\n# Nur Überschrift\n\nText.\n')
  })

  it('legt für ein Feature ohne spec.md eine mit Titel, Beschreibung und Epic an; beim Entfernen bleibt es ohne', async () => {
    await put('.scratch/b/issues/01-eins.md', ticketText('needs-triage'))
    expect(
      await assignEpic(
        board,
        environmentFiles,
        environment,
        config,
        { epic: '', features: [{ feature: 'b', hash: '' }] },
        'de'
      )
    ).toEqual([{ feature: 'b', result: { kind: 'saved' } }])
    await expect(specOf('b')).rejects.toThrow()

    expect(
      await assignEpic(
        board,
        environmentFiles,
        environment,
        config,
        { epic: 'welt', features: [{ feature: 'b', hash: '' }] },
        'de'
      )
    ).toEqual([{ feature: 'b', result: { kind: 'saved' } }])
    expect(await specOf('b')).toMatch(/^---\ntitle: "B"\nepic: "welt"\n---\n\n# B\n/)
    expect((await readWorkflow(environmentFiles, environment, '.scratch')).features[0]).toMatchObject({
      hasSpec: true,
      epic: 'welt'
    })
  })

  it('schreibt nur auf den gelesenen Stand: eine inzwischen geänderte spec.md bleibt, die anderen werden zugeordnet', async () => {
    await put('.scratch/a/spec.md', '# Alpha\n')
    await put('.scratch/b/spec.md', '# Beta\n')
    await put('.scratch/c/spec.md', '# Gamma\n')
    const hashes = await hashesOf()
    await put('.scratch/b/spec.md', '# Beta\n\nVon außen.\n')
    const results = await assignEpic(
      board,
      environmentFiles,
      environment,
      config,
      {
        epic: 'welt',
        features: [
          { feature: 'a', hash: hashes['a']! },
          { feature: 'b', hash: hashes['b']! },
          { feature: 'c', hash: hashes['c']! },
          { feature: 'fehlt', hash: '' }
        ]
      },
      'de'
    )
    expect(results).toEqual([
      { feature: 'a', result: { kind: 'saved' } },
      { feature: 'b', result: { kind: 'changed' } },
      { feature: 'c', result: { kind: 'saved' } },
      { feature: 'fehlt', result: { kind: 'refused', reason: 'gone' } }
    ])
    expect(await specOf('b')).toBe('# Beta\n\nVon außen.\n')
    expect(await specOf('a')).toContain('epic: "welt"')
    expect(await specOf('c')).toContain('epic: "welt"')
  })

  it('Epic löschen: entfernt epic: aus allen Mitgliedern, ein gescheitertes Feature wird genannt und die anderen bleiben unberührt', async () => {
    for (const id of ['a', 'b', 'c'])
      await put(`.scratch/${id}/spec.md`, `---\ntitle: "${id}"\nepic: "welt"\n---\n\n# ${id}\n`)
    await put('.scratch/d/spec.md', '---\ntitle: "d"\nepic: "meer"\n---\n\n# d\n')
    const hashes = await hashesOf()
    await put('.scratch/b/spec.md', '---\ntitle: "b"\nepic: "welt"\n---\n\n# b\n\nNeu.\n')
    const members = ['a', 'b', 'c'].map((feature) => ({ feature, hash: hashes[feature]! }))
    const results = await assignEpic(
      board,
      environmentFiles,
      environment,
      config,
      { epic: '', features: members },
      'de'
    )
    expect(results.filter(({ result }) => result.kind !== 'saved')).toEqual([
      { feature: 'b', result: { kind: 'changed' } }
    ])
    expect(await specOf('a')).toBe('---\ntitle: "a"\n---\n\n# a\n')
    expect(await specOf('b')).toContain('epic: "welt"')
    expect(await specOf('d')).toContain('epic: "meer"')
  })

  it('Ergänzen eines Teilzustands setzt das Epic in der vorhandenen spec.md und ändert nur diese Zeile (workflow-board/50)', async () => {
    await put('.scratch/teil/spec.md', '---\ntitle:   "Teil  eins"\nepic: "meer"\n---\n\n# Teil eins\n\nText.\n')
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        noSession,
        { slug: 'teil', title: 'Teil eins', description: '', complete: true, epic: 'welt' },
        'de'
      )
    ).toEqual({ kind: 'created', path: '.scratch/teil' })
    expect(await specOf('teil')).toBe('---\ntitle:   "Teil  eins"\nepic: "welt"\n---\n\n# Teil eins\n\nText.\n')
    // Ohne epic bleibt die Datei, wie sie ist.
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        noSession,
        { slug: 'teil', title: 'Teil eins', description: '', complete: true },
        'de'
      )
    ).toEqual({ kind: 'created', path: '.scratch/teil' })
    expect(await specOf('teil')).toContain('epic: "welt"')
  })

  it('legt ein neues Feature mit epic: an und ändert Feature bearbeiten die Zeile nur, wenn epic mitkommt', async () => {
    expect(
      await createFeature(
        board,
        environmentFiles,
        environment,
        noSession,
        { slug: 'neu', title: 'Neu', description: 'Kurz.', epic: 'welt' },
        'de'
      )
    ).toEqual({ kind: 'created', path: '.scratch/neu' })
    expect(await specOf('neu')).toBe(
      '---\ntitle: "Neu"\ndescription: "Kurz."\nepic: "welt"\n---\n\n# Neu\n\n## Tickets\n\n[issues/](issues/)\n'
    )

    const edit = (extra: { epic?: string }) =>
      hashesOf().then((hashes) =>
        editFeature(
          board,
          environmentFiles,
          environment,
          noSession,
          { feature: 'neu', hash: hashes['neu']!, title: 'Neu 2', description: 'Kurz.', ...extra },
          'de'
        )
      )
    expect(await edit({})).toEqual({ kind: 'saved' })
    expect(await specOf('neu')).toContain('epic: "welt"')
    expect(await edit({ epic: 'meer' })).toEqual({ kind: 'saved' })
    expect(await specOf('neu')).toContain('epic: "meer"')
    expect(await edit({ epic: '' })).toEqual({ kind: 'saved' })
    expect(await specOf('neu')).not.toContain('epic')
  })

  it('prüft im Vertrag die Epic-ID: eine ID nach Entscheidung 17 oder leer, sonst nichts', () => {
    const accepted = (epic: unknown) =>
      v.safeParse(workflow.assignEpic.input, { epic, features: [{ feature: 'a', hash: '' }] }).success
    expect([accepted('welt-2'), accepted(''), accepted('Welt'), accepted('a b'), accepted('x'.repeat(41))]).toEqual([
      true,
      true,
      false,
      false,
      false
    ])
    expect(
      v.safeParse(workflow.createFeature.input, { slug: 'a', title: 'A', description: '', epic: '' }).success
    ).toBe(false)
    expect(
      v.safeParse(workflow.editFeature.input, { feature: 'a', hash: '', title: 'A', description: '', epic: '' }).success
    ).toBe(true)
  })

  it('legt bei Feature bearbeiten ohne spec.md eine mit dem Epic an', async () => {
    await put('.scratch/b/issues/01-eins.md', ticketText('needs-triage'))
    expect(
      await editFeature(
        board,
        environmentFiles,
        environment,
        config,
        { feature: 'b', hash: '', title: 'Beta', description: 'Kurz.', epic: 'welt' },
        'de'
      )
    ).toEqual({ kind: 'saved' })
    expect(await specOf('b')).toContain('epic: "welt"')
  })
})

describe('Einstellungen je Umgebung', () => {
  it('speichert und lädt je Umgebung', async () => {
    const file = createAppData((name) => join(temp, name))
    expect(workflowConfig(file, '/a', 'en').columns[0]!.title).toBe('Inbox')
    saveWorkflowConfig(file, '/a', { ...config, root: 'docs/features' }, 'de')
    expect(workflowConfig(file, '/a', 'de').root).toBe('docs/features')
    expect(workflowConfig(file, '/b', 'de').root).toBe('.scratch')
  })
})

describe('Status von Hand (workflow-board/43)', () => {
  const path = '.scratch/a/issues/01-eins.md'

  it('setzt das Statuswort, behält den Kommentar und lässt die Karte dem Status folgen', async () => {
    await put(path, '---\nstage: build\n---\n' + ticketText('ready-for-human — wartet auf einen Mac'))
    const ticket = await ticketAt(path)
    expect(columnOf(ticket, config)).toBe('build')
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      path,
      ticket.hash,
      { kind: 'status', status: 'needs-info' },
      'de'
    )
    expect(result).toMatchObject({
      kind: 'saved',
      ticket: { status: 'needs-info', statusText: 'needs-info — wartet auf einen Mac', stage: '' }
    })
    expect(columnOf(await ticketAt(path), config)).toBe('clarify')
    // Derselbe Status ändert nichts.
    const again = await ticketAt(path)
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        again.hash,
        { kind: 'status', status: 'needs-info' },
        'de'
      )
    ).toMatchObject({ kind: 'saved', ticket: { hash: again.hash } })
  })

  it('schreibt nicht über eine parallele Änderung', async () => {
    await put(path, ticketText('needs-triage'))
    const ticket = await ticketAt(path)
    await put(path, ticketText('needs-triage', '\nvon außen\n'))
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        ticket.hash,
        { kind: 'status', status: 'wontfix' },
        'de'
      )
    ).toMatchObject({ kind: 'changed' })
    expect(await readFile(join(environment, path), 'utf8')).toContain('von außen')
  })

  it('lehnt geschlossene, archivierte und Tickets eingestellter Features ab', async () => {
    for (const status of ['resolved', 'archived']) {
      await put(path, ticketText(status))
      const ticket = await ticketAt(path)
      expect(
        await updateTicket(
          board,
          environmentFiles,
          environment,
          config,
          path,
          ticket.hash,
          { kind: 'status', status: 'needs-triage' },
          'de'
        )
      ).toEqual({ kind: 'refused', reason: 'closed' })
    }
    await put('.scratch/a/spec.md', '# Alpha\n\nStatus: sunset\n')
    await put(path, ticketText('wontfix'))
    const ticket = await ticketAt(path)
    expect(
      await updateTicket(
        board,
        environmentFiles,
        environment,
        config,
        path,
        ticket.hash,
        { kind: 'status', status: 'ready-for-agent' },
        'de'
      )
    ).toEqual({ kind: 'refused', reason: 'sunset' })
  })
})

describe('Screenshot am Bug (workflow-board/42)', () => {
  const png = (fill: number): Uint8Array => Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, fill])
  const bug = { actual: 'Der Knopf fehlt.', expected: '', steps: '' }

  it('speichert Bilder unter issues/assets/ und verlinkt sie in „Was passiert“', async () => {
    await mkdir(join(environment, '.scratch/a/issues'), { recursive: true })
    const images = [
      { type: 'image/png' as const, data: png(1) },
      { type: 'image/png' as const, data: png(2) }
    ]
    expect(
      await createTicket(
        board,
        environmentFiles,
        environment,
        config,
        { feature: 'a', title: 'Knopf fehlt', type: 'bug', description: bug.actual, bug, images },
        'de'
      )
    ).toEqual({ kind: 'created', path: '.scratch/a/issues/01-knopf-fehlt.md' })
    const text = await readFile(join(environment, '.scratch/a/issues/01-knopf-fehlt.md'), 'utf8')
    expect(text).toContain(
      '## Was passiert\n\nDer Knopf fehlt.\n\n![Screenshot 1](assets/01-knopf-fehlt-1.png)\n![Screenshot 2](assets/01-knopf-fehlt-2.png)\n\n## Abnahmekriterien'
    )
    expect([...(await readFile(join(environment, '.scratch/a/issues/assets/01-knopf-fehlt-2.png')))]).toEqual([
      ...png(2)
    ])
    const ticket = await ticketAt('.scratch/a/issues/01-knopf-fehlt.md')
    expect(ticket.description).toBe('Der Knopf fehlt.')
    // Die Details lesen das Bild relativ zum Ticket.
    expect(
      await readTicketImage(environmentFiles, environment, ticket.path, 'assets/01-knopf-fehlt-1.png')
    ).toMatchObject({ kind: 'image', mimeType: 'image/png' })
    expect(await readTicketImage(environmentFiles, environment, ticket.path, 'assets/fehlt.png')).toEqual({
      kind: 'missing'
    })
    expect(await readTicketImage(environmentFiles, environment, ticket.path, '../../../../draussen.png')).toEqual({
      kind: 'refused'
    })
    expect(await readTicketImage(environmentFiles, environment, ticket.path, 'https://example.com/a.png')).toEqual({
      kind: 'refused'
    })
  })

  it('nimmt keine Nummer, zu der es schon Bilder gibt, und überschreibt nichts', async () => {
    await put('.scratch/a/issues/assets/01-alt-1.png', 'alt')
    const result = await createTicket(
      board,
      environmentFiles,
      environment,
      config,
      {
        feature: 'a',
        title: 'Neu',
        type: 'bug',
        description: 'x',
        bug: { ...bug, actual: 'x' },
        images: [{ type: 'image/png', data: png(3) }]
      },
      'de'
    )
    expect(result).toEqual({ kind: 'created', path: '.scratch/a/issues/02-neu.md' })
    expect(await readFile(join(environment, '.scratch/a/issues/assets/01-alt-1.png'), 'utf8')).toBe('alt')
  })

  it('weist Bilder ohne Bug und mit falschem Inhalt ab und legt nichts an', async () => {
    await mkdir(join(environment, '.scratch/a/issues'), { recursive: true })
    const fake = { type: 'image/png' as const, data: new TextEncoder().encode('<svg/>') }
    expect(
      await createTicket(
        board,
        environmentFiles,
        environment,
        config,
        { feature: 'a', title: 'X', type: 'bug', description: 'x', bug, images: [fake] },
        'de'
      )
    ).toEqual({ kind: 'invalid', reason: 'image' })
    expect(
      await createTicket(
        board,
        environmentFiles,
        environment,
        config,
        { feature: 'a', title: 'X', type: 'task', description: 'x', images: [{ type: 'image/png', data: png(1) }] },
        'de'
      )
    ).toEqual({ kind: 'invalid', reason: 'image' })
    expect(await readdir(join(environment, '.scratch/a/issues'))).toEqual([])
  })
})

describe('Neues Ticket in der Spalte seines Status (workflow-board/44)', () => {
  it('schreibt kein stage, auch wenn die Auffangspalte eine andere ist', async () => {
    await mkdir(join(environment, '.scratch/a/issues'), { recursive: true })
    await createTicket(
      board,
      environmentFiles,
      environment,
      { ...config, fallback: 'clarify' },
      { feature: 'a', title: 'Neu', type: 'task', description: '' },
      'de'
    )
    const ticket = await ticketAt('.scratch/a/issues/01-neu.md')
    expect(ticket).toMatchObject({ status: 'needs-triage', stage: '' })
    expect(columnOf(ticket, { ...config, fallback: 'clarify' })).toBe('inbox')
  })
})

describe('Konfiguration im Repository (workflow-board/41)', () => {
  const local = (): AppData => createAppData((name) => join(temp, `local-${counter}`, name))

  it('gilt ohne Datei unverändert lokal', async () => {
    saveWorkflowConfig(local(), environment, { ...config, root: 'docs' }, 'de')
    expect(await workflowConfigState(local(), environmentFiles, environment, 'de')).toMatchObject({
      source: 'local',
      config: { root: 'docs' }
    })
    expect((await workflowConfigState(local(), environmentFiles, environment, 'de')).hash).toBeUndefined()
  })

  it('liest .minimap/workflow.json mit denselben Prüfungen wie die lokale, auch alte Farben', async () => {
    const columns = config.columns.map((column) => (column.id === 'build' ? { ...column, color: 'amber' } : column))
    await put(
      '.minimap/workflow.json',
      JSON.stringify({ version: 1, root: 'docs/features', columns, mapping: config.mapping, fallback: 'inbox' })
    )
    const state = await workflowConfigState(local(), environmentFiles, environment, 'de')
    expect(state.source).toBe('repo')
    expect(state.hash).toMatch(/./)
    expect(state.config.root).toBe('docs/features')
    expect(state.config.columns.find(({ id }) => id === 'build')!.color).not.toBe('amber')
    // Was fehlt, kommt aus der Vorgabe.
    expect(state.config.prompt).toContain('{{datei}}')
  })

  it('liest .scratch/workflow.json nicht mehr und legt .minimap beim Anlegen an', async () => {
    await put('.scratch/workflow.json', JSON.stringify({ version: 1, root: 'alt' }))
    expect(await readRepoConfig(environmentFiles, environment, 'de')).toEqual({ kind: 'none' })
    expect(await workflowConfigState(local(), environmentFiles, environment, 'de')).toMatchObject({ source: 'local' })
    // Auch unabhängig vom Basisordner `root`: Die Datei liegt immer unter `.minimap`.
    expect(
      await writeRepoConfig(environmentFiles, environment, { ...config, root: 'docs/features' }, null)
    ).toMatchObject({ kind: 'saved' })
    expect(JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')).root).toBe('docs/features')
    expect(JSON.parse(await readFile(join(environment, '.scratch/workflow.json'), 'utf8')).root).toBe('alt')
  })

  it('fällt bei einer kaputten Datei oder neueren Fassung auf die lokale zurück und sagt es', async () => {
    await put('.minimap/workflow.json', '{ kaputt')
    expect(await workflowConfigState(local(), environmentFiles, environment, 'de')).toMatchObject({
      source: 'local',
      problem: 'invalid'
    })
    await put('.minimap/workflow.json', JSON.stringify({ version: 2 }))
    expect(await workflowConfigState(local(), environmentFiles, environment, 'de')).toMatchObject({
      source: 'local',
      problem: 'version'
    })
  })

  it('liest eine Datei mit BOM wie eine ohne (Editor speichert mit Marke)', async () => {
    await put(
      '.minimap/workflow.json',
      '﻿' +
        JSON.stringify({
          version: 1,
          root: 'docs/features',
          columns: config.columns,
          mapping: config.mapping,
          fallback: 'inbox'
        })
    )
    expect(await readRepoConfig(environmentFiles, environment, 'de')).toMatchObject({
      kind: 'ok',
      config: { root: 'docs/features' }
    })
  })

  it('schreibt stabiles JSON und nie über eine fremde Änderung', async () => {
    const created = await writeRepoConfig(environmentFiles, environment, config, null)
    expect(created.kind).toBe('saved')
    const text = await readFile(join(environment, '.minimap/workflow.json'), 'utf8')
    expect(text).toBe(repoConfigText(config))
    expect(text.endsWith('}\n')).toBe(true)
    expect(Object.keys(JSON.parse(text))).toEqual([
      'version',
      'root',
      'columns',
      'mapping',
      'fallback',
      'sessionTarget',
      'ticketSession',
      'featureSession',
      'prompt',
      'featurePrompt',
      'boardPrompt'
    ])
    // Anlegen überschreibt nie.
    expect(await writeRepoConfig(environmentFiles, environment, config, null)).toEqual({ kind: 'exists' })
    const read = await readRepoConfig(environmentFiles, environment, 'de')
    if (read.kind !== 'ok') throw new Error(read.kind)
    expect(await writeRepoConfig(environmentFiles, environment, { ...config, root: 'docs' }, read.hash)).toMatchObject({
      kind: 'saved'
    })
    // Der alte Stand gilt nicht mehr.
    expect(await writeRepoConfig(environmentFiles, environment, { ...config, root: 'anders' }, read.hash)).toEqual({
      kind: 'changed'
    })
    expect(JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')).root).toBe('docs')
  })

  it('lässt prompt, featurePrompt und boardPrompt weg, wenn es Datei-Vorlagen gibt', async () => {
    expect(Object.keys(JSON.parse(repoConfigText(config, false)))).toEqual([
      'version',
      'root',
      'columns',
      'mapping',
      'fallback',
      'sessionTarget',
      'ticketSession',
      'featureSession'
    ])
    expect(await writeRepoConfig(environmentFiles, environment, config, null, false)).toMatchObject({ kind: 'saved' })
    const written = JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8'))
    expect(written).not.toHaveProperty('prompt')
    expect(written).not.toHaveProperty('featurePrompt')
    expect(written).not.toHaveProperty('boardPrompt')
    // Die Datei bleibt lesbar; die Texte fallen auf die Vorgabe zurück.
    expect(await readRepoConfig(environmentFiles, environment, 'de')).toMatchObject({ kind: 'ok' })
  })

  it('liest epics aus .minimap/workflow.json und lässt ungültige Einträge weg (workflow-board/48)', async () => {
    await put(
      '.minimap/workflow.json',
      JSON.stringify({
        version: 1,
        epics: [
          { id: 'farm', title: 'Farm' },
          { id: 'farm', title: 'Doppelt' },
          { id: 'Welt', title: 'Welt' },
          { id: 'dorf', title: 'Dorf', description: 'Häuser.' }
        ]
      })
    )
    const state = await workflowConfigState(local(), environmentFiles, environment, 'de')
    expect(state.config.epics).toEqual([
      { id: 'farm', title: 'Farm', description: '' },
      { id: 'dorf', title: 'Dorf', description: 'Häuser.' }
    ])
  })

  it('behält beim Speichern über „Workflow konfigurieren“ epics und unbekannte Schlüssel unverändert (workflow-board/48)', async () => {
    const epics = [
      { id: 'farm', title: 'Farm und Wirtschaft', description: 'Felder und Handel.' },
      { id: 'welt', title: 'Welt', description: '' }
    ]
    // Die bekannten Schlüssel in der Folge der App, die unbekannten dahinter.
    const file = {
      ...(JSON.parse(repoConfigText({ ...config, epics })) as Record<string, unknown>),
      epics: [
        {
          id: 'farm',
          title: 'Farm und Wirtschaft',
          description: 'Felder und Handel.',
          farbe: 'moss',
          eigen: { tief: [1, 2] }
        },
        { id: 'welt', title: 'Welt', notiz: 'bleibt' }
      ],
      team: 'Dorf',
      zusatz: { a: 1 }
    }
    const text = `${JSON.stringify(file, null, 2)}\n`
    await put('.minimap/workflow.json', text)
    // Derselbe Weg wie der Dialog: Stand lesen, über IPC schicken (Prüfung des Vertrags), prüfen, schreiben.
    const state = await workflowConfigState(local(), environmentFiles, environment, 'de')
    expect(state.config.epics.map(({ id }) => id)).toEqual(['farm', 'welt'])
    const sent = v.parse(workflow.saveConfig.input, { config: structuredClone(state.config), hash: state.hash })
    const wanted = normalizeConfig(sent.config, workflowDefaults('de'))
    expect(await writeRepoConfig(environmentFiles, environment, wanted, state.hash!)).toMatchObject({ kind: 'saved' })
    expect(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')).toBe(text)

    // Eine Änderung lässt die unbekannten Schlüssel hinter den bekannten stehen.
    const again = await workflowConfigState(local(), environmentFiles, environment, 'de')
    const changed = {
      ...again.config,
      root: 'docs',
      epics: [{ ...again.config.epics[1]!, title: 'Welt neu' }, again.config.epics[0]!]
    }
    expect(await writeRepoConfig(environmentFiles, environment, changed, again.hash!, false)).toMatchObject({
      kind: 'saved'
    })
    const written = JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')) as Record<
      string,
      unknown
    >
    expect(Object.keys(written)).toEqual([
      'version',
      'root',
      'columns',
      'mapping',
      'fallback',
      'sessionTarget',
      'ticketSession',
      'featureSession',
      'epics',
      'team',
      'zusatz'
    ])
    expect(written['epics']).toEqual([
      { id: 'welt', title: 'Welt neu', notiz: 'bleibt' },
      {
        id: 'farm',
        title: 'Farm und Wirtschaft',
        description: 'Felder und Handel.',
        farbe: 'moss',
        eigen: { tief: [1, 2] }
      }
    ])
  })

  it('repoConfigText ohne Vorlagen schreibt epics und lässt unbekannte Schlüssel stehen (workflow-board/48)', () => {
    const epics = [{ id: 'farm', title: 'Farm', description: 'Felder.' }]
    const previous = JSON.stringify({ version: 1, team: 'Dorf', zusatz: { a: 1 } })
    const written = JSON.parse(repoConfigText({ ...config, epics }, false, previous)) as Record<string, unknown>
    expect(written['epics']).toEqual([{ id: 'farm', title: 'Farm', description: 'Felder.' }])
    expect(written).toMatchObject({ team: 'Dorf', zusatz: { a: 1 } })
    expect(written).not.toHaveProperty('prompt')
    expect(Object.keys(written).slice(-3)).toEqual(['epics', 'team', 'zusatz'])
  })

  it('nimmt beim Anlegen im Repository unbekannte Schlüssel des lokalen Eintrags mit (workflow-board/48)', async () => {
    const epics = [{ id: 'farm', title: 'Farm', description: '' }]
    const carried = { ...config, epics: [{ id: 'farm', title: 'Farm', farbe: 'moss' }], team: 'Dorf' }
    expect(
      await writeRepoConfig(environmentFiles, environment, { ...config, epics }, null, false, carried)
    ).toMatchObject({ kind: 'saved' })
    const written = JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')) as Record<
      string,
      unknown
    >
    expect(written).toMatchObject({ team: 'Dorf', epics: [{ id: 'farm', title: 'Farm', farbe: 'moss' }] })
    // Bekannte Schlüssel des lokalen Eintrags gelten nicht als unbekannt: ohne Vorlagen in der Datei bleibt `prompt` draußen.
    expect(written).not.toHaveProperty('prompt')
  })

  it('fällt bei ungültigen Werten bekannter Schlüssel weiter auf die Vorgabe zurück und behält unbekannte (workflow-board/48)', async () => {
    await put(
      '.minimap/workflow.json',
      JSON.stringify({ version: 1, root: 42, columns: 'kaputt', epics: 'keine Liste', team: 'Dorf' })
    )
    const state = await workflowConfigState(local(), environmentFiles, environment, 'de')
    expect(state.config).toEqual(workflowDefaults('de'))
    expect(await writeRepoConfig(environmentFiles, environment, state.config, state.hash!)).toMatchObject({
      kind: 'saved'
    })
    const written = JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')) as Record<
      string,
      unknown
    >
    expect(written).toMatchObject({ root: '.scratch', team: 'Dorf' })
    expect(written).not.toHaveProperty('epics')
    expect(Object.keys(written).at(-1)).toBe('team')
  })

  it('schreibt nicht durch einen Verweis nach draußen', async () => {
    await mkdir(join(temp, `aussen-${counter}`), { recursive: true })
    await rm(join(environment, '.minimap'), { recursive: true, force: true })
    await symlink(
      join(temp, `aussen-${counter}`),
      join(environment, '.minimap'),
      process.platform === 'win32' ? 'junction' : 'dir'
    )
    expect(await writeRepoConfig(environmentFiles, environment, config, null)).toEqual({ kind: 'refused' })
    expect(await readdir(join(temp, `aussen-${counter}`))).toEqual([])
  })
})
