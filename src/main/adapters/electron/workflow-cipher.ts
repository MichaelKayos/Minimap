import type { WorkflowCipher } from '../../ports/workflow-cipher'
import type { PlatformId } from '../../ports/host-platform'

type Storage = Pick<
  Electron.SafeStorage,
  'isAsyncEncryptionAvailable' | 'encryptStringAsync' | 'decryptStringAsync' | 'getSelectedStorageBackend'
>

export function electronWorkflowCipher(storage: Storage, platform: PlatformId): WorkflowCipher {
  async function guarded(operation: () => Promise<string>) {
    try {
      if (!(await storage.isAsyncEncryptionAvailable())) return { reason: 'unavailable' } as const
      if (platform === 'linux' && ['basic_text', 'unknown'].includes(storage.getSelectedStorageBackend()))
        return { reason: 'unavailable' } as const
      return { value: await operation() }
    } catch {
      return { reason: 'unavailable' } as const
    }
  }
  return {
    seal: (value) => guarded(async () => (await storage.encryptStringAsync(value)).toString('base64')),
    open: (text) => guarded(async () => (await storage.decryptStringAsync(Buffer.from(text, 'base64'))).result)
  }
}
