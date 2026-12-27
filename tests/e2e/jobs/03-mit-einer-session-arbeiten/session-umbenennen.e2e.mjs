// Job 03 „Mit einer Session arbeiten“, Use Case 6 (job.md). Das nachgebaute `claude attach` für
// `eingabe…` (tests/e2e/fixtures/fake-claude-prompt.cjs) nimmt `/rename` wie claude: Es schreibt den
// Titel ins Transkript und den Namen in `agents.json`. Den Aufruf legt die Journey in `<attachId>.json` ab.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Key, byRole, e2eRoot, expect, find, keys, test } from '../../support/harness.mjs'
import { backToGrid, project } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, openTile, received, sessionId, sessionTitle, terminalInput, tileOf } from './ausgangslage.mjs'

const attachId = 'eingabe03'
const call = join(e2eRoot, `${attachId}.json`)
const transcript = join(e2eRoot, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), `${sessionId}.jsonl`)
const nameField = () => byRole('textbox', 'Neuer Name')

/** Der alte Name ist markiert; Tippen ersetzt ihn, Enter benennt um. */
async function enterName(name) {
  await expect(nameField()).toBeFocused()
  await keys(name, Key.Enter)
}

nordlicht(({ openProject }) => {
  test.describe('Mit einer Session arbeiten › Session umbenennen', () => {
    const { runInBackground } = useStartState()
    let history
    test.beforeAll(async () => {
      history = await readFile(transcript, 'utf8')
    })
    test.afterEach(async () => {
      await writeFile(transcript, history)
      await rm(call, { force: true })
    })

    test('/rename kommt in der Session an; Kopfzeile und Kachel tragen den neuen Namen', async () => {
      await test.step('Umgebung Nordlicht öffnen, Kachel der Session öffnen', async () => {
        await writeFile(
          call,
          JSON.stringify([join(e2eRoot, `eingabe-${attachId}`), transcript, join(e2eRoot, 'agents.json'), sessionTitle])
        )
        await runInBackground({ attachId, name: sessionTitle })
        await openProject()
        await openTile(sessionTitle).click()
        await expect(terminalInput()).toBeAttached()
      })

      await test.step('„Weitere Aktionen“: „Umbenennen …“ wird wählbar', async () => {
        await byRole('button', 'Weitere Aktionen').click()
        // Die Session gilt erst nach fünf Sekunden als *frei*; das offene Menü folgt dem Stand.
        await expect(byRole('menuitem', 'Umbenennen …')).not.toHaveAttribute('aria-disabled', 'true', {
          timeout: 15_000
        })
      })

      await test.step('„Umbenennen …“, „Aus der Kopfzeile“ und Enter', async () => {
        await byRole('menuitem', 'Umbenennen …').click()
        await enterName('Aus der Kopfzeile')
        await expect(find('h1=Aus der Kopfzeile')).toBeVisible()
      })

      await test.step('Mitschrift: /rename mit Enter', async () => {
        await expect.poll(() => received(attachId)).toBe('/rename Aus der Kopfzeile\r')
      })

      await test.step('Zurück ins Raster: ✎ der Kachel wird wählbar', async () => {
        await backToGrid()
        await expect(byRole('button', 'Umbenennen', tileOf('Aus der Kopfzeile'))).toHaveAttribute(
          'aria-disabled',
          'false',
          { timeout: 15_000 }
        )
      })

      await test.step('✎, „Aus der Kachel“ und Enter', async () => {
        await byRole('button', 'Umbenennen', tileOf('Aus der Kopfzeile')).click()
        await enterName('Aus der Kachel')
        await expect(openTile('Aus der Kachel')).toBeVisible()
      })

      await test.step('Mitschrift: beide /rename', async () => {
        await expect.poll(() => received(attachId)).toBe('/rename Aus der Kopfzeile\r/rename Aus der Kachel\r')
      })
    })
  })
})
