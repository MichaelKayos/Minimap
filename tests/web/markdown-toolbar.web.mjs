import { expect, test } from '@playwright/test'

const cases = /** @type {const} */ ([
  [
    'de',
    'Übersicht-der-Messwerte-und-Betriebsbedingungen-an-der-Flussstation-im-Dezember.md',
    'gespeichert',
    'ungespeichert'
  ],
  [
    'en',
    'Detailed-overview-of-the-measurements-and-operating-conditions-at-the-river-station-in-December.md',
    'saved',
    'unsaved'
  ]
])

for (const [language, name, saved, dirty] of cases) {
  test(`Dokumentleiste mit langem Namen (${language})`, async ({ page }) => {
    test.slow()
    await page.setViewportSize({ width: 1920, height: 900 })
    await page.goto('/?language=' + language)
    await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
    await page.getByRole('treeitem', { name }).click()
    const preview = page.locator('.file-preview')
    const bar = preview.locator('.preview-bar')
    const status = bar.getByRole('status')
    await expect(bar.locator('h1 bdi')).toHaveText(name)
    await expect(status).toHaveText(saved)
    await bar.locator('.modes button').last().click()
    const source = preview.locator('.cm-content[contenteditable="true"]')
    await source.click()
    await source.press('ControlOrMeta+a')
    await page.keyboard.insertText('# Test')
    await expect(source).toHaveText('# Test')
    await bar.locator('.modes button').first().click()
    const heading = preview.locator('article h1').first()
    await expect(heading).toHaveText('Test')
    for (const width of [320, 600, 900, 1200]) {
      const style = await page.addStyleTag({ content: '.file-preview { width: ' + width + 'px; }' })
      await expect(preview).toHaveCSS('width', width + 'px')
      await expect(status).toBeVisible()
      await expect(status).toHaveText(dirty)
      await expect(bar.locator('.path')).toBeVisible()
      await expect(bar.locator('.path')).toHaveAttribute('title', 'docs/' + name)
      expect(await bar.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
      const before = await heading.boundingBox()
      for (const button of await bar.locator('button:visible').all()) {
        await button.hover()
        expect(await heading.boundingBox()).toEqual(before)
      }
      const menu = bar.locator('.pane-more')
      if (width < 600) {
        await expect(bar.locator('.split-session')).toBeHidden()
        await menu.focus()
        await page.keyboard.press('Enter')
        const item = page.locator('[data-command="pane-beside"]')
        await expect(item).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(menu).toBeFocused()
        await expect(menu).toHaveCSS('outline-style', 'solid')
        expect(await heading.boundingBox()).toEqual(before)
      } else {
        await expect(menu).toBeHidden()
        await expect(bar.locator('.split-session')).toBeVisible()
      }
      await style.evaluate((element) => element.remove())
    }
  })
}

test('Schmale Markdown-Felder behalten Ziehgriff, Dateinamen und Vergrößern', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: 'Pegelbuch.md', exact: true }).click()
  const file = page.locator('.file-preview')
  const bar = file.locator('.preview-bar')
  await expect(bar.locator('h1')).toHaveText('Pegelbuch.md')
  const narrow = await page.addStyleTag({ content: '.file-preview{width:500px}' })
  await bar.locator('.pane-more').click()
  await page.locator('[data-command="pane-split-right"]').click()
  await narrow.evaluate((element) => element.remove())
  await expect(bar).toHaveAttribute('draggable', 'true')
  for (const width of [240, 320, 350, 500]) {
    const style = await page.addStyleTag({ content: '.file-preview{width:' + width + 'px}' })
    await expect(file).toHaveCSS('width', width + 'px')
    for (const selector of [
      'h1 bdi',
      '.maximize-pane',
      '.close-pane',
      '[role=status]',
      '[data-mode=read]',
      '[data-mode=split]',
      '[data-mode=source]'
    ]) {
      await expect(bar.locator(selector)).toBeVisible()
    }
    expect(await bar.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    await bar.locator('h1').click()
    await expect(page.locator('section.field.active .file-preview')).toBeVisible()
    await style.evaluate((element) => element.remove())
  }
})
