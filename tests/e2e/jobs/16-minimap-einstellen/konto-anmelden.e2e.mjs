// Job 16 „Minimap einstellen“, Use Case 16 (job.md). Echt sind IPC, Hauptprozess und PTY; `claude auth` ist die
// Ersatz-CLI (tests/fakes/claude-login.ts), ihr Zustand eine Datei im Ordner des Kontos.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, inPage, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { accountFolder, group, outlineEntry, settingsButton, useAccountState } from './ausgangslage.mjs'

// ohne Namen: xterm.js zeichnet die Ausgabe in Zeilen ohne Rolle.
const terminalText = () => inPage(() => document.querySelector('.login-terminal .xterm-rows')?.textContent ?? '')

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Ein Konto an- und abmelden', () => {
    useAccountState()

    // 1. Ein Konto mit einem abgemeldeten Ordner eintragen → die Zeile zeigt „abgemeldet“ und „Anmelden …“.
    // 2. „Anmelden …“, „Abo“ → die CLI fragt im Terminal nach dem Code, die Zeile zeigt „Anmeldung im Terminal“.
    // 3. Code tippen, Enter → das Terminal ist weg, die Zeile zeigt „angemeldet“.
    // 4. „Abmelden …“ → die Zeile zeigt wieder „abgemeldet“.
    test('Ein abgemeldetes Konto meldet sich im Terminal an und wieder ab', async () => {
      const accounts = () => group('Anbieter / Konten')
      const row = () => accounts().getByRole('listitem').nth(1)
      const state = (word) => row().getByText(word, { exact: true })
      const button = (name) => byRole('button', name, accounts())
      const field = (name) => byRole('textbox', name, accounts())

      await test.step('Ein Konto mit einem abgemeldeten Ordner eintragen', async () => {
        await mkdir(accountFolder, { recursive: true })
        await writeFile(join(accountFolder, 'e2e-abgemeldet'), '')
        await openProject()
        await settingsButton().click()
        await outlineEntry('Anbieter').click()
        await outlineEntry('Konten').click()
        await button('Konto hinzufügen …').click()
        await field('Name').fill('E2E Arbeit')
        await field('Ordner').fill(accountFolder)
        await button('Hinzufügen').click()
        await expect(state('abgemeldet')).toBeVisible()
      })

      await test.step('„Anmelden …“, „Abo“ öffnet die CLI im Terminal', async () => {
        await button('„E2E Arbeit“ anmelden …').click()
        await button('Abo').click()
        await expect(state('Anmeldung im Terminal')).toBeVisible()
        await expect.poll(terminalText).toContain('mit dem Abo. Code:')
      })

      await test.step('Der Code meldet das Konto an, das Terminal schließt sich', async () => {
        await page().keyboard.type('e2e-code')
        await page().keyboard.press('Enter')
        await expect(state('angemeldet')).toBeVisible()
        await expect.poll(terminalText).toBe('')
        await expect(button('Abbrechen')).not.toBeAttached()
      })

      await test.step('„Abmelden …“ meldet es wieder ab', async () => {
        await button('„E2E Arbeit“ abmelden …').click()
        await expect(state('abgemeldet')).toBeVisible()
      })
    })
  })
})
