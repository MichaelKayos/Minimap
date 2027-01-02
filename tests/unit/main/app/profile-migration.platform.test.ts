/**
 * Umzugsprobe (release/09): Ein älteres Profil geht durch den echten Zusammenbau der App, und danach ist alles noch da.
 * Die Profile unter `fixtures/profile-migration/` sind erfunden; geschrieben und vorher gelesen hat sie der Code der
 * jeweiligen Fassung (`gelesen.json`, Herkunft im README daneben). Ersetzt sind hier nur Hülle, Fenster, CLIs und Geräte.
 *
 * Eine weitere Ausgangsform: ein Ordner unter `fixtures/profile-migration/` und ein Eintrag in `FORMS`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { chatHistory } from '@src/main/adapters/app-data/chat-history'
import { withNativeDrafts } from '@src/main/adapters/app-data/native-drafts'
import { readOldChats } from '@src/main/adapters/app-data/old-history'
import type { AppParts } from '@src/main/app/app-parts'
import { compose } from '@src/main/app/compose'
import type { AppData } from '@src/main/ports/app-data'
import type { NativeHistory } from '@src/main/ports/native-history'
import type { NativeReply } from '@src/main/ports/native-agent-provider'
import type { ChatFiles } from '@src/main/ports/chat-files'
import type { PlatformId } from '@src/main/ports/host-platform'
import type { SessionId } from '@src/shared/brands'
import { asObject } from '@src/shared/util/as-object'
import { chatFilesIn } from '../adapters/app-data/chat-files.testutil'
import { fakeShell, parts, run, settle, useComposeFolder } from './compose-fakes'
import { settingsLayerOn, workContextsAt } from './profile-inventory-later.testutil'
import { inventoryOf } from './profile-inventory.testutil'
import {
  A,
  B,
  bytesIn,
  FIXTURES,
  folder,
  layOut,
  layStaleEnd,
  resolved,
  valueOf,
  type Entries,
  type Inventory
} from './profile-migration.testutil'

useComposeFolder()
const NOW = Date.UTC(2026, 11, 29, 9)
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: NOW }))
afterEach(() => void vi.useRealTimers())

/** Eine gewollte Abweichung: was aus dem alten Eintrag wird und warum. */
interface Deviation {
  why: string
  now(old: unknown, name: string): unknown
}
interface Form {
  name: string
  /** Bestände, die sich anders lesen als in der älteren Fassung. */
  deviations: Readonly<Record<string, Deviation>>
  /** Vorhandene Dateien, die der erste Start ändert. */
  changed: readonly string[]
  /** Dateien, die er neu anlegt. */
  added: readonly string[]
}

const PROFILES: Readonly<Record<string, string>> = {
  plan: 'read-only',
  acceptEdits: 'workspace',
  'accept-edits': 'workspace'
}
/** `permissionMode` oder `mode` als Kennung des Profilmodells (cli-aufrufe/28, 31). */
function withProfile(old: unknown): Entries {
  const { permissionMode, mode, ...rest } = asObject(old)
  return { ...rest, profile: PROFILES[String(permissionMode ?? mode)] }
}

/** Seit remote-control/294 merkt sich Minimap, ab wann es „gelesen“ führt. */
const CHAT_LIST = 'chat-list.json'
// Der Fensterentwurf wird beim ersten Lesen aus dem Chat übernommen (E382).
const DRAFTS = 'native-drafts.json'
const approvals: Deviation = {
  why: 'zu einem Ordner gibt es mehrere erlaubte Listen; die bisherige ist die erste',
  now: (old) => [old]
}

/** Seit remote-control/375 hat jeder Chat eine eigene Datei; der gemeinsame Bestand bleibt liegen. */
const CHATS = 'native-chats/'

