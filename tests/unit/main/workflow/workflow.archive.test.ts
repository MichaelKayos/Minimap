import { entryPath } from '@src/shared/brands'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createFeature } from '@src/main/workflow/write-feature'
import { editFeature, linkFeatureSession, unlinkFeatureSession } from '@src/main/workflow/write-spec'
import { setFeatureSunset } from '@src/main/workflow/write-sunset'
import { createTicket, updateTicket } from '@src/main/workflow/write-ticket'
import { sid, sids } from '@tests/fakes/session-id'
import {
  config,
  environment,
  put,
  readWorkflow,
  ticketAt,
  ticketText,
  useWorkflowEnvironment,
  write
} from './workflow.testutil'

useWorkflowEnvironment()

describe('Archiv und eingestellte Features', () => {
  it('archiviert jedes Ticket und stellt den vorherigen Status samt Kommentar wieder her', async () => {
    const path = entryPath('.scratch/a/issues/01-eins.md')
    const original = ticketText('needs-info — wartet auf Nutzer')
    await put(path, original)
    let ticket = await ticketAt(path)
    const archived = await updateTicket(write(), path, ticket.hash, { kind: 'archive' })
    expect(archived).toMatchObject({
      kind: 'saved',
      ticket: { status: 'archived', archivedFrom: 'needs-info — wartet auf Nutzer' }
    })
    ticket = await ticketAt(path)
    // Archiviert: weder verschieben noch schließen.
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'stage', stage: 'build' })).toEqual({
      kind: 'refused',
      reason: 'column'
    })
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'resolve' })).toEqual({
      kind: 'refused',
      reason: 'closed'
    })
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'restore' })).toMatchObject({
      kind: 'saved',
      ticket: { status: 'needs-info' }
    })
    expect(await readFile(join(environment, path), 'utf8')).toBe(original)
  })

  it('stellt ein Feature ein: offene Tickets werden wontfix, dann bekommt spec.md den Status', async () => {
    await put('.scratch/a/spec.md', '# Alpha\n\nText.\n')
    await put('.scratch/a/issues/01-eins.md', ticketText('needs-triage'))
    await put('.scratch/a/issues/02-zwei.md', ticketText('resolved').replace('01: Eins', '02: Zwei'))
    await put('.scratch/a/issues/03-drei.md', ticketText('archived').replace('01: Eins', '03: Drei'))
    const result = await setFeatureSunset(write(), { feature: 'a', reason: 'Ersetzt  durch B' })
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
    expect(await createTicket(write(), { feature: 'a', title: 'Neu', type: 'task', description: '' })).toEqual({
      kind: 'invalid',
      reason: 'sunset'
    })

    // Wiederbeleben: aktiv, ohne Grund; wontfix bleibt.
    expect(await setFeatureSunset(write(), { feature: 'a' })).toEqual({ kind: 'saved', tickets: 0 })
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
    expect(await setFeatureSunset(write({ language: 'en' }), { feature: 'b', reason: '' })).toEqual({
      kind: 'saved',
      tickets: 1
    })
    const spec = await readFile(join(environment, '.scratch/b/spec.md'), 'utf8')
    expect(spec).toContain('**Status:** sunset')
    expect(spec).not.toContain('Sunset reason')
    expect(await readFile(join(environment, '.scratch/b/issues/01-eins.md'), 'utf8')).toContain(
      'Previous status: ready-for-agent.'
    )
    expect(await setFeatureSunset(write(), { feature: 'fehlt', reason: '' })).toEqual({
      kind: 'refused',
      reason: 'gone'
    })
    expect(await setFeatureSunset(write(), { feature: '../x', reason: '' })).toEqual({
      kind: 'refused',
      reason: 'outside'
    })
  })

  it('verliert keine Änderung an spec.md zwischen Lesen und Schreiben (architecture/25)', async () => {
    const spec = join(environment, '.scratch/a/spec.md')
    await put('.scratch/a/spec.md', '# Alpha\n\nText.\n')
    const writeText = environmentFiles.writeText
    // Jemand ändert spec.md, nachdem die App sie gelesen hat, und bevor sie ersetzt.
    vi.spyOn(environmentFiles, 'writeText').mockImplementationOnce(async (at, entry, text, expect) => {
      await writeFile(spec, '# Alpha\n\nText.\n\nVon außen.\n')
      return writeText(at, entry, text, expect)
    })
    expect(await setFeatureSunset(write(), { feature: 'a', reason: 'Alt' })).toEqual({ kind: 'saved', tickets: 0 })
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
    expect(await setFeatureSunset(write(), { feature: 'a', reason: '' })).toEqual({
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
    const path = entryPath('.scratch/a/issues/01-eins.md')
    const original = ticketText('ready-for-agent — mit Kommentar').replace(/- \[ \]/g, '- [x]')
    await put(path, original)
    let ticket = await ticketAt(path)
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'resolve' })).toMatchObject({
      kind: 'saved',
      ticket: { status: 'resolved', resolvedFrom: 'ready-for-agent — mit Kommentar' }
    })
    ticket = await ticketAt(path)
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'reopen' })).toMatchObject({
      kind: 'saved',
      ticket: { status: 'ready-for-agent', resolvedFrom: '' }
    })
    expect(await readFile(join(environment, path), 'utf8')).toBe(original)
    // Ohne gemerkten Status: needs-triage. Ein offenes Ticket bleibt, wie es ist.
    await put(path, ticketText('resolved'))
    ticket = await ticketAt(path)
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'reopen' })).toMatchObject({
      kind: 'saved',
      ticket: { status: 'needs-triage' }
    })
    ticket = await ticketAt(path)
    const before = await readFile(join(environment, path), 'utf8')
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'reopen' })).toMatchObject({ kind: 'saved' })
    expect(await readFile(join(environment, path), 'utf8')).toBe(before)
  })

  it('lässt ein Ticket in der Triage in der Spalte seines Status (workflow-board/44)', async () => {
    const path = entryPath('.scratch/a/issues/01-eins.md')
    await put(path, ticketText('needs-triage'))
    let ticket = await ticketAt(path)
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'stage', stage: 'build' })).toEqual({
      kind: 'refused',
      reason: 'triage'
    })
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'stage', stage: 'clarify' })).toEqual({
      kind: 'refused',
      reason: 'triage'
    })
    // Auch die Spalte beim Verknüpfen einer Session bleibt.
    ticket = await ticketAt(path)
    expect(
      await updateTicket(write(), path, ticket.hash, { kind: 'linkSession', sessionId: sid('s1'), stage: 'build' })
    ).toMatchObject({ kind: 'saved', ticket: { stage: '', sessions: ['s1'] } })
  })

  it('merkt beim Einstellen den Status je Ticket und setzt ihn beim Wiederbeleben auf Wunsch zurück', async () => {
    await put('.scratch/a/spec.md', '# Alpha\n\nText.\n')
    const one = ticketText('needs-info — fragt')
    await put('.scratch/a/issues/01-eins.md', one)
    await put('.scratch/a/issues/02-zwei.md', ticketText('ready-for-agent').replace('01: Eins', '02: Zwei'))
    await put('.scratch/a/issues/03-drei.md', ticketText('wontfix').replace('01: Eins', '03: Drei'))
    expect(await setFeatureSunset(write(), { feature: 'a', reason: '' })).toEqual({ kind: 'saved', tickets: 2 })
    expect(await ticketAt('.scratch/a/issues/01-eins.md')).toMatchObject({
      status: 'wontfix',
      sunsetFrom: 'needs-info — fragt'
    })
    expect((await ticketAt('.scratch/a/issues/03-drei.md')).sunsetFrom).toBe('')
    // Ohne Zurücksetzen bleiben die Tickets wontfix und behalten sunset_from.
    expect(await setFeatureSunset(write(), { feature: 'a' })).toEqual({ kind: 'saved', tickets: 0 })
    expect((await ticketAt('.scratch/a/issues/02-zwei.md')).sunsetFrom).toBe('ready-for-agent')
    await setFeatureSunset(write(), { feature: 'a', reason: '' })
    expect(await setFeatureSunset(write(), { feature: 'a', restoreTickets: true })).toEqual({
      kind: 'saved',
      tickets: 2
    })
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
      await createFeature(write({ config: { ...config, featureSession: false } }), {
        slug: 'mit',
        title: 'Mit',
        description: '',
        startSession: true
      })
    ).toEqual({ kind: 'created', path: '.scratch/mit', ticket: '.scratch/mit/issues/01-erstes-konzept.md' })
    expect(await createFeature(write(), { slug: 'ohne', title: 'Ohne', description: '', startSession: false })).toEqual(
      { kind: 'created', path: '.scratch/ohne' }
    )
  })
})

