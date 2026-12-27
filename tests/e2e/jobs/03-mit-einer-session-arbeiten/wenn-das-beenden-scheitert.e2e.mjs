// Job 03 „Mit einer Session arbeiten“, Use Case 9 (job.md, übernommen von testing/53, Fall 06-b).
// `claude stop` ist nachgebaut (tests/fakes/platform.ts): Für eine attachId `stopfehler…` endet es mit
// Code 1 und „Error: could not reach the session“. Meldungen des Systems ersetzt der Treiber.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, test } from '../../support/harness.mjs'
import { withDialogs } from '../../support/shared.mjs'
import { confirmStopWhereAsked } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, tileOf } from './ausgangslage.mjs'

const attachId = 'stopfehler17'
const title = 'Beenden scheitert'
const operations = () => byRole('complementary', 'Session-Vorgänge')

nordlicht(({ openProject }) => {
  test.describe('Mit einer Session arbeiten › Wenn das Beenden scheitert', () => {
    const { runInBackground, attachStarted } = useStartState()

    test('Der Grund von Claude Code steht als Hinweis im Fenster, die Session läuft weiter', async () => {
      await withDialogs(async ({ message }) => {
        await test.step('Umgebung Nordlicht öffnen: die Kachel „Beenden scheitert“ hat ihr Terminal', async () => {
          await runInBackground({ attachId, sessionId: '00000000-0000-4000-8000-000000000017', name: title })
          await openProject()
          // Erst mit angehängtem Terminal fragt die App, wo sie es tut, vor dem Trennen.
          await attachStarted(attachId)
          await expect(tileOf(title)).toBeVisible()
        })

        await test.step('■ auf der Kachel: der Hinweis nennt die Session', async () => {
          await byRole('button', 'Session beenden', tileOf(title)).click()
          await confirmStopWhereAsked(title)
          await expect(operations()).toContainText(`„${title}“ ließ sich nicht beenden.`)
        })

        await test.step('Der Hinweis zeigt die Ausgabe von claude stop', async () => {
          await expect(operations()).toContainText('could not reach the session')
        })

        await test.step('Keine Meldung des Systems', async () => {
          expect(await message.calls()).toEqual([])
        })

        await test.step('„Schließen“: der Hinweis ist weg', async () => {
          await byRole('button', 'Schließen', operations()).click()
          await expect(operations()).not.toBeAttached()
        })

        await test.step('agents.json: die Session läuft weiter', async () => {
          expect(await readFile(join(e2eRoot, 'agents.json'), 'utf8')).toContain(attachId)
        })
      })
    })
  })
})
