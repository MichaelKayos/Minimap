import { absolutePath, entryPath } from '@src/shared/brands'
import { mkdir, readFile, readdir, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { columnOf } from '@src/shared/workflow/board'
import { bugCriteria } from '@src/shared/workflow/prompt'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { sha256OfText } from '@src/main/adapters/node-hash'
import { resolveRoot } from '@src/main/workflow/read'
import { checkReference } from '@src/main/workflow/entries'
import { createFeature } from '@src/main/workflow/write-feature'
import { createTicket, updateTicket } from '@src/main/workflow/write-ticket'
import { sid } from '@tests/fakes/session-id'
import {
  config,
  environment,
  put,
  readWorkflow,
  temp,
  ticketAt,
  ticketText,
  useWorkflowEnvironment,
  write
} from './workflow.testutil'

useWorkflowEnvironment()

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

  it('liest die Formen echter Tracker-Dateien ohne Fehler', async () => {
    // Eine feste Fixture statt der Tickets unter `.scratch/`: Mit dem Backlog wurde der Fall langsamer (infrastructure/24).
    const repo = absolutePath(join(process.cwd(), 'fixtures/workflow-tracker'))
    const snapshot = await readWorkflow(environmentFiles, repo, 'tracker')
    expect(snapshot.problem).toBeUndefined()
    expect(snapshot.unreadable).toEqual([])
    expect(snapshot.features.map(({ id, title, hasSpec, hasMap }) => ({ id, title, hasSpec, hasMap }))).toEqual([
      { id: 'agent-inbox', title: 'Agent inbox', hasSpec: false, hasMap: false },
      { id: 'sessions', title: 'Sitzungen', hasSpec: true, hasMap: false },
      { id: 'terminal', title: 'Terminal', hasSpec: false, hasMap: true }
    ])
    // Jede Datei mit Nummer ist eine Karte, `notiz.md` nicht.
    expect(
      snapshot.tickets.map(({ path, number, title, status, statusText, stage, resolvedFrom, blockedBy }) => ({
        path,
        number,
        title,
        status,
        statusText,
        stage,
        resolvedFrom,
        blockedBy
      }))
    ).toEqual([
      {
        path: 'tracker/agent-inbox/issues/03-spike.md',
        number: '03',
        title: 'Spike: Journal für Inbox-Turns',
        status: 'needs-info',
        statusText: 'needs-info',
        stage: '',
        resolvedFrom: '',
        blockedBy: []
      },
      {
        path: 'tracker/sessions/issues/28-uebergaenge.md',
        number: '28',
        title: 'Übergänge der Größe prüfen',
        status: 'resolved',
        statusText: 'resolved',
        stage: 'build',
        resolvedFrom: 'ready-for-agent',
        blockedBy: []
      },
      {
        path: 'tracker/terminal/issues/04-grundlage.md',
        number: '04',
        title: 'Grundlage',
        status: 'ready-for-agent',
        statusText: 'ready-for-agent',
        stage: '',
        resolvedFrom: '',
        blockedBy: []
      },
      {
        // Statuskommentar: Das Wort vorn zählt. Abhängigkeit über Bereiche (`sessions/28`), `**Früher:**` stört nicht.
        path: 'tracker/terminal/issues/12-abnahme.md',
        number: '12',
        title: 'Abnahme auf beiden Systemen',
        status: 'ready-for-human',
        statusText: 'ready-for-human — Abnahme unter Windows und auf einem Mac',
        stage: '',
        resolvedFrom: '',
        blockedBy: ['04', '05', 'sessions/28', '09']
      }
    ])
  })
})

