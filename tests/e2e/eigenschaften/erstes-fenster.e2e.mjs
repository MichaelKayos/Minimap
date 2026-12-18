// Eigenschaft: Das erste Fenster eines Starts misst wie in der CI 1024 × 684 (testing/31).
// Die Datei läuft als erste des Laufs mit dem ersten Fenster: Playwright fährt die Specs alphabetisch
// nach Pfad, `eigenschaften/` vor `jobs/`, und keine andere Eigenschaft sortiert vor diesem Namen
// (`stageSpecs` in scripts/lib/e2e-plan.mjs, geprüft in tests/unit/scripts/e2e-plan.test.ts).
// Übernommen aus dem alten Fall 01-erster-start (testing/43, testing/54).
import { expect, inPage, test } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'

test.describe('Eigenschaft › Erstes Fenster', () => {
  test('Das erste Fenster misst 1024 × 684, ohne Titelleiste des Systems', async () => {
    const outer = await test.step('Fenster des Systems: 1024 breit', async () => {
      const [width, height] = (await host.window.size({ containing: '' })) ?? []
      expect(width).toBe(1024)
      return height
    })

    await test.step('Inhalt: so groß wie das Fenster, der Rahmen hat keine Titelleiste des Systems', async () => {
      // Die Seite erfährt die Größe des Fensters einen Augenblick nach dem System.
      await expect.poll(() => inPage(() => [window.innerWidth, window.innerHeight])).toEqual([1024, outer])
    })

    await test.step('Höhe 684; macOS kürzt sie auf den Arbeitsbereich des Bildschirms', async () => {
      // Unter Windows und Linux genau 684; macOS kürzt auf den Arbeitsbereich (in der CI gemessen: 681).
      expect(outer).toBeGreaterThanOrEqual(670)
      expect(outer).toBeLessThanOrEqual(684)
    })
  })
})
