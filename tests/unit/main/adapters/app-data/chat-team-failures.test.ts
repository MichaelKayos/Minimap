import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { chatHistory } from '@src/main/adapters/app-data/chat-history'
import { chatName, idOf, wholeName } from '@src/main/adapters/app-data/chat-text'
import { nativeHistoryEntry, type NativeEntry } from '@src/main/ports/native-history'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { memoryChatFiles } from '@tests/fakes/native-history'
import { answer, chat, entriesOf, older } from './native-history.testutil'

const failed = () => {
  const { sessionId, providerId } = chat(1, 0).conversation.snapshot
  return {
    id: 'attempt',
    sessionId,
    providerId,
    unstarted: true,
    kind: 'task',
    cwd: chat(1, 0).cwd,
    title: 'Test',
    state: 'failed',
    failure: 'permission-required',
    pending: 0,
    activity: '',
    result: '',
    partial: false,
    files: []
  } as const
}
function setup() {
  const data = nativeAppData()
  const files = memoryChatFiles(data)
  const entry = chat(0, 1)
  const name = chatName(idOf(entry))
  const history = chatHistory(data, files)
  expect(history.save(entry)).toEqual({ value: true })
  const read = (file: string) => {
    const value = files.read(file)
    if ('reason' in value) throw Error(value.reason)
    return value.value
  }
  return { data, files, entry, name, history, read, side: name + '.team.json' }
}
function mark(entry: NativeEntry) {
  entry.failedTeam = [{ ...failed(), files: [] }]
}

it('hält den Chat bei einem fehlgeschlagenen Teamstart für main lesbar und merkt sich die Ablehnung', async () => {
  const { data, files, entry, name, history, read, side } = setup()
  mark(entry)
  expect(history.save(entry)).toEqual({ value: true })
  answer(entry, 'danach')
  expect(history.save(entry)).toEqual({ value: true })
  const original = JSON.parse(read(wholeName(name))!)
  // Das strenge Eintragsformat von main kennt failedTeam weder im Kopf noch im Journal.
  expect(v.is(v.omit(nativeHistoryEntry, ['failedTeam']), original.entry)).toBe(true)
  for (const path of [wholeName(name), name + '.1.jsonl', name + '.2.jsonl'])
    expect(read(path) ?? '').not.toContain('failedTeam')
  expect(read(side)).toContain('attempt')
  expect(entriesOf(data)).toEqual([entry])
  history.clearRest(async () => [])
  expect(history.remove([entry.conversation.snapshot.sessionId])).toEqual({ value: true })
  await vi.waitFor(() => expect(files.read(side)).toEqual({ value: undefined }))
})

it('übernimmt die Zwischenfassung mit Eintrag im Chat ohne das Feld beim Rückweg', () => {
  const { data, files, entry, name, read } = setup()
  mark(entry)
  const path = wholeName(name)
  files.write(path, JSON.stringify({ ...JSON.parse(read(path)!), entry }))
  expect(entriesOf(data)).toEqual([entry])
  expect(read(path)).not.toContain('failedTeam')
  expect(entriesOf(data)).toEqual([entry])
})

it('bestätigt bei vollem Datenträger keinen Startbeleg und lässt den bisherigen Verlauf stehen', () => {
  const { data, files, entry, history, side } = setup()
  const write = files.write
  files.write = (path, text) => (path === side ? { reason: 'storage' } : write(path, text))
  mark(entry)
  expect(history.save(entry)).toEqual({ reason: 'storage' })
  expect(entriesOf(data)).toEqual([chat(0, 1)])
  files.write = write
  expect(history.save(entry)).toEqual({ value: true })
  expect(entriesOf(data)).toEqual([entry])
})

it('lässt einen beschädigten Beleg liegen, während der Chat weitergeschrieben wird', () => {
  const { data, files, side, history, entry, read } = setup()
  mark(entry)
  expect(history.save(entry)).toEqual({ value: true })
  files.write(side, '{')
  const restarted = chatHistory(data, files)
  const result = restarted.load()
  if ('reason' in result) throw Error(result.reason)
  const restored = result.value[0]!
  expect(restored.teamUnreadable).toBe(true)
  answer(restored, 'weiter')
  expect(restarted.save(restored)).toEqual({ value: true })
  expect(entriesOf(data)).toEqual([restored])
  expect(read(side)).toBe('{')
})

it('erhält getrennte Belege auch wenn der alte gemeinsame Bestand eine neuere Antwort enthält', () => {
  const data = nativeAppData()
  const entry = chat(0, 1)
  older(data, [entry])
  const history = chatHistory(data, memoryChatFiles(data))
  const loaded = history.load()
  if ('reason' in loaded) throw Error(loaded.reason)
  const marked = loaded.value[0]!
  mark(marked)
  expect(history.save(marked)).toEqual({ value: true })
  const files = memoryChatFiles(data)
  expect(files.read(chatName(idOf(entry)) + '.1.jsonl')).toEqual({ value: undefined })
  const newer = chat(0, 2)
  older(data, [newer])
  expect(entriesOf(data)).toEqual([{ ...newer, failedTeam: marked.failedTeam }])
})

it.each([false, true])('vereinigt Belege nach erneutem Start der Zwischenfassung (Schreibfehler %s)', (full) => {
  const { data, files, entry, name, read, history, side } = setup()
  mark(entry)
  expect(history.save(entry)).toEqual({ value: true })
  const second = { ...failed(), id: 'second', files: [] }
  const path = wholeName(name)
  const whole = JSON.parse(read(path)!)
  files.write(path, JSON.stringify({ ...whole, entry: { ...whole.entry, failedTeam: [second] } }))
  const write = files.write
  if (full) files.write = (file, text) => (file === side ? { reason: 'storage' } : write(file, text))
  const expected = { ...entry, failedTeam: [...entry.failedTeam!, second] }
  expect(chatHistory(data, files).load()).toEqual({ value: [expected] })
  if (full) expect(read(path)).toContain('second')
  expect(entriesOf(data)).toEqual([expected])
  expect(read(path)).not.toContain('failedTeam')
  expect(entriesOf(data)).toEqual([expected])
})

it.each(['corrupt', 'conflict'])('sichert den Chat und beide Belege auch bei Widerspruch (%s)', (problem) => {
  const { data, files, entry, name, read, history, side } = setup()
  mark(entry)
  expect(history.save(entry)).toEqual({ value: true })
  if (problem === 'corrupt') files.write(side, '{')
  const before = read(side)
  const other = { ...failed(), sessionId: chat(2, 0).conversation.snapshot.sessionId, files: [] }
  const path = wholeName(name)
  const whole = JSON.parse(read(path)!)
  files.write(path, JSON.stringify({ ...whole, entry: { ...whole.entry, failedTeam: [other] } }))
  const next = chatHistory(data, files)
  const result = next.load()
  if ('reason' in result) throw Error(result.reason)
  const restored = result.value[0]!
  expect(restored.teamUnreadable).toBe(true)
  answer(restored, 'weiter')
  expect(next.save(restored)).toEqual({ value: true })
  expect(read(side)).toBe(before)
  expect(read(side + '.pending')).toContain(other.sessionId)
  expect(read(path)).not.toContain('failedTeam')
  const again = entriesOf(data)[0]!
  expect(again.teamUnreadable).toBe(true)
  expect(again.conversation).toEqual(restored.conversation)
})
