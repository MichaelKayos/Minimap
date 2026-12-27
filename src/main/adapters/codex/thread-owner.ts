import { processExited } from '../process-exit'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'

// Das Profil ist nach Konto getrennt. Nur die PID und ein zufälliger Dateiname
// bleiben nach einem Absturz übrig, weder Threadname noch Zugangsdaten.
const marker = v.pipe(v.string(), v.regex(/^[1-9]\d{0,9}\.[0-9a-f-]{36}$/))
function gone(name: string) {
  if (!v.is(marker, name)) return false
  return processExited(Number(name.split('.')[0]))
}

async function clearPrevious(directory: string, own: string) {
  for (const name of await readdir(directory)) {
    if (name === own) continue
    if (!gone(name)) return false
    await unlink(join(directory, name)).catch(() => undefined)
  }
  return true
}

/** Vor thread/resume zuerst selbst sichtbar werden. Konkurrierende Versuche
 * dürfen beide scheitern, aber niemals beide denselben Thread übernehmen. */
export async function claimThread(home: string, thread: string, pid: number | undefined, exited: Promise<void>) {
  if (!pid) return false
  const directory = join(home, 'minimap-writers', createHash('sha256').update(thread).digest('hex'))
  const own = `${pid}.${randomUUID()}`
  const file = join(directory, own)
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 })
    await writeFile(file, '', { flag: 'wx', mode: 0o600 })
    void exited.then(() => unlink(file).catch(() => undefined))
    return await clearPrevious(directory, own)
  } catch {
    return false
  }
}
