import { maxContextBytes } from '@src/shared/sessions/native-context'
import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { native } from '@src/shared/contract/native'
import { prepareContext, workspaceFiles } from '@src/main/sessions/native-context'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const cwd = absolutePath('/repo')

it('durchsucht nur gültige Projektordner und übergeht unlesbare Unterordner', async () => {
  const list = vi
    .fn()
    .mockResolvedValueOnce([
      ...['.git', 'node_modules', '..', 'private', 'src'].map((name) => ({ kind: 'folder', name })),
      { kind: 'file', name: 'README.md' },
      { kind: 'file', name: 'x'.repeat(4097) }
    ])
    .mockResolvedValueOnce({ reason: 'failed' })
    .mockResolvedValueOnce([{ kind: 'file', name: 'app.ts' }])
  const readText = vi.fn()
  expect(await workspaceFiles(cwd, { list, readText })).toEqual({ value: ['README.md', 'src/app.ts'] })
  expect(list.mock.calls).toEqual([
    [cwd, ''],
    [cwd, 'private'],
    [cwd, 'src']
  ])
  expect(readText).not.toHaveBeenCalled()
})

it('unterscheidet fehlenden Dateizugriff von einer fehlenden Umgebung', async () => {
  const readText = vi.fn()
  expect(await workspaceFiles(cwd, { readText })).toEqual({ reason: 'unavailable' })
  expect(await workspaceFiles(cwd, { readText, list: async () => ({ reason: 'missing' }) })).toEqual({
    reason: 'missing-folder'
  })
})

it('bricht nach 10 000 Dateien auch bei vorgemerkten Ordnern ab', async () => {
  const list = vi
    .fn()
    .mockResolvedValueOnce([
      { kind: 'folder', name: 'src' },
      ...Array.from({ length: 10001 }, (_, i) => ({ kind: 'file', name: String(i) }))
    ])
  const result = await workspaceFiles(cwd, { list, readText: vi.fn() })
  expect(result).toHaveProperty('value.length', 10000)
  expect(list).toHaveBeenCalledOnce()
})
const draft = {
  sessionId,
  commandId: 'id',
  prompt: 'Start',
  options: { model: 'm', effort: null, profile: 'read-only' }
}
it('verweigert inzwischen geänderte Projektanweisungen und hält gewöhnliche Dateien aktuell', async () => {
  const { prepare } = setup()
  const ref = { kind: 'file', entry: 'AGENTS.md' }
  expect(await prepare([{ ...ref, version: 'old' }])).toEqual({ reason: 'invalid-input' })
  expect(await prepare([{ ...ref, version: '1' }])).toHaveProperty('value.0.text', 'a\nb\nc')
  expect(await prepare([ref])).toHaveProperty('value.0.text', 'a\nb\nc')
})
function setup(glance?: () => Promise<{ value: string } | { reason: 'unavailable' }>, images = true) {
  const provider = fakeNativeProvider()
  provider.capabilities = async () => ({
    value: {
      version: '1',
      models: [{ id: 'm', images, efforts: [], defaultEffort: null }],
      profiles: ['read-only'],
      features: { references: 'confirmed', attachments: 'confirmed' }
    }
  })
  const readText = vi.fn().mockResolvedValue({ text: 'a\nb\nc', version: '1' })
  const prepare = (references: object[], attachments?: object[]) =>
    prepareContext(
      provider,
      cwd,
      { readText },
      parse(native.start.input, { ...draft, references, attachments }),
      async () => false,
      glance
    )
  return { readText, prepare }
}
it('prüft Bildtyp, Signatur und Eindeutigkeit vor der Übergabe', async () => {
  const { prepare } = setup()
  const name = 'screen.png'
  const refs = [{ kind: 'attachment', name }]
  const text = 'data:image/png;base64,iVBORw0KGgo='
  expect(await prepare(refs, [{ name, text }])).toEqual({ value: [{ index: 0, text }] })
  for (const value of [
    'file:///tmp/x',
    'data:image/png;base64,QQ==',
    text + '!',
    'data:image/jpeg;base64,iVBORw0KGgo='
  ])
    expect(await prepare(refs, [{ name, text: value }])).toEqual({ reason: 'invalid' })
  expect(
    await prepare(refs, [
      { name, text },
      { name, text }
    ])
  ).toEqual({ reason: 'invalid' })
})
it('liest begrenzt und übergibt nur die gewählten Zeilen samt eindeutigem Anhang', async () => {
  const { prepare, readText } = setup()
  const result = await prepare(
    [
      { kind: 'lines', entry: 'code.ts', from: 2, to: 2 },
      { kind: 'attachment', name: 'log.txt' }
    ],
    [{ name: 'log.txt', text: 'Hi' }]
  )
  expect(result).toEqual({
    value: [
      { index: 0, text: 'b' },
      { index: 1, text: 'Hi' }
    ]
  })
  expect(readText).toHaveBeenCalledWith(cwd, 'code.ts', { maxBytes: maxContextBytes })
})
it('verweigert fremde Pfade vor dem Lesen sowie fehlende und veraltete Dateien', async () => {
  const { prepare, readText } = setup()
  expect(await prepare([{ kind: 'file', entry: '../secret' }])).toEqual({ reason: 'permission-required' })
  expect(readText).not.toHaveBeenCalled()
  readText.mockResolvedValueOnce({ reason: 'missing' })
  expect(await prepare([{ kind: 'file', entry: 'missing' }])).toEqual({ reason: 'missing' })
  expect(
    await prepare([
      { kind: 'review-line', entry: 'src', side: 'source', version: 'old', line: 1, sequence: 1, text: 'a' }
    ])
  ).toEqual({ reason: 'invalid-input' })
})
it('lehnt zu große oder binäre Anhänge ab und lässt keine Systempfade zu', async () => {
  const { prepare } = setup()
  const ref = { kind: 'attachment', name: 'log.txt' }
  expect(await prepare([ref], [{ name: ref.name, text: 'ü'.repeat(40000) }])).toHaveProperty('value')
  for (const text of ['\0', 'ü'.repeat(maxContextBytes / 2 + 1)])
    expect(await prepare([ref], [{ name: ref.name, text }])).toHaveProperty('reason')
  for (const name of ['/etc/file.txt', 'bad\nname.txt', 'file.exe']) expect(() => prepare([{ ...ref, name }])).toThrow()
  const name = 'Protokoll.TxT'
  expect(await prepare([{ ...ref, name }], [{ name, text: 'Test' }])).toEqual({ value: [{ index: 0, text: 'Test' }] })
})
it('nimmt den Blick erst beim Senden auf und prüft ihn wie ein angehängtes Bild (agenten-zugriff/11)', async () => {
  const text = 'data:image/png;base64,iVBORw0KGgo='
  const glance = vi.fn(async () => ({ value: text }))
  expect(await setup(glance).prepare([{ kind: 'glance' }])).toEqual({ value: [{ index: 0, text }] })
  expect(glance).toHaveBeenCalledOnce()
  expect(await setup(async () => ({ value: 'data:image/png;base64,QQ==' })).prepare([{ kind: 'glance' }])).toEqual({
    reason: 'invalid'
  })
  expect(await setup(async () => ({ reason: 'unavailable' })).prepare([{ kind: 'glance' }])).toEqual({
    reason: 'unavailable'
  })
  expect(await setup().prepare([{ kind: 'glance' }])).toEqual({ reason: 'unsupported' })
  const blind = vi.fn(async () => ({ value: text }))
  expect(await setup(blind, false).prepare([{ kind: 'glance' }])).toEqual({ reason: 'unsupported' })
  expect(blind).not.toHaveBeenCalled()
})