const FORMS: readonly Form[] = [
  {
    name: 'beta-9',
    deviations: {
      neueSession: { why: 'Profilmodell statt der Wörter der CLIs (cli-aufrufe/31)', now: withProfile },
      autopilot: {
        why: 'Profilmodell statt der Wörter der CLIs (cli-aufrufe/31)',
        now: (old) => ({ ...asObject(old), config: withProfile(asObject(old)['config']) })
      },
      anordnungen: {
        why: 'Tabs statt einer Anordnung: die alte wird ein Workspace-Tab hinter dem Raster (app-rahmen/95)',
        now: (layout) => ({
          legacy: true,
          tabs: {
            version: 2,
            tabs: [
              { kind: 'loose', view: { kind: 'page', page: { kind: 'grid' } } },
              { kind: 'workspace', layout }
            ],
            front: 0,
            workspace: 1
          }
        })
      },
      anbieter: {
        why: 'kein Schalter mehr für Codex im Terminal (mehrere-konten/15), sein Programmpfad steht in `cliAufrufe`',
        now(old) {
          const { direct: _direct, ...rest } = asObject(old)
          return { ...rest, file: null }
        }
      },
      vorbereitung: approvals,
      inboxAnsicht: {
        why: 'die Einstellungen der Inbox haben keinen gemerkten Abschnitt mehr',
        now(old) {
          const { section: _section, ...preferences } = asObject(asObject(old)['preferences'])
          return { ...asObject(old), preferences }
        }
      },
      inboxZustellungen: {
        why: 'neue Grenze mit ihrer Vorgabe',
        now: (old) => ({ ...asObject(old), settings: { ...asObject(asObject(old)['settings']), stuckMinutes: 15 } })
      },
      einstellungen: {
        why: 'der Ribbon-Bereich Sessions ist im Workspace aufgegangen (`src/shared/ribbon-areas.ts`)',
        now: (old, name) => (name === 'ribbonOrder' ? ['features'] : old)
      }
    },
    // Der Programmpfad von Codex zieht nach `cli-calls.json` (cli-aufrufe/07).
    changed: ['provider-settings.json'],
    added: [
      CHAT_LIST,
      DRAFTS,
      'cli-calls.json',
      'folder-settings.json',
      'session-register.json',
      'setting-values.json',
      'settings-before-1.json',
      'settings-before-3.json'
    ]
  },
  { name: 'main-90a4', deviations: { vorbereitung: approvals }, changed: [], added: [CHAT_LIST, DRAFTS] },
  // Alle Chats in einer Datei mit ihrem Ende daneben, unmittelbar vor remote-control/375.
  { name: 'main-efcb', deviations: {}, changed: [], added: [CHAT_LIST, DRAFTS] }
]

const readBefore = (form: Form): Inventory =>
  resolved(JSON.parse(readFileSync(join(FIXTURES, form.name, 'gelesen.json'), 'utf8'))) as Inventory

/** Was von `form` nach dem Umzug zu lesen sein muss. */
function expected(form: Form): Inventory {
  return Object.fromEntries(
    Object.entries(readBefore(form)).map(([stock, entries]) => {
      const deviation = form.deviations[stock]
      if (!deviation) return [stock, entries]
      return [stock, Object.fromEntries(Object.entries(entries).map(([name, old]) => [name, deviation.now(old, name)]))]
    })
  )
}

interface Disk {
  data(own: AppData): AppData
  chats(own: ChatFiles): ChatFiles
}
const whole: Disk = { data: (own) => own, chats: (own) => own }

const chatsOf = (data: AppData, disk = whole) =>
  withNativeDrafts(chatHistory(data, disk.chats(chatFilesIn(run.folder))), data)
const opened = () => chatsOf(createAppData((name) => join(run.folder, name)))

