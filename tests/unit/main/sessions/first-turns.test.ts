import { expect, it, vi } from 'vitest'
import { testSessionRegister } from '@tests/fakes/session-service'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryHistory } from '@tests/fakes/native-history'
import { chat } from '../adapters/app-data/native-history.testutil'

function setup() {
  const { appData } = memoryAppData()
  const file = storedFile(appData, APP_FILES.sessionRegister)
  let failed = false
  const open = () =>
    testSessionRegister(
      { ...file, update: (...args) => (failed ? { ok: false, reason: 'io' } : file.update(...args)) },
      { error: vi.fn() }
    )
  const entry = chat(0, 0)
  const { environment, cwd } = entry
  const history = memoryHistory(appData)
  history.load()
  const book = open()
  const id = entry.conversation.snapshot.sessionId
  expect(
    book.commands.begin({
      handle: id,
      place: { environment, cwd },
      provider: 'codex',
      kind: 'native',
      own: true,
      holder: 'core',
      origin: { firstTurn: 'prepared', request: 'device:erste' }
    })
  ).toMatchObject({ id })
  function restart(next = open()) {
    const saved = memoryHistory(appData)
    const result = saved.load()
    if ('reason' in result) throw Error(result.reason)
    const recovered = next.commands.recoverFirst(saved, result.value)
    return { entry: next.get(id), recovered }
  }
  return {
    id,
    book,
    open,
    history,
    restart,
    fail: () => {
      failed = true
    },
    persist: () => {
      entry.conversation.history.push({ commandId: 'erste', prompt: 'Hallo', references: [], events: [] })
      expect(history.save(entry)).toEqual({ value: true })
    }
  }
}
it('reserviert dieselbe Geräteanfrage auch über zwei Kerne nur einmal', () => {
  const { book, open, id } = setup()
  const other = open()
  const { place, origin } = book.get(id)!
  expect(
    other.commands.begin({ place, origin, provider: 'codex', kind: 'native', own: true, holder: 'core' })
  ).toHaveProperty('reason')
  expect(other.snapshot().records).toHaveLength(1)
})
it.each([false, true])('räumt vor Übergabe abgebrochene Starts auf, Nachricht gespeichert: %s', (saved) => {
  const { persist, restart } = setup()
  if (saved) persist()
  expect(restart()).toEqual({ entry: undefined, recovered: { value: [] } })
  expect(restart()).toEqual({ entry: undefined, recovered: { value: [] } })
})
it('behält nach bestätigter Übergabe genau einen Auftrag', () => {
  const { id, book, persist, restart } = setup()
  persist()
  expect(book.commands.markFirst(id)).toBe(true)
  expect(restart()).toMatchObject({
    entry: { origin: { firstTurn: 'sent' } },
    recovered: { value: [{ conversation: { history: [{ prompt: 'Hallo' }] } }] }
  })
})
it('verweigert den Versand bei fehlendem Übergabebeleg', () => {
  const { id, book, persist, fail } = setup()
  persist()
  fail()
  expect(book.commands.markFirst(id)).toBe(false)
  expect(book.get(id)?.origin.firstTurn).toBe('prepared')
})
it('ein zweiter Kern darf die inzwischen übergebene Nachricht weder löschen noch selbst senden', () => {
  const { id, book, open, persist, restart } = setup()
  const other = open()
  persist()
  expect(book.commands.markFirst(id)).toBe(true)
  expect(other.commands.markFirst(id)).toBe(false)
  restart(other)
  expect(restart()).toMatchObject({
    entry: { origin: { firstTurn: 'sent' } },
    recovered: { value: [{ conversation: { history: [{ prompt: 'Hallo' }] } }] }
  })
})
it('verweigert die Übergabe, wenn ein anderer Kern den Eintrag entfernt hat', () => {
  const { id, book, open, persist } = setup()
  const other = open()
  persist()
  expect(other.commands.remove(id)).toBe(true)
  expect(book.commands.markFirst(id)).toBe(false)
})

it.each([1, 2])('behält nach einem Rückwechsel weitergeführte Chats mit %i Aufträgen', (turns) => {
  const { history, restart } = setup()
  const entry = chat(0, turns)
  if (turns === 2) for (const turn of entry.conversation.history) turn.events.length = 0
  expect(history.save(entry)).toEqual({ value: true })
  for (let i = 0; i < 2; i++) expect(restart().recovered).toMatchObject({ value: [entry] })
})

it.each([0, 1])('behält den in der älteren App geschriebenen Entwurf bei %i Aufträgen ohne Ereignisse', (turns) => {
  const { history, restart } = setup()
  const entry = chat(0, turns)
  for (const turn of entry.conversation.history) turn.events.length = 0
  entry.draft = { text: 'Neue Frage', revision: 'A', quote: '', items: [], references: [] }
  expect(history.save(entry)).toEqual({ value: true })
  for (let i = 0; i < 2; i++)
    expect(restart()).toMatchObject({
      entry: { origin: { firstTurn: 'sent' } },
      recovered: { value: [entry] }
    })
})

it('räumt einen abgerissenen Start auch bei einer rein internen Entwurfskopie auf', () => {
  const { id, book, history, open, persist, restart } = setup()
  persist()
  const loaded = history.load()
  if ('reason' in loaded) throw Error(loaded.reason)
  loaded.value[0]!.draft = { text: 'Auftrag', revision: 'A', quote: '', items: [], references: [] }
  const store = { ...history, draftInChat: () => false }
  expect(open().commands.recoverFirst(store, loaded.value)).toEqual({ value: [] })
  expect(book.commands.markFirst(id)).toBe(false)
  expect(restart()).toEqual({ entry: undefined, recovered: { value: [] } })
})
