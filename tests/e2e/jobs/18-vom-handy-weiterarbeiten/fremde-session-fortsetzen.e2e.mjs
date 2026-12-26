// Job 18 „Vom Handy aus weiterarbeiten“, Use Case 2 (job.md): eine Session, die das Handy nur liest, in einem neuen Chat
// fortsetzen (remote-control/11). Der Chat ist ein Ersatz (`MINIMAP_E2E_KONTEN=1`); die Vorlage steht im Transkript von
// Nordlicht. Das Beispielprojekt hat kein Git, darum steht der Hauptordner fest und kein neuer Worktree zur Wahl. Auswahl der Teile, Gründe und Maskierung prüfen tests/unit/main/remote-control/.
import { readFile } from 'node:fs/promises'
import { sessionTitles } from '../../fixtures/fixtures.mjs'
import { byRole, expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { agentsFile } from '../../support/start-state.mjs'
import { allowStarts, environment, pairPhone, shareComputer, togglePanel, useStartState } from './ausgangslage.mjs'

const order = 'Setz die Gruppierung um.'
const reply = 'Die Gruppierung steht. Sollen angeheftete Projekte zuerst erscheinen?'

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Vom Handy aus weiterarbeiten › Eine fremde Session fortsetzen', () => {
    useStartState()

    // 1. Umgebung öffnen, freigeben, Handy koppeln, „Sessions starten erlauben“ → die laufenden Sessions auf dem Handy.
    // 2. Wartende Session auf dem Handy öffnen → ihr Verlauf, „Nur lesen“ und „In neuem Chat fortsetzen“.
    // 3. „In neuem Chat fortsetzen“, Auftrag, „Senden“ → die Antwort im neuen Chat auf dem Handy.
    // 4. Den Chat am Rechner öffnen → Auftrag mit dem Zitat der Vorlage; an die Vorlage ging nichts.
    test('Der neue Chat bekommt am Rechner Auftrag und Zitat, die Vorlage bleibt unberührt', async () => {
      const agents = await readFile(agentsFile, 'utf8')

      const { page: phone, errors } = await test.step('Handy koppeln, Starten erlauben: die Sessions', async () => {
        await restartAndOpenProject(environment)
        const paired = await pairPhone(await shareComputer())
        await allowStarts()
        await expect(byRole('button', new RegExp(sessionTitles.review), paired.page)).toBeVisible()
        return paired
      })

      await test.step('Wartende Session öffnen: Verlauf, „Nur lesen“ und der Weg in einen neuen Chat', async () => {
        await byRole('button', new RegExp(sessionTitles.review), phone).click()
        await expect(phone.getByText(reply)).toBeVisible()
        await expect(phone.getByText('Nur lesen')).toBeVisible()
        await expect(byRole('button', 'In neuem Chat fortsetzen', phone)).toBeEnabled()
      })

      await test.step('Auftrag, „Senden“: der neue Chat antwortet', async () => {
        await byRole('button', 'In neuem Chat fortsetzen', phone).click()
        await byRole('textbox', 'Auftrag', phone).fill(order)
        await byRole('button', 'Senden', phone).click()
        await expect(phone.getByText('Antwort aus claude').first()).toBeVisible()
        await expect(phone.getByText(order).last()).toBeVisible()
        expect(errors(), 'Fehler auf der Konsole der Handyseite').toEqual([])
      })

      await test.step('Am Rechner steht der Auftrag mit dem Zitat; die Vorlage ist unberührt', async () => {
        await togglePanel()
        // Der Name ist nur der Auftrag, ohne die Übergabe dahinter.
        await byRole('button', `Session öffnen: ${order}`).click()
        await expect(byRole('article', 'Du')).toContainText(order)
        await expect(byRole('article', 'Du')).toContainText(reply)
        expect(await readFile(agentsFile, 'utf8')).toBe(agents)
      })
    })
  })
})
