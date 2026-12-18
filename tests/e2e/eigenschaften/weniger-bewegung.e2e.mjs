// Eigenschaft: Mit „weniger Bewegung“ des Systems bewegt sich nichts: kein Pulsieren, kein Überblenden,
// kein drehender Kreis, auch während Sessions anhängen (Feinschliff 21). Übernommen aus
// dem alten Fall 05b-raster-anhaengen-und-last (testing/54).
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot, expect, find, findAll, inPage, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project } from '../support/shared.mjs'
import { nordlicht } from '../support/nordlicht.mjs'

/**
 * Drei Sessions, deren `attach` kein Bild schickt, bis die Datei `eingabe-<id>-los` liegt (`zoegert` in
 * terminal-fixture.cjs). Unter Windows hängen zwei zugleich an (`attachLimitFor`), die dritte wartet.
 */
const held = Array.from({ length: 3 }, (_, index) => ({
  sessionId: `00000000-0000-4000-8000-00000000210${index}`,
  id: `zoegert0${index}`,
  kind: 'background',
  status: 'idle',
  cwd: project,
  startedAt: Date.now() + index
}))
const releaseFile = (id) => join(e2eRoot, `eingabe-${id}-los`)

/** Laufende CSS-Animationen und Übergänge mit Dauer, für die Fehlermeldung benannt. */
const moving = () =>
  inPage(() => [
    ...document
      .getAnimations()
      .map(
        (animation) =>
          `${animation.animationName ?? animation.transitionProperty}@${animation.effect?.target?.className}`
      ),
    ...[...document.querySelectorAll('.host')]
      .filter((host) => getComputedStyle(host).transitionDuration !== '0s')
      .map(() => 'Überblenden .host')
  ])

nordlicht(({ openProject }) => {
  test.describe('Eigenschaft › Weniger Bewegung', () => {
    test.afterEach(async () => {
      await host.media.emulate({ reducedMotion: null })
      await Promise.all(held.map(({ id }) => rm(releaseFile(id), { force: true })))
    })

    test('Mit „weniger Bewegung“ pulsiert, blendet und dreht sich nichts, auch beim Anhängen', async () => {
      await test.step('Drei Sessions, deren Anhängen wartet; Umgebung Nordlicht öffnen', async () => {
        const agentsFile = join(e2eRoot, 'agents.json')
        // Der Rahmen nordlicht() schreibt agents.json nach der Prüfung zurück.
        await writeFile(agentsFile, JSON.stringify([...JSON.parse(await readFile(agentsFile, 'utf8')), ...held]))
        await openProject()
        // ohne Namen: Kacheln mit Terminal tragen nur eine Klasse.
        await expect(findAll('article.has-live')).toHaveCount(held.length)
      })

      await test.step('Ohne „weniger Bewegung“ bewegt sich etwas: die Prüfung taugt', async () => {
        // Ausdrücklich ohne die Einstellung: Wo Windows Animationen abschaltet (Runner in CI), meldet
        // Chromium sie von sich aus als gesetzt. Dann pulsiert der Rahmen der Session, die auf dich wartet.
        await host.media.emulate({ reducedMotion: 'no-preference' })
        await expect.poll(async () => (await moving()).length).toBeGreaterThan(0)
      })

      await test.step('„Weniger Bewegung“ an: nichts bewegt sich', async () => {
        await host.media.emulate({ reducedMotion: 'reduce' })
        await expect.poll(moving).toEqual([])
      })

      await test.step('Vollbild einer Session, die anhängt: zwei Schritte, ohne drehenden Kreis', async () => {
        await inPage(() =>
          [...document.querySelectorAll('article.has-live')]
            .find((tile) => !tile.innerText.includes('Wartet auf Verbindung'))
            ?.querySelector('button.open-session')
            ?.click()
        )
        // ohne Namen: Die Schrittliste des Starts und ihr laufender Schritt tragen nur Klassen.
        await expect(find('.fullscreen:not(.hidden) .running')).toBeAttached()
        // Eine vorhandene Session zeigt dieselbe Schrittliste wie ein Start, mit den letzten beiden Schritten (Windows-Terminal 06).
        await expect(findAll('.fullscreen:not(.hidden) .start-steps .steps > li')).toHaveCount(2)
        expect(await moving()).toEqual([])
      })

      await test.step('Die Sessions hängen an: auch das Überblenden ins Terminal bewegt nichts', async () => {
        await Promise.all(held.map(({ id }) => writeFile(releaseFile(id), '')))
        await waitUntil(
          () =>
            inPage(() =>
              [...document.querySelectorAll('article.has-live')].every((tile) => !tile.querySelector('.surface'))
            ),
          { timeout: 20_000, timeoutMsg: 'Nicht jede Kachel hängt an.' }
        )
        expect(await moving()).toEqual([])
      })
    })
  })
})
