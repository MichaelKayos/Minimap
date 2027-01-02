/** Was die App-Daten zu einem gelöschten Chat halten, geht mit ihm; alles andere bleibt (remote-control/382). */
import { describe, expect, it } from 'vitest'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { withoutDeleted } from '@src/main/adapters/app-data/session-remains'
import { APP_FILES, type AppData, type AppFile } from '@src/main/ports/app-data'
import { contentOf } from '@src/main/ports/stored-content'
import { absolutePath } from '@src/shared/brands'
import { identityOf } from '@src/shared/remote/rows'
import { memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'

const GONE = sid('b26ed63f-8ae6-4daa-9320-9e234eacb754')
const KEPT = sid('0b2bcfa8-161a-4896-ae95-df56a14b722f')
const root = absolutePath('/repo')
const row = (id: string) => identityOf({ kind: 'native', id: sid(id) })
const both = (value: unknown, key = (id: string) => id) => ({ [key(GONE)]: value, [key(KEPT)]: value })
const JOBS = ['c3d1f0a2-5b7e-4c1d-9a86-2f4e6b8d0c13', 'd3d1f0a2-5b7e-4c1d-9a86-2f4e6b8d0c13'] as const
const options = { model: 'gpt', effort: null, profile: 'read-only' }
const job = (sessionId: string, id: string) => ({
  confirmed: true,
  root,
  cwd: root,
  folder: 'main',
  providerId: 'codex',
  accountId: 'one',
  job: {
    ...{ sessionId, id, revision: 3, enabled: true, next: 5 },
    config: { kind: 'tickets', minutes: 60, instruction: 'Sieh nach' }
  }
})

/** Jeder Bestand, den `session-remains.ts` räumt, mit einem Eintrag für beide Chats. */
const STORED = {
  chatWakes: both({ file: { file: 'a.md', text: 'Los', seen: 'x', ids: [] } }),
  heldMessages: both([{ request: 'r', id: 'm', text: 'Geheim' }]),
  answerSenders: both({ e1: { device: 'handy' } }),
  chatLinks: both([{ kind: 'ticket', id: 't', title: 'Ticket' }]),
  chatList: {
    ...{ format: 1, since: 1, groups: { g: 'Gruppe' }, order: [row(GONE), row(KEPT)] },
    sessions: both({ favorite: true, group: 'g', read: 7 }, row)
  },
  sessionFavorites: both(true, row),
  chatReads: { since: 1, ...both(7) },
  nativeDrafts: both({ environment: root, draft: { text: 'Geheim' } }),
  studioTool: both({ key: 'k', environment: root, root }),
  boardSessions: { [root]: [GONE, KEPT].map((session) => ({ kind: 'ticket', id: 't', title: 'T', session })) },
  chatGroups: { groups: { g: 'Gruppe' }, sessions: both('g', row) },
  chatOrder: { order: [row(GONE), row(KEPT)] },
  nativeOwnerOptions: { format: 1, sessions: both({ turn: null, options }) },
  nativeAllowedBy: { format: 1, sessions: both('geraet') },
  nativeCommandReceipts: {
    format: 1,
    sessions: both([{ commandId: 'eins', submittedAt: 123, digest: 'c'.repeat(64) }])
  },
  nativeAutomations: { format: 1, jobs: [job(GONE, JOBS[0]), job(KEPT, JOBS[1])] }
} as const
const files = (without: readonly (keyof typeof STORED)[] = []) =>
  Object.fromEntries(
    Object.entries(STORED).flatMap(([name, value]) =>
      without.includes(name as keyof typeof STORED) ? [] : [[APP_FILES[name as keyof typeof STORED], value]]
    )
  ) as Partial<Record<AppFile, unknown>>

const profileOver = (data: AppData) => jsonProfile(data, { error: () => undefined }, 'posix')
async function cleared(data: AppData): Promise<Record<string, boolean>> {
  const steps = profileOver(data).sessionRemains
  return Object.fromEntries(
    await Promise.all(steps.map(async ({ name, clear }) => [name, await clear(new Set([GONE]))] as const))
  )
}
const text = (memory: ReturnType<typeof memoryAppData>) => JSON.stringify([...memory.files])

describe('Mit dem gelöschten Chat', () => {
  it('geht sein Eintrag aus jedem Bestand, und der des anderen bleibt', async () => {
    const memory = memoryAppData(files())
    const done = await cleared(memory.appData)
    expect(new Set(Object.values(done))).toEqual(new Set([true]))
    // Was hier fehlt, prüfte dieser Test nicht.
    expect(Object.keys(done).filter((name) => !(name in STORED))).toEqual([])
    expect(text(memory)).not.toContain(GONE)
    for (const name of Object.keys(STORED) as (keyof typeof STORED)[])
      expect(JSON.stringify(memory.files.get(APP_FILES[name])), name).toContain(KEPT)
    expect(memory.files.get(APP_FILES.nativeCommandReceipts)).toEqual({
      format: 1,
      sessions: { [KEPT]: [{ commandId: 'eins', submittedAt: 123, digest: 'c'.repeat(64) }] }
    })
    expect(memory.files.get(APP_FILES.nativeAllowedBy)).toEqual({ format: 1, sessions: { [KEPT]: 'geraet' } })
  })

  it('geht auch, was der Bestand schon gelesen hatte', async () => {
    const memory = memoryAppData(files())
    const profile = profileOver(memory.appData)
    expect(profile.chatWakes.sessions()).toContain(GONE)
    expect(profile.sessionFavorites.has(row(GONE))).toBe(true)
    expect(profile.chatReads.of(GONE)).toBe(7)
    for (const { clear } of profile.sessionRemains) await clear(new Set([GONE]))
    expect(profile.chatWakes.sessions()).toEqual([KEPT])
    expect(profile.heldMessages.sessions()).toEqual([KEPT])
    expect(profile.sessionFavorites.has(row(GONE))).toBe(false)
    expect(profile.chatReads.of(GONE)).toBeUndefined()
    expect(profile.chatReads.since()).toBe(1)
    expect(profile.chatGroups.of(row(GONE))).toBeUndefined()
    expect(profile.chatOrder.list()).toEqual([row(KEPT)])
  })

  it('geht ein Eintrag, den diese Fassung nicht versteht', async () => {
    const memory = memoryAppData({ [APP_FILES.chatWakes]: both({ spaeter: true }) })
    await cleared(memory.appData)
    expect(memory.files.get(APP_FILES.chatWakes)).toEqual({ [KEPT]: { spaeter: true } })
  })

  it('gehen seine Automationen, auch wenn diese Fassung eine davon nicht versteht', async () => {
    const strange = { ...job(KEPT, JOBS[1]), spaeter: true }
    const jobs = [{ ...job(GONE, JOBS[0]), spaeter: true }, job(GONE, JOBS[1]), strange, 'kaputt']
    const memory = memoryAppData({ [APP_FILES.nativeAutomations]: { format: 1, jobs, neu: 1 } })
    expect((await cleared(memory.appData))['nativeAutomations']).toBe(true)
    expect(memory.files.get(APP_FILES.nativeAutomations)).toEqual({ format: 1, jobs: [strange, 'kaputt'], neu: 1 })
  })

  it('gehen seine Automationen, auch eine, die gerade lief', async () => {
    const memory = memoryAppData({ [APP_FILES.nativeAutomations]: STORED.nativeAutomations })
    const { automations, sessionRemains } = profileOver(memory.appData)
    const read = automations.read()
    if ('reason' in read) throw new Error(read.reason)
    const [running] = read.value
    for (const { clear } of sessionRemains) await clear(new Set([GONE]))
    expect(text(memory)).not.toContain(GONE)
    expect(text(memory)).toContain(KEPT)
    // Ihr Ergebnis kommt danach an und legt sie nicht neu an.
    expect(automations.write(running!, 3)).toEqual({ reason: 'busy' })
    expect(text(memory)).not.toContain(GONE)
  })

  it('schreibt ohne Eintrag nichts, auch beim zweiten Mal', async () => {
    const memory = memoryAppData(files())
    await cleared(memory.appData)
    const before = text(memory)
    const { setKey, update } = memory.appData
    memory.appData.setKey = () => {
      throw new Error('geschrieben')
    }
    memory.appData.update = (file, change) => {
      expect(change(contentOf(memory.appData.read(file)))).toBeUndefined()
      return { ok: false, reason: 'unchanged' }
    }
    expect(new Set(Object.values(await cleared(memory.appData)))).toEqual(new Set([true]))
    Object.assign(memory.appData, { setKey, update })
    expect(text(memory)).toBe(before)
  })

  it.each(Object.keys(STORED) as (keyof typeof STORED)[])(
    'sagt %s, wenn er nicht zu lesen oder zu schreiben ist',
    async (name) => {
      const file = APP_FILES[name]
      const failed = { ok: false, reason: 'io' } as const
      const { appData } = memoryAppData(files())
      const unread: AppData = {
        ...appData,
        read: (one) => (one === file ? failed : appData.read(one)),
        update: (one, change) => (one === file ? failed : appData.update(one, change))
      }
      expect(Object.entries(await cleared(unread)).filter(([, isDone]) => !isDone)).toEqual([[name, false]])
      const again = memoryAppData(files()).appData
      const full: AppData = {
        ...again,
        setKey: (one, key, value) => (one === file ? failed : again.setKey(one, key, value)),
        update: (one, change) => (one === file ? failed : again.update(one, change))
      }
      expect(Object.entries(await cleared(full)).filter(([, isDone]) => !isDone)).toEqual([[name, false]])
    }
  )
})

it.each(Object.keys(STORED) as (keyof typeof STORED)[])(
  'wartet nicht auf %s, wenn die Datei kaputt ist',
  async (name) => {
    const { appData } = memoryAppData(files())
    const file = APP_FILES[name]
    const corrupt = { ok: false, reason: 'corrupt' } as const
    const broken: AppData = {
      ...appData,
      read: (one) => (one === file ? corrupt : appData.read(one)),
      update: (one, change, how) =>
        one === file && how?.onCorrupt === 'preserve' ? corrupt : appData.update(one, change, how)
    }
    expect((await cleared(broken))[name]).toBe(true)
  }
)

it('wartet nicht auf eine kaputte alte Datei: Sie bleibt liegen, und niemand schreibt sie mehr', async () => {
  const { appData } = memoryAppData(files())
  const corrupt = { ok: false, reason: 'corrupt' } as const
  const update: AppData['update'] = (file, change, how) =>
    file === APP_FILES.chatOrder ? corrupt : appData.update(file, change, how)
  expect((await cleared({ ...appData, update }))['chatOrder']).toBe(true)
})

it('unter einer gelöschten Kennung entsteht nichts mehr, unter jeder anderen schon', () => {
  const memory = memoryAppData()
  const profile = profileOver(withoutDeleted(memory.appData, (id) => id === GONE))
  const message = [{ request: 'r', id: 'm', text: 'Geheim' }]
  const daily = { time: '08:00', text: 'Los', since: 1, woken: [] }
  const writes = (id: typeof GONE) => [
    profile.heldMessages.save(id, message),
    profile.chatWakes.save(id, { daily } as never),
    profile.chatLinks.save(id, [{ kind: 'ticket', id: 't', title: 'T' }]),
    profile.sessionFavorites.mark(row(id), true),
    profile.chatReads.mark(id, 1),
    profile.studio.remember(id, { key: 'k', environment: root, root })
  ]
  // Die Werkzeuge des Studios schreiben die ganze Datei; dort räumt der nächste Lauf.
  expect(writes(GONE).slice(0, 3)).toEqual([false, false, false])
  profile.chatOrder.save([row(GONE), row(KEPT)])
  expect(JSON.stringify(memory.files.get(APP_FILES.chatList))).not.toContain(GONE)
  expect(new Set(writes(KEPT))).toEqual(new Set([true]))
  // Entfernen geht immer.
  expect(profile.heldMessages.save(GONE, [])).toBe(true)
})
