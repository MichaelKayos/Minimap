// Eigenschaft (agent-driven-interactions/09): Ein Interaktionsgast meldet Schritt, Formularwerte und Fokusanker
// über `minimap.saveState`; ein neuer Gast bekommt den Checkpoint mit dem SDK zurück (`restoreState`), der
// Fokusanker hat den Fokus. Eine hängende Seite (Endlosschleife) lässt sich ohne ihre Mithilfe beenden. Die
// Messung dazu (Speicher je Gast, Neuladen, Beenden) steht unter `tests/e2e/messen/interaktionsgaeste.e2e.mjs`.
import { resolve } from 'node:path'
import { expect, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'

const PACKAGE = resolve(import.meta.dirname, '../../../fixtures/agent-driven-interactions/checkpoint-paket')
const state = { step: 'details', values: { name: 'Ada', ort: 'London' }, focus: 'ort' }
const ready = (instance) => host.interactions.run(instance, 'window.__ready')

test.describe('Eigenschaft › Interaktionsgast mit Checkpoint', () => {
  test.afterAll(async () => {
    for (const instance of ['cp-b', 'cp-haengt']) await host.interactions.close(instance)
  })

  test('Ein neuer Gast bekommt Schritt, Formularwerte und Fokusanker zurück und meldet Eingaben', async () => {
    await host.interactions.restore('cp-b', state)
    expect(await host.interactions.open('cp-b', PACKAGE)).toHaveProperty('documentEpoch')
    expect(await ready('cp-b')).toBe('bereit')
    const shown = await host.interactions.run(
      'cp-b',
      `[document.getElementById('schritt').textContent, document.getElementById('name').value,
        document.getElementById('ort').value, document.activeElement && document.activeElement.id]`
    )
    expect(shown).toEqual(['details', 'Ada', 'London', 'ort'])
    const before = (await host.interactions.proposals()).length
    await host.interactions.run(
      'cp-b',
      `document.getElementById('name').value = 'Grace'; document.dispatchEvent(new Event('input')); true`
    )
    await waitUntil(async () => (await host.interactions.proposals()).length > before, { timeout: 10_000 })
    const [reported] = (await host.interactions.proposals()).slice(before)
    expect(reported).toEqual({
      instance: 'cp-b',
      proposal: {
        kind: 'checkpoint',
        state: { step: 'details', values: { name: 'Grace', ort: 'London' }, focus: 'ort' }
      }
    })
  })

  test('Eine hängende Seite endet ohne ihre Mithilfe', async () => {
    expect(await host.interactions.open('cp-haengt', PACKAGE)).toHaveProperty('documentEpoch')
    expect(await ready('cp-haengt')).toBe('bereit')
    await host.interactions.run('cp-haengt', 'setTimeout(() => { for (;;) {} }, 50); true')
    // Kein Zustand zum Warten: Die Seite hängt, sobald die Schleife läuft, und meldet das nicht mehr.
    await pause(500)
    await host.interactions.close('cp-haengt')
    expect(await host.interactions.url('cp-haengt')).toBeUndefined()
  })
})
