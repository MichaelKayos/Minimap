// Job 10 „Etwas finden“, Use Case 4 (job.md). Den Text der Dateien durchsucht ripgrep als Prozess des
// Hauptprozesses; die Nachrichten der Chats liest die Inbox im Hauptprozess aus `.minimap/chats/`.
import { Key, byRole, expect, inPage, keys, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { waitForInboxFixture } from '../../support/inbox-fixture.mjs'
import {
  useStartState,
  chatId,
  chatTitle,
  searchButton,
  searchDialog,
  searchField,
  searchTab
} from './ausgangslage.mjs'

const lines = ['// Wetter', 'export const himmel = "klar"', '', '  export const zeigt = "Polarlicht am Himmel"', '']
/** Wo die Schreibmarke nach dem Öffnen steht: Zeile 4, vor „Polarlicht“. */
const caretAtHit = lines.slice(0, 3).join('\n').length + 1 + (lines[3] ?? '').indexOf('Polarlicht')
const messageId = '5b0d6c1e-3f2a-4c8d-9e7f-1a2b3c4d5e6f'
const message = `---
schema_version: 1
id: ${messageId}
thread_id: ${chatId}
created_at: 2026-12-11T11:05:00Z
from: human:owner
to: [human:owner]
kind: message
correlation_id: ${messageId}
expects_response: false
---

Der Wetterbericht meldet Sonnenwindböen über dem Fjord.
`
/** Eine Gruppe der Fundstellen, am Namen ihrer Datei oder ihres Chats erkannt (dahinter steht der Ordner). */
const resultGroup = (start) => byRole('group', start, searchDialog())

/** Lupe anklicken, Reiter „Text“ wählen. */
async function openTextSearch() {
  await searchButton().click()
  await expect(searchField()).toBeFocused()
  await searchTab('Text').click()
}

nordlicht(({ openProject }) => {
  test.describe('Etwas finden › Text in Dateien und Chats finden', () => {
    const { make, seedChat } = useStartState()

    test('Die Fundstelle öffnet sich in der Vorschau an ihrer Zeile', async () => {
      test.setTimeout(120_000)
      await test.step('Umgebung Nordlicht öffnen, mit „Polarlicht“ in src, .scratch und node_modules', async () => {
        await make('src/himmel.ts', lines.join('\n'))
        await make('.scratch/notizen/polar.md', '# Notiz\n\nPolarlicht beobachten\n')
        await make('node_modules/paket/polarlicht.js', 'polarlicht\n')
        await openProject()
        await expect(searchButton()).toBeVisible()
      })

      await test.step('Lupe, Reiter „Text“', async () => {
        await openTextSearch()
        await expect(searchTab('Text')).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('„polarlicht“ tippen: zwei Fundstellen in zwei Dateien, node_modules nicht', async () => {
        await keys('polarlicht')
        await expect(searchDialog().getByRole('status')).toHaveText('2 Fundstellen in 2 Dateien')
      })

      await test.step('Die Notiz aus .scratch steht als eigene Gruppe da', async () => {
        await expect(resultGroup(/^polar\.md/)).toBeVisible()
      })

      await test.step('Fundstelle in Zeile 4 von himmel.ts anklicken: die Datei in der Vorschau', async () => {
        await byRole('option', /^Zeile 4\b/, resultGroup(/^himmel\.ts/)).click()
        await expect(byRole('heading', 'himmel.ts')).toBeVisible()
      })

      await test.step('Die Schreibmarke steht in Zeile 4 vor „Polarlicht“', async () => {
        await expect
          .poll(() => byRole('textbox', 'Text der Datei').evaluate((editor) => editor.selectionStart))
          .toBe(caretAtHit)
      })
    })

    test('Die Nachricht öffnet sich im Chat, an ihrer Stelle', async () => {
      test.setTimeout(120_000)
      await test.step('Umgebung Nordlicht öffnen, mit dem Chat „Projektübergabe“ und einer Nachricht mehr', async () => {
        await seedChat({ [`${messageId}.md`]: message })
        await openProject()
        // Ein wiederverwendetes Fenster kann die Inbox noch ohne den Chat zeigen; die Suche liest sie je Eingabe einmal.
        await waitForInboxFixture(chatId, messageId)
        await expect(searchButton()).toBeVisible()
      })

      await test.step('Lupe, Reiter „Text“', async () => {
        await openTextSearch()
        await expect(searchTab('Text')).toHaveAttribute('aria-selected', 'true')
      })

      await test.step('„sonnenwindböen“ tippen: der Chat steht als Gruppe da', async () => {
        await keys('sonnenwindböen')
        await expect(resultGroup(new RegExp(`^${chatTitle}`))).toBeVisible()
      })

      await test.step('Enter: der Chat in der Inbox', async () => {
        await keys(Key.Enter)
        await expect(byRole('region', chatTitle)).toBeVisible()
      })

      await test.step('Die Nachricht hat den Fokus', async () => {
        await expect.poll(() => inPage(() => document.activeElement?.dataset?.inboxMessage)).toBe(messageId)
      })
    })
  })
})
