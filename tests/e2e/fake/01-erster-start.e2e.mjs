import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, find, inPage, innerText, test, waitUntil, e2eRoot } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { isMac, isWindows, assetShot } from './support/shared.mjs'

// Der erste Fall des Laufs: Das Testprofil beginnt ohne `claude` (fixtures.mjs).
// Später ginge es nicht mehr, denn eine gelungene Prüfung gilt bis zum Ende der App.
test.describe('Erster Start ohne claude', () => {
  test('das Fenster misst wie in der CI 1024 × 684 (technik/191)', async () => {
    // Fenster und Inhalt: Der Rahmen hat keine Titelleiste des Systems, beide Maße fallen zusammen.
    // macOS kürzt die Höhe auf den Arbeitsbereich des Bildschirms (in der CI gemessen: 681).
    const height = (measured) => (isMac ? measured >= 670 && measured <= 684 : measured === 684)
    const [width, outer] = (await host.window.size({ containing: '' })) ?? []
    const [innerWidth, inner] = await inPage(() => [window.innerWidth, window.innerHeight])
    expect([width, innerWidth, inner]).toEqual([1024, 1024, outer])
    expect(height(outer), `Höhe ${outer}`).toBe(true)
  })

  test('zeigt gleich die Startseite, unten rechts eine Warnung; die Fehlerbehebung nennt den Befehl und prüft erneut (app-rahmen/32)', async () => {
    const flag = join(e2eRoot, 'claude-fehlt')
    const dialog = find('dialog.claude-troubleshoot')
    try {
      // Die Startseite wartet nicht auf die Prüfung.
      await expect(find('h1=Startseite')).toBeVisible()
      const warning = find('button.claude-warning')
      await expect(warning).toHaveText('Claude Code nicht verfügbar', innerText)
      // Neben der Warnung kein Fehler: Ohne `claude` fehlen nur Status und Sessions-Start.
      await expect(find('.start .notice.error')).not.toBeAttached()
      await expect(find('.start .overview-failed')).not.toBeAttached()
      await warning.click()
      await expect(find('h1=Claude Code ist nicht bereit', dialog)).toBeVisible()
      // Unter Windows gehört der Befehl in PowerShell (U18).
      const shell = isWindows ? 'in PowerShell' : 'im Terminal'
      await expect(dialog).toContainText(`Installieren mit diesem Befehl ${shell}:`, innerText)
      await expect(dialog).toContainText(
        isWindows ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash',
        innerText
      )
      await expect(find('a=Hilfe zur Installation', dialog)).toHaveAttribute(
        'href',
        'https://code.claude.com/docs/en/setup'
      )
      await host.clipboard.write('')
      await find('button=Kopieren', dialog).click()
      await expect(find('button=Kopiert', dialog)).toBeVisible()
      await waitUntil(
        async () =>
          (await host.clipboard.read()) ===
          (isWindows ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash'),
        { timeoutMsg: 'Der Befehl kam nicht in die Zwischenablage.' }
      )
      await assetShot('claude-fehlt')
    } finally {
      await rm(flag, { force: true })
    }
    await find('button=Erneut prüfen', dialog).click()
    await expect(dialog).not.toBeAttached()
    await expect(find('button.claude-warning')).not.toBeAttached()
    await expect(find('h1=Startseite')).toBeVisible()
  })
})
