import { test, expect } from '@playwright/test'
for (const width of [1080, 360]) {
  test('Dateifassung nach Testreparatur prüfen · ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 })
    await page.goto('/?view=native&review=1')
    const history = page.locator('.history')
    const details = history.locator('details')
    await expect(details).toHaveCount(3)
    for (const { index, code } of [
      { index: 0, code: 1 },
      { index: 2, code: 0 }
    ]) {
      const run = details.nth(index)
      await run.locator('summary').click()
      await expect(run).toContainText('Exit-Code ' + code)
      await expect(run).toContainText('/nordlicht')
      await expect(run.locator('pre')).toContainText(code ? 'FAIL' : 'PASS')
    }
    await details.nth(1).locator('summary').click()
    const open = details.nth(1).getByRole('button', { name: 'Zeile 3 prüfen' })
    await open.focus()
    await page.keyboard.press('Enter')
    const panel = page.locator('aside.review')
    await expect(panel).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Zurück' })).toBeFocused()
    await panel.getByRole('button', { name: 'Lokaler Vergleich' }).click()
    await expect(panel.locator('pre.code')).toContainText('-  return !active')
    await panel.getByRole('button', { name: 'Als geprüft markieren' }).click()
    await expect(panel.getByRole('button', { name: 'Geprüft' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(open).toBeFocused()
    await open.click()
    await panel.getByRole('spinbutton').fill('3')
    await panel.getByRole('button', { name: 'Zeile übernehmen' }).click()
    await expect(page.getByRole('textbox', { name: 'Nachricht' })).toBeFocused()
    await expect(panel).toHaveCount(0)
  })
}