/** Startet die App auf dem Profil und beendet sie wieder. `disk` legt sich zwischen App und Dateien. */
async function start(disk = whole): Promise<void> {
  let history: NativeHistory | undefined
  const app = compose(
    {
      ...parts(process.platform as PlatformId),
      profile(file, log, system) {
        const data = disk.data(createAppData(file, log))
        return { ...jsonProfile(data, log, system), history: (history = chatsOf(data, disk)) }
      },
      workContexts: (file) => workContextsAt(file('work-contexts.sqlite')),
      settingsLayer: settingsLayerOn((file, log) => disk.data(createAppData(file, log)))
    } satisfies AppParts,
    fakeShell().shell
  )
  // Die Chats lädt die App erst, wenn ein Fenster die Liste der Sessions fragt; hier ist keines offen.
  history?.load()
  // Der Schlüsselbund und die Sessions melden sich erst nach „bereit“.
  for (let turn = 0; turn < 20; turn++) await settle()
  app.dispose()
  await settle()
}

/** Nur die Einträge, die es schon vorher gab: Neue Bestände und Vorgaben kommen dazu, ohne dass etwas fehlt. */
function known(now: Inventory, before: Inventory): Inventory {
  return Object.fromEntries(
    Object.entries(before).map(([stock, entries]) => {
      const rows = stock === 'einstellungen' ? Object.keys(entries) : Object.keys(now[stock] ?? {})
      return [stock, Object.fromEntries(rows.map((name) => [name, now[stock]?.[name]]))]
    })
  )
}

const countOf = (inventory: Inventory) =>
  Object.fromEntries(Object.entries(inventory).map(([stock, entries]) => [stock, Object.keys(entries).length]))

const names = (files: Record<string, string>, others: Record<string, string>): string[] =>
  Object.keys(files).filter((name) => files[name] !== others[name])

describe.each(FORMS)('Umzug eines Profils: $name', (form) => {
  beforeEach(() => layOut(form.name, run.folder))

  it('zählt und liest nach dem ersten Start jeden Bestand wie die ältere Fassung', async () => {
    await start()
    const target = expected(form)
    const now = known(await inventoryOf(run.folder), target)
    expect(countOf(now)).toEqual(countOf(readBefore(form)))
    expect(now).toEqual(target)
  })

  it('ändert nur die genannten Dateien; alle übrigen bleiben Byte für Byte', async () => {
    const before = bytesIn(run.folder)
    await start()
    const after = bytesIn(run.folder)
    expect(names(before, after)).toEqual(form.changed)
    const added = Object.keys(after).filter((name) => !(name in before))
    expect(added.filter((name) => !name.startsWith(CHATS)).toSorted()).toEqual([...form.added].toSorted())
    // Eine Datei je Chat und der Stand des Umzugs.
    const chats = Object.keys(readBefore(form)['chats']!)
    expect(added.filter((name) => name.startsWith(CHATS))).toHaveLength(chats.length + 1)
  })

  it('lässt beim zweiten Start alles, wie es ist', async () => {
    await start()
    const first = bytesIn(run.folder)
    vi.setSystemTime(NOW + 86_400_000)
    await start()
    expect(bytesIn(run.folder)).toEqual(first)
  })

  it('trennt beim Umzug den Fensterentwurf vom Chat und behält die neue Fassung nach dem Neustart', async () => {
    await start()
    const first = bytesIn(run.folder)
    expect(first[DRAFTS]).toBeDefined()
    const history = opened()
    const entry = valueOf(history.load()).find((chat) => chat.draft)
    if (!entry?.draft || !history.drafts) throw new Error('Entwurf aus dem alten Profil fehlt')
    const id = entry.conversation.snapshot.sessionId
    const old = entry.draft
    expect(JSON.parse(first[DRAFTS]!)).toEqual({
      version: 1,
      [id]: { environment: entry.environment, cwd: entry.cwd, draft: old, legacy: old.revision }
    })
    const next = { ...old, text: 'Im Fenster geändert', revision: 'fenster-2' }
    expect(history.drafts.save({ ...entry, draft: next }, old.revision)).toEqual({ value: true })
    expect(history.save({ ...entry, draft: next })).toEqual({ value: true })

    await start()
    const again = valueOf(opened().load()).find((chat) => chat.conversation.snapshot.sessionId === id)
    expect(again?.draft).toEqual(next)
    const inventory = await inventoryOf(run.folder)
    expect(inventory['chats']?.[id]).toEqual({ ...asObject(readBefore(form)['chats']?.[id]), draft: next.text })
    const data = createAppData((name) => join(run.folder, name))
    const legacy = valueOf(chatHistory(data, chatFilesIn(run.folder)).load())
    expect(legacy.find((chat) => chat.conversation.snapshot.sessionId === id)?.draft).toEqual(old)
  })

  it('verliert auch nach dem ersten Sichern jedes Chats keinen und lässt den alten Bestand, wie er ist', async () => {
    const before = bytesIn(run.folder)
    await start()
    const history = opened()
    for (const entry of valueOf(history.load())) expect(history.save(entry)).toEqual({ value: true })
    expect(names(before, bytesIn(run.folder))).toEqual(form.changed)
    expect((await inventoryOf(run.folder))['chats']).toEqual(readBefore(form)['chats'])
  })
})

