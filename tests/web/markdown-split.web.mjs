import { expect, test } from '@playwright/test'

async function dragAndSwap(page, file, handle, reader, source) {
  const box = await handle.boundingBox()
  if (!box) throw new Error('Trenner fehlt')
  await page.mouse.move(box.x + 4, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(box.x - 110, box.y + 10, { steps: 5 })
  await page.mouse.up()
  await expect(handle).not.toHaveAttribute('aria-valuenow', '55')
  await handle.dblclick()
  await expect(handle).toHaveAttribute('aria-valuenow', '50')
  await file.locator('.swap').click()
  const left = await reader.boundingBox()
  const right = await source.boundingBox()
  if (!left || !right) throw new Error('Teilung fehlt')
  expect(left.x).toBeLessThan(right.x)
}

test('Teilung bleibt bei 200 Prozent Zoom und mit Tastatur bedienbar', async ({ page }) => {
  test.slow()
  const resizeErrors = new Set()
  page.on('pageerror', (error) => {
    if (error.message.includes('ResizeObserver')) resizeErrors.add(error.message)
  })
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: 'Pegelbuch.md', exact: true }).click()
  const file = page.locator('.file-preview')
  await file.locator('[data-mode=split]').click()
  const source = file.locator('.cm-content')
  const reader = file.locator('.split-reader')
  const handle = file.locator('.document-divider')
  await expect(source).toBeVisible()
  await expect(reader.locator('article h1')).toHaveText('Pegelbuch')
  await expect(handle).toHaveAttribute('aria-orientation', 'vertical')
  await handle.focus()
  await page.keyboard.press('ArrowRight')
  await expect(handle).toHaveAttribute('aria-valuenow', '55')
  await dragAndSwap(page, file, handle, reader, source)
  await file.locator('.stack').click()
  await expect(handle).toHaveAttribute('aria-orientation', 'horizontal')
  await file.locator('.stack').click()
  await file.locator('.maximize-source').click()
  await expect(reader).toBeHidden()
  await file.locator('.maximize-source').click()
  await expect(reader).toBeVisible()
  await page.addStyleTag({ content: 'html { zoom: 2; } .file-preview {width: 350px;max-width:100%}' })
  await expect(handle).toHaveAttribute('aria-orientation', 'horizontal')
  await handle.press('ArrowDown')
  await expect(handle).toHaveAttribute('aria-valuenow', '55')
  for (const part of [source, reader]) {
    await part.scrollIntoViewIfNeeded()
    await expect(part).toBeInViewport()
  }
  for (const toolbar of ['.split-tools', '.source-tools']) {
    const { overflow, height } = await file.locator(toolbar).evaluate((row) => ({
      overflow: row.scrollWidth - row.clientWidth,
      height: row.scrollHeight
    }))
    expect(height, toolbar).toBeLessThanOrEqual(40)
    expect(overflow, toolbar).toBeLessThanOrEqual(1)
  }
  await source.click()
  await source.press('ControlOrMeta+a')
  await page.keyboard.insertText('Absatz')
  await source.press('ControlOrMeta+a')
  // Formatierung und Moduswechsel nutzen die Belegung des simulierten Linux-Hosts.
  await source.press('Control+e')
  await expect(reader.locator('article code')).toHaveText('Absatz')
  await source.press('Control+Shift+p')
  await expect(file.locator('[data-mode=read]')).toHaveAttribute('aria-pressed', 'true')
  expect([...resizeErrors]).toEqual([])
})
