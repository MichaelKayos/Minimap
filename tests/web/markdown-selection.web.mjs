import { test, expect } from '@playwright/test'

test('Auswahlleiste öffnet ohne Verschiebung und springt per Tastatur zur Quellspanne', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 1420, height: 940 })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: 'Pegelbuch.md', exact: true }).click()
  const file = page.locator('.file-preview')
  const reader = file.locator('article')
  await file.locator('[data-mode=source]').click()
  const editor = file.locator('.cm-content')
  await editor.click()
  await editor.press('ControlOrMeta+a')
  await page.keyboard.insertText('Vor **Fluss** und [Ort](ort.md).\n\nZweiter *Absatz* danach.')
  await file.locator('[data-mode=read]').click()
  const word = reader.locator('strong')
  await expect(word).toHaveText('Fluss')
  const start = await word.boundingBox()
  const select = () =>
    reader.evaluate((article) => {
      const selection = article.ownerDocument.getSelection()
      selection.removeAllRanges()
      selection.setBaseAndExtent(
        article.querySelector('strong').firstChild,
        0,
        article.querySelector('em').firstChild,
        6
      )
    })
  await select()
  const tools = page.locator('.selection-actions')
  await expect(tools).toBeVisible()
  expect(await word.boundingBox()).toEqual(start)
  await page.keyboard.press('Alt+F10')
  await expect(tools.getByRole('button').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(tools).toBeHidden()
  expect(await word.boundingBox()).toEqual(start)
  await select()
  await expect(tools).toBeVisible()
  await page.keyboard.press('Alt+F10')
  await page.keyboard.press('ArrowLeft')
  await expect(tools.getByRole('button', { name: 'Quelle' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(editor).toBeFocused()
  await page.keyboard.insertText('Ersatz')
  await expect(editor).toHaveText('Vor Ersatz danach.')
})
