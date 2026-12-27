// ADR 0048, Entscheidung 9: Text, den nur Minimap hält, zählt zu dem Ordner, mit dem er verschwände.
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonFolderData } from '@src/main/adapters/app-data/folder-data'
import { writeMarkdownDraft } from '@src/main/adapters/app-data/markdown-drafts'
import { APP_FILES, type AppFile } from '@src/main/ports/app-data'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'

let userData: string
let box: AbsolutePath
beforeEach(async () => {
  userData = await realpath(await mkdtemp(join(tmpdir(), 'minimap-folder-texts-')))
  box = absolutePath(join(userData, 'Sandboxes', 'sandbox-abc234'))
})
afterEach(() => rm(userData, { recursive: true, force: true, maxRetries: 3 }))

function stores() {
  const file = (...parts: string[]) => absolutePath(join(userData, ...parts))
  const data = createAppData(file)
  const folders = jsonFolderData(data, file, { error: vi.fn() }, pathPlatformFor(process.platform))
  return { data, unsaved: () => folders.unsaved([box, absolutePath(`${box}.worktrees`)]), folders }
}
type Data = ReturnType<typeof stores>['data']
const draft = { path: 'notiz.md', expected: null, draft: { text: 'Gedanke', baseHash: null } }
const f = APP_FILES
const tuple = (root: string, ...rest: string[]) => JSON.stringify([root, ...rest])
const list = (file: AppFile, at: string, entry: object) => (data: Data) => data.setKey(file, at, [entry])
const question = (state: string, view: object) => ({
  interactions: { frage: { revisions: [{ interaction: { state }, view, savedAt: 1 }], outbox: [] } }
})
const branches = (answers: object) => ({ branches: { active: { a: { answers, confirmed: false } }, inactive: {} } })