describe('Schreiben', () => {
  const path = entryPath('.scratch/a/issues/01-eins.md')

  it('setzt stage und lässt den übrigen Inhalt stehen', async () => {
    await put(path, `---\nunbekannt: bleibt\n---\n${ticketText('ready-for-agent')}`)
    const ticket = await ticketAt(path)
    const result = await updateTicket(write(), path, ticket.hash, { kind: 'stage', stage: 'build' })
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
    const result = await updateTicket(write(), path, ticket.hash, { kind: 'stage', stage: 'build' })
    // Der Grund und der Eintrag, keine Meldung des Systems (architecture/52).
    expect(result).toEqual({ kind: 'failed', reason: 'failed', entry: path })
    expect(await readFile(join(environment, path), 'utf8')).toBe(ticketText('ready-for-agent'))
    expect(await readdir(join(environment, '.scratch/a/issues'))).toEqual(['01-eins.md'])
    // Nach dem Fehler geht dasselbe Speichern wieder.
    expect((await updateTicket(write(), path, ticket.hash, { kind: 'stage', stage: 'build' })).kind).toBe('saved')
  })

  it('schreibt nicht über eine parallele Änderung', async () => {
    await put(path, ticketText('ready-for-agent'))
    const ticket = await ticketAt(path)
    await put(path, ticketText('needs-info'))
    const result = await updateTicket(write(), path, ticket.hash, { kind: 'stage', stage: 'build' })
    expect(result).toMatchObject({ kind: 'changed', ticket: { status: 'needs-info' } })
    expect(await readFile(join(environment, path), 'utf8')).toBe(ticketText('needs-info'))
  })

  it('schließt erst mit allen Kriterien und ohne offene Abhängigkeit', async () => {
    await put(path, ticketText('ready-for-agent', '**Blocked by:** 02\n'))
    await put('.scratch/a/issues/02-zwei.md', ticketText('ready-for-agent'))
    let ticket = await ticketAt(path)
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'resolve' })).toEqual({
      kind: 'refused',
      reason: 'criteria'
    })
    for (const index of [0, 1]) {
      const result = await updateTicket(write(), path, ticket.hash, {
        kind: 'criterion',
        index,
        label: ['a', 'b'][index]!,
        checked: true
      })
      if (result.kind !== 'saved') throw new Error(result.kind)
      ticket = result.ticket
    }
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'resolve' })).toEqual({
      kind: 'refused',
      reason: 'blocked'
    })
    await put('.scratch/a/issues/02-zwei.md', ticketText('resolved'))
    const result = await updateTicket(write(), path, ticket.hash, { kind: 'resolve' })
    expect(result).toMatchObject({ kind: 'saved', ticket: { status: 'resolved' } })
    expect(await readFile(join(environment, path), 'utf8')).toContain('**Status:** resolved\n')
  })

  it('verweigert die geschlossene Spalte, Pfade draußen und fremde Dateien', async () => {
    await put(path, ticketText('ready-for-agent'))
    const { hash } = await ticketAt(path)
    expect(await updateTicket(write(), path, hash, { kind: 'stage', stage: 'closed' })).toEqual({
      kind: 'refused',
      reason: 'column'
    })
    expect(await updateTicket(write(), path, hash, { kind: 'addReference', path: '../x' })).toEqual({
      kind: 'refused',
      reason: 'outside'
    })
    expect(await updateTicket(write(), path, hash, { kind: 'addReference', path: 'notes: 1.md' })).toEqual({
      kind: 'refused',
      reason: 'unsupported'
    })
    await put('.scratch/a/spec.md', '# A')
    const spec = entryPath('.scratch/a/spec.md')
    const result = await updateTicket(write(), spec, sha256OfText('# A'), { kind: 'stage', stage: 'build' })
    expect(result).toEqual({ kind: 'refused', reason: 'outside' })
  })

  it('speichert Referenzen ohne Doppel und verknüpft Sessions samt Spalte', async () => {
    await put(path, ticketText('ready-for-agent'))
    let { hash } = await ticketAt(path)
    for (const reference of ['docs/a.md', './docs/a.md', 'b.md']) {
      const result = await updateTicket(write(), path, hash, { kind: 'addReference', path: reference })
      if (result.kind !== 'saved') throw new Error(result.kind)
      hash = result.ticket.hash
    }
    expect((await ticketAt(path)).references).toEqual(['docs/a.md', 'b.md'])
    const removed = await updateTicket(write(), path, hash, { kind: 'removeReference', path: 'docs/a.md' })
    if (removed.kind !== 'saved') throw new Error(removed.kind)
    expect(removed.ticket.references).toEqual(['b.md'])
    hash = removed.ticket.hash
    const linked = await updateTicket(write(), path, hash, {
      kind: 'linkSession',
      sessionId: sid('s-1'),
      stage: 'build'
    })
    expect(linked).toMatchObject({ kind: 'saved', ticket: { sessions: ['s-1'], stage: 'build' } })
  })

  it('schreibt gleichzeitige Änderungen nacheinander und verliert keine', async () => {
    await put(path, ticketText('ready-for-agent'))
    const { hash } = await ticketAt(path)
    const [tick, link] = await Promise.all([
      updateTicket(write(), path, hash, { kind: 'criterion', index: 0, label: 'a', checked: true }),
      updateTicket(write(), path, hash, { kind: 'linkSession', sessionId: sid('s-1') })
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
    const removed = await updateTicket(write(), path, hash, {
      kind: 'removeCriterion',
      index: 1,
      label: before.criteria[1]!.label
    })
    if (removed.kind !== 'saved') throw new Error(removed.kind)
    expect(removed.ticket.criteria.map(({ label }) => label)).toEqual(['neu', 'a'])
    const gone = { kind: 'criterion', index: 0, label: 'weg', checked: true } as const
    expect(await updateTicket(write(), path, removed.ticket.hash, gone)).toEqual({ kind: 'refused', reason: 'gone' })
  })

  it('legt Tickets mit freier Nummer an, ohne etwas zu überschreiben', async () => {
    await put('.scratch/a/spec.md', '# A')
    await put('.scratch/a/issues/07-alt.md', '# 07: Alt')
    const results = await Promise.all(
      [1, 2, 3].map(() => createTicket(write(), { feature: 'a', title: 'Neu', type: 'task', description: 'D' }))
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
        createTicket(write(), { feature: 'a', title, type: 'task', description: '' })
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
      await createTicket(write(), { feature: 'a', title: 'Absturz', type: 'bug', description: bug.actual, bug })
    ).toEqual({ kind: 'created', path: '.scratch/a/issues/01-absturz.md' })
    const text = await readFile(join(environment, '.scratch/a/issues/01-absturz.md'), 'utf8')
    expect(text).toContain(
      '## Was passiert\n\nStürzt ab.\n\n## Was passieren sollte\n\nÖffnet die Datei.\n\n## Schritte zum Nachstellen\n\n1. Datei öffnen\n'
    )
    const created = await ticketAt('.scratch/a/issues/01-absturz.md')
    expect(created).toMatchObject({ type: 'bug', status: 'needs-triage', description: 'Stürzt ab.' })
    expect(created.criteria.map(({ label }) => label)).toEqual(bugCriteria.de)
    // Englisch: englische Überschriften.
    await createTicket(write({ language: 'en' }), { feature: 'a', title: 'Crash', type: 'bug', description: '', bug })
    expect(await readFile(join(environment, '.scratch/a/issues/02-crash.md'), 'utf8')).toContain(
      '## Steps to reproduce'
    )
    // Erwartet und Schritte sind optional: ohne sie keine Abschnitte und kein Kriterium zu den Schritten.
    await createTicket(write(), {
      feature: 'a',
      title: 'Kurz',
      type: 'bug',
      description: 'Hängt.',
      bug: { actual: 'Hängt.', expected: '', steps: ' ' }
    })
    const short = await readFile(join(environment, '.scratch/a/issues/03-kurz.md'), 'utf8')
    expect(short).toContain('## Was passiert\n\nHängt.\n\n## Abnahmekriterien')
    expect(short).not.toContain('Was passieren sollte')
    expect((await ticketAt('.scratch/a/issues/03-kurz.md')).criteria.map(({ label }) => label)).toEqual(
      bugCriteria.de.slice(0, 1)
    )
  })

  it('legt mit Session zum Feature das Ticket „Erstes Konzept“ an, ohne Session nicht', async () => {
    expect(await createFeature(write(), { slug: 'mit', title: 'Mit', description: '' })).toEqual({
      kind: 'created',
      path: '.scratch/mit',
      ticket: '.scratch/mit/issues/01-erstes-konzept.md'
    })
    const first = await ticketAt('.scratch/mit/issues/01-erstes-konzept.md')
    expect(first).toMatchObject({ title: 'Erstes Konzept', type: 'grilling', status: 'needs-triage' })
    expect(first.criteria.map(({ checked }) => checked)).toEqual([false, false, false])
    // Beim Ergänzen eines Teilzustands entsteht kein zweites.
    const again = await createFeature(write({ language: 'en' }), {
      slug: 'mit',
      title: 'Mit',
      description: '',
      complete: true
    })
    expect(again).toEqual({ kind: 'created', path: '.scratch/mit' })
    expect(await readdir(join(environment, '.scratch/mit/issues'))).toEqual(['01-erstes-konzept.md'])

    expect(
      await createFeature(write({ config: { ...config, featureSession: false }, language: 'en' }), {
        slug: 'ohne',
        title: 'Ohne',
        description: ''
      })
    ).toEqual({ kind: 'created', path: '.scratch/ohne' })
    expect(await readdir(join(environment, '.scratch/ohne/issues'))).toEqual([])
  })

  it('legt ein Feature an, auch mit fehlendem Basisordner, und lässt Vorhandenes stehen', async () => {
    const other = { ...config, root: 'docs/features', featureSession: false }
    expect(await createFeature(write({ config: other }), { slug: 'neu', title: 'Neu', description: 'Kurz.' })).toEqual({
      kind: 'created',
      path: 'docs/features/neu'
    })
    const spec = await readFile(join(environment, 'docs/features/neu/spec.md'), 'utf8')
    expect(spec).toContain('title: "Neu"')
    expect(spec).toContain('Kurz.')
    expect((await readWorkflow(environmentFiles, environment, 'docs/features')).features.map(({ id }) => id)).toEqual([
      'neu'
    ])

    await put('docs/features/alt/notiz.md', 'bleibt')
    expect(await createFeature(write({ config: other }), { slug: 'alt', title: 'Alt', description: '' })).toEqual({
      kind: 'exists',
      path: 'docs/features/alt'
    })
    expect(await readdir(join(environment, 'docs/features/alt'))).toEqual(['notiz.md'])
    // Der Weg aus einem Teilzustand ergänzt nur.
    expect(
      await createFeature(write({ config: other }), { slug: 'alt', title: 'Alt', description: '', complete: true })
    ).toEqual({ kind: 'created', path: 'docs/features/alt' })
    expect((await readdir(join(environment, 'docs/features/alt'))).sort()).toEqual(['issues', 'notiz.md', 'spec.md'])
    expect(await readFile(join(environment, 'docs/features/alt/notiz.md'), 'utf8')).toBe('bleibt')

    expect(await createFeature(write({ config: other }), { slug: 'Groß', title: 'x', description: '' })).toEqual({
      kind: 'invalid',
      reason: 'name'
    })
    expect(
      await createFeature(write({ config: other }), { slug: 'ideen', title: 'Ideen', description: '', complete: true })
    ).toEqual({
      kind: 'invalid',
      reason: 'name'
    })
    expect(await createFeature(write({ config: other }), { slug: 'con', title: 'x', description: '' })).toEqual({
      kind: 'invalid',
      reason: 'reserved'
    })
    expect(
      await createFeature(write({ config: { ...config, root: '../x' } }), { slug: 'a', title: 'x', description: '' })
    ).toEqual({ kind: 'invalid', reason: 'root' })
  })
})
