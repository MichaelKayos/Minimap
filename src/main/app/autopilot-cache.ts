import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { autopilotLocks } from '../adapters/app-data/autopilot-locks'

/** Je gleichzeitig laufendem Prozess ein wiederverwendbarer Cache. Die
 * Sperre fällt auch bei einem Absturz mit dem Prozess weg. */
export function claimCache() {
  const base = join(app.getPath('userData'), 'autopilot-cache')
  const locks = autopilotLocks(join(base, 'locks'))
  mkdirSync(base, { recursive: true })
  const last = readdirSync(base).length
  for (let index = 0; index <= last; index++) {
    const path = join(base, String(index))
    mkdirSync(path, { recursive: true })
    if (!locks.acquire(path)) continue
    app.setPath('sessionData', path)
    app.once('quit', locks.dispose)
    return
  }
}
