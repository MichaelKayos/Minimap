import { mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { columnOf } from '../../shared/workflow/board'
import { defaultConfig } from '../../shared/workflow/config'
import type { Ticket } from '../../shared/workflow/model'
import { bugCriteria } from '../../shared/workflow/prompt'
import { hashOf } from '../explorer/canvas-file'
import { workflowConfig, saveWorkflowConfig } from './config-store'
import { readWorkflow, resolveRoot } from './read'
import { checkReference, createFeature, createTicket, editFeature, setFeatureSunset, updateTicket } from './write'

const titles = { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' }
const config = defaultConfig(titles, 'P', 'F', 'B')

let temp: string
let environment: string

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-workflow-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))

let counter = 0
beforeEach(async () => {
  environment = join(temp, `env-${++counter}`)
  await mkdir(join(environment, '.scratch'), { recursive: true })
})

async function put(path: string, text: string): Promise<void> {
  await mkdir(join(environment, path, '..'), { recursive: true })
  await writeFile(join(environment, path), text)
}

const ticketText = (status: string, extra = ''): string =>
  `# 01: Eins\n\n**What to build:** Etwas.\n\n**Status:** ${status}\n${extra}\n## Abnahmekriterien\n\n- [ ] a\n- [ ] b\n\n## Comments\n\nalt\n`

