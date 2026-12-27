// Messung, keine Prüfung (agent-driven-interactions/09): Was ein Interaktionsgast kostet, als Grund für die
// Grenzen in `src/main/interaction-frame/activity.ts` und `src/shared/interactions/guest-checkpoint.ts`:
// Speicher des Renderers je Gast, Dauer bis ein neuer Gast mit dem größten Checkpoint bereit ist und Dauer des
// Beendens einer hängenden Seite. Läuft nur auf Verlangen: `node tests/e2e/run.mjs --stage=latenz` nach
// `npm run build:e2e`; die Werte stehen als Anmerkungen im Bericht und in der Ausgabe.
import { resolve } from 'node:path'
import { expect, pause, test } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'

const PACKAGE = resolve(import.meta.dirname, '../../../fixtures/agent-driven-interactions/checkpoint-paket')
/** Der größte Checkpoint, den der Rahmen annimmt (`GUEST_CHECKPOINT_MAX`, 8 KiB): 64 Felder zu je 100 Zeichen. */
const largest = {
  step: 'gross',
  values: Object.fromEntries(Array.from({ length: 64 }, (_, index) => [`f${index}`, 'x'.repeat(100)]))
}
const ready = (instance) => host.interactions.run(instance, 'window.__ready')
/** Hält eine Messung im Bericht fest. */
const measured = (type, description) => {
  test.info().annotations.push({ type, description })
  console.log(`Messung ${type}: ${description}`)
}

test.describe('Messung › Interaktionsgäste', () => {
  test.afterAll(async () => {
    for (const instance of ['cp-leer', 'cp-gross', 'cp-haengt']) await host.interactions.close(instance)
  })

  test('Speicher je Gast, Neuladen mit dem größten Checkpoint, Beenden einer hängenden Seite', async () => {
    expect(await host.interactions.open('cp-leer', PACKAGE)).toHaveProperty('documentEpoch')
    expect(await ready('cp-leer')).toBe('bereit')
    measured('gast-speicher-kb', JSON.stringify(await host.interactions.memory('cp-leer')))
    await host.interactions.restore('cp-gross', largest)
    const started = Date.now()
    expect(await host.interactions.open('cp-gross', PACKAGE)).toHaveProperty('documentEpoch')
    expect(await ready('cp-gross')).toBe('bereit')
    measured('neuladen-gross-ms', String(Date.now() - started))
    measured('checkpoint-gross-zeichen', String(JSON.stringify(largest).length))
    expect(await host.interactions.open('cp-haengt', PACKAGE)).toHaveProperty('documentEpoch')
    expect(await ready('cp-haengt')).toBe('bereit')
    await host.interactions.run('cp-haengt', 'setTimeout(() => { for (;;) {} }, 50); true')
    await pause(500)
    measured('beenden-haengend-ms', String(await host.interactions.timedClose('cp-haengt')))
  })
})
