import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { changePrototype, createPrototype, readStudio, removePrototype } from '@src/main/studio'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { Prototype } from '@src/shared/studio/prototype-file'
import { sid } from '@tests/fakes/session-id'

const fixtures = join(__dirname, '../../../../fixtures/design-studio')
const prototypes = '.minimap/studio/prototypes'

const fresh: Prototype = {
  id: 'pr-01m9k00000000000aa',
  name: 'Neuer Prototyp',
  createdAt: '2026-12-12T09:00:00.000Z',
  source: { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' }
}

describe('Ablage des Studios (Spike 07, S2, S7, S8)', () => {
  let directory: string
  let env: AbsolutePath

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-studio-')))
    env = absolutePath(join(directory, 'projekt'))
    await mkdir(env)
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  async function put(entry: string, text: string): Promise<void> {
    await mkdir(dirname(join(env, entry)), { recursive: true })
    await writeFile(join(env, entry), text)
  }
  const copy = async (from: string, to: string): Promise<void> => {
    await mkdir(dirname(join(env, to)), { recursive: true })
    await cp(join(fixtures, from), join(env, to))
  }
  const text = (entry: string): Promise<string> => readFile(join(env, entry), 'utf8')

  it('legt mit createExclusive an: derselbe Aufruf ein zweites Mal ergibt exists und keine zweite Datei', async () => {
    const both = await Promise.all([createPrototype(files, env, fresh), createPrototype(files, env, fresh)])
    expect(both.filter((result) => 'ok' in result)).toHaveLength(1)
    expect(both).toContainEqual({ reason: 'exists' })
    expect(await readdir(join(env, prototypes))).toEqual([`${fresh.id}.json`])
  })

  it('liest Studio, neuere Fassung und kaputte Dateien nebeneinander', async () => {
    await copy('studio/prototypes/pr-01m9fh5nt0garhjtdh.json', `${prototypes}/pr-01m9fh5nt0garhjtdh.json`)
    await copy('studio/prototypes/pr-01m9fht620fjwa6c2v.json', `${prototypes}/pr-01m9fht620fjwa6c2v.json`)
    await copy('newer/pr-01m9j9h0k1m2n3p4.json', `${prototypes}/pr-01m9j9h0k1m2n3p4.json`)
    await copy('broken/pr-01m9ja00000000000c.json', `${prototypes}/pr-01m9ja00000000000c.json`)
    await copy('broken/pr-01m9ja00000000000d.json', `${prototypes}/pr-01m9ja00000000000d.json`)
    for (const note of ['an-01m9j631vryj1tbam6.md', 'an-01m9j6fccr5vx1ywcy.md', 'an-01m9j724zga7v0yajd.md'])
      await copy(`studio/notes/${note}`, `.minimap/studio/notes/${note}`)
    await copy('broken/an-01m9ja00000000000a.md', '.minimap/studio/notes/an-01m9ja00000000000a.md')

    const read = await readStudio(files, env, { 'pr-01m9fh5nt0garhjtdh': sid('s-1') })

    expect(read.prototypes.map(({ kind, id }) => [kind, id])).toEqual([
      ['editable', 'pr-01m9fh5nt0garhjtdh'],
      ['editable', 'pr-01m9fht620fjwa6c2v'],
      ['newer', 'pr-01m9j9h0k1m2n3p4']
    ])
    expect(read.prototypes[0]).toMatchObject({ name: 'Kundenliste', session: sid('s-1') })
    expect(read.prototypes[2]).toMatchObject({ name: 'Kundenportal (Storybook)', schemaVersion: 3 })
    expect(read.problems).toEqual([
      { file: 'pr-01m9ja00000000000c.json', reason: 'conflicted' },
      { file: 'pr-01m9ja00000000000d.json', reason: 'invalid-fields' }
    ])
  })

  it('zählt offene Rückmeldungen je Prototyp, ohne erledigte und kaputte', async () => {
    await copy('studio/prototypes/pr-01m9fh5nt0garhjtdh.json', `${prototypes}/pr-01m9fh5nt0garhjtdh.json`)
    for (const note of ['an-01m9j631vryj1tbam6.md', 'an-01m9j6fccr5vx1ywcy.md', 'an-01m9j724zga7v0yajd.md'])
      await copy(`studio/notes/${note}`, `.minimap/studio/notes/${note}`)
    await copy('broken/an-01m9ja00000000000a.md', '.minimap/studio/notes/an-01m9ja00000000000a.md')
    await copy('studio/prototypes/pr-01m9fht620fjwa6c2v.json', `${prototypes}/pr-01m9fht620fjwa6c2v.json`)
    const read = await readStudio(files, env, {})
    // „open“ und „in-review“ zählen, „resolved“ und die Datei mit Konfliktmarken nicht.
    expect(read.prototypes.map(({ openNotes }) => openNotes)).toEqual([2, 0])
  })

  it('zeigt Clickdummies ohne Prototyp als nicht eingerichtet', async () => {
    await put('.scratch/kunden/prototype/kundenliste/clickdummy.html', '<p>a</p>')
    await put('.scratch/kunden/prototype/detail/clickdummy.html', '<p>b</p>')
    await put('.scratch/kunden/prototype/detail/anderes.html', '<p>c</p>')
    await copy('studio/prototypes/pr-01m9fh5nt0garhjtdh.json', `${prototypes}/pr-01m9fh5nt0garhjtdh.json`)
    const read = await readStudio(files, env, {})
    expect(read.unset).toEqual([
      { path: '.scratch/kunden/prototype/detail/clickdummy.html', area: 'kunden', topic: 'detail' }
    ])
  })

  it('liest nur die Ablage des Fensterordners, nicht die Kopie in einem Worktree (S8)', async () => {
    await copy('studio/prototypes/pr-01m9fh5nt0garhjtdh.json', `${prototypes}/pr-01m9fh5nt0garhjtdh.json`)
    // Ein Worktree neben dem Hauptordner mit einer abweichenden Kopie und einem eigenen Prototyp.
    const worktree = join(directory, 'projekt-kunden')
    await mkdir(join(worktree, prototypes), { recursive: true })
    const changed = JSON.parse(await readFile(join(fixtures, 'studio/prototypes/pr-01m9fh5nt0garhjtdh.json'), 'utf8'))
    await writeFile(
      join(worktree, prototypes, 'pr-01m9fh5nt0garhjtdh.json'),
      JSON.stringify({ ...changed, name: 'Alt' })
    )
    await writeFile(join(worktree, prototypes, `${fresh.id}.json`), JSON.stringify({ ...changed, id: fresh.id }))
    const read = await readStudio(files, env, {})
    expect(read.prototypes.map(({ id, name }) => [id, name])).toEqual([['pr-01m9fh5nt0garhjtdh', 'Kundenliste']])
  })

  it('ändert nur gegen den gelesenen Stand und behält fremde Schlüssel (S2)', async () => {
    const original = {
      ...JSON.parse(await readFile(join(fixtures, 'studio/prototypes/pr-01m9fh5nt0garhjtdh.json'), 'utf8')),
      reviewer_hint: 'von Hand'
    }
    await put(`${prototypes}/pr-01m9fh5nt0garhjtdh.json`, JSON.stringify(original, null, 2))
    const [entry] = (await readStudio(files, env, {})).prototypes
    const stale = await changePrototype(files, env, 'pr-01m9fh5nt0garhjtdh', 'alter-stand', { name: 'Neu' })
    expect(stale).toEqual({ reason: 'changed' })
    const changed = await changePrototype(files, env, 'pr-01m9fh5nt0garhjtdh', entry!.version, { name: 'Neu' })
    expect(changed).toMatchObject({ ok: true })
    expect(JSON.parse(await text(`${prototypes}/pr-01m9fh5nt0garhjtdh.json`))).toMatchObject({
      name: 'Neu',
      reviewer_hint: 'von Hand'
    })
  })

  it('ändert und löscht keine neuere Fassung, die Datei bleibt byte-gleich', async () => {
    const entry = `${prototypes}/pr-01m9j9h0k1m2n3p4.json`
    await copy('newer/pr-01m9j9h0k1m2n3p4.json', entry)
    const before = await readFile(join(env, entry))
    const [shown] = (await readStudio(files, env, {})).prototypes
    expect(shown?.kind).toBe('newer')
    // Die Datei der neueren Fassung trägt keine ID der Fassung 1; das Studio findet sie darüber gar nicht.
    expect(await changePrototype(files, env, 'pr-01m9j9h0k1m2n3p4', shown!.version, { name: 'x' })).toEqual({
      reason: 'gone'
    })
    // Mit einer ID der Fassung 1 und neuerer schema_version: abgelehnt mit newer-version.
    const newerOwn = `${prototypes}/${fresh.id}.json`
    await put(
      newerOwn,
      (await readFile(join(fixtures, 'newer/pr-01m9j9h0k1m2n3p4.json'), 'utf8')).replace(
        'pr-01m9j9h0k1m2n3p4',
        fresh.id
      )
    )
    const ownBefore = await readFile(join(env, newerOwn))
    const version = (await readStudio(files, env, {})).prototypes.find(({ id }) => id === fresh.id)!.version
    expect(await changePrototype(files, env, fresh.id, version, { name: 'x' })).toEqual({ reason: 'newer-version' })
    expect(await removePrototype(files, env, fresh.id, version)).toEqual({ reason: 'newer-version' })
    expect(await readFile(join(env, newerOwn))).toEqual(ownBefore)
    expect(await readFile(join(env, entry))).toEqual(before)
  })

  it('löscht nur gegen den gelesenen Stand', async () => {
    await createPrototype(files, env, fresh)
    const [entry] = (await readStudio(files, env, {})).prototypes
    expect(await removePrototype(files, env, fresh.id, 'alter-stand')).toEqual({ reason: 'changed' })
    expect(await removePrototype(files, env, fresh.id, entry!.version)).toEqual({ ok: true })
    expect(await readdir(join(env, prototypes))).toEqual([])
  })
})

describe('N14: keine Session-, Lauf- oder Konto-IDs, keine absoluten Pfade, keine Query in der Datei', () => {
  // Wie der Scan aus Spike 07 (`01-schema.mjs`).
  const forbidden: [string, RegExp][] = [
    ['UUID', /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i],
    [
      'Schlüssel session/run/account/user',
      /"(session|session_id|run|run_id|account|account_id|user|email|provider)"\s*:/i
    ],
    ['E-Mail', /[\w.+-]+@[\w-]+\.[\w.]+/],
    ['absoluter Pfad', /(^|[\s"'(`])([a-zA-Z]:[\\/]|\/Users\/|\/home\/)/m],
    ['Query oder Fragment', /https?:\/\/[^\s"]*[?#]/],
    ['Zustellstand', /\b(delivery|Wartet|Gesendet|Zurückgehalten|verworfen)\b/]
  ]
  const hits = (text: string): string[] => forbidden.filter(([, pattern]) => pattern.test(text)).map(([label]) => label)

  it('die Muster finden ihre Beispiele (Gegenprobe)', () => {
    expect(hits('"session_id": "3f2a1c9e-1b2d-4c3e-8f9a-0b1c2d3e4f5a"')).toEqual(
      expect.arrayContaining(['UUID', 'Schlüssel session/run/account/user'])
    )
    expect(hits('"path": "C:\\\\Users\\\\x.html"')).toEqual(['absoluter Pfad'])
    expect(hits('"url": "http://localhost:5173/kunden?token=1"')).toEqual(['Query oder Fragment'])
  })

  it('was die App schreibt, enthält nichts davon, auch nach einer Zuordnung', async () => {
    const directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-studio-n14-')))
    try {
      const env = absolutePath(directory)
      await createPrototype(files, env, fresh)
      await createPrototype(files, env, {
        ...fresh,
        id: 'pr-01m9k00000000000ab',
        source: { kind: 'file', path: '.scratch/kunden/prototype/liste/clickdummy.html' }
      })
      for (const name of await readdir(join(directory, prototypes))) {
        expect(hits(await readFile(join(directory, prototypes, name), 'utf8'))).toEqual([])
      }
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('die Beispieldateien enthalten nichts davon', async () => {
    for (const name of await readdir(join(fixtures, 'studio/prototypes'))) {
      expect(hits(await readFile(join(fixtures, 'studio/prototypes', name), 'utf8'))).toEqual([])
    }
  })
})
