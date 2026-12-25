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
    // Erst wenn der Verlauf am Ende steht, ist sein Lesepunkt wiederhergestellt; vorher holte ihn das vom Anfang zurück.
    const toEnd = () => history.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)
    await expect.poll(toEnd).toBeLessThan(2)
    await history.focus()
    await page.keyboard.press('Home')
    await expect(button(latest)).toBeVisible()
    // Pos1 rollt je nach System weich. Vermutlich rollte es nach dem Sprung ans Ende noch weiter (testarchitektur/93).
    await expect.poll(() => history.evaluate((el) => el.scrollTop)).toBe(0)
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
test('Eingabeleiste hält Berechtigungen, Modell, Kontext und Senden in einer Zeile', async ({ page }, info) => {
  await page.goto('/?view=native&lang=en')
  const form = page.locator('.native-chat footer form')
  const actions = form.locator('.actions')
  await expect(actions.locator('.context-meter')).toBeVisible()
  await expect(actions.locator('.skills,.effort,.folder,.interrupt')).toHaveCount(0)
  for (const width of [590, 380, 310, 1050]) {
    await page.setViewportSize({ width, height: 600 })
    await expect(actions.locator('.selection')).toBeVisible()
    expect(
      await actions
        .locator('.selection span')
        .evaluateAll((nodes) => nodes.every((el) => el.scrollWidth <= el.clientWidth + 1))
    ).toBe(true)
    expect(await actions.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    expect(await actions.evaluate((el) => el.clientHeight)).toBeLessThanOrEqual(32)
    await page.locator('.native-chat footer').screenshot({ path: info.outputPath('composer-' + width + '.png') })
  }
  await actions.locator('.context-meter').click()
  await expect(page.locator('.context-popup')).toContainText('/nordlicht')
  await page.keyboard.press('Escape')
  await actions.locator('.selection').click()
  await page.getByRole('menuitemradio', { name: 'High' }).click()
  await expect(actions.locator('.selection')).toHaveText(/demo\s*High/)
  await form.locator('textarea').fill('Review')
  await form.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(form.locator('textarea')).toHaveValue('')
})
test('Modellmenü und Kontext bleiben über der Eingabe und geben den Fokus zurück', async ({ page }) => {
  await page.setViewportSize({ width: 380, height: 600 })
  await page.goto('/?view=native&lang=en')
  const field = page.getByRole('textbox', { name: 'Message' })
  await field.fill('Keep this draft')
  const model = page.locator('.native-options .selection')
  const menu = page.getByRole('menu')
  const edges = () =>
    page.locator('.option-popover').evaluate((el) => {
      const panel = el.getBoundingClientRect()
      const form = el.closest('form').getBoundingClientRect()
      return { left: panel.left - form.left, right: panel.right - form.right }
    })
  await model.press('ArrowDown')
  expect((await edges()).right).toBeCloseTo(0, 0)
  await expect(page.getByRole('menuitemradio', { name: 'demo' })).toBeFocused()
  await expect(page.locator('dialog')).toHaveCount(0)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(model).toHaveText(/compact\s*Low/)
  await expect(model).toBeFocused()
  await expect(menu).toHaveCount(0)
  await page.locator('.access').click()
  await expect(menu).toBeVisible()
  expect((await edges()).left).toBeCloseTo(0, 0)
  await field.click()
  await expect(menu).toHaveCount(0)
  const context = page.locator('.context-meter')
  // Die Messung gehört zu „demo“ (ca24a69b8): Für „compact“ ist der Kontext unbekannt, mit „demo“ gilt sie wieder.
  await expect(context).toContainText('—')
  await model.press('ArrowDown')
  await expect(page.getByRole('menuitemradio', { name: 'compact' })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(model).toHaveText(/demo/)
  await expect(context).toContainText('38%')
  await context.click()
  const popover = page.locator('.context-popup')
  await expect(popover).toContainText('48,640 of 128,000 tokens')
  await expect(popover.locator('.facts svg')).toHaveCount(4)
  for (const icon of await popover.locator('.context-details svg').all()) {
    await expect(icon).toHaveCSS('width', '12px')
    await expect(icon).toHaveCSS('height', '12px')
  }
  expect(await popover.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  const bounds = await popover.boundingBox()
  const form = await page.locator('footer form').boundingBox()
  if (!bounds || !form) throw Error('Eingabe oder Kontext fehlt')
  expect(bounds.x + bounds.width).toBeCloseTo(form.x + form.width, 0)
  expect(bounds.y + bounds.height).toBeLessThan(form.y)
  await page.keyboard.press('Escape')
  await expect(context).toBeFocused()
  await expect(field).toHaveValue('Keep this draft')
})
test('Kontext und Schreibmarke bei zwei Fensterbreiten', async ({ page }, testInfo) => {
  await page.goto('/?view=native')
  const field = page.getByRole('textbox', { name: 'Nachricht' })
  await expect(page.getByRole('button', { name: /Modell ·/ })).toBeVisible()
  for (const width of [1280, 1030]) {
    await page.setViewportSize({ width, height: 760 })
    await field.click()
    await expect(field).toBeFocused()
    await expect(field).toHaveCSS('outline-style', 'none')
    await page.screenshot({ path: testInfo.outputPath('native-' + width + '.png') })
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(field).toBeFocused()
    await expect(field).toHaveCSS('outline-style', 'none')
    const context = page.getByRole('button', { name: 'Kontext' })
    await context.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.context-popup')).toContainText('Entwurfsbezüge')
    await expect(page.locator('.context-popup')).not.toContainText('Nächster Auftrag')
    await page.keyboard.press('Escape')
    await expect(context).toBeFocused()
    await page.getByRole('button', { name: /Berechtigungen/ }).click()
    await expect(page.getByRole('menuitemradio', { name: 'Mit Freigabe' })).toBeDisabled()
    await page.keyboard.press('Escape')
  }
})
