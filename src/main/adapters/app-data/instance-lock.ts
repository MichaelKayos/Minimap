import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { InstanceLock } from '../../ports/instance-lock'

/** Wie `autopilot-locks.ts`: SQLite hält die Schreibsperre der Datei, das System gibt sie nach einem Absturz frei. */
export function instanceLock(file: string): InstanceLock {
  let held: DatabaseSync | undefined
  return {
    acquire() {
      if (held) return true
      let db: DatabaseSync | undefined
      try {
        mkdirSync(dirname(file), { recursive: true })
        db = new DatabaseSync(file)
        db.exec('BEGIN IMMEDIATE')
        held = db
        return true
      } catch {
        db?.close()
        return false
      }
    },
    dispose() {
      held?.close()
      held = undefined
    }
  }
}
