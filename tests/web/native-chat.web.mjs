import { expect, test } from '@playwright/test'

for (const { lang, width, label, copy, reply, remove, latest } of [
  {
    lang: 'de',
    width: 980,
    label: 'Nachricht',
    copy: 'Kopieren',
    reply: 'Antworten',
    remove: 'Antwortbezug entfernen',
    latest: 'Zur neuesten Nachricht'
  },
  {
    lang: 'en',
    width: 310,
    label: 'Message',
    copy: 'Copy',
    reply: 'Reply',
    remove: 'Remove reply reference',
    latest: 'Jump to latest message'
  }
]) {
  test('Native Session mit Tastatur · ' + lang, async ({ page }) => {
    await page.setViewportSize({ width, height: 520 })
    await page.goto('/?view=native&lang=' + lang)
    const field = page.getByRole('textbox', { name: label })
    await expect(field).toBeVisible()
    const button = (name) => page.getByRole('button', { name, exact: true }).first()
    const history = page.getByRole('region').last()
    await history.focus()
    await page.keyboard.press('Home')
    await expect(button(latest)).toBeVisible()
    await button(latest).focus()
    await page.keyboard.press('Enter')
    await expect(button(latest)).toHaveCount(0)
    await button(copy).focus()
    await page.keyboard.press('Enter')
    await expect(button(lang === 'de' ? 'Kopiert' : 'Copied')).toBeVisible()
    await button(reply).focus()
    await page.keyboard.press('Enter')
    await expect(field).toBeFocused()
    await button(remove).focus()
    await page.keyboard.press('Enter')
    await expect(field).toBeFocused()
    await field.fill('Beispiel')
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.type('Test')
    await expect(field).toHaveValue('Beispiel\nTest')
    await page.keyboard.press('Enter')
    await expect(page.getByText('Nachricht im Testfenster empfangen.')).toBeVisible()
    await expect(field).toHaveValue('')
    expect(await page.locator('.native-chat').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  })
}