async function ticketAt(path: string): Promise<Ticket> {
  const snapshot = await readWorkflow(environment, '.scratch')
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
    const snapshot = await readWorkflow(environment, '.scratch')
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

  it('meldet unlesbare Dateien mit Pfad und zeigt die übrigen', async () => {
    await put('.scratch/a/issues/01-eins.md', ticketText('ready-for-agent'))
    await writeFile(join(environment, '.scratch/a/issues/02-binaer.md'), Buffer.from([0x23, 0, 0xff]))
    const snapshot = await readWorkflow(environment, '.scratch')
    expect(snapshot.tickets).toHaveLength(1)
    expect(snapshot.unreadable).toEqual(['.scratch/a/issues/02-binaer.md'])
  })

  it('weist Pfade außerhalb der Umgebung ab, auch über Verweise', async () => {
    await mkdir(join(temp, 'draussen'), { recursive: true })
    // Unter Windows braucht ein Ordner-Symlink Rechte, eine Junction nicht.
    await symlink(join(temp, 'draussen'), join(environment, 'link'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await resolveRoot(environment, '../draussen')).toEqual({ problem: 'invalid' })
    expect(await resolveRoot(environment, 'link')).toEqual({ problem: 'outside' })
    expect(await resolveRoot(environment, 'fehlt')).toEqual({ problem: 'missing' })
    await put('datei', 'x')
    expect(await resolveRoot(environment, 'datei')).toEqual({ problem: 'not-folder' })
    expect((await readWorkflow(environment, 'link')).problem).toBe('outside')
    expect(await checkReference(environment, 'link/x.md')).toBeUndefined()
    expect(await checkReference(environment, 'docs/fehlt.md')).toBe('docs/fehlt.md')
    expect(await checkReference(environment, '../x.md')).toBeUndefined()
  })

  it('liest alle Tracker-Dateien dieses Repos ohne Fehler', async () => {
    const repo = process.cwd()
    const snapshot = await readWorkflow(repo, '.scratch')
    expect(snapshot.problem).toBeUndefined()
    expect(snapshot.unreadable).toEqual([])
    expect(snapshot.features.map(({ id }) => id)).toContain('ai-workflow')
    const own = snapshot.tickets.filter(({ feature }) => feature === 'ai-workflow')
    expect(own.find(({ number }) => number === '03')).toMatchObject({ blockedBy: ['02'], title: 'Feature-Übersicht, Board und Ticket-Details anzeigen' })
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
    const result = await updateTicket(environment, config, path, ticket.hash, { kind: 'stage', stage: 'build' }, 'de')
    expect(result.kind).toBe('saved')
    const text = await readFile(join(environment, path), 'utf8')
    expect(text).toBe(`---\nunbekannt: bleibt\nstage: build\n---\n${ticketText('ready-for-agent')}`)
  })

  it('schreibt nicht über eine parallele Änderung', async () => {
    await put(path, ticketText('ready-for-agent'))
    const ticket = await ticketAt(path)
    await put(path, ticketText('needs-info'))
    const result = await updateTicket(environment, config, path, ticket.hash, { kind: 'stage', stage: 'build' }, 'de')
    expect(result).toMatchObject({ kind: 'changed', ticket: { status: 'needs-info' } })
    expect(await readFile(join(environment, path), 'utf8')).toBe(ticketText('needs-info'))
  })

  it('schließt erst mit allen Kriterien und ohne offene Abhängigkeit', async () => {
    await put(path, ticketText('ready-for-agent', '**Blocked by:** 02\n'))
    await put('.scratch/a/issues/02-zwei.md', ticketText('ready-for-agent'))
    let ticket = await ticketAt(path)
    expect(await updateTicket(environment, config, path, ticket.hash, { kind: 'resolve' }, 'de')).toEqual({ kind: 'refused', reason: 'criteria' })
    for (const index of [0, 1]) {
      const result = await updateTicket(environment, config, path, ticket.hash, { kind: 'criterion', index, label: ['a', 'b'][index]!, checked: true }, 'de')
      if (result.kind !== 'saved') throw new Error(result.kind)
      ticket = result.ticket
    }
    expect(await updateTicket(environment, config, path, ticket.hash, { kind: 'resolve' }, 'de')).toEqual({ kind: 'refused', reason: 'blocked' })
    await put('.scratch/a/issues/02-zwei.md', ticketText('resolved'))
    const result = await updateTicket(environment, config, path, ticket.hash, { kind: 'resolve' }, 'de')
    expect(result).toMatchObject({ kind: 'saved', ticket: { status: 'resolved' } })
    expect(await readFile(join(environment, path), 'utf8')).toContain('**Status:** resolved\n')
  })

  it('verweigert die geschlossene Spalte, Pfade draußen und fremde Dateien', async () => {
    await put(path, ticketText('ready-for-agent'))
    const { hash } = await ticketAt(path)
    expect(await updateTicket(environment, config, path, hash, { kind: 'stage', stage: 'closed' }, 'de')).toEqual({ kind: 'refused', reason: 'column' })
    expect(await updateTicket(environment, config, path, hash, { kind: 'addReference', path: '../x' }, 'de')).toEqual({ kind: 'refused', reason: 'outside' })
    expect(await updateTicket(environment, config, path, hash, { kind: 'addReference', path: 'notes: 1.md' }, 'de')).toEqual({ kind: 'refused', reason: 'unsupported' })
    await put('.scratch/a/spec.md', '# A')
    expect(await updateTicket(environment, config, '.scratch/a/spec.md', hashOf('# A'), { kind: 'stage', stage: 'build' }, 'de'))
      .toEqual({ kind: 'refused', reason: 'outside' })
  })

  it('speichert Referenzen ohne Doppel und verknüpft Sessions samt Spalte', async () => {
    await put(path, ticketText('ready-for-agent'))
    let { hash } = await ticketAt(path)
    for (const reference of ['docs/a.md', './docs/a.md', 'b.md']) {
      const result = await updateTicket(environment, config, path, hash, { kind: 'addReference', path: reference }, 'de')
      if (result.kind !== 'saved') throw new Error(result.kind)
      hash = result.ticket.hash
    }
    expect((await ticketAt(path)).references).toEqual(['docs/a.md', 'b.md'])
    const removed = await updateTicket(environment, config, path, hash, { kind: 'removeReference', path: 'docs/a.md' }, 'de')
    if (removed.kind !== 'saved') throw new Error(removed.kind)
    expect(removed.ticket.references).toEqual(['b.md'])
    hash = removed.ticket.hash
    const linked = await updateTicket(environment, config, path, hash, { kind: 'linkSession', sessionId: 's-1', stage: 'build' }, 'de')
    expect(linked).toMatchObject({ kind: 'saved', ticket: { sessions: ['s-1'], stage: 'build' } })
  })

  it('schreibt gleichzeitige Änderungen nacheinander und verliert keine', async () => {
    await put(path, ticketText('ready-for-agent'))
    const { hash } = await ticketAt(path)
    const [tick, link] = await Promise.all([
      updateTicket(environment, config, path, hash, { kind: 'criterion', index: 0, label: 'a', checked: true }, 'de'),
      updateTicket(environment, config, path, hash, { kind: 'linkSession', sessionId: 's-1' }, 'de')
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
    const removed = await updateTicket(environment, config, path, hash, { kind: 'removeCriterion', index: 1, label: before.criteria[1]!.label }, 'de')
    if (removed.kind !== 'saved') throw new Error(removed.kind)
    expect(removed.ticket.criteria.map(({ label }) => label)).toEqual(['neu', 'a'])
    expect(await updateTicket(environment, config, path, removed.ticket.hash, { kind: 'criterion', index: 0, label: 'weg', checked: true }, 'de'))
      .toEqual({ kind: 'refused', reason: 'gone' })
  })

  it('legt Tickets mit freier Nummer an, ohne etwas zu überschreiben', async () => {
    await put('.scratch/a/spec.md', '# A')
    await put('.scratch/a/issues/07-alt.md', '# 07: Alt')
    const results = await Promise.all([1, 2, 3].map(() =>
      createTicket(environment, config, { feature: 'a', title: 'Neu', type: 'task', description: 'D' }, 'de')))
    expect(results.map(({ kind }) => kind)).toEqual(['created', 'created', 'created'])
    expect((await readdir(join(environment, '.scratch/a/issues'))).sort()).toEqual(['07-alt.md', '08-neu.md', '09-neu.md', '10-neu.md'])
    // Auch mit verschiedenen Namen gleichzeitig: jede Nummer nur einmal.
    await Promise.all(['Eins', 'Zwei', 'Drei'].map((title) =>
      createTicket(environment, config, { feature: 'a', title, type: 'task', description: '' }, 'de')))
    const numbers = (await readdir(join(environment, '.scratch/a/issues'))).map((name) => name.slice(0, 2))
    expect(new Set(numbers).size).toBe(numbers.length)
    const created = await ticketAt('.scratch/a/issues/08-neu.md')
    expect(created).toMatchObject({ status: 'needs-triage', title: 'Neu', description: 'D', type: 'task' })
    expect(columnOf(created, config)).toBe('inbox')
  })

  it('legt einen Bug mit seinen Abschnitten und Kriterien für die Behebung an', async () => {
    await put('.scratch/a/spec.md', '# A')
    const bug = { actual: 'Stürzt ab.', expected: 'Öffnet die Datei.', steps: '1. Datei öffnen' }
    expect(await createTicket(environment, config, { feature: 'a', title: 'Absturz', type: 'bug', description: bug.actual, bug }, 'de'))
      .toEqual({ kind: 'created', path: '.scratch/a/issues/01-absturz.md' })
    const text = await readFile(join(environment, '.scratch/a/issues/01-absturz.md'), 'utf8')
    expect(text).toContain('## Was passiert\n\nStürzt ab.\n\n## Was passieren sollte\n\nÖffnet die Datei.\n\n## Schritte zum Nachstellen\n\n1. Datei öffnen\n')
    const created = await ticketAt('.scratch/a/issues/01-absturz.md')
    expect(created).toMatchObject({ type: 'bug', status: 'needs-triage', description: 'Stürzt ab.' })
    expect(created.criteria.map(({ label }) => label)).toEqual(bugCriteria.de)
    // Englisch: englische Überschriften.
    await createTicket(environment, config, { feature: 'a', title: 'Crash', type: 'bug', description: '', bug }, 'en')
    expect(await readFile(join(environment, '.scratch/a/issues/02-crash.md'), 'utf8')).toContain('## Steps to reproduce')
    // Erwartet und Schritte sind optional: ohne sie keine Abschnitte und kein Kriterium zu den Schritten.
    await createTicket(environment, config, { feature: 'a', title: 'Kurz', type: 'bug', description: 'Hängt.', bug: { actual: 'Hängt.', expected: '', steps: ' ' } }, 'de')
    const short = await readFile(join(environment, '.scratch/a/issues/03-kurz.md'), 'utf8')
    expect(short).toContain('## Was passiert\n\nHängt.\n\n## Abnahmekriterien')
    expect(short).not.toContain('Was passieren sollte')
    expect((await ticketAt('.scratch/a/issues/03-kurz.md')).criteria.map(({ label }) => label)).toEqual(bugCriteria.de.slice(0, 1))
  })

  it('legt mit Session zum Feature das Ticket „Erstes Konzept“ an, ohne Session nicht', async () => {
    expect(await createFeature(environment, config, { slug: 'mit', title: 'Mit', description: '' }, 'de'))
      .toEqual({ kind: 'created', path: '.scratch/mit', ticket: '.scratch/mit/issues/01-erstes-konzept.md' })
    const first = await ticketAt('.scratch/mit/issues/01-erstes-konzept.md')
    expect(first).toMatchObject({ title: 'Erstes Konzept', type: 'grilling', status: 'needs-triage' })
    expect(first.criteria.map(({ checked }) => checked)).toEqual([false, false, false])
    // Beim Ergänzen eines Teilzustands entsteht kein zweites.
    const again = await createFeature(environment, config, { slug: 'mit', title: 'Mit', description: '', complete: true }, 'en')
    expect(again).toEqual({ kind: 'created', path: '.scratch/mit' })
    expect(await readdir(join(environment, '.scratch/mit/issues'))).toEqual(['01-erstes-konzept.md'])

    expect(await createFeature(environment, { ...config, featureSession: false }, { slug: 'ohne', title: 'Ohne', description: '' }, 'en'))
      .toEqual({ kind: 'created', path: '.scratch/ohne' })
    expect(await readdir(join(environment, '.scratch/ohne/issues'))).toEqual([])
  })

  it('legt ein Feature an, auch mit fehlendem Basisordner, und lässt Vorhandenes stehen', async () => {
    const other = { ...config, root: 'docs/features', featureSession: false }
    expect(await createFeature(environment, other, { slug: 'neu', title: 'Neu', description: 'Kurz.' }, 'de')).toEqual({ kind: 'created', path: 'docs/features/neu' })
    const spec = await readFile(join(environment, 'docs/features/neu/spec.md'), 'utf8')
    expect(spec).toContain('title: "Neu"')
    expect(spec).toContain('Kurz.')
    expect((await readWorkflow(environment, 'docs/features')).features.map(({ id }) => id)).toEqual(['neu'])

    await put('docs/features/alt/notiz.md', 'bleibt')
    expect(await createFeature(environment, other, { slug: 'alt', title: 'Alt', description: '' }, 'de')).toEqual({ kind: 'exists', path: 'docs/features/alt' })
    expect(await readdir(join(environment, 'docs/features/alt'))).toEqual(['notiz.md'])
    // Der Weg aus einem Teilzustand ergänzt nur.
    expect(await createFeature(environment, other, { slug: 'alt', title: 'Alt', description: '', complete: true }, 'de')).toEqual({ kind: 'created', path: 'docs/features/alt' })
    expect((await readdir(join(environment, 'docs/features/alt'))).sort()).toEqual(['issues', 'notiz.md', 'spec.md'])
    expect(await readFile(join(environment, 'docs/features/alt/notiz.md'), 'utf8')).toBe('bleibt')

    expect(await createFeature(environment, other, { slug: 'Groß', title: 'x', description: '' }, 'de')).toEqual({ kind: 'invalid', reason: 'name' })
    expect(await createFeature(environment, other, { slug: 'con', title: 'x', description: '' }, 'de')).toEqual({ kind: 'invalid', reason: 'reserved' })
    expect(await createFeature(environment, { ...config, root: '../x' }, { slug: 'a', title: 'x', description: '' }, 'de')).toEqual({ kind: 'invalid', reason: 'root' })
  })
})

describe('Archiv und eingestellte Features', () => {
  it('archiviert jedes Ticket und stellt den vorherigen Status samt Kommentar wieder her', async () => {
    const path = '.scratch/a/issues/01-eins.md'
    const original = ticketText('needs-info — wartet auf Nutzer')
    await put(path, original)
    let ticket = await ticketAt(path)
    const archived = await updateTicket(environment, config, path, ticket.hash, { kind: 'archive' }, 'de')
    expect(archived).toMatchObject({ kind: 'saved', ticket: { status: 'archived', archivedFrom: 'needs-info — wartet auf Nutzer' } })
    ticket = await ticketAt(path)
    // Archiviert: weder verschieben noch schließen.
    expect(await updateTicket(environment, config, path, ticket.hash, { kind: 'stage', stage: 'build' }, 'de')).toEqual({ kind: 'refused', reason: 'column' })
    expect(await updateTicket(environment, config, path, ticket.hash, { kind: 'resolve' }, 'de')).toEqual({ kind: 'refused', reason: 'closed' })
    expect(await updateTicket(environment, config, path, ticket.hash, { kind: 'restore' }, 'de')).toMatchObject({ kind: 'saved', ticket: { status: 'needs-info' } })
    expect(await readFile(join(environment, path), 'utf8')).toBe(original)
  })

  it('stellt ein Feature ein: offene Tickets werden wontfix, dann bekommt spec.md den Status', async () => {
    await put('.scratch/a/spec.md', '# Alpha\n\nText.\n')
    await put('.scratch/a/issues/01-eins.md', ticketText('needs-triage'))
    await put('.scratch/a/issues/02-zwei.md', ticketText('resolved').replace('01: Eins', '02: Zwei'))
    await put('.scratch/a/issues/03-drei.md', ticketText('archived').replace('01: Eins', '03: Drei'))
    const result = await setFeatureSunset(environment, config, { feature: 'a', reason: 'Ersetzt  durch B' }, 'de')
    expect(result).toEqual({ kind: 'saved', tickets: 1 })
    const one = await readFile(join(environment, '.scratch/a/issues/01-eins.md'), 'utf8')
    expect(one).toContain('**Status:** wontfix')
    expect(one).toMatch(/## Comments\n\nalt\n- \d{4}-\d{2}-\d{2}: Auf wontfix gesetzt, weil das Feature eingestellt wurde \(Ersetzt durch B\)\. Status vorher: needs-triage\.\n$/)
    expect((await ticketAt('.scratch/a/issues/02-zwei.md')).status).toBe('resolved')
    expect((await ticketAt('.scratch/a/issues/03-drei.md')).status).toBe('archived')
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8')).toBe('# Alpha\n\n**Status:** sunset\n**Sunset reason:** Ersetzt durch B\n\nText.\n')
    const feature = (await readWorkflow(environment, '.scratch')).features[0]!
    expect(feature).toMatchObject({ sunset: true, sunsetReason: 'Ersetzt durch B' })

    // Keine neue Arbeit im eingestellten Feature.
    expect(await createTicket(environment, config, { feature: 'a', title: 'Neu', type: 'task', description: '' }, 'de'))
      .toEqual({ kind: 'invalid', reason: 'sunset' })

    // Wiederbeleben: aktiv, ohne Grund; wontfix bleibt.
    expect(await setFeatureSunset(environment, config, { feature: 'a' }, 'de')).toEqual({ kind: 'saved', tickets: 0 })
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8')).toBe('# Alpha\n\n**Status:** active\n\nText.\n')
    expect((await readWorkflow(environment, '.scratch')).features[0]).toMatchObject({ sunset: false, sunsetReason: '' })
    expect((await ticketAt('.scratch/a/issues/01-eins.md')).status).toBe('wontfix')
  })

  it('legt beim Einstellen eine fehlende spec.md an und weist fremde Features ab', async () => {
    await put('.scratch/b/issues/01-eins.md', ticketText('ready-for-agent'))
    expect(await setFeatureSunset(environment, config, { feature: 'b', reason: '' }, 'en')).toEqual({ kind: 'saved', tickets: 1 })
    const spec = await readFile(join(environment, '.scratch/b/spec.md'), 'utf8')
    expect(spec).toContain('**Status:** sunset')
    expect(spec).not.toContain('Sunset reason')
    expect(await readFile(join(environment, '.scratch/b/issues/01-eins.md'), 'utf8')).toContain('Previous status: ready-for-agent.')
    expect(await setFeatureSunset(environment, config, { feature: 'fehlt', reason: '' }, 'de')).toEqual({ kind: 'refused', reason: 'gone' })
    expect(await setFeatureSunset(environment, config, { feature: '../x', reason: '' }, 'de')).toEqual({ kind: 'refused', reason: 'outside' })
  })
})

describe('Feature bearbeiten', () => {
  it('schreibt Name und Beschreibung nur auf den gelesenen Stand und legt eine fehlende spec.md an', async () => {
    await put('.scratch/a/spec.md', '# Alpha\n\nErstes Feature.\n')
    let feature = (await readWorkflow(environment, '.scratch')).features[0]!
    const input = { feature: 'a', hash: feature.specHash, title: 'Alpha 2', description: 'Neu.' }
    // Inzwischen geändert: bleibt, wie es ist.
    await put('.scratch/a/spec.md', '# Alpha\n\nErstes Feature.\n\nVon außen.\n')
    expect(await editFeature(environment, config, input, 'de')).toEqual({ kind: 'changed' })
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8')).toContain('Von außen.')
    feature = (await readWorkflow(environment, '.scratch')).features[0]!
    expect(await editFeature(environment, config, { ...input, hash: feature.specHash }, 'de')).toEqual({ kind: 'saved' })
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8'))
      .toBe('---\ntitle: "Alpha 2"\ndescription: Neu.\n---\n\n# Alpha 2\n\nErstes Feature.\n\nVon außen.\n')

    await put('.scratch/b/issues/01-eins.md', ticketText('needs-triage'))
    expect(await editFeature(environment, config, { feature: 'b', hash: '', title: 'Beta', description: '' }, 'de')).toEqual({ kind: 'saved' })
    expect((await readWorkflow(environment, '.scratch')).features.find(({ id }) => id === 'b')).toMatchObject({ title: 'Beta', hasSpec: true })
    expect(await editFeature(environment, config, { feature: 'fehlt', hash: '', title: 'X', description: '' }, 'de')).toEqual({ kind: 'refused', reason: 'gone' })
  })
})

describe('Einstellungen je Umgebung', () => {
  it('speichert und lädt je Umgebung', async () => {
    const file = join(temp, 'workflow.json')
    expect(workflowConfig(file, '/a', 'en').columns[0]!.title).toBe('Inbox')
    saveWorkflowConfig(file, '/a', { ...config, root: 'docs/features' }, 'de')
    expect(workflowConfig(file, '/a', 'de').root).toBe('docs/features')
    expect(workflowConfig(file, '/b', 'de').root).toBe('.scratch')
  })
})
