import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
import { absolutePath, entryPath } from '@src/shared/brands'
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { workflow } from '@src/shared/contract/workflow'
import { columnOf } from '@src/shared/workflow/board'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createAppData } from '@src/main/adapters/app-data'
import { workflowConfig, saveWorkflowConfig } from '@src/main/workflow/config-store'
import { readTicketImage } from '@src/main/workflow/images'
import { createFeature } from '@src/main/workflow/write-feature'
import { assignEpic, editFeature } from '@src/main/workflow/write-spec'
import { createTicket, updateTicket } from '@src/main/workflow/write-ticket'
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
    const results = await assignEpic(write(), { epic: 'welt', features: [{ feature: 'a', hash: hashes['a']! }] })
    expect(results).toEqual([{ feature: 'a', result: { kind: 'saved' } }])
    expect(await specOf('a')).toBe(
      '---\ntitle:   "Alpha  eins"\ndescription: Erstes Feature.\nepic: "welt"\n---\n\n# Alpha eins\n\nText.\n'
    )
    expect((await readWorkflow(environmentFiles, environment, '.scratch')).features[0]!.epic).toBe('welt')

    // Ein anderes Epic ersetzt die Zeile, „kein Epic“ entfernt sie: danach steht die Datei wieder wie am Anfang.
    await assignEpic(write(), { epic: 'meer', features: [{ feature: 'a', hash: (await hashesOf())['a']! }] })
    expect(await specOf('a')).toContain('epic: "meer"')
    await assignEpic(write(), { epic: '', features: [{ feature: 'a', hash: (await hashesOf())['a']! }] })
    expect(await specOf('a')).toBe(original)
  })

  it('ändert eine spec.md ohne title: nicht (die Überschrift bleibt Quelle des Namens)', async () => {
    await put('.scratch/a/spec.md', '# Nur Überschrift\n\nText.\n')
    await assignEpic(write(), { epic: 'welt', features: [{ feature: 'a', hash: (await hashesOf())['a']! }] })
    expect(await specOf('a')).toBe('---\nepic: "welt"\n---\n\n# Nur Überschrift\n\nText.\n')
  })

  it('legt für ein Feature ohne spec.md eine mit Titel, Beschreibung und Epic an; beim Entfernen bleibt es ohne', async () => {
    await put('.scratch/b/issues/01-eins.md', ticketText('needs-triage'))
    expect(await assignEpic(write(), { epic: '', features: [{ feature: 'b', hash: '' }] })).toEqual([
      { feature: 'b', result: { kind: 'saved' } }
    ])
    await expect(specOf('b')).rejects.toThrow()

    expect(await assignEpic(write(), { epic: 'welt', features: [{ feature: 'b', hash: '' }] })).toEqual([
      { feature: 'b', result: { kind: 'saved' } }
    ])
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
    const results = await assignEpic(write(), {
      epic: 'welt',
      features: [
        { feature: 'a', hash: hashes['a']! },
        { feature: 'b', hash: hashes['b']! },
        { feature: 'c', hash: hashes['c']! },
        { feature: 'fehlt', hash: '' }
      ]
    })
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
    const results = await assignEpic(write(), { epic: '', features: members })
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
      await createFeature(write({ config: noSession }), {
        slug: 'teil',
        title: 'Teil eins',
        description: '',
        complete: true,
        epic: 'welt'
      })
    ).toEqual({ kind: 'created', path: '.scratch/teil' })
    expect(await specOf('teil')).toBe('---\ntitle:   "Teil  eins"\nepic: "welt"\n---\n\n# Teil eins\n\nText.\n')
    // Ohne epic bleibt die Datei, wie sie ist.
    expect(
      await createFeature(write({ config: noSession }), {
        slug: 'teil',
        title: 'Teil eins',
        description: '',
        complete: true
      })
    ).toEqual({ kind: 'created', path: '.scratch/teil' })
    expect(await specOf('teil')).toContain('epic: "welt"')
  })

  it('legt ein neues Feature mit epic: an und ändert Feature bearbeiten die Zeile nur, wenn epic mitkommt', async () => {
    expect(
      await createFeature(write({ config: noSession }), {
        slug: 'neu',
        title: 'Neu',
        description: 'Kurz.',
        epic: 'welt'
      })
    ).toEqual({ kind: 'created', path: '.scratch/neu' })
    expect(await specOf('neu')).toBe(
      '---\ntitle: "Neu"\ndescription: "Kurz."\nepic: "welt"\n---\n\n# Neu\n\n## Tickets\n\n[issues/](issues/)\n'
    )

    const edit = (extra: { epic?: string }) =>
      hashesOf().then((hashes) =>
        editFeature(write({ config: noSession }), {
          feature: 'neu',
          hash: hashes['neu']!,
          title: 'Neu 2',
          description: 'Kurz.',
          ...extra
        })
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
      await editFeature(write(), { feature: 'b', hash: '', title: 'Beta', description: 'Kurz.', epic: 'welt' })
    ).toEqual({ kind: 'saved' })
    expect(await specOf('b')).toContain('epic: "welt"')
  })
})