describe('Texte, die nur Minimap hält', () => {
  it('zählt einen ungespeicherten Text aus dem Editor in der Sandbox und in ihren Worktrees, nicht daneben', async () => {
    const { data, unsaved, folders } = stores()
    expect(await unsaved()).toBe(0)
    writeMarkdownDraft(data, absolutePath(`${box}5`), draft)
    expect(await unsaved()).toBe(0)
    writeMarkdownDraft(data, box, draft)
    writeMarkdownDraft(data, absolutePath(join(`${box}.worktrees`, 'ast')), draft)
    expect(await unsaved()).toBe(2)
    // Ein ausdrückliches Löschen nimmt sie weiter mit.
    await (
      await folders.plan([box, absolutePath(`${box}.worktrees`)])
    )()
    expect(await unsaved()).toBe(0)
  })

  it.each<[string, number, (data: Data) => unknown]>([
    ['einen Entwurf der Inbox', 1, (data) => data.setKey(f.inboxDrafts, tuple(box, 'x'), { body: 'Hallo', to: [] })],
    ['einen leeren der Inbox nicht', 0, (data) => data.setKey(f.inboxDrafts, tuple(box, 'x'), { body: ' ', to: [] })],
    [
      'Notizen einer Review',
      2,
      (data) => data.setKey(f.reviewNotes, tuple(box, 't.md'), { notes: [{ text: 'a' }, { text: 'b' }], journal: [] })
    ],
    [
      'frühere Rückgaben nicht',
      0,
      (data) => data.setKey(f.reviewNotes, tuple(box, 't.md', 'returns'), { entries: [{}] })
    ],
    [
      'einen Beleg mit Text',
      1,
      (data) => data.setKey(f.pointEvidence, tuple(box, 't.md'), { entries: [{ text: 'gesehen' }, { text: '' }] })
    ],
    [
      'einen Kommentar der Vorschau',
      1,
      (data) => data.setKey(f.browserTabs, box, { tabs: [], draft: { text: 'Rand' } })
    ],
    ['Tabs ohne Kommentar nicht', 0, (data) => data.setKey(f.browserTabs, box, { tabs: [{}], draft: null })],
    ['einen Entwurf einer Persona', 1, (data) => list(f.personaDrafts, 'entries', { path: box, draft: {} })(data)],
    [
      'eine Einschätzung zu einer Persona',
      1,
      (data) => list(f.personaEvidence, 'entries', { path: box, evidence: { assessment: 'x', experiment: '' } })(data)
    ],
    [
      'ein begonnenes Interview, ein leeres nicht',
      1,
      (data) => {
        const empty = { values: {}, turns: [], unsent: '', question: 'Wer?' }
        const state = { interviews: [{ ...empty, unsent: 'Ich' }, empty] }
        list(f.interviews, 'folders', { path: box, state })(data)
      }
    ],
    [
      'Notizen und Erkenntnisse der Recherche',
      2,
      (data) => list(f.researchPool, 'environments', { path: box, notes: [{}], insights: [{}] })(data)
    ],
    ['einen geplanten Auftrag', 1, (data) => list(f.nativeAutomations, 'jobs', { root: box, cwd: box })(data)],
    [
      'eine begonnene Antwort',
      1,
      (data) => data.setKey(f.interactions, 'environments', { [box]: question('published', branches({ a: 'Text' })) })
    ],
    [
      'eine offene Frage ohne Antwort nicht',
      0,
      (data) =>
        data.setKey(f.interactions, 'environments', { [box]: question('published', { step: 'a', ...branches({}) }) })
    ],
    [
      'eine gesendete Antwort nicht',
      0,
      (data) => data.setKey(f.interactions, 'environments', { [box]: question('answered', branches({ a: 'Text' })) })
    ],
    ['eigene Vorlagen', 1, (data) => data.setKey(f.interactionTemplates, 'projects', { [box]: [{ id: 'a' }] })],
    ['einen Eintrag, den es nicht versteht', 1, (data) => data.setKey(f.inboxDrafts, tuple(box, 'x'), 'kaputt')]
  ])('zählt %s: %i', async (_name, expected, fill) => {
    const { data, unsaved } = stores()
    fill(data)
    expect(await unsaved()).toBe(expected)
  })

  it.each([
    ['kein JSON ist', '{ kaputt'],
    ['von einer neueren App stammt', '{"version":999}']
  ])('ist unlesbar, nie null, wenn ein Speicher %s', async (_name, text) => {
    await writeFile(join(userData, f.markdownDrafts), text)
    expect(await stores().unsaved()).toEqual({ reason: 'unreadable' })
  })

  it('ist unlesbar, wenn statt der Einträge etwas anderes dasteht', async () => {
    const { data, unsaved } = stores()
    data.setKey(f.personaDrafts, 'entries', 'kaputt')
    expect(await unsaved()).toEqual({ reason: 'unreadable' })
  })

  it.each<[string, number, unknown]>([
    ['einen Text', 1, 'Gedanke'],
    ['einen Text tief darin', 1, { a: [{ b: 'Gedanke' }] }],
    ['eine Zahl', 1, 0],
    ['einen Schalter', 1, { an: false }],
    ['nichts', 0, null],
    ['einen leeren Text', 0, ''],
    ['nur Leeres', 0, { a: '', b: [], c: { d: null, e: [{}] } }]
  ])('zählt %s in den Daten einer Erweiterung: %i', async (_name, expected, entry) => {
    const { data, unsaved } = stores()
    data.update('extension-data/notizen/data.json', () => ({ data: { [box]: entry, [`${box}5`]: 'Nachbar' } }))
    expect(await unsaved()).toBe(expected)
  })

  it('zählt je Eintrag, auch in der älteren Form ohne Hülle, aber keine Einstellungen', async () => {
    const { data, unsaved } = stores()
    const own = { [box]: { a: 1, b: 2 }, [join(`${box}.worktrees`, 'ast')]: 'Im Ast' }
    data.update('extension-data/notizen/data.json', () => ({ data: own }))
    data.update('extension-data/alt/data.json', () => ({ [box]: 'Alt', data: 'kein Behälter' }))
    data.update('extension-data/notizen/settings.json', () => ({ settings: { [box]: 'dunkel' } }))
    expect(await unsaved()).toBe(3)
  })

  it('zählt nicht, was die Pull Requests von Minimap selbst führen, auch unlesbar nicht', async () => {
    const { data, unsaved } = stores()
    data.update('extension-data/pull-requests/data.json', () => ({ [box]: { revision: 1 } }))
    expect(await unsaved()).toBe(0)
    await writeFile(join(userData, 'extension-data', 'pull-requests', 'data.json'), '{ kaputt')
    expect(await unsaved()).toBe(0)
  })

  it('ist unlesbar, wenn es die Daten einer Erweiterung sind; Einstellungen und fremde Dateien stören nicht', async () => {
    const { data, unsaved } = stores()
    const folder = join(userData, 'extension-data')
    data.update('extension-data/notizen/settings.json', () => ({ settings: {} }))
    await writeFile(join(folder, 'notizen', 'settings.json'), '{ kaputt')
    await writeFile(join(folder, '.DS_Store'), '')
    expect(await unsaved()).toBe(0)
    await writeFile(join(folder, 'notizen', 'data.json'), '{ kaputt')
    expect(await unsaved()).toEqual({ reason: 'unreadable' })
  })
})