type Row = { conversation: { snapshot: { sessionId: string }; history: unknown[] } }

/** Die Chats im alten Bestand als Text je Chat, mit dem Ende an seinem Platz, ohne den Code der App. */
function oldChats() {
  const files = bytesIn(run.folder)
  const read = (name: string) => (JSON.parse(files[name] ?? '{"entries":[]}') as { entries: unknown[] }).entries
  const idOf = (row: Row): string => row.conversation.snapshot.sessionId
  const rows = new Map((read('native-sessions.json') as Row[]).map((row) => [idOf(row), row]))
  const tail = read('native-sessions-tail.json') as { from: number; entry: Row }[]
  for (const { from, entry } of tail) {
    const before = rows.get(idOf(entry))?.conversation.history.slice(0, from) ?? []
    const { conversation } = entry
    rows.set(idOf(entry), {
      ...entry,
      conversation: { ...conversation, history: [...before, ...conversation.history] }
    })
  }
  return { rows: new Map([...rows].map(([id, row]) => [id, JSON.stringify(row)])), tail: tail.length }
}

it.each(FORMS)(
  'nimmt einen gelöschten Chat auch aus dem alten Bestand von $name und lässt dort jeden anderen, wie er war',
  async (form) => {
    layOut(form.name, run.folder)
    const chats = readBefore(form)['chats']!
    const [gone, ...others] = Object.keys(chats)
    const { rows } = oldChats()
    await start()
    const history = opened()
    valueOf(history.load())
    expect(history.remove([gone as SessionId])).toEqual({ value: true })
    // Zuerst die große Datei, dann das Ende. Es bleibt daneben und gehört danach zur kürzeren: Sonst fehlten der älteren
    // Fassung die letzten Minuten der anderen Chats.
    await vi.waitFor(() => {
      const ignored = vi.fn()
      const older = readOldChats(
        createAppData((name) => join(run.folder, name)),
        { error: ignored }
      )
      expect(valueOf(older).map(({ entry }) => entry.conversation.snapshot.sessionId)).not.toContain(gone)
      expect(oldChats().rows.has(gone!)).toBe(false)
      expect(ignored).not.toHaveBeenCalled()
    })
    const left = oldChats()
    expect([...left.rows.keys()].toSorted()).toEqual(others.toSorted())
    for (const [id, row] of left.rows) expect(row, id).toBe(rows.get(id))
    await start()
    expect(Object.keys((await inventoryOf(run.folder))['chats']!).toSorted()).toEqual(others.toSorted())
  }
)

