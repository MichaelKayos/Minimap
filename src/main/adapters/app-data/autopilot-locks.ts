import { createHash } from 'node:crypto'
import { mkdirSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pathPlatform } from '../platform'
import { folderKey } from '../../../shared/path-containment'
import type { AutopilotLocks } from '../../ports/autopilot-locks'

/**
 * SQLite hält die Schreibsperre der Datei bis zum Schließen. Nach einem Absturz
 * gibt das Betriebssystem sie frei. Kein Prüfen fremder PIDs, kein Rennen beim
 * Löschen verwaister Dateien und kein Schreiben in die Datenbank.
 */
export function autopilotLocks(directory: string): AutopilotLocks {
  const acquired = new Map<string, string>()
  const held = new Map<string, DatabaseSync>()
  function key(root: string) {
    return folderKey(realpathSync.native(root), pathPlatform)
  }
  function take(root: string, probe: boolean) {
    let db: DatabaseSync | undefined
    try {
      const id = key(root)
      const requested = folderKey(root, pathPlatform)
      if (held.has(id) || acquired.has(requested)) return false
      mkdirSync(directory, { recursive: true })
      db = new DatabaseSync(join(directory, createHash('sha256').update(id).digest('hex') + '.lock'))
      db.exec('BEGIN IMMEDIATE')
      if (!probe) {
        held.set(id, db)
        acquired.set(requested, id)
        db = undefined
      }
      return true
    } catch {
      return false
    } finally {
      db?.close()
    }
  }
  return {
    acquire: (root) => take(root, false),
    busy: (root) => !take(root, true),
    release(root) {
      const requested = folderKey(root, pathPlatform)
      const id = acquired.get(requested)
      if (!id) return
      acquired.delete(requested)
      held.get(id)?.close()
      held.delete(id)
    },
    dispose() {
      for (const db of held.values()) db.close()
      held.clear()
      acquired.clear()
    }
  }
}
