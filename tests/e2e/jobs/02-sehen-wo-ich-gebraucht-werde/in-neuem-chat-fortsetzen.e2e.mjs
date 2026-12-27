// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 13 (job.md): aus einer Session, die Minimap nur liest, einen eigenen
// Chat beginnen (remote-control/07). Der Chat ist ein Ersatz und nennt in der Antwort den Ordner seines Kontos
// (`MINIMAP_E2E_KONTEN=1`, tests/e2e/build/account-chat.ts); was er bekam, steht in seinem Journal. Vorauswahl, neuer
// Worktree und Gründe prüft tests/unit/renderer/src/components/sessions/SessionHandoverDialog.test.ts.
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, e2eRoot, expect, innerText, page, restartApp, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { agentsFile } from '../../support/start-state.mjs'
import { sessionId, transcriptOf, useStartState } from './ausgangslage.mjs'

const profile = join(e2eRoot, 'profile')
const journal = join(profile, 'konten-native-sessions.json')
const reply = 'Die Gruppierung steht. Sollen angeheftete Projekte zuerst erscheinen?'
const template = transcriptOf(sessionId(1))

const dialog = () => byRole('dialog', 'In neuem Chat fortsetzen')
const start = () => byRole('button', 'Session starten', dialog())
const messageOf = (author) => page().getByRole('article', { name: author, exact: true })

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Eine Session in einem neuen Chat fortsetzen', () => {
    useStartState()
    test.afterEach(async () => {
      await restartApp({
        whileClosed: async () => {
          for (const name of ['session-accounts.json', 'konten-layouts.json'])
            await rm(join(profile, name), { force: true })
          await rm(journal, { force: true })
        }
      })
    })

    // 1. Umgebung öffnen, wartende Session öffnen → Leseansicht mit „In neuem Chat fortsetzen“.
    // 2. „In neuem Chat fortsetzen“ → der Dialog, „Neuer Worktree“ vorgewählt, „Session starten“ gesperrt.
    // 3. Auftrag schreiben, „Hauptordner“ wählen → „Session starten“ ist frei.
    // 4. „Session starten“ → der Chat neben der Leseansicht mit Auftrag, Zitat und Antwort.
    // 5. → Transkript und Eintrag der Vorlage sind Byte für Byte wie vorher; der Auftrag ging an eine andere ID.
    test('Der neue Chat steht mit Auftrag und Zitat neben der Leseansicht, die Vorlage bleibt unberührt', async () => {
      const before = await readFile(template, 'utf8')
      const agents = await readFile(agentsFile, 'utf8')

      await test.step('Wartende Session öffnen: die Leseansicht bietet den neuen Chat an', async () => {
        await restartAndOpenProject({ env: { MINIMAP_E2E_KONTEN: '1' } })
        await byRole('button', `Session öffnen: ${sessionTitles.review}`).click()
        await expect(page().getByLabel('Verlauf', { exact: true })).toContainText(reply, innerText)
        await expect(byRole('button', 'In neuem Chat fortsetzen')).toBeEnabled()
      })

      await test.step('„In neuem Chat fortsetzen“: „Neuer Worktree“ ist vorgewählt, ohne Auftrag startet nichts', async () => {
        await byRole('button', 'In neuem Chat fortsetzen').click()
        await expect(dialog().getByRole('combobox', { name: 'Arbeitsordner' })).toHaveValue('new')
        await expect(dialog().getByRole('checkbox', { name: 'Letzte Antwort' })).toBeChecked()
        await expect(start()).toBeDisabled()
      })

      await test.step('Auftrag und „Hauptordner“: „Session starten“ ist frei', async () => {
        await dialog().getByRole('textbox', { name: 'Auftrag' }).fill('Setz die Gruppierung um.')
        await dialog().getByRole('combobox', { name: 'Arbeitsordner' }).selectOption('none')
        await expect(start()).toBeEnabled()
      })

      await test.step('„Session starten“: der Chat öffnet sich neben der Leseansicht und antwortet', async () => {
        await start().click()
        await expect(dialog()).not.toBeAttached()
        await expect(messageOf('Du')).toContainText('Setz die Gruppierung um.')
        await expect(messageOf('Du')).toContainText(reply)
        await expect(messageOf('Claude Code')).toContainText('Antwort aus claude')
        await expect(byRole('button', 'In neuem Chat fortsetzen')).toBeVisible()
      })

      await test.step('Die Vorlage ist unberührt, der Auftrag ging an eine neue Session', async () => {
        expect(await readFile(template, 'utf8')).toBe(before)
        expect(await readFile(agentsFile, 'utf8')).toBe(agents)
        const { entries } = JSON.parse(await readFile(journal, 'utf8'))
        expect(entries).toHaveLength(1)
        expect(entries[0].conversation.snapshot.sessionId).not.toBe(sessionId(1))
      })
    })
  })
})
