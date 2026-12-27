// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 4 (job.md). Der Verlauf kommt aus dem Transkript
// auf der Platte; den Browser des Systems ersetzt der Treiber (`host.mockShell('openUrl')`).
import { writeFile } from 'node:fs/promises'
import { lastReply, sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, expect, inPage, innerText, page, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { backToGrid, copyContents, project, readmeShot, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, sessionId, transcriptOf } from './ausgangslage.mjs'

const history = () => page().getByLabel('Verlauf', { exact: true })
const ended = () => byRole('button', /^Beendet \(1\)/)
/** Der Titel eines Eintrags in „Beendet“ oder „Archiv“; sein Name enthält auch Zeit und letzte Nachricht. */
const entry = (title) => byRole('button', new RegExp(`^${title}`), page().getByRole('main'))

nordlicht(({ openProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Nachlesen, was eine beendete Session getan hat', () => {
    useStartState()

    test('Der Verlauf der beendeten Session steht als Markdown da, ihr Link geht an den Browser', async () => {
      await test.step('Umgebung öffnen: „Beendet (1)“', async () => {
        await openProject()
        // Das README-Bild zeigt den Explorer; der Bereich bleibt je Ordner im Profil.
        await sidebarTab('explorer').click()
        await expect(ended()).toBeEnabled()
      })

      await test.step('„Beendet (1)“: der Eintrag nennt die letzte Nachricht', async () => {
        await ended().click()
        await expect(entry(sessionTitles.finished)).toContainText(lastReply, innerText)
      })

      await test.step('Eintrag öffnen: die Leseansicht mit dem Verlauf', async () => {
        await entry(sessionTitles.finished).click()
        await expect(history()).toContainText(lastReply, innerText)
      })

      await test.step('Die Antwort steht als Markdown da, mit Überschrift', async () => {
        await expect(byRole('heading', 'Plan für die Startseite', history())).toBeVisible()
      })

      await test.step('Code-Blöcke haben Syntaxfarben und Zeilennummern, je Block ab 1', async () => {
        const blocks = await inPage(() =>
          // ohne Namen: Gezählt und gemessen wird in inPage am DOM, dort gibt es kein byRole.
          [...document.querySelectorAll('[aria-label="Verlauf"] .message.assistant pre')].map((pre) => ({
            colored: !!pre.querySelector('span[style*="color"]'),
            reset: getComputedStyle(pre.querySelector('code')).counterReset,
            // ohne Namen: Zeilennummern sind Pseudo-Elemente der Zeilen.
            numbers: [...pre.querySelectorAll('.line')].map((one) => getComputedStyle(one, '::before').content)
          }))
        )
        expect(blocks).toEqual([
          { colored: true, reset: 'line 0', numbers: ['counter(line)', 'counter(line)'] },
          { colored: false, reset: 'line 0', numbers: ['counter(line)'] }
        ])
        await readmeShot('leseansicht')
      })

      await test.step('Code kopieren: in der Zwischenablage steht nur der Code, ohne Nummern', async () => {
        // ohne Namen: Der Code-Block ist ein `pre` ohne zugänglichen Namen.
        const copied = await copyContents('[aria-label="Verlauf"] .message.assistant pre')
        expect(copied.trimEnd()).toBe('export const recent = []\nexport const pinned = []')
      })

      await test.step('Link „Doku“: die Adresse geht an den Browser, die Ansicht bleibt', async () => {
        const external = await host.mockShell('openUrl')
        try {
          await external.resolveWith(undefined)
          const address = page().url()
          await byRole('link', 'Doku', history()).click()
          await expect.poll(() => external.calls()).toEqual([['https://example.invalid/startseite']])
          expect(page().url()).toBe(address)
        } finally {
          await external.restore()
        }
      })

      await test.step('Raster, „Archiv (1)“: die archivierte Session öffnet sich zum Lesen', async () => {
        await backToGrid()
        await byRole('button', /^Archiv \(1\)/).click()
        await entry(sessionTitles.archived).click()
        await expect(history().filter({ hasText: 'Die Skizze hält die Ansichten' })).toBeVisible()
      })
    })

    // Die Darstellung als Markdown kommt aus einem Web-Worker; die Journey hält seine Antworten an.
    test('Wer weiter oben liest, behält seine Stelle, während darüber Markdown erscheint', async () => {
      const count = 20
      const id = sessionId(3)
      // ohne Namen: Gezählt und gemessen wird in inPage am DOM, dort gibt es kein byRole.
      const plain = () => inPage(() => document.querySelectorAll('[aria-label="Verlauf"] .message-body.plain').length)
      const held = () => inPage(() => window.heldRendering.length)

      await test.step('Die beendete Session hat zwanzig Antworten mit Markdown; Umgebung öffnen', async () => {
        const origin = { sessionId: id, cwd: project, timestamp: new Date().toISOString() }
        // Als Markdown ist jede Nachricht anders hoch als im Klartext.
        const lines = Array.from({ length: count }, (_, index) => ({
          ...origin,
          type: 'assistant',
          message: {
            role: 'assistant',
            model: 'claude-sonnet-5-5',
            content: [
              {
                type: 'text',
                text: `## Abschnitt ${index + 1}\n\nText\n\n- eins\n- zwei\n\n` + '```ts\nconst wert = 1\n```'
              }
            ]
          }
        }))
        lines.push(/** @type {any} */ ({ type: 'custom-title', sessionId: id, customTitle: sessionTitles.finished }))
        await writeFile(transcriptOf(id), `${lines.map((one) => JSON.stringify(one)).join('\n')}\n`)
        await openProject()
        // Die Antworten des Arbeits-Threads warten, bis die Journey sie freigibt.
        await inPage(() => {
          const Original = window.Worker
          window.heldRendering = []
          window.Worker = class extends Original {
            set onmessage(handler) {
              super.onmessage = (event) => window.heldRendering.push(() => handler.call(this, event))
            }
          }
        })
        await expect(ended()).toBeEnabled()
      })

      await test.step('„Beendet“, Eintrag öffnen: zwanzig Antworten als Klartext', async () => {
        await ended().click()
        await entry(sessionTitles.finished).click()
        await expect.poll(async () => [await plain(), await held()]).toEqual([count, 1])
      })

      await test.step('Die erste Antwort des Workers: die neuesten fünf als Markdown', async () => {
        await inPage(() => window.heldRendering.shift()())
        await expect.poll(async () => [await plain(), await held()]).toEqual([count - 5, 1])
      })

      let before
      await test.step('Hochrollen zur ältesten dargestellten Antwort: die Ansicht folgt nicht dem Ende', async () => {
        before = await inPage(() => {
          const chat = document.querySelector('[aria-label="Verlauf"]')
          // ohne Namen: Gezählt und gemessen wird in inPage am DOM, dort gibt es kein byRole.
          const anchor = document.querySelectorAll('.message')[15]
          chat.scrollTop += anchor.getBoundingClientRect().top - chat.getBoundingClientRect().top - 10
          return {
            top: anchor.getBoundingClientRect().top,
            fromEnd: chat.scrollHeight - chat.scrollTop - chat.clientHeight
          }
        })
        expect(before.fromEnd).toBeGreaterThan(40)
      })

      await test.step('Darüber erscheint der Rest als Markdown: die Stelle bleibt', async () => {
        await expect
          .poll(async () => {
            await inPage(() => window.heldRendering.splice(0).forEach((deliver) => deliver()))
            return plain()
          })
          .toBe(0)
        // ohne Namen: Gezählt und gemessen wird in inPage am DOM, dort gibt es kein byRole.
        const after = await inPage(() => document.querySelectorAll('.message')[15].getBoundingClientRect().top)
        expect(Math.abs(after - before.top)).toBeLessThan(2)
      })
    })
  })
})
