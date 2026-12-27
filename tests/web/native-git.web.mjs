import { test, expect } from '@playwright/test'

// Beide Breiten nacheinander. Bei einem Stillstand zeigt die Spur den Zustand
// des Dialogs und die letzte erfüllte Bedingung, auch auf dem Windows-Runner.
test.describe.configure({ mode: 'default' })
test.use({ trace: 'retain-on-failure' })

for (const width of [1100, 380]) {
  test('Git-Entwurf, Push und ausgewählte Rückmeldung mit Testtransport · ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    await page.goto('/?view=native&lang=en&review=1')
    const draft = page.getByRole('textbox', { name: 'Message' })
    await draft.fill('Review')
    await page.getByRole('button', { name: 'Review changes' }).click()
    const changes = page.locator('.changes-dialog')
    await changes.getByRole('button', { name: 'Working tree' }).click()
    const stage = changes.getByRole('button', { name: 'Stage · Entire file' })
    await expect(stage).toBeVisible()
    await expect(stage).toBeEnabled()
    await stage.click()
    await changes.getByRole('button', { name: 'Stage', exact: true }).click()
    await changes.getByRole('button', { name: 'Git & GitHub' }).click()
    const dialog = page.locator('.git-dialog')
    await expect(dialog).toContainText('fix/login')
    await expect(dialog.getByRole('textbox')).toHaveValue('Update src/login.ts')
    await dialog.getByRole('textbox').fill('Review fix')
    const approve = async (name) => {
      await dialog.getByRole('button', { name: 'Review', exact: true }).click()
      await dialog.getByRole('button', { name, exact: true }).click()
    }
    await approve('Commit staged files')
    await expect(dialog).toContainText('Commit created')
    await dialog.getByRole('button', { name: 'Push', exact: true }).click()
    await approve('Push branch')
    await expect(dialog).toContainText('Branch pushed')
    await dialog.getByRole('button', { name: 'Pull request', exact: true }).click()
    await approve('Create pull request')
    await expect(dialog).toContainText('Pull request created #12')
    await dialog.getByRole('button', { name: 'Checks & reviews' }).click()
    await dialog.getByRole('button', { name: 'Load from GitHub' }).click()
    await dialog.getByRole('checkbox').first().check()
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await dialog.getByRole('button', { name: /Add selection/ }).click()
    await expect(draft).toHaveValue(/^Review[\s\S]+login\.test\.ts$/)
    await expect(draft).toBeFocused()
  })
}