describe('Feature bearbeiten', () => {
  it('schreibt Name und Beschreibung nur auf den gelesenen Stand und legt eine fehlende spec.md an', async () => {
    await put('.scratch/a/spec.md', '# Alpha\n\nErstes Feature.\n')
    let feature = (await readWorkflow(environmentFiles, environment, '.scratch')).features[0]!
    const input = { feature: 'a', hash: feature.specHash, title: 'Alpha 2', description: 'Neu.' }
    // Inzwischen geändert: bleibt, wie es ist.
    await put('.scratch/a/spec.md', '# Alpha\n\nErstes Feature.\n\nVon außen.\n')
    expect(await editFeature(write(), input)).toEqual({ kind: 'changed' })
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8')).toContain('Von außen.')
    feature = (await readWorkflow(environmentFiles, environment, '.scratch')).features[0]!
    expect(await editFeature(write(), { ...input, hash: feature.specHash })).toEqual({ kind: 'saved' })
    expect(await readFile(join(environment, '.scratch/a/spec.md'), 'utf8')).toBe(
      '---\ntitle: "Alpha 2"\ndescription: Neu.\n---\n\n# Alpha 2\n\nErstes Feature.\n\nVon außen.\n'
    )

    await put('.scratch/b/issues/01-eins.md', ticketText('needs-triage'))
    expect(await editFeature(write(), { feature: 'b', hash: '', title: 'Beta', description: '' })).toEqual({
      kind: 'saved'
    })
    expect(
      (await readWorkflow(environmentFiles, environment, '.scratch')).features.find(({ id }) => id === 'b')
    ).toMatchObject({ title: 'Beta', hasSpec: true })
    expect(await editFeature(write(), { feature: 'fehlt', hash: '', title: 'X', description: '' })).toEqual({
      kind: 'refused',
      reason: 'gone'
    })
  })
})

