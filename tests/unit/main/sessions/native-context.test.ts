import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { native } from '@src/shared/contract/native'
import { prepareContext } from '@src/main/sessions/native-context'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const cwd = absolutePath('/repo')
const draft = {
  sessionId,
  commandId: 'id',
  prompt: 'Start',
  options: { model: 'm', effort: null, profile: 'read-only' }
}
function setup() {
  const provider = fakeNativeProvider()
  provider.capabilities = async () => ({
    value: {
      version: '1',
      models: [],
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
      async () => false
    )
  return { readText, prepare }
}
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
  expect(readText).toHaveBeenCalledWith(cwd, 'code.ts', { maxBytes: 65536 })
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
  for (const text of ['\0', 'ü'.repeat(40000)])
    expect(await prepare([ref], [{ name: ref.name, text }])).toHaveProperty('reason')
  for (const name of ['/etc/file.txt', 'bad\nname.txt', 'file.exe']) expect(() => prepare([{ ...ref, name }])).toThrow()
  const name = 'Protokoll.TxT'
  expect(await prepare([{ ...ref, name }], [{ name, text: 'Test' }])).toEqual({ value: [{ index: 0, text: 'Test' }] })
})
