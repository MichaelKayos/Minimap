import { test, expect } from '@playwright/test'

test('Gemini übernimmt das gemeinsame Ziel und das aktuelle Modellangebot', async ({ page }) => {
  await page.goto('/?view=mixed')
  await page.locator('#ribbon-settings').click()
  const preferences = page.locator('#settings-providers')
  await preferences
    .getByRole('combobox', { name: 'Für alle Ordner', exact: true })
    .selectOption({ label: 'Gemini · Terminal' })
  await preferences.locator('button.save').click()
  await expect(preferences.locator('.saved')).toBeVisible()
  await page.locator('.history-back').click()
  await page.locator('button.new-session').first().click()
  const dialog = page.locator('.new-session-dialog')
  const provider = dialog.locator('select.session-provider')
  await expect(provider).toHaveValue('gemini')
  await expect(dialog.locator('select.session-kind')).toHaveValue('terminal:gemini')
  const model = dialog.locator('#new-session-options select').first()
  await model.selectOption('gemini-demo')
  await expect(dialog.locator('.start')).toBeEnabled()
  await provider.selectOption('claude')
  await expect(model).toHaveValue('')
  await expect(model.locator('option[value="gemini-demo"]')).toHaveCount(0)
})