describe('Session ans Feature (sessions/54)', () => {
  const specOf = (id: string): Promise<string> => readFile(join(environment, '.scratch', id, 'spec.md'), 'utf8')

  it('ergänzt sessions: auf dem Stand beim Schreiben, auch nach einer Änderung von außen', async () => {
    await put('.scratch/a/spec.md', '---\ntitle: "Alpha"\n---\n\n# Alpha\n')
    await readWorkflow(environmentFiles, environment, '.scratch')
    await put('.scratch/a/spec.md', '---\ntitle: "Alpha"\n---\n\n# Alpha\n\nVon außen.\n')
    expect(await linkFeatureSession(write(), { feature: 'a', sessionId: sid('s-1') })).toEqual({ kind: 'saved' })
    expect(await linkFeatureSession(write(), { feature: 'a', sessionId: sid('s-2') })).toEqual({ kind: 'saved' })
    expect(await linkFeatureSession(write(), { feature: 'a', sessionId: sid('s-1') })).toEqual({ kind: 'saved' })
    expect(await specOf('a')).toBe('---\ntitle: "Alpha"\nsessions: ["s-1","s-2"]\n---\n\n# Alpha\n\nVon außen.\n')
    const [alpha] = (await readWorkflow(environmentFiles, environment, '.scratch')).features
    expect(alpha).toMatchObject({ id: 'a', sessions: ['s-1', 's-2'] })
  })

  it('legt eine fehlende spec.md an und lehnt Unbekanntes ab', async () => {
    await put('.scratch/b/issues/01-eins.md', ticketText('needs-triage'))
    expect(await linkFeatureSession(write(), { feature: 'b', sessionId: sid('s-1') })).toEqual({ kind: 'saved' })
    expect(await specOf('b')).toContain('sessions: ["s-1"]')
    expect(await linkFeatureSession(write(), { feature: 'fehlt', sessionId: sid('s-1') })).toEqual({
      kind: 'refused',
      reason: 'gone'
    })
    expect(await linkFeatureSession(write(), { feature: '../b', sessionId: sid('s-1') })).toEqual({
      kind: 'refused',
      reason: 'outside'
    })
  })

  it('löst eine Session wieder (sessions/55): unter allen IDs, ohne spec.md nichts zu tun', async () => {
    await put('.scratch/a/spec.md', '---\ntitle: "Alpha"\nsessions: ["s-1","alt","s-2"]\n---\n\n# Alpha\n')
    await readWorkflow(environmentFiles, environment, '.scratch')
    expect(await unlinkFeatureSession(write(), { feature: 'a', sessionIds: sids('s-9', 'alt', 's-1') })).toEqual({
      kind: 'saved'
    })
    expect(await specOf('a')).toBe('---\ntitle: "Alpha"\nsessions: ["s-2"]\n---\n\n# Alpha\n')
    await put('.scratch/b/issues/01-eins.md', ticketText('needs-triage'))
    await readWorkflow(environmentFiles, environment, '.scratch')
    expect(await unlinkFeatureSession(write(), { feature: 'b', sessionIds: sids('s-1') })).toEqual({ kind: 'saved' })
    expect(await unlinkFeatureSession(write(), { feature: '../b', sessionIds: sids('s-1') })).toEqual({
      kind: 'refused',
      reason: 'outside'
    })
  })
})
