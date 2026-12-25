// Job 03 „Mit einer Session arbeiten“, Use Case 12 (job.md): im nativen Chat über das Plus-Menü um eine interaktive
// Darstellung bitten (agent-driven-interactions/46, Kriterium 3). Die App läuft mit dem Ersatzkonto aus Job 09
// (`MINIMAP_E2E_MAIL=1` mit `MINIMAP_E2E_INTERACTIONS=1`, tests/e2e/build/mail-provider.ts), das die
// Interaktionsseiten am Server `minimap` nennt, aber keinen bindet: Geprüft werden Absicht, Vorschau und die Nachricht, die ankommt.
// Eine offene Frage der Session liegt im Interaktionsspeicher des Profils (`interactions.json`); Sessions und Layouts
// liegen in eigenen Dateien.
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, inPage, page, restartApp, test } from '../../support/harness.mjs'
import { removeDecisions, storedQuestion, writeDecisions } from '../../support/decisions.mjs'
import { openProject, showSessions } from '../../support/session-tree.mjs'

const profile = join(e2eRoot, 'profile')
// Das Ersatzkonto mit Interaktionen und Dateiverweisen (tests/e2e/build/mail-provider.ts).
const env = { MINIMAP_E2E_MAIL: '1', MINIMAP_E2E_INTERACTIONS: '1' }
const journal = join(profile, 'mail-native-sessions.json')
const session = () => byRole('treeitem', /Gestaltung/)
const composer = () => byRole('textbox', 'Nachricht')
// Mit Skills heißt das Plus „Datei hinzufügen oder Skill auswählen“.
const plus = () => byRole('button', /^Datei hinzufügen/)
// ohne Namen: Das Formular der Absicht hat keine Überschrift; es ist das einzige mit „Zur Nachricht“.
const intent = () => page().locator('form.native-intent')
const request = 'Bitte stelle „Navigation vergleichen“ (Interaktion navigation, Fassung 1) interaktiv im Gespräch dar.'

/** Die Aufträge der Session im Journal, mit ihrem Text. */
async function prompts() {
  const { entries } = JSON.parse(await readFile(journal, 'utf8'))
  const entry = entries.find((item) => item.title === 'Gestaltung')
  return entry.conversation.history.map((turn) => turn.prompt)
}

/** Nordlicht im Profil mit dem Ersatzkonto; die Session aus dem Baum offen. */
async function openSession() {
  await openProject()
  await showSessions()
  await session().click()
  await expect(composer()).toBeVisible()
}

test.describe('Mit einer Session arbeiten › Im Chat interaktiv darstellen lassen', () => {
  test.afterEach(async () => {
    await restartApp()
    await removeDecisions()
    for (const file of ['mail-native-sessions.json', 'mail-layouts.json'])
      await rm(join(profile, file), { force: true })
  })

  // 1. Session „Gestaltung“ mit offener Frage „Navigation vergleichen“, Chat öffnen → Eingabefeld.
  // 2. „Mein Entwurf“ tippen, Plus, „Interaktiv darstellen …“ → Absicht mit Frage, Vorschau mit ID und Fassung.
  // 3. Im Journal → kein Auftrag: Das Öffnen sendet nichts.
  // 4. „Zur Nachricht“ → „Mein Entwurf“ steht unverändert im Eingabefeld.
  // 5. Wieder „Interaktiv darstellen …“, „Anfrage senden“ → im Journal genau die Bitte, der Entwurf bleibt.
  test('Die Bitte nennt Frage, ID und Fassung; Öffnen sendet nichts, der Entwurf bleibt', async () => {
    await test.step('Session mit offener Frage, Chat öffnen', async () => {
      await restartApp({ env })
      await openProject()
      const sessionId = await inPage(async () => {
        const api = window.minimap.native
        const { value } = await api.open('codex')
        await api.rename({ sessionId: value.snapshot.sessionId, name: 'Gestaltung' })
        return value.snapshot.sessionId
      })
      // Der Speicher liest die Datei beim ersten Blick auf die Umgebung; darum neu starten.
      await writeDecisions({
        navigation: storedQuestion('navigation', sessionId, { title: 'Navigation vergleichen' })
      })
      await restartApp({ env })
      await openSession()
    })

    await test.step('Entwurf tippen, Plus, „Interaktiv darstellen …“: Absicht und Vorschau', async () => {
      await composer().fill('Mein Entwurf')
      await plus().click()
      await byRole('button', 'Interaktiv darstellen …').click()
      await expect(intent()).toContainText('Interaktiv darstellen · Navigation vergleichen')
      await expect(intent().getByRole('blockquote')).toHaveText(request)
    })

    await test.step('Das Öffnen sendet nichts', async () => {
      expect(await prompts()).toEqual([])
    })

    await test.step('„Zur Nachricht“: der Entwurf steht unverändert', async () => {
      await byRole('button', 'Zur Nachricht', intent()).click()
      await expect(intent()).toHaveCount(0)
      await expect(composer()).toHaveValue('Mein Entwurf')
    })

    await test.step('„Anfrage senden“: genau die Bitte kommt an, der Entwurf bleibt', async () => {
      await plus().click()
      await byRole('button', 'Interaktiv darstellen …').click()
      await byRole('button', 'Anfrage senden', intent()).click()
      await expect.poll(prompts).toEqual([request])
      await expect(composer()).toHaveValue('Mein Entwurf')
    })
  })
})
