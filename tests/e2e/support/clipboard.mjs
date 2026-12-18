// Die Zwischenablage des Systems gibt es einmal je Rechner. Bei `npm run test:e2e:parallel` laufen bis zu
// vier Apps zugleich (tests/e2e/parallel.mjs); eine Journey, die kopiert oder einfügt, hält darum eine
// Sperre über Prozesse hinweg (scripts/lib/file-lock.mjs), bis der Fall samt `afterEach` vorbei ist.
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { acquireLock } from '../../../scripts/lib/file-lock.mjs'
import { atTestEnd, test } from './harness.mjs'
import { host } from './driver.mjs'

/** Für alle Teile und Läufe auf diesem Rechner dieselbe Datei; jeder Teil hat sein eigenes Testprofil. */
const lockFile = join(tmpdir(), 'minimap-e2e-zwischenablage.lock')
/** So lange wartet ein Fall höchstens auf die Sperre; die Zeit kommt vorher zur Zeit des Falls dazu. */
const maxWaitMs = 90_000
let held = false

/**
 * Hält die Zwischenablage für den laufenden Fall: wartet, bis kein anderer Teil sie hat, merkt ihren
 * Text und stellt ihn am Ende des Falls wieder her, dann gibt es sie frei. Aus dem Fall oder aus einem
 * `beforeEach`; ein zweiter Aufruf im selben Fall tut nichts. Die Wartezeit kommt zur Zeit des Falls dazu.
 */
export async function holdClipboard() {
  if (held) return
  const info = test.info()
  const timeout = info.timeout
  // Sonst zählte das Warten selbst gegen die Zeit des Falls, und er endete ohne Grund.
  if (timeout > 0) info.setTimeout(timeout + maxWaitMs)
  const waitedSince = Date.now()
  const release = await acquireLock(lockFile, { timeoutMs: maxWaitMs })
  held = true
  if (timeout > 0) info.setTimeout(timeout + (Date.now() - waitedSince))
  const before = await host.clipboard.read().catch(() => '')
  atTestEnd(async () => {
    try {
      await host.clipboard.write(before)
    } finally {
      held = false
      await release()
    }
  })
}