it('übergeht ein Ende der Chats, das nicht zur großen Datei passt, und lässt es liegen', async () => {
  layOut('main-efcb', run.folder)
  layStaleEnd('main-efcb', run.folder)
  const before = bytesIn(run.folder)
  await start()
  const read = readFileSync(join(FIXTURES, 'main-efcb/ende-passt-nicht/gelesen.json'), 'utf8')
  expect(names(before, bytesIn(run.folder))).toEqual([])
  expect((await inventoryOf(run.folder))['chats']).toEqual((resolved(JSON.parse(read)) as Inventory)['chats'])
})

/** Ab der Änderung `left` erreicht nichts mehr die Platte, wie nach einem harten Ende; davon bleibt ein halber Entwurf. */
function endsAfter(left: number) {
  const writes = { done: 0 }
  /** `draft`: der Name, unter dem der Entwurf neben der Datei liegt. */
  function dying<T extends object, F>(write: () => T, draft: string, failed: F): T | F {
    if (writes.done >= left) {
      const path = join(run.folder, draft)
      if (writes.done === left && existsSync(dirname(path))) writeFileSync(path, '{ "version": 1, "ha')
      writes.done = Infinity
      return failed
    }
    const written = write()
    if (!('ok' in written) || written.ok) writes.done += 1
    return written
  }
  const refused = { ok: false, reason: 'io' } as const
  const gone = { reason: 'storage' } as const
  const chat = (write: () => NativeReply<true>, name: string) => dying(write, `${CHATS}${name}.neu`, gone)
  const disk: Disk = {
    data: (own) => ({
      ...own,
      setKey: (file, key, value) => dying(() => own.setKey(file, key, value), `${file}.1.1.tmp`, refused),
      update: (file, change, options) => dying(() => own.update(file, change, options), `${file}.1.1.tmp`, refused)
    }),
    chats: (own) => ({
      ...own,
      write: (name, text) => chat(() => own.write(name, text), name),
      append: (name, text) => chat(() => own.append(name, text), name),
      remove: (name) => chat(() => own.remove(name), name)
    })
  }
  return { disk, writes }
}

const withoutDrafts = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).filter(([name]) => !name.endsWith('.tmp')))

describe('Abbruch während des Umzugs', () => {
  it.each(FORMS)(
    'verliert aus $name nach keinem Schreiben etwas, und der nächste Start führt den Umzug zu Ende',
    { timeout: 30_000 },
    async (form) => {
      layOut(form.name, run.folder)
      const counted = endsAfter(Infinity)
      await start(counted.disk)
      const whole = bytesIn(run.folder)
      // Mindestens einmal je Datei, die der Umzug anfasst, und je Chat.
      const chats = Object.keys(readBefore(form)['chats']!).length
      expect(counted.writes.done).toBeGreaterThanOrEqual(form.added.length + form.changed.length + chats)

      for (let left = 0; left < counted.writes.done; left++) {
        layOut(form.name, run.folder)
        const before = bytesIn(run.folder)
        await start(endsAfter(left).disk)
        const broken = bytesIn(run.folder)
        expect(
          names(before, broken).filter((name) => !form.changed.includes(name)),
          `Abbruch nach ${left}`
        ).toEqual([])
        expect(broken, `Abbruch nach ${left}`).not.toEqual(whole)
        await start()
        expect(withoutDrafts(bytesIn(run.folder)), `Abbruch nach ${left}`).toEqual(whole)
      }
    }
  )
})

it('kennt die zwei Ordner und das Programm der Beispiele unter dem Pfad dieses Systems', () => {
  layOut('beta-9', run.folder)
  const files = bytesIn(run.folder)
  expect(Object.values(files).join('')).not.toMatch(/\{\{(?:ordner|schluessel|pruefwert|kurzwert):/)
  expect(JSON.parse(files['environments.json']!)).toMatchObject({ entries: [{ path: A }, { path: B }] })
  expect(JSON.parse(files['provider-settings.json']!)).toMatchObject({ file: folder('Programme/codex neu/codex') })
})
