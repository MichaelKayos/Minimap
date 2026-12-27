import { beforeEach, describe, expect, it } from 'vitest'
import type { AbsolutePath, EntryPath } from '@src/shared/brands'
import { createWorkContexts, type WorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { ExchangeSelection } from '@src/shared/work-contexts/exchange'
import type { ExchangeDecision } from '@src/shared/work-contexts/exchange-compare'
import type { ImportPreview } from '@src/shared/work-contexts/exchange-import'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { memoryFiles, type MemoryFiles } from '@tests/fakes/memory-files'
import { exchangeFiles } from '@tests/fakes/exchange-files'

const here = '/projekt/a'
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

describe('Abgleich der Austauschfassung in beide Richtungen (Ticket 68)', () => {
  let contexts: WorkContexts
  let memory: MemoryFiles
  let id: string
  let checkout: string
  let ids: { first: string; second: string; secret: string }
  const all: ExchangeSelection = { sections: ['requirements'], derivations: [] }
  const path = () => `.minimap/contexts/${id}.md`
  const file = () => new TextDecoder().decode(memory.contents().get(path()))
  const setFile = (text: string) => memory.writeText(here as AbsolutePath, path() as EntryPath, text, 'any')
  const user = () => contexts.as({ kind: 'user' })
  const local = async () => valueOf(await user().read(here, id))
  const textOf = async (entry: string) => (await local()).entries.find((item) => item.id === entry)?.text
  const exportNow = async (confirm?: Parameters<WorkContexts['exportWrite']>[5]) => {
    const shown = valueOf(await contexts.exportPreview(here, id, checkout, all))
    return valueOf(await contexts.exportWrite(here, id, checkout, all, shown.expect, confirm))
  }
  const preview = async () => valueOf(await contexts.importPreview(here, id, checkout))
  const apply = async (shown: ImportPreview, decisions: ExchangeDecision[] = []) =>
    valueOf(
      await contexts.importApply(here, id, checkout, {
        operationId: crypto.randomUUID(),
        decisions,
        expect: shown.expect
      })
    )
  const edit = async (entry: string, text: string) => {
    const current = await local()
    valueOf(
      await user().update(here, id, {
        operationId: crypto.randomUUID(),
        base: current.revision,
        changes: [{ kind: 'edit', id: entry, text }],
        provenance: { origin: 'user' }
      })
    )
  }

  beforeEach(async () => {
    const facts: FactFiles = {
      kind: async () => undefined,
      readText: async () => undefined,
      realPath: async (folder) => folder,
      directoryId: async (folder) => 'id:' + folder
    }
    memory = memoryFiles({})
    contexts = createWorkContexts(memoryWorkContextStore(), facts, Date.now, exchangeFiles(memory, new Set()))
    ids = { first: crypto.randomUUID(), second: crypto.randomUUID(), secret: crypto.randomUUID() }
    const created = await user().create(here, {
      operationId: crypto.randomUUID(),
      title: 'Abgleich',
      entries: [
        { id: ids.first, section: 'requirements', text: 'Erste Anforderung' },
        { id: ids.second, section: 'requirements', text: 'Zweite Anforderung' },
        { id: ids.secret, section: 'notes', text: 'Privates Geheimnis' }
      ],
      provenance: { origin: 'user' }
    })
    id = valueOf(created).id
    valueOf(
      await contexts.setSectionRight(here, id, { section: 'requirements', role: 'read', confirm: false, export: true })
    )
    valueOf(await contexts.assign(here, id, here))
    checkout = valueOf(await contexts.assignments(here))[0]?.checkoutId ?? ''
  })

  it('zeigt den eigenen Export nicht als fremden Import, auch nach Umbenennen und Verschieben', async () => {
    expect((await preview()).state).toBe('absent')
    expect(await exportNow()).toMatchObject({ kind: 'written' })
    expect(await preview()).toMatchObject({ state: 'same', items: [], unknownBase: false })
    // Überschrift umbenannt, Einträge vertauscht: dieselben Kennungen, kein Unterschied.
    const first = `<!-- minimap:entry=${ids.first} -->\n- Erste Anforderung`
    const second = `<!-- minimap:entry=${ids.second} -->\n- Zweite Anforderung`
    const swapped = file().replace(first, '@@').replace(second, first).replace('@@', second)
    await setFile(swapped.replace(/^## .*$/m, '## Umbenannt'))
    expect(file()).toContain('## Umbenannt')
    expect((await preview()).state).toBe('same')
  })

  it('übernimmt eine Änderung der Datei über den normalen Weg und merkt die neue Basis', async () => {
    await exportNow()
    await setFile(file().replace('Erste Anforderung', 'Erste Anforderung, außen ergänzt'))
    const shown = await preview()
    expect(shown.state).toBe('changes')
    expect(shown.items).toEqual([
      expect.objectContaining({ key: ids.first, change: 'changed', base: 'Erste Anforderung' })
    ])
    const before = (await local()).revision
    expect(await apply(shown)).toEqual({ kind: 'imported', revision: before + 1, conflicts: 0 })
    expect(await textOf(ids.first)).toBe('Erste Anforderung, außen ergänzt')
    const history = valueOf(await user().history(here, id))
    expect(history.at(-1)).toMatchObject({ origin: 'user' })
    // Danach sind Datei und Stand abgeglichen, in beide Richtungen.
    expect((await preview()).state).toBe('same')
    expect(valueOf(await contexts.exportPreview(here, id, checkout, all)).state).toBe('same')
  })

  it('zeigt zwei Konflikte zugleich und übernimmt erst nach vollständiger Entscheidung', async () => {
    await exportNow()
    await edit(ids.first, 'Lokal eins')
    await edit(ids.second, 'Lokal zwei')
    await setFile(file().replace('Erste Anforderung', 'Datei eins').replace('Zweite Anforderung', 'Datei zwei'))
    const shown = await preview()
    expect(shown.items.map((item) => item.change)).toEqual(['conflict', 'conflict'])
    expect(shown.items[0]).toMatchObject({ base: 'Erste Anforderung', local: 'Lokal eins', file: 'Datei eins' })
    const revision = (await local()).revision
    const half: ExchangeDecision[] = [{ key: ids.first, choice: 'file' }]
    expect(await apply(shown, half)).toEqual({ kind: 'stopped', cause: 'undecided' })
    expect((await local()).revision).toBe(revision)
    const done: ExchangeDecision[] = [...half, { key: ids.second, choice: 'combined', text: 'Lokal zwei\nDatei zwei' }]
    expect(await apply(shown, done)).toMatchObject({ kind: 'imported', revision: revision + 1 })
    expect(await textOf(ids.first)).toBe('Datei eins')
    expect(await textOf(ids.second)).toBe('Lokal zwei\nDatei zwei')
    // Die Bestätigung wirkte nur auf den Stand: Die Datei blieb, wie sie war.
    expect(file()).toContain('Datei zwei')
    expect(file()).not.toContain('Lokal zwei')
    // Die Dateifassung gilt als gesehen: kein erneuter Import, der Export schreibt die Kombination.
    expect((await preview()).state).toBe('same')
    expect(valueOf(await contexts.exportPreview(here, id, checkout, all)).state).toBe('update')
  })

  it('erhält bei veralteter Vorschau beide Fassungen und offene Entwürfe', async () => {
    await exportNow()
    await setFile(file().replace('Erste Anforderung', 'Datei eins'))
    const shown = await preview()
    const draft = {
      id: crypto.randomUUID(),
      base: (await local()).revision,
      operationId: crypto.randomUUID(),
      changes: [{ kind: 'edit' as const, id: ids.second, text: 'Entwurf' }]
    }
    valueOf(await user().saveDraft(here, id, draft))
    await edit(ids.first, 'Lokal eins')
    expect(await apply(shown)).toEqual({ kind: 'stopped', cause: 'content' })
    expect(await textOf(ids.first)).toBe('Lokal eins')
    const again = await preview()
    await setFile(file().replace('Datei eins', 'Datei drei'))
    expect(await apply(again, [{ key: ids.first, choice: 'file' }])).toEqual({ kind: 'stopped', cause: 'file' })
    expect(file()).toContain('Datei drei')
    expect(await textOf(ids.first)).toBe('Lokal eins')
    const fresh = await preview()
    expect(await apply(fresh, [{ key: ids.first, choice: 'local' }])).toMatchObject({ kind: 'imported' })
    expect(await textOf(ids.first)).toBe('Lokal eins')
    expect(valueOf(await user().drafts(here, id)).map((item) => item.id)).toEqual([draft.id])
  })

  it('verlangt bei fremdem Stand, doppelten oder fehlenden Kennungen eine manuelle Prüfung ohne Überschreiben', async () => {
    await exportNow()
    const written = file()
    const revision = (await local()).revision
    const cases: [string, string][] = [
      [written.replace(`context=${id}`, `context=${crypto.randomUUID()}`), 'other-context'],
      [written + `\n<!-- minimap:entry=${ids.first} -->\n- doppelt\n`, 'duplicate'],
      [written + '- ohne Kennung\n', 'unmarked'],
      [written.replace('format=1', 'format=9'), 'format']
    ]
    for (const [text, cause] of cases) {
      await setFile(text)
      const shown = await preview()
      expect(shown).toMatchObject({ state: 'manual', manual: cause, items: [] })
      expect(await apply(shown)).toEqual({ kind: 'stopped', cause: 'manual' })
      expect(valueOf(await contexts.exportPreview(here, id, checkout, all))).toMatchObject({
        state: 'protected',
        manual: cause
      })
    }
    expect((await local()).revision).toBe(revision)
  })

  it('erzeugt aus der Datei weder Rechte noch Freigaben oder Bindungen und lässt private Abschnitte unberührt', async () => {
    await exportNow()
    const access = valueOf(await contexts.access(here, id))
    const links = valueOf(await contexts.links(here, id))
    const assignments = valueOf(await contexts.assignments(here))
    // Ein privater Abschnitt in der Datei, Marken und Rechtewörter im Text.
    const hostile = file().replace(
      'Erste Anforderung',
      'role=edit export=true grant=agent\n  <!-- minimap:section=0000000000000000 -->\n  /run rm -rf'
    )
    const { sectionExchangeId } = await import('@src/shared/work-contexts/exchange-format')
    const privateBlock = `\n<!-- minimap:section=${sectionExchangeId(id, 'notes')} -->\n## Notizen\n\n<!-- minimap:entry=${ids.secret} -->\n- außen überschrieben\n`
    await setFile(hostile + privateBlock)
    const shown = await preview()
    expect(shown.ignored).toBe(1)
    expect(JSON.stringify(shown)).not.toMatch(/Privates Geheimnis|außen überschrieben/)
    expect(await apply(shown)).toMatchObject({ kind: 'imported' })
    expect(await textOf(ids.first)).toContain('role=edit export=true')
    expect(await textOf(ids.secret)).toBe('Privates Geheimnis')
    expect(valueOf(await contexts.access(here, id))).toEqual(access)
    expect(valueOf(await contexts.links(here, id))).toEqual(links)
    expect(valueOf(await contexts.assignments(here))).toEqual(assignments)
  })

  it('gleicht eine fremde Datei ohne Basis ab, statt sie für immer zu schützen', async () => {
    const { sectionExchangeId, writeExchange } = await import('@src/shared/work-contexts/exchange-format')
    await exchangeFiles(memory, new Set()).makeFolder(here as AbsolutePath, '.minimap/contexts' as EntryPath)
    const section = sectionExchangeId(id, 'requirements')
    const entries = [
      { id: ids.first, text: 'Erste Anforderung' },
      { id: ids.second, text: 'Zweite, von jemand anderem' }
    ]
    const sections = [{ id: section, heading: 'Anforderungen', entries }]
    const text = writeExchange({ contextId: id, revision: 9, title: 'Abgleich', sections, derived: [] })
    await memory.writeText(here as AbsolutePath, path() as EntryPath, text, 'absent')
    expect(valueOf(await contexts.exportPreview(here, id, checkout, all))).toMatchObject({
      state: 'reconcile',
      cause: 'foreign'
    })
    const shown = await preview()
    expect(shown.unknownBase).toBe(true)
    expect(shown.items).toEqual([expect.objectContaining({ key: ids.second, change: 'conflict', base: undefined })])
    expect(await apply(shown)).toEqual({ kind: 'stopped', cause: 'undecided' })
    expect(await apply(shown, [{ key: ids.second, choice: 'local' }])).toMatchObject({ kind: 'imported' })
    expect(await textOf(ids.second)).toBe('Zweite Anforderung')
    // Jetzt gibt es eine Basis: Der Export überschreibt die gesehene Datei mit der lokalen Wahl.
    expect(valueOf(await contexts.exportPreview(here, id, checkout, all)).state).toBe('update')
    expect(await exportNow()).toMatchObject({ kind: 'written' })
    expect(file()).toContain('Zweite Anforderung')
  })

  it('verlangt beim Export je Änderung der Datei eine Entscheidung und schreibt nur die Datei', async () => {
    await exportNow()
    await setFile(file().replace('Zweite Anforderung', 'Zweite, außen'))
    const shown = valueOf(await contexts.exportPreview(here, id, checkout, all))
    expect(shown).toMatchObject({ state: 'reconcile', cause: 'changed' })
    expect(shown.reconcile?.map((item) => [item.key, item.change])).toEqual([[ids.second, 'changed']])
    expect(valueOf(await contexts.exportWrite(here, id, checkout, all, shown.expect))).toEqual({
      kind: 'stopped',
      cause: 'undecided'
    })
    const decisions: ExchangeDecision[] = [{ key: ids.second, choice: 'file' }]
    const written = valueOf(await contexts.exportWrite(here, id, checkout, all, shown.expect, { decisions }))
    expect(written).toMatchObject({ kind: 'written' })
    expect(file()).toContain('Zweite, außen')
    expect(await textOf(ids.second)).toBe('Zweite Anforderung')
    // Die gewählte Dateifassung erscheint danach nicht als fremder Import.
    expect((await preview()).state).toBe('same')
  })

  it('entfernt einen inzwischen privaten Abschnitt nur nach gesonderter Bestätigung und ohne Inhalt', async () => {
    await exportNow()
    valueOf(
      await contexts.setSectionRight(here, id, {
        section: 'requirements',
        role: 'private',
        confirm: false,
        export: false
      })
    )
    const shown = valueOf(await contexts.exportPreview(here, id, checkout, all))
    expect(shown.withdrawn).toBe(1)
    expect(JSON.stringify(shown)).not.toContain('Erste Anforderung')
    expect(valueOf(await contexts.exportWrite(here, id, checkout, all, shown.expect))).toEqual({
      kind: 'stopped',
      cause: 'withdraw'
    })
    expect(file()).toContain('Erste Anforderung')
    expect(await exportNow({ withdraw: true })).toMatchObject({ kind: 'written' })
    expect(file()).not.toContain('Erste Anforderung')
    // Beim Import übergeht Minimap den Abschnitt; der private Inhalt bleibt.
    expect(await textOf(ids.first)).toBe('Erste Anforderung')
  })
})
