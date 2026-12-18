// Ausgangslage für Job 11 „Eine Shell nutzen“ (job.md): Nordlicht, dazu der leere Ordner `Westlicht` für den
// Wechsel der Umgebung. Die Shell ist tests/e2e/fixtures/fake-shell.cjs: `pwd`, `env NAME`, `ticken` (eine Zeile
// alle 100 ms), `warten` (ein echtes Kindprogramm, bis ^C) und `exit [n]`.
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, exists, find, findAll, inPage, test, waitUntil } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { holdClipboard } from '../../support/clipboard.mjs'
import { joinedBuffer } from '../../support/terminal-text.mjs'

/** Der zweite Ordner für „Ordner öffnen …“. Er bleibt liegen: Die Liste der zuletzt geöffneten im Profil nennt ihn. */
export const otherName = 'Westlicht'
export const other = join(e2eRoot, otherName)

// ohne Namen: Das Feld einer Shell hat keinen zugänglichen Namen, nur seine Kopfzeile und sein Terminal.
export const shellPane = () => find('.shell-pane')
// ohne Namen: Die Fläche des Terminals im Feld hat keinen zugänglichen Namen.
export const shellStage = () => find('.shell-pane .stage')
export const shellInput = () => byRole('textbox', 'Terminal input', shellStage())
/** Der Knopf auf der Kachel einer Shell, mit ihrem Titel. */
export const shellTile = (title) => byRole('button', `Terminal öffnen: ${title}`)
/** Die Kachel selbst, um Zustand und Knöpfe darin zu lesen. */
export const tileOf = (title) => findAll('article').filter({ has: shellTile(title) })
export const newTerminal = () => byRole('button', 'Neues Terminal')

/** Die Shells, die der Hauptprozess für dieses Fenster hält. */
export const kept = () => inPage(() => window.minimap.shell.kept())

/** Der Puffer der Shell im Feld (sonst der ersten Kachel), umbrochene Zeilen wieder als eine. */
export const bufferText = () => joinedBuffer('.shell-pane .stage .host', '.shell-terminal .host')

/**
 * Hängt die Hooks des Jobs an den umgebenden `describe`. Nach jeder Journey endet jede Shell des Fensters
 * (^C, dann `exit`): Ein laufendes Programm ließe sonst das Schließen des Fensters im Rahmen `nordlicht()`
 * fragen. Steht nach einer gescheiterten Journey noch eine Rückfrage offen, wählt es vorher „Abbrechen“.
 * Dazu die Fenstergröße zurück und, auf Wunsch, die Zwischenablage (`holdClipboard`) und der Ordner `Westlicht`.
 */
export function useStartState({ clipboard = false, westlicht = false } = {}) {
  if (westlicht) test.beforeAll(() => mkdir(other, { recursive: true }))
  if (clipboard) test.beforeEach(() => holdClipboard())
  test.afterEach(async () => {
    await host.viewport.clear()
    // Scheiterte eine Journey an einer offenen Rückfrage, beendete der Rahmen sonst mit ihr die App.
    const cancel = byRole('button', 'Abbrechen Esc', byRole('alertdialog', /Terminal/))
    if (await exists(cancel)) await cancel.click()
    await endShells().catch((error) => console.warn(`Shells nicht beendet: ${error?.message ?? error}`))
  })
}

/** ^C und `exit` an jede Shell des Fensters, bis der Hauptprozess keine mehr hält; beendete schließt der Rahmen. */
async function endShells() {
  await inPage(async () => {
    for (const { terminalId } of await window.minimap.shell.kept()) {
      await window.minimap.terminal.write({ terminalId, data: '\x03' })
      await window.minimap.terminal.write({ terminalId, data: 'exit\r' })
    }
  })
  await waitUntil(async () => !(await kept()).some(({ ended }) => !ended), { timeout: 5_000 }).catch(() => undefined)
}