describe('Einstellungen je Umgebung', () => {
  it('speichert und lädt je Umgebung', async () => {
    const file = jsonBoardConfig(createAppData((name) => join(temp, name)))
    expect(workflowConfig(file, absolutePath('/a'), 'en').columns[0]!.title).toBe('Inbox')
    saveWorkflowConfig(file, absolutePath('/a'), { ...config, root: 'docs/features' }, 'de')
    expect(workflowConfig(file, absolutePath('/a'), 'de').root).toBe('docs/features')
    expect(workflowConfig(file, absolutePath('/b'), 'de').root).toBe('.scratch')
  })
})

describe('Status von Hand (workflow-board/43)', () => {
  const path = entryPath('.scratch/a/issues/01-eins.md')

  it('setzt das Statuswort, behält den Kommentar und lässt die Karte dem Status folgen', async () => {
    await put(path, '---\nstage: build\n---\n' + ticketText('ready-for-human — wartet auf einen Mac'))
    const ticket = await ticketAt(path)
    expect(columnOf(ticket, config)).toBe('build')
    const result = await updateTicket(write(), path, ticket.hash, { kind: 'status', status: 'needs-info' })
    expect(result).toMatchObject({
      kind: 'saved',
      ticket: { status: 'needs-info', statusText: 'needs-info — wartet auf einen Mac', stage: '' }
    })
    expect(columnOf(await ticketAt(path), config)).toBe('clarify')
    // Derselbe Status ändert nichts.
    const again = await ticketAt(path)
    expect(await updateTicket(write(), path, again.hash, { kind: 'status', status: 'needs-info' })).toMatchObject({
      kind: 'saved',
      ticket: { hash: again.hash }
    })
  })

  it('schreibt nicht über eine parallele Änderung', async () => {
    await put(path, ticketText('needs-triage'))
    const ticket = await ticketAt(path)
    await put(path, ticketText('needs-triage', '\nvon außen\n'))
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'status', status: 'wontfix' })).toMatchObject({
      kind: 'changed'
    })
    expect(await readFile(join(environment, path), 'utf8')).toContain('von außen')
  })

  it('lehnt geschlossene, archivierte und Tickets eingestellter Features ab', async () => {
    for (const status of ['resolved', 'archived']) {
      await put(path, ticketText(status))
      const ticket = await ticketAt(path)
      expect(await updateTicket(write(), path, ticket.hash, { kind: 'status', status: 'needs-triage' })).toEqual({
        kind: 'refused',
        reason: 'closed'
      })
    }
    await put('.scratch/a/spec.md', '# Alpha\n\nStatus: sunset\n')
    await put(path, ticketText('wontfix'))
    const ticket = await ticketAt(path)
    expect(await updateTicket(write(), path, ticket.hash, { kind: 'status', status: 'ready-for-agent' })).toEqual({
      kind: 'refused',
      reason: 'sunset'
    })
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
      await createTicket(write(), {
        feature: 'a',
        title: 'Knopf fehlt',
        type: 'bug',
        description: bug.actual,
        bug,
        images
      })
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
    const result = await createTicket(write(), {
      feature: 'a',
      title: 'Neu',
      type: 'bug',
      description: 'x',
      bug: { ...bug, actual: 'x' },
      images: [{ type: 'image/png', data: png(3) }]
    })
    expect(result).toEqual({ kind: 'created', path: '.scratch/a/issues/02-neu.md' })
    expect(await readFile(join(environment, '.scratch/a/issues/assets/01-alt-1.png'), 'utf8')).toBe('alt')
  })

  it('weist Bilder ohne Bug und mit falschem Inhalt ab und legt nichts an', async () => {
    await mkdir(join(environment, '.scratch/a/issues'), { recursive: true })
    const fake = { type: 'image/png' as const, data: new TextEncoder().encode('<svg/>') }
    expect(
      await createTicket(write(), { feature: 'a', title: 'X', type: 'bug', description: 'x', bug, images: [fake] })
    ).toEqual({ kind: 'invalid', reason: 'image' })
    expect(
      await createTicket(write(), {
        feature: 'a',
        title: 'X',
        type: 'task',
        description: 'x',
        images: [{ type: 'image/png', data: png(1) }]
      })
    ).toEqual({ kind: 'invalid', reason: 'image' })
    expect(await readdir(join(environment, '.scratch/a/issues'))).toEqual([])
  })
})

describe('Neues Ticket in der Spalte seines Status (workflow-board/44)', () => {
  it('schreibt kein stage, auch wenn die Auffangspalte eine andere ist', async () => {
    await mkdir(join(environment, '.scratch/a/issues'), { recursive: true })
    await createTicket(write({ config: { ...config, fallback: 'clarify' } }), {
      feature: 'a',
      title: 'Neu',
      type: 'task',
      description: ''
    })
    const ticket = await ticketAt('.scratch/a/issues/01-neu.md')
    expect(ticket).toMatchObject({ status: 'needs-triage', stage: '' })
    expect(columnOf(ticket, { ...config, fallback: 'clarify' })).toBe('inbox')
  })
})
