import { it, expect, vi } from 'vitest'
import { electronWorkflowCipher } from '@src/main/adapters/electron/workflow-cipher'

function storage() {
  return {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: vi.fn(async (value: string) => Buffer.from('sealed:' + value)),
    decryptStringAsync: vi.fn(async (value: Buffer) => ({ result: value.toString().slice(7), shouldReEncrypt: false })),
    getSelectedStorageBackend: () => 'gnome_libsecret' as const
  }
}
it('schützt Werte mit dem Systemspeicher und fängt dessen Fehler ab', async () => {
  const host = storage()
  const cipher = electronWorkflowCipher(host, 'win32')
  const sealed = await cipher.seal('value')
  if ('reason' in sealed) throw new Error(sealed.reason)
  expect(await cipher.open(sealed.value)).toEqual({ value: 'value' })
  host.decryptStringAsync.mockRejectedValueOnce(new Error('privat'))
  expect(await cipher.open('bad')).toEqual({ reason: 'unavailable' })
})
it.each(['basic_text', 'unknown'] as const)(
  'lehnt unter Linux %s vor dem Verschlüsseln und Entschlüsseln ab',
  async (backend) => {
    const host = storage()
    const cipher = electronWorkflowCipher({ ...host, getSelectedStorageBackend: () => backend }, 'linux')
    expect(await cipher.seal('value')).toEqual({ reason: 'unavailable' })
    expect(await cipher.open('raw')).toEqual({ reason: 'unavailable' })
    expect(host.encryptStringAsync).not.toHaveBeenCalled()
    expect(host.decryptStringAsync).not.toHaveBeenCalled()
  }
)
