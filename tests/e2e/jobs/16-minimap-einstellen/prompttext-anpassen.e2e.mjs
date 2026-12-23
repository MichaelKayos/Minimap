// Job 16 „Minimap einstellen“, Use Case 11 (job.md, cli-aufrufe/25). Echt sind die Seite Einstellungen mit dem Reiter
// „Prompt-Texte“, `prompts.json` im Profil über IPC und der Turn der Inbox bis zur Eingabe der Ersatz-CLI
// (`printTurn` in tests/fakes/platform.ts): Sie antwortet nur, wenn `INBOX_REPLY` in ihrem stdin steht. Die
// Nachricht selbst trägt die Marke nicht; steht die Antwort im Chat, kam der geänderte Text im stdin an. Entwurf,
// Gründe und Marken prüfen tests/unit/renderer/src/components/workflow/PromptTextsTab.test.ts und
// tests/unit/renderer/src/workflow/prompt-texts.node.test.ts.
import { byRole, expect, inPage, page, test } from '../../support/harness.mjs'
import { showInbox } from '../../support/inbox-fixture.mjs'
import { approveInboxRole } from '../../support/inbox-role.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { outlineEntry, settingsButton, useInboxTurnState, useStartState, writeAgent } from './ausgangslage.mjs'

/** Der Abschnitt vor der Rolle im Prompt der Inbox, auf beiden Wegen des Turns (`shared/prompts/inbox.ts`). */
const textId = 'inbox.section.role'
const changed = 'Rolle (INBOX_REPLY):'
const reply = 'Antwort der Ersatz-CLI'

const tabPanel = () => page().getByRole('tabpanel')
const field = () => byRole('textbox', textId, tabPanel())
/** Der Zustand des Texts als Wort unter dem Feld. */
const textState = () => tabPanel().getByRole('status').first()
/** Ein offener Chat, eine Region mit dem Namen seiner Überschrift. */
const conversation = (heading) => byRole('region', heading)
const deliveryButton = () => byRole('button', /^an E2E Prompttext/)

/** Workflow › Vorlagen, Reiter „Prompt-Texte“, der Text `inbox.section.role`. */
async function openRoleText() {
  await settingsButton().click()
  await outlineEntry('Workflow').click()
  await outlineEntry('Vorlagen').click()
  await byRole('tab', 'Prompt-Texte').click()
  await page().getByLabel('Prompttexte filtern').fill(textId)
  await byRole('button', new RegExp(`^${textId.replaceAll('.', '\\.')}`), tabPanel()).click()
}

async function send(text) {
  await showInbox()
  await byRole('button', 'Neue Unterhaltung').click()
  const dialog = byRole('dialog', 'Neue Unterhaltung')
  await dialog.getByRole('checkbox', { name: /E2E Prompttext/ }).check()
  await dialog.getByRole('textbox').first().fill(text)
  await byRole('button', 'Senden', dialog).click()
  await expect(byRole('heading', text)).toBeVisible()
}

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Einen Prompttext anpassen', () => {
    useStartState()
    useInboxTurnState()
    // Ein liegengebliebener Text machte aus jedem Turn späterer Journeys eine Antwort: zurück über die App, deren
    // Hauptprozess die Abweichungen im Speicher hält.
    test.afterEach(async () => {
      await inPage((id) => window.minimap.prompts.resetOverride({ id, language: 'de' }), textId).catch((error) =>
        console.warn(`Prompttext nicht zurückgesetzt: ${error?.message ?? error}`)
      )
    })

    // 1. Umgebung Nordlicht öffnen, Inbox, Rolle „E2E Prompttext“ freigeben → kein „Rollen prüfen“ mehr.
    // 2. „Einstellungen“, Workflow › Vorlagen, Reiter „Prompt-Texte“ → im Kopf „Dieser Rechner“.
    // 3. `inbox.section.role` wählen → das Feld zeigt „Rolle:“, Zustand „Vorgabe“.
    // 4. „Rolle (INBOX_REPLY):“ eintippen, „Speichern“ → Zustand „geändert“.
    // 5. Inbox, „Neue Unterhaltung“ an „E2E Prompttext“ mit „Bitte bestätigen“ → die Antwort der Ersatz-CLI steht im Chat.
    // 6. Einstellungen, `inbox.section.role`, „Zurücksetzen“ → das Feld zeigt „Rolle:“, Zustand „Vorgabe“.
    // 7. Inbox, „Neue Unterhaltung“ mit „Noch einmal bestätigen“ → die Zustellung ist erledigt, ohne Antwort.
    test('Der gespeicherte Text geht mit dem nächsten Turn an die CLI; „Zurücksetzen“ bringt die Vorgabe', async () => {
      await test.step('Rolle „E2E Prompttext“ freigeben', async () => {
        await writeAgent('e2e-prompttext', 'E2E Prompttext')
        await openProject()
        await showInbox()
        await approveInboxRole('e2e-prompttext')
        await expect(byRole('button', 'Rollen prüfen')).toHaveCount(0)
      })

      await test.step('Reiter „Prompt-Texte“: Geltung „Dieser Rechner“', async () => {
        await openRoleText()
        // ohne Namen: Die Geltung steht als Text rechts neben dem Titel der Seite.
        await expect(page().locator('.settings-page-head .scope')).toHaveText('Dieser Rechner')
      })

      await test.step('`inbox.section.role` zeigt die Vorgabe', async () => {
        await expect(field()).toHaveValue('Rolle:')
        await expect(textState()).toHaveText('Vorgabe')
      })

      await test.step('Geänderten Text speichern', async () => {
        await field().fill(changed)
        await byRole('button', 'Speichern', tabPanel()).click()
        await expect(textState()).toHaveText('geändert')
      })

      await test.step('Der nächste Turn nimmt den gespeicherten Text', async () => {
        await send('Bitte bestätigen')
        await expect(conversation('Bitte bestätigen')).toContainText(reply)
      })

      await test.step('„Zurücksetzen“ bringt die Vorgabe', async () => {
        await openRoleText()
        await byRole('button', 'Zurücksetzen', tabPanel()).click()
        await expect(field()).toHaveValue('Rolle:')
        await expect(textState()).toHaveText('Vorgabe')
      })

      await test.step('Der Turn danach nimmt wieder die Vorgabe', async () => {
        await send('Noch einmal bestätigen')
        await expect(deliveryButton()).toContainText('erledigt')
        await expect(conversation('Noch einmal bestätigen')).not.toContainText(reply)
      })
    })
  })
})
