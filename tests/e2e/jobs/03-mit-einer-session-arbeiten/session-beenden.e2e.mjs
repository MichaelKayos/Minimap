// Job 03 „Mit einer Session arbeiten“, Use Case 7 (job.md). `claude stop` ist nachgebaut
// (tests/fakes/platform.ts): Nach 1,5 s nimmt es die Session aus `agents.json`. Wo die App vor dem Trennen
// eines offenen Terminals nachfragt (Windows), bestätigt der Treiber; die Rückfrage selbst prüfen Unit-Tests.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, test } from '../../support/harness.mjs'
import { withDialogs } from '../../support/shared.mjs'
import { confirmStopWhereAsked } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, openTile, sessionTitle, terminalInput } from './ausgangslage.mjs'

const attachId = 'beenden03'
const more = () => byRole('button', 'Weitere Aktionen')
const stop = () => byRole('menuitem', 'Beenden')
const operations = () => byRole('complementary', 'Session-Vorgänge')

nordlicht(({ openProject }) => {
  test.describe('Mit einer Session arbeiten › Session beenden', () => {
    const { runInBackground, attachStarted } = useStartState()

    test('Die Session ist beendet, Fortschritt und Ergebnis stehen im Fenster', async () => {
      await withDialogs(async ({ message }) => {
        await test.step('Umgebung Nordlicht öffnen, Kachel der Session öffnen', async () => {
          await runInBackground(attachId)
          await openProject()
          // Erst wenn ihr Terminal anhängt, läuft sie hier sicher im Hintergrund.
          await attachStarted(attachId)
          await openTile(sessionTitle).click()
          await expect(terminalInput()).toBeAttached()
        })

        await test.step('„Weitere Aktionen“', async () => {
          await more().click()
          await expect(stop()).toBeEnabled()
        })

        await test.step('„Beenden“', async () => {
          await stop().click()
          await confirmStopWhereAsked(sessionTitle)
          await expect(operations()).toContainText('Claude Code beendet die Session')
        })

        await test.step('Das Ergebnis steht da, ohne Meldung des Systems', async () => {
          await expect(operations()).toContainText('Session beendet')
          expect(await message.calls()).toEqual([])
        })

        await test.step('agents.json: claude stop hat die Session beendet', async () => {
          await expect.poll(() => readFile(join(e2eRoot, 'agents.json'), 'utf8')).not.toContain(attachId)
        })
      })
    })
  })
})
