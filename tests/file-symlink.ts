import { symlink } from 'node:fs/promises'

/** Datei-Symlinks brauchen unter Windows gegebenenfalls zusätzliche Rechte. */
export async function tryFileSymlink(target: string, path: string): Promise<boolean> {
  try {
    await symlink(target, path, 'file')
    return true
  } catch (error) {
    if (process.platform === 'win32' && (error as NodeJS.ErrnoException).code === 'EPERM') return false
    throw error
  }
}
