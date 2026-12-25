/**
 * Konformität des Interaktionsspeichers (agent-driven-interactions/06): der Ersatz
 * im Speicher und der Adapter über echten App-Daten in einem leeren Ordner
 * bestehen dieselben Fälle. Ein Neustart baut App-Daten und Speicher neu.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import type { AppData } from '@src/main/ports/app-data'
import { memoryInteractionStore } from '@tests/fakes/interaction-store'
import { interactionStoreConformance, T0, type StoreHarness } from '@tests/interaction-store/conformance'

const folders: string[] = []
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

interactionStoreConformance('Ersatz im Speicher', (): StoreHarness => {
  let now = T0
  const fake = memoryInteractionStore(() => now)
  return { store: fake.store, restart: fake.restart, failWrites: fake.fail, advance: (ms) => void (now += ms) }
})

interactionStoreConformance('Adapter über den App-Daten', (): StoreHarness => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-interactions-'))
  folders.push(folder)
  let failing = false
  /** Die echten App-Daten; bei `failing` scheitert das Ersetzen der Datei wie bei voller Platte. */
  const appData = (): AppData => {
    const real = createAppData((file) => join(folder, file), {
      error: vi.fn(),
      warn: vi.fn(),
      info: vi.fn(),
      debug: vi.fn()
    })
    return {
      ...real,
      update(file, change) {
        if (failing) return { ok: false, reason: 'io' }
        return real.update(file, change)
      }
    }
  }
  let now = T0
  const make = () => createInteractionStore(appData(), () => now)
  return { store: make(), restart: make, failWrites: (on) => (failing = on), advance: (ms) => void (now += ms) }
})
