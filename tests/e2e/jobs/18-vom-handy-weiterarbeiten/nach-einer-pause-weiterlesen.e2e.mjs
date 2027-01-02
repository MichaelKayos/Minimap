// Job 18 „Vom Handy aus weiterarbeiten“, Use Case 13 (job.md): einen Chat wieder öffnen, während neue Antworten
// kommen (remote-control/339, 357). Seite, Server und Chat sind wie in Use Case 1; was im Verlauf dazukommt, setzt der
// Test in die Antwort des Servers ein, denn nur so steht fest, wann es kommt und wie lang es ist. Die Worte je Lage prüfen
// tests/unit/renderer/src/phone/ChatLoads.test.ts und StatusLine.test.ts.
import { expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState } from './ausgangslage.mjs'
import { chatWithAgent, order } from './seite-im-chat.mjs'

/** @param {string} text */
const said = (text) => ({ kind: 'message', role: 'assistant', text })
const paragraphs = (/** @type {string} */ name, /** @type {number} */ count) =>
  Array.from({ length: count }, (_, index) => `${name}, Absatz ${index + 1}: Der Export schreibt jede Zeile einzeln.`)
/** Länger als ein Bild, damit der Verlauf rollt. */
const before = said(paragraphs('Früher', 20).join('\n\n'))

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Vom Handy aus weiterarbeiten › Nach einer Pause weiterlesen', () => {
    useStartState()

    // 1. Chat öffnen, bis zum Ende lesen, zur Liste zurück.
    // 2. Wieder öffnen → der frühere Verlauf steht sofort da, darunter „Neue Nachrichten werden geladen …“.
    // 3. Eine lange Antwort kam → „Neu“ steht oben im Bild, ohne dass das Frühere dabei sprang.
    // 4. Ohne Neues → nichts bewegt sich, keine Marke. Eine kurze Antwort → das Ende steht da.
    // 5. Weiter oben gelesen, Handy gesperrt und entsperrt → die Stelle bleibt, unten wartet „Neue Nachricht“.
    // 6. Die letzte Antwort wuchs weiter → ihr Anfang bleibt, wo er war.
    test('Was dazukam, beginnt unter „Neu“, und das Gelesene springt nicht', async () => {
      const { page } = await chatWithAgent(restartAndOpenProject)
      /** Was nach dem Früheren im Verlauf steht. */
      let after = /** @type {ReturnType<typeof said>[]} */ ([])
      // In der Seite statt mit `page.route`: Das nähme das selbstsignierte Zertifikat des Rechners nicht an.
      await page.evaluate(() => {
        const original = window.fetch
        window.fetch = async (...args) => {
          const response = await original(...args)
          const { entries, delay } = Reflect.get(window, 'added') ?? { entries: [], delay: 0 }
          if (!/\/chat\/[^/]+$/.test(String(args[0])) || response.status !== 200) return response
          const view = await response.json()
          view.history?.entries.push(...entries)
          if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
          return new Response(JSON.stringify(view), { status: 200, headers: response.headers })
        }
      })
      /** Was der Rechner ab jetzt zusätzlich liefert, und wie lange er dafür braucht. */
      const deliver = (/** @type {typeof after} */ entries, delay = 0) => {
        after = entries
        return page.evaluate((added) => Object.assign(window, { added }) && undefined, {
          entries: [before, ...entries],
          delay
        })
      }
      const log = page.getByRole('log', { name: order })
      const news = log.getByText('Neu', { exact: true })
      const loads = log.getByText('Neue Nachrichten werden geladen …')
      const open = async () => {
        await page
          .getByRole('button', { name: new RegExp(order) })
          .first()
          .click()
        await expect(log).toBeVisible()
      }
      const leave = () => page.getByRole('button', { name: 'Zurück', exact: true }).click()
      const distanceToEnd = () => log.evaluate((box) => box.scrollHeight - box.clientHeight - box.scrollTop)
      /** @param {string} text */
      const topOf = (text) =>
        log.evaluate((box, wanted) => {
          const found = [...box.querySelectorAll('p')].find((line) => line.textContent?.includes(wanted))
          return found ? Math.round(found.getBoundingClientRect().top - box.getBoundingClientRect().top) : undefined
        }, text)
      /** Wo diese Zeile in jedem Bild steht, bis `stop`. @param {string} text */
      const watch = async (text) => {
        await log.evaluate((box, wanted) => {
          /** @type {number[]} */
          const places = []
          const watched = { places, on: true }
          const look = () => {
            const line = [...box.querySelectorAll('p')].find((one) => one.textContent?.includes(wanted))
            if (line) places.push(Math.round(line.getBoundingClientRect().top))
            if (watched.on) requestAnimationFrame(look)
          }
          look()
          Object.assign(window, { watched })
        }, text)
        return () => page.evaluate(() => Object.assign(Reflect.get(window, 'watched'), { on: false }).places)
      }
      /** Sperrt das Handy, der Verlauf ändert sich, und es geht wieder an. */
      const pause = async (/** @type {typeof after} */ entries) => {
        const set = (/** @type {boolean} */ hidden) =>
          page.evaluate((value) => {
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
            document.dispatchEvent(new Event('visibilitychange'))
          }, hidden)
        await set(true)
        await deliver(entries)
        await set(false)
      }
      const last = 'Früher, Absatz 20'

      await test.step('Öffnen, bis zum Ende lesen und zurück', async () => {
        await leave()
        await deliver([])
        await open()
        // Auch das Lange kam gerade erst dazu: Der Chat beginnt bei seinem Anfang.
        await expect(news).toBeInViewport()
        await log.evaluate((box) => (box.scrollTop = box.scrollHeight))
        await expect.poll(distanceToEnd).toBeLessThan(2)
        await leave()
      })

      await test.step('Eine lange Antwort kam: Erst lädt es unter dem Früheren, dann steht „Neu“ oben im Bild', async () => {
        await deliver([said(paragraphs('Lang', 20).join('\n\n'))], 1_500)
        await open()
        const stop = await watch(last)
        await expect(loads).toBeVisible()
        await expect(log.getByText(last)).toBeVisible()
        const places = await stop()
        expect(new Set(places).size, `Lagen des Früheren: ${places}`).toBe(1)
        await expect(news).toBeVisible()
        await expect(loads).not.toBeAttached()
        await expect.poll(() => topOf('Neu')).toBeLessThan(40)
        expect(await topOf('Neu')).toBeGreaterThanOrEqual(0)
        await expect(log.getByText('Lang, Absatz 1:')).toBeInViewport()
        await leave()
      })

      await test.step('Nichts Neues: keine Marke, und nichts bewegt sich', async () => {
        await open()
        const stop = await watch('Lang, Absatz 20')
        await expect(loads).toBeVisible()
        await expect(loads).not.toBeAttached()
        await page.waitForTimeout(300)
        const places = await stop()
        expect(new Set(places).size, `Lagen: ${places}`).toBe(1)
        await expect(news).not.toBeAttached()
        await leave()
      })

      await test.step('Eine kurze Antwort: Sie passt ins Bild, und das Ende steht da', async () => {
        await deliver([...after, said('Kurz und fertig.')], 1_500)
        await open()
        await expect(log.getByText('Kurz und fertig.')).toBeInViewport()
        await expect(news).toBeInViewport()
        await expect.poll(distanceToEnd).toBeLessThan(2)
      })

      await test.step('Weiter oben gelesen, gesperrt und entsperrt: Die Stelle bleibt', async () => {
        await log.evaluate((box) => (box.scrollTop -= 600))
        await expect.poll(distanceToEnd).toBeGreaterThan(500)
        const place = await topOf('Lang, Absatz 15:')
        await pause([...after, said('Noch eine.')])
        await expect(log.getByText('Noch eine.')).toBeAttached()
        await page.waitForTimeout(500)
        expect(await topOf('Lang, Absatz 15:')).toBe(place)
        await page.getByRole('button', { name: /Neue Nachricht/ }).click()
        await expect.poll(distanceToEnd).toBeLessThan(2)
      })

      await test.step('Die letzte Antwort wuchs, während das Handy gesperrt war: Ihr Anfang bleibt, wo er war', async () => {
        const place = await topOf('Noch eine.')
        const more = paragraphs('Weiter', 20).join('\n\n')
        await pause([...after.slice(0, -1), said(`Noch eine.\n\n${more}`)])
        await expect(log.getByText('Weiter, Absatz 20:')).toBeAttached()
        await page.waitForTimeout(500)
        expect(await topOf('Noch eine.')).toBe(place)
      })
    })
  })
})
