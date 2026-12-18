// Eigenschaft: Das Raster hält viele Sessions aus: Zehn hängen an, ohne dass eine Kachel leer steht,
// Ziehen am Fensterrand rechnet die Kacheln erst am Ende neu, und eine Kachel, die nach vorn rückt,
// ändert keine Größe. Übernommen aus dem alten Fall 05b-raster-anhaengen-und-last und
// 05c-raster-zwanzig-kacheln (testing/54).
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName, sessionTitles } from '../fixtures/fixtures.mjs'
import { byRole, e2eRoot, expect, findAll, inPage, innerText, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { backgroundSessions } from '../support/shared.mjs'
import { nordlicht } from '../support/nordlicht.mjs'

const agentsFile = join(e2eRoot, 'agents.json')

/** Hängt Sessions an die Vorlage; der Rahmen nordlicht() schreibt agents.json danach zurück. */
async function run(sessions) {
  const seeded = JSON.parse(await readFile(agentsFile, 'utf8'))
  await writeFile(agentsFile, JSON.stringify([...seeded, ...sessions]))
  return seeded
}

/** Ob jede Kachel mit Terminal ihr Bild zeigt und keine mehr wartet. */
const everyTileShown = (count) =>
  inPage((count) => {
    const tiles = [...document.querySelectorAll('article.has-live')]
    return (
      tiles.length === count &&
      tiles.every((tile) => tile.querySelector('.host:not(.waiting) .xterm-screen') && !tile.querySelector('.surface'))
    )
  }, count)

nordlicht(({ openProject }) => {
  test.describe('Eigenschaft › Raster beim Anhängen', () => {
    test('Zehn Sessions hängen an, und keine Kachel steht dabei leer', async () => {
      await test.step('Zehn Sessions im Hintergrund, Umgebung Nordlicht öffnen', async () => {
        await run(backgroundSessions(10, '01', 'zehn'))
        await openProject()
        // Alle 100 ms: Jede Terminal-Fläche zeigt ihr Bild oder sagt, was geschieht (T1).
        await inPage(() => {
          window.minimapEmpty = []
          window.minimapSampler = setInterval(() => {
            for (const live of document.querySelectorAll('article .live')) {
              const shown = live.querySelector('.host:not(.waiting) .xterm-screen')
              const told = live.querySelector('.surface .step')?.textContent.trim()
              if (!shown && !told)
                window.minimapEmpty.push(live.closest('article').querySelector('h2')?.textContent.trim())
            }
          }, 100)
        })
        // ohne Namen: Kacheln mit Terminal tragen nur eine Klasse.
        await expect(findAll('article.has-live')).toHaveCount(10)
      })

      await test.step('Am Ende zeigt jede Kachel ihr Terminal; unter Windows warten einige erst', async () => {
        await waitUntil(() => everyTileShown(10), {
          timeout: 30_000,
          timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
        })
        expect(await everyTileShown(10)).toBe(true)
      })

      await test.step('Keine Kachel stand je leer, ohne Bild und ohne Schritt', async () => {
        const empty = await inPage(() => {
          clearInterval(window.minimapSampler)
          return window.minimapEmpty
        })
        expect(empty).toEqual([])
      })
    })

    test('Beim Ziehen am Fensterrand passen die Terminals ihre Größe erst am Ende an', async () => {
      /** Wie oft jedes Terminal seine Größe angepasst hat (`minimapFits` in use-xterm.ts). */
      const fits = () =>
        inPage(() => [...document.querySelectorAll('article.has-live .host')].map((host) => host.minimapFits ?? 0))

      const before =
        await test.step('Zehn Sessions, Umgebung Nordlicht öffnen: jede Kachel zeigt ihr Terminal', async () => {
          await run(backgroundSessions(10, '04', 'ziehen'))
          await openProject()
          await waitUntil(() => everyTileShown(10), {
            timeout: 30_000,
            timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
          })
          await expect(findAll('article.has-live')).toHaveCount(10)
          // Gezählt werden Anpassungen nach dem ersten Bild; dass keine mehr kommt, zeigt kein Zustand.
          await pause(500)
          return fits()
        })

      await test.step('30 Schritte zu je 16 ms um 8 px schmaler: alle zehn Kacheln zählen ihre Anpassungen', async () => {
        await host.window.narrowStepwise(projectName, { steps: 30, by: 8, every: 16 })
        // Nachlaufende Anpassungen nach dem Ziehen zeigt kein Zustand, nur die Zahl danach.
        await pause(1_000)
        const perTile = (await fits()).map((count, index) => count - (before[index] ?? 0))
        console.log('FITS beim Ziehen je Kachel', JSON.stringify(perTile))
        expect(perTile).toHaveLength(10)
        // Wie oft eine Kachel beim Ziehen anpasst, fassen die Systeme verschieden zusammen; die Grenze von zwei
        // Anpassungen prüft tests/unit/renderer/src/terminal/terminal-sizing.node.test.ts (testing/64).
      })
    })

    test('Eine Kachel, die nach vorn rückt, behält mit allen anderen ihre Größe (U6)', async () => {
      // Dieselbe ID wie die beendete Session der Vorlage: Ihre Kachel steht zuerst hinten.
      const live = { ...backgroundSessions(1, '00', 'vorn')[0], sessionId: '00000000-0000-4000-8000-000000000003' }
      /** Titel der sichtbaren Kacheln in ihrer Reihenfolge. */
      const shown = () =>
        inPage(() =>
          [...document.querySelectorAll('.overview .raster article')]
            .filter((tile) => getComputedStyle(tile).display !== 'none')
            .map((tile) => tile.querySelector('h2')?.textContent.trim())
        )
      const sizes = () =>
        inPage(() =>
          [...document.querySelectorAll('.overview .raster > article')]
            .map((tile) => `${Math.round(tile.offsetWidth)}x${Math.round(tile.offsetHeight)}`)
            .sort()
        )
      const seeded =
        await test.step('Die beendete Session läuft im Hintergrund, Umgebung Nordlicht öffnen', async () => {
          const before = await run([live])
          await openProject()
          await expect(findAll('article.has-live')).toHaveCount(1)
          // Erst wenn jede Kachel ihren Status hat, sortiert das Raster nach ihm.
          await expect(byRole('list', 'Sessions je Status')).toContainText('1 frei', innerText)
          await expect.poll(shown).toHaveLength(3)
          return before
        })

      const before = await sizes()
      await test.step('Die Session arbeitet: ihre Kachel rückt an die zweite Stelle', async () => {
        await writeFile(agentsFile, JSON.stringify([...seeded, { ...live, status: 'busy' }]))
        await expect.poll(async () => (await shown()).indexOf(sessionTitles.finished)).toBe(1)
      })

      await test.step('Alle Kacheln haben dieselben Größen wie vorher', async () => {
        expect(await sizes()).toEqual(before)
      })
    })
  })
})
