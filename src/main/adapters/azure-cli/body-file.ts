/**
 * Der Body eines Aufrufs von `az devops invoke` (azure-devops/03): `az` liest ihn nur aus einer Datei. Sie liegt nur für
 * den eigenen Nutzer lesbar unter den App-Daten und verschwindet nach dem Aufruf, gleich wie er ausging. Was ein Absturz
 * liegen ließ, räumt der erste Aufruf danach weg.
 */
import { randomUUID } from 'node:crypto'
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { writePrivateFile } from '../private-file'

const REMOVE = { force: true, maxRetries: 5, retryDelay: 100 } as const

export function createBodyFiles(folder: string) {
  let swept: Promise<void> | undefined
  /** `undefined`: Die Datei ließ sich nicht schreiben, `run` lief nicht. */
  return async <T>(body: unknown, run: (file: string) => Promise<T>): Promise<T | undefined> => {
    swept ??= rm(folder, { ...REMOVE, recursive: true }).catch(() => undefined)
    await swept
    const file = join(folder, `${randomUUID()}.json`)
    try {
      return (await writePrivateFile(file, JSON.stringify(body))) ? await run(file) : undefined
    } finally {
      await rm(file, REMOVE).catch(() => undefined)
    }
  }
}
