import { expect, test } from '@playwright/test'

async function editDocument(page) {
  await page.setViewportSize({ width: 1550, height: 940 })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: 'Pegelbuch.md', exact: true }).click()
  const file = page.locator('.file-preview')
  await file.locator('[data-mode=source]').click()
  const editor = file.locator('.cm-content')
  await editor.click()
  await editor.press('ControlOrMeta+a')
  return file
}

test('Tastaturweg vom Zitat zur Rückmeldung und zurück in schmalen und breiten Feldern', async ({ page }) => {
  test.slow()
  const file = await editDocument(page)
  await page.keyboard.insertText(
    '# Plan\n\nVor **Fluss** und Ort.\n\nZweiter *Absatz* danach.\n\n' + 'Langer Absatz. '.repeat(700)
  )
  await file.locator('[data-mode=read]').click()
  const article = file.locator('article')
  await expect(article.locator('strong')).toHaveText('Fluss')
  const bar = file.locator('.preview-bar')
  const body = file.locator('.body').first()
  const form = page.locator('dialog.review-form')
  const open = async () => {
    await article.evaluate((node) => {
      const range = node.ownerDocument.createRange()
      range.setStart(node.querySelector('strong').firstChild, 0)
      range.setEnd(node.querySelector('em').firstChild, 6)
      const selection = node.ownerDocument.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    })
    const trigger = page.locator('.add-review')
    await expect(trigger).toBeVisible()
    await page.keyboard.press('Alt+F10')
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(form.locator('textarea')).toBeFocused()
    await expect(form.locator('select')).toHaveValue('comment')
  }
  for (const width of [350, 1050]) {
    const style = await page.addStyleTag({ content: '.file-preview{width:' + width + 'px}' })
    await expect(file).toHaveCSS('width', width + 'px')
    await body.evaluate((node) => {
      node.scrollTop = 42
    })
    const baseline = await bar.boundingBox()
    const position = await body.evaluate((node) => node.scrollTop)
    await open()
    await page.keyboard.press('Escape')
    await expect(form).not.toBeVisible()
    await open()
    await form.locator('select').selectOption('question')
    await form.locator('textarea').fill('Welcher Fluss?')
    await form.locator('textarea').press('ControlOrMeta+Enter')
    if (width === 350) {
      const ask = page.locator('.ask-dialog')
      await expect(ask).toContainText('Git')
      await page.keyboard.press('Escape')
      await expect(ask).toBeHidden()
      await expect(file.locator('.review-pin')).toHaveCount(0)
      await form.locator('textarea').press('ControlOrMeta+Enter')
      await ask.getByRole('button', { name: 'Speichern' }).click()
    }
    await expect(form).toBeHidden()
    const card = file.locator('.selected-review')
    await expect(card).toContainText('Welcher Fluss?')
    await expect(card).toContainText('Offen')
    const pin = article.locator('.review-pin')
    await expect(pin).toHaveAttribute('data-count', width === 350 ? '1' : '2')
    expect(await bar.boundingBox()).toEqual(baseline)
    expect(await body.evaluate((node) => node.scrollTop)).toBe(position)
    await card.locator('.update-review').press('Enter')
    await expect(card.locator('.review-card > span')).toHaveText('Zur Prüfung')
    await card.locator('.jump-review').press('Enter')
    await expect(pin).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(card).toBeVisible()
    await card.press('Escape')
    await expect(card).toBeHidden()
    await style.evaluate((node) => node.remove())
  }
})

test('Die Rückmeldung bleibt beim Sortieren an derselben Zelle mit identischem Text', async ({ page }) => {
  test.slow()
  const file = await editDocument(page)
  await page.keyboard.insertText('Ort | Wert\n---|---\nZ | A &amp; B\nA | A &#38; B')
  await file.locator('[data-mode=read]').click()
  const table = file.locator('article table')
  const sort = table.locator('th').first()
  await sort.click()
  const first = table.locator('tbody tr').first()
  await expect(first.locator('td').first()).toHaveText('A')
  await first
    .locator('td')
    .last()
    .evaluate((cell) => {
      const selection = cell.ownerDocument.getSelection()
      selection.setBaseAndExtent(cell.firstChild, 2, cell.firstChild, 3)
    })
  await page.locator('.add-review').click()
  const input = page.locator('dialog.review-form textarea')
  await input.fill('Sonderzeichen')
  await input.press('ControlOrMeta+Enter')
  await page.locator('.ask-dialog').getByRole('button', { name: 'Speichern' }).click()
  await expect(first.locator('.review-pin')).toHaveCount(1)
  await sort.click()
  const last = table.locator('tbody tr').last()
  await expect(last.locator('td').first()).toHaveText('A')
  await expect(last.locator('.review-pin')).toHaveCount(1)
  await expect
    .poll(() =>
      last.evaluate((row) => {
        const registry = row.ownerDocument.defaultView.CSS.highlights
        const ranges = [...(registry.get('review-active') ?? []), ...(registry.get('review-quote') ?? [])]
        return ranges.filter((range) => row.contains(range.startContainer)).map((range) => range.toString())
      })
    )
    .toEqual(['&'])
})
