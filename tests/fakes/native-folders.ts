import type { NativeFolders } from '@src/main/ports/native-folders'
export function fakeNativeFolders(): NativeFolders {
  return {
    async claimWriter() {
      return { value: { dispose: () => undefined } }
    },
    async list(path) {
      return { value: [{ path, key: 'root', busy: false }] }
    },
    async claim(path, key) {
      if (key !== undefined && key !== 'root') return { reason: 'missing-folder' }
      return { value: { path, key: 'root', dispose: () => undefined } }
    }
  }
}
