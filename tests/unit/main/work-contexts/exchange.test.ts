import { beforeEach, describe, expect, it } from 'vitest'
import type { AbsolutePath, EntryPath } from '@src/shared/brands'
import { createWorkContexts, type WorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { ExchangePreview, ExchangeSelection } from '@src/shared/work-contexts/exchange'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { memoryFiles, type MemoryFiles } from '@tests/fakes/memory-files'
import { exchangeFiles } from '@tests/fakes/exchange-files'

const here = '/projekt/a'
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

describe('Export der Austauschfassung (Ticket 67)', () => {
  let contexts: WorkContexts
  let memory: MemoryFiles
  let links: Set<string>
  let files: ReturnType<typeof exchangeFiles>
  let folderId: (path: string) => string
  let id: string
  let checkout: string
  const all: ExchangeSelection = { sections: ['requirements', 'decisions', 'notes'], derivations: [] }
  const file = () => new TextDecoder().decode(memory.contents().get(`.minimap/contexts/${id}.md`))
  const preview = async (selection = all) => valueOf(await contexts.exportPreview(here, id, checkout, selection))
  const write = (shown: ExchangePreview, selection = all) =>
    contexts.exportWrite(here, id, checkout, selection, shown.expect)

  beforeEach(async () => {
    folderId = (path) => 'id:' + path
    const facts: FactFiles = {
      kind: async () => undefined,
      readText: async () => undefined,
      realPath: async (path) => path,
      directoryId: async (path) => folderId(path)
    }
    memory = memoryFiles({})
    links = new Set()
    files = exchangeFiles(memory, links)
    contexts = createWorkContexts(memoryWorkContextStore(), facts, Date.now, files)
    const entries = [
      { id: crypto.randomUUID(), section: 'requirements', text: 'Export sicher machen\nmit Vorschau' },
      { id: crypto.randomUUID(), section: 'decisions', text: 'Nur für Agenten lesbar' },
      { id: crypto.randomUUID(), section: 'notes', text: 'Kundendaten privat' }
    ]
    const created = await contexts.as({ kind: 'user' }).create(here, {
      operationId: crypto.randomUUID(),
      title: 'Export',
      entries,
      provenance: { origin: 'user' }
    })
    id = valueOf(created).id
    valueOf(
      await contexts.setSectionRight(here, id, { section: 'requirements', role: 'read', confirm: false, export: true })
    )
    valueOf(
      await contexts.setSectionRight(here, id, { section: 'decisions', role: 'read', confirm: false, export: false })
    )
    valueOf(await contexts.assign(here, id, here))
    checkout = valueOf(await contexts.assignments(here))[0]?.checkoutId ?? ''
  })

  it('zeigt in der Vorschau nur exportierbare Abschnitte und erzeugt keine Datei', async () => {
    const agent = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' } as const
    valueOf(await contexts.grant(here, id, { scope: 'session', use: 'target', recipient: agent }))
    // Verknüpfen erzeugt keine Datei.
    await contexts.link(here, id, { kind: 'branch', ref: 'main' })
    const shown = await preview()
    expect(shown).toMatchObject({
      path: `.minimap/contexts/${id}.md`,
      state: 'new',
      withheld: { private: 1, notExported: 1 }
    })
    expect(shown.choices.map((choice) => choice.section)).toEqual(['requirements'])
    const json = JSON.stringify(shown)
    expect(json).not.toMatch(/Kundendaten|Nur für Agenten|konto|\/projekt/)
    expect(memory.contents().size).toBe(0)
  })

  it('schreibt nur den bestätigten Stand, ohne Pfade, Konten, Rechte oder Sessions', async () => {
    const agent = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' } as const
    valueOf(await contexts.grant(here, id, { scope: 'session', use: 'target', recipient: agent }))
    const shown = await preview()
    expect(valueOf(await write(shown))).toEqual({ kind: 'written', revision: 1, path: `.minimap/contexts/${id}.md` })
    const text = file()
    expect(text).toContain('- Export sicher machen\n  mit Vorschau')
    expect(text).not.toMatch(/Kundendaten|Nur für Agenten|konto|claude|s1|\/projekt|requirements|role|export/)
    // Nur die Datei, kein Git: nichts wird gestaged, committet oder gepusht.
    expect([...memory.contents().keys()].filter((key) => !key.endsWith('.ordner'))).toEqual([
      `.minimap/contexts/${id}.md`
    ])
    expect((await preview()).state).toBe('same')
  })

  it('nimmt nicht gewählte Abschnitte nicht auf', async () => {
    const none = { sections: [], derivations: [] }
    const shown = await preview(none)
    valueOf(await write(shown, none))
    expect(file()).not.toContain('Export sicher machen')
  })

  it('bricht nach Entzug des Exports ab und zeigt den Abschnitt danach nur als Entfernung ohne Inhalt', async () => {
    valueOf(await write(await preview()))
    const right = { section: 'requirements', role: 'read' as const, confirm: false, export: true }
    const old = await preview()
    valueOf(await contexts.setSectionRight(here, id, { ...right, export: false }))
    expect(valueOf(await write(old))).toEqual({ kind: 'stopped', cause: 'content' })
    const fresh = await preview()
    const removed = fresh.rows.find((row) => row.change === 'removed')
    expect(removed).toEqual({ id: expect.any(String), part: 'section', name: '', change: 'removed' })
    expect(JSON.stringify(fresh)).not.toContain('Export sicher machen')
  })

  it('schützt eine außerhalb geänderte Datei bis zur Entscheidung im Abgleich', async () => {
    valueOf(await write(await preview()))
    const shown = await preview()
    await memory.writeText(
      here as AbsolutePath,
      `.minimap/contexts/${id}.md` as EntryPath,
      file() + '\nvon Hand\n',
      'any'
    )
    expect(valueOf(await write(shown))).toEqual({ kind: 'stopped', cause: 'file' })
    const again = await preview()
    // Seit Ticket 68 führt der Weg über den Abgleich: ohne Entscheidung je Änderung der Datei kein Schreiben.
    expect(again).toMatchObject({ state: 'reconcile', cause: 'changed' })
    expect(again.reconcile).toHaveLength(1)
    expect(valueOf(await write(again))).toEqual({ kind: 'stopped', cause: 'undecided' })
    expect(file()).toContain('von Hand')
  })

  it('behält die gewählte Dateifassung eines abgewählten Abschnitts in der Datei', async () => {
    const right = { section: 'decisions', role: 'read' as const, confirm: false, export: true }
    valueOf(await contexts.setSectionRight(here, id, right))
    valueOf(await write(await preview()))
    // Eine Kollegin ändert einen Eintrag im Abschnitt, den der nächste Export abwählt.
    const edited = file().replace('Nur für Agenten lesbar', 'Von Kollegin geändert')
    await memory.writeText(here as AbsolutePath, `.minimap/contexts/${id}.md` as EntryPath, edited, 'any')
    const only = { sections: ['requirements'], derivations: [] }
    const shown = await preview(only)
    expect(shown.reconcile).toHaveLength(1)
    const key = shown.reconcile?.[0]?.key ?? ''
    const decisions = [{ key, choice: 'file' as const }]
    const done = await contexts.exportWrite(here, id, checkout, only, shown.expect, { decisions })
    expect(valueOf(done)).toMatchObject({ kind: 'written' })
    expect(file()).toContain('Von Kollegin geändert')
    expect(file()).toContain('Export sicher machen')
    // Die geschriebene Datei ist die neue Basis: Die nächste Vorschau sieht keine fremde Änderung mehr.
    const next = await preview(only)
    expect(next.state).toBe('update')
    expect(next.reconcile).toBeUndefined()
  })

  it('bricht ab, wenn die Datei nach der Vorschau gelöscht wurde, und legt sie nicht neu an', async () => {
    valueOf(await write(await preview()))
    const shown = await preview()
    ;(memory.contents() as Map<string, Uint8Array>).delete(`.minimap/contexts/${id}.md`)
    expect(valueOf(await write(shown))).toEqual({ kind: 'stopped', cause: 'file' })
    expect(memory.contents().has(`.minimap/contexts/${id}.md`)).toBe(false)
  })

  it('zeigt eine geschriebene Fassung als unverändert, auch mit Leerraum am Ende und neuer Revision', async () => {
    const user = contexts.as({ kind: 'user' })
    const current = valueOf(await user.read(here, id))
    const own = current.entries.find((entry) => entry.section === 'requirements')?.id ?? ''
    const change = (entry: string, text: string, base: number) => ({
      operationId: crypto.randomUUID(),
      base,
      changes: [{ kind: 'edit' as const, id: entry, text }],
      provenance: { origin: 'user' as const }
    })
    valueOf(await user.update(here, id, change(own, 'Export sicher machen\n\n', current.revision)))
    valueOf(await write(await preview()))
    const written = await preview()
    expect(written.state).toBe('same')
    expect(written.rows.every((row) => row.change === 'same')).toBe(true)
    // Eine Änderung nur im privaten Abschnitt hebt die Revision, ändert aber keinen freigegebenen Teil.
    const notes = current.entries.find((entry) => entry.section === 'notes')?.id ?? ''
    valueOf(await user.update(here, id, change(notes, 'anders', current.revision + 1)))
    const after = await preview()
    expect(after.expect.revision).toBe(current.revision + 2)
    expect(after.state).toBe('same')
  })

  it('überschreibt keine fremde Datei ohne bekannte Basis', async () => {
    await files.makeFolder(here as AbsolutePath, '.minimap/contexts' as EntryPath)
    await memory.writeText(here as AbsolutePath, `.minimap/contexts/${id}.md` as EntryPath, 'fremd\n', 'absent')
    const shown = await preview()
    expect(shown).toMatchObject({ state: 'protected', cause: 'foreign' })
    expect(valueOf(await write(shown))).toEqual({ kind: 'stopped', cause: 'protected' })
    expect(file()).toBe('fremd\n')
  })

  it('bricht bei Linktausch und Zielwechsel zwischen Vorschau und Bestätigung ab', async () => {
    valueOf(await write(await preview()))
    const shown = await preview()
    links.add(`.minimap/contexts/${id}.md`)
    expect(valueOf(await write(shown))).toEqual({ kind: 'stopped', cause: 'target' })
    expect((await preview()).cause).toBe('link')
    links.clear()
    const before = file()
    // Am Pfad liegt jetzt ein anderer Ordner: Er erbt weder Zuordnung noch Ziel.
    folderId = (path) => 'neu:' + path
    expect(await write(shown)).toEqual({ reason: 'relink', cause: 'path-reused' })
    expect(file()).toBe(before)
  })

  it('bricht ab, wenn das Ziel erst unmittelbar vor dem Ersetzen getauscht wird', async () => {
    const shown = await preview()
    const resolve = files.resolve
    let calls = 0
    files.resolve = async (root, entry) =>
      ++calls > 1 ? { kind: 'link', path: root, to: 'outside' } : resolve(root, entry)
    expect(valueOf(await write(shown))).toEqual({ kind: 'stopped', cause: 'target' })
    expect(memory.contents().has(`.minimap/contexts/${id}.md`)).toBe(false)
  })

  it('erkennt einen Schreiber genau zwischen Prüfung und Ersetzen', async () => {
    const shown = await preview()
    const update = files.update
    files.update = ((
      root: AbsolutePath,
      entry: EntryPath,
      change: (text: string, version: string) => Promise<string | undefined>,
      options: object
    ) =>
      update(
        root,
        entry,
        async (text, version) => {
          const next = await change(text, version)
          await memory.writeText(root, entry, 'dazwischen\n', 'any')
          return next
        },
        options
      )) as typeof files.update
    expect(valueOf(await write(shown))).toEqual({ kind: 'stopped', cause: 'file' })
    expect(file()).toBe('dazwischen\n')
    expect((await preview()).state).toBe('protected')
  })

  it('lässt von zwei gleichzeitigen Exporten nur den ersten schreiben und hält den zweiten an', async () => {
    valueOf(await write(await preview()))
    const none = { sections: [], derivations: [] }
    const [first, second] = [await preview(none), await preview()]
    const update = files.update
    let entered!: () => void
    let release!: () => void
    const inside = new Promise<void>((resolve) => (entered = resolve))
    const gate = new Promise<void>((resolve) => (release = resolve))
    files.update = (async (...args: Parameters<typeof update>) => {
      entered()
      await gate
      return update(...args)
    }) as typeof files.update
    const one = write(first, none)
    await inside
    const two = write(second)
    // Der zweite Versuch hat Zeit, Vorschau und Bestand zu lesen, während der erste die Datei ersetzt.
    for (let tick = 0; tick < 20; tick++) await new Promise((resolve) => setTimeout(resolve, 0))
    release()
    expect(valueOf(await one)).toMatchObject({ kind: 'written' })
    expect(valueOf(await two)).toEqual({ kind: 'stopped', cause: 'file' })
    files.update = update
    expect(file()).not.toContain('Export sicher machen')
    expect((await preview(none)).state).toBe('same')
  })

  it('gleicht einen ungewissen Ausgang vor der Wiederholung ab', async () => {
    const shown = await preview()
    const update = files.update
    files.update = (async (...args: Parameters<typeof update>) => {
      await update(...args)
      return { reason: 'failed' }
    }) as typeof files.update
    expect(valueOf(await write(shown))).toEqual({ kind: 'uncertain' })
    files.update = update
    // Die Datei enthält den beabsichtigten Text: Er gilt als geschrieben, nichts ist geschützt.
    const again = await preview()
    expect(again.state).toBe('same')
    expect(valueOf(await write(again))).toMatchObject({ kind: 'written' })
  })

  it('schützt nach ungewissem Ausgang eine Datei mit anderem Inhalt', async () => {
    const shown = await preview()
    const update = files.update
    files.update = (async (root: AbsolutePath, entry: EntryPath) => {
      await files.makeFolder(root, '.minimap/contexts' as EntryPath)
      await memory.writeText(root, entry, 'halb\n', 'any')
      return { reason: 'failed' }
    }) as typeof files.update
    expect(valueOf(await write(shown))).toEqual({ kind: 'uncertain' })
    files.update = update
    expect(await preview()).toMatchObject({ state: 'protected', cause: 'uncertain' })
  })

  it('nimmt eine gewählte Ableitung nur auf, solange ihre Prüfung für den Export sie freigibt', async () => {
    const overview = valueOf(await contexts.overview(here, id, 'export'))
    const chosen = { sections: ['requirements'], derivations: [overview.id] }
    const shown = await preview(chosen)
    expect(shown.rows.find((row) => row.part === 'derived')).toMatchObject({
      change: 'added',
      name: 'Lokaler Überblick'
    })
    valueOf(await write(shown, chosen))
    expect(file()).toContain(`<!-- minimap:derived=${overview.id} -->`)
    const right = { section: 'requirements', role: 'read' as const, confirm: false, export: false }
    valueOf(await contexts.setSectionRight(here, id, right))
    const locked = await preview(chosen)
    expect(locked.refused).toEqual([{ id: overview.id, cause: 'not-exported' }])
    expect(JSON.stringify(locked)).not.toContain('Export sicher machen')
  })

  it('nennt beim endgültigen Löschen die exportierte Datei und lässt sie liegen (Ticket 72)', async () => {
    const fresh = valueOf(await contexts.deletionScope(here, id))
    expect(fresh.files).toEqual([])
    valueOf(await write(await preview()))
    const scope = valueOf(await contexts.deletionScope(here, id))
    expect(scope.files).toEqual([`${here}/.minimap/contexts/${id}.md`])
    // Auch ohne Zuordnung bleibt die Arbeitskopie bekannt, in die exportiert wurde.
    valueOf(await contexts.unassign(here, id, checkout))
    expect(valueOf(await contexts.deletionScope(here, id)).files).toEqual(scope.files)
    // Ein Verweis nach draußen gilt nicht als die exportierte Datei.
    links.add(`.minimap/contexts/${id}.md`)
    expect(valueOf(await contexts.deletionScope(here, id)).files).toEqual([])
    links.clear()
    expect(await contexts.deleteContext(here, id, scope)).toEqual({ value: true })
    expect(file()).toContain('Export sicher machen')
  })
})

describe('Zugangsdaten und interne Pfade vor dem Export (Ticket 67.2)', () => {
  const token = 'ghp_' + 'a'.repeat(36)
  async function setup() {
    const facts: FactFiles = {
      kind: async () => undefined,
      readText: async () => undefined,
      realPath: async (path) => path,
      directoryId: async (path) => 'id:' + path
    }
    const memory = memoryFiles({})
    const files = exchangeFiles(memory, new Set())
    const contexts = createWorkContexts(memoryWorkContextStore(), facts, Date.now, files, ['/home/ana'])
    const entries = [
      { id: crypto.randomUUID(), section: 'requirements', text: 'Export sicher machen' },
      { id: crypto.randomUUID(), section: 'requirements', text: `CI-Token ${token}` },
      { id: crypto.randomUUID(), section: 'requirements', text: 'Protokoll in /home/ana/.config/Minimap/logs' },
      { id: crypto.randomUUID(), section: 'decisions', text: 'Kopie unter /var/tmp/export.md' }
    ]
    const created = await contexts.as({ kind: 'user' }).create(here, {
      operationId: crypto.randomUUID(),
      title: 'Export',
      entries,
      provenance: { origin: 'user' }
    })
    const id = valueOf(created).id
    for (const section of ['requirements', 'decisions'])
      valueOf(await contexts.setSectionRight(here, id, { section, role: 'read', confirm: false, export: true }))
    valueOf(await contexts.assign(here, id, here))
    const checkout = valueOf(await contexts.assignments(here))[0]?.checkoutId ?? ''
    const file = () => new TextDecoder().decode(memory.contents().get(`.minimap/contexts/${id}.md`))
    return { contexts, id, checkout, file }
  }
  const selection: ExchangeSelection = { sections: ['requirements', 'decisions'], derivations: [] }

  it('schließt betroffene Einträge aus Vorschau und Datei aus und nennt nur den Grund als Zahl', async () => {
    const { contexts, id, checkout, file } = await setup()
    const shown = valueOf(await contexts.exportPreview(here, id, checkout, selection))
    expect(shown.withheld).toEqual({ private: 0, notExported: 0, credential: 1, internalPath: 2 })
    // Ein so geleerter Abschnitt steht wie ein leerer nicht zur Wahl.
    expect(shown.choices.map((choice) => [choice.section, choice.entries])).toEqual([['requirements', 1]])
    expect(JSON.stringify(shown)).not.toMatch(/ghp_|\/home\/ana|\/var\/tmp/)
    valueOf(await contexts.exportWrite(here, id, checkout, selection, shown.expect))
    expect(file()).toContain('Export sicher machen')
    expect(file()).not.toMatch(/ghp_|\/home\/ana|\/var\/tmp/)
  })

  it('liest ausgeschlossene Einträge danach weder im Export noch im Import als Löschung', async () => {
    const { contexts, id, checkout } = await setup()
    const shown = valueOf(await contexts.exportPreview(here, id, checkout, selection))
    valueOf(await contexts.exportWrite(here, id, checkout, selection, shown.expect))
    const again = valueOf(await contexts.exportPreview(here, id, checkout, selection))
    expect(again.state).toBe('same')
    expect(again.reconcile ?? []).toEqual([])
    const imported = valueOf(await contexts.importPreview(here, id, checkout))
    expect(imported.state).toBe('same')
    expect(imported.items).toEqual([])
  })
})
