import { test, expect } from '@playwright/test'
for (const agent of ['claude', 'codex']) {
  test(agent + ' · Werkzeugbestand trennt lokale Einstellungen und bestätigte Auswahl', async ({ page }) => {
    await page.setViewportSize({ width: 380, height: 620 })
    await page.goto('/?view=native&lang=en&inventory=1&agent=' + agent)
    const draft = page.getByRole('textbox', { name: 'Message' })
    await draft.fill('Check')
    await page.locator('.context-meter').click()
    await page.getByRole('button', { name: 'Tools and instructions' }).click()
    const dialog = page.getByRole('dialog', { name: 'Tools and instructions' })
    const file = agent === 'claude' ? 'CLAUDE.md' : 'AGENTS.md'
    await expect(dialog.locator('.instructions')).toContainText(file)
    await dialog.locator('.instructions button').click()
    await dialog.locator('.skills summary').click()
    await dialog.getByRole('button', { name: 'Check skills' }).click()
    await dialog.locator('.skills li button').first().click()
    await dialog.locator('.mcp summary').click()
    await expect(dialog.locator('.mcp')).toContainText('Configured')
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page.locator('.attached')).toContainText(file)
    await expect(draft).toHaveValue('Check /review ')
  })
}
