import { test, expect } from '@playwright/test'
for (const provider of ['claude', 'codex']) {
  test('Neue Arbeitskopie freigeben und im Chat öffnen · ' + provider, async ({ page }) => {
    await page.goto('/?view=mixed&tree=1')
    await page.locator('#ribbon-settings').click()
    // Die Seite zeigt einen Abschnitt (app-rahmen/84): Anbieter über die Gliederung.
    await page.locator('#sidebar-panel-settings button[data-group="providers"]').click()
    const settings = page.locator('.settings-page[data-section="providers"]')
    await settings.locator('[data-setting="default-provider"] select').selectOption({ label: 'Codex · Chat' })
    await page.locator('.history-back').click()
    await page.locator('button.new-session').first().click()
    const modal = page.locator('.new-session-dialog')
    await modal.locator('input[type=text]').first().fill('Arbeitskopie')
    if (provider === 'claude') {
      await modal.locator('.session-provider').selectOption('claude')
      await modal.getByRole('button', { name: 'Erneut prüfen' }).click()
    }
    await modal.locator('.new-chat-worktree').click()
    await expect(modal.locator('.start')).toBeDisabled()
    await modal.locator('.worktree-base').selectOption('develop')
    await expect(modal.locator('.new-tree')).toContainText('minimap/session-1234')
    await modal.locator('.provision').click()
    await expect(modal.locator('.new-tree pre')).toHaveText('npm ci')
    await modal.locator('.provision').click()
    await expect(modal.locator('.agent-options select').nth(1)).toHaveValue('linked')
    await modal.locator('.start').click()
    const chat = page.locator('.native-chat')
    await expect(chat).toContainText('Arbeitskopie')
    await chat.locator('.context-meter').click()
    await expect(page.locator('.context-popup')).toContainText('/beispiel/nordlicht.worktrees/session-1234')
  })
}
