// Kontrast aus den im Browser berechneten sRGB-Werten. Alphafarben müssen vor der Messung aufgelöst werden.
import { expect, test } from '@playwright/test'

function luminance(color) {
  const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)
  if (!match) throw new Error('Keine deckende RGB-Farbe: ' + color)
  const [red = 0, green = 0, blue = 0] = match.slice(1).map((channel) => {
    const value = Number(channel) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return red * 0.2126 + green * 0.7152 + blue * 0.0722
}

function contrast(text, background) {
  const a = luminance(text)
  const b = luminance(background)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

async function measure(article) {
  const colors = await article.evaluate((element) => {
    const style = (node, pseudo = '') => element.ownerDocument.defaultView.getComputedStyle(node, pseudo)
    const selection = style(element.querySelector('p'), '::selection')
    const syntax = element.querySelector('pre.shiki')
    if (!syntax) throw new Error('Der farbige Codeblock fehlt.')
    const codeSelection = style(syntax.querySelector('.line span'), '::selection')
    const inline = element.querySelector('p > code')
    const link = style(element.querySelector('a[href]'))
    return {
      background: style(element).backgroundColor,
      text: style(element).color,
      link: link.color,
      focus: link.outlineColor,
      inline: style(inline).color,
      inset: style(inline).backgroundColor,
      code: style(syntax).backgroundColor,
      codeSelection: codeSelection.backgroundColor,
      selectedCode: codeSelection.color,
      tokens: Array.from(element.querySelectorAll('pre.shiki .line span'), (span) => style(span).color),
      selection: selection.backgroundColor,
      selected: selection.color
    }
  })
  expect(colors.tokens.length).toBeGreaterThan(1)
  return {
    text: contrast(colors.text, colors.background),
    link: contrast(colors.link, colors.background),
    focus: contrast(colors.focus, colors.background),
    inline: contrast(colors.inline, colors.inset),
    syntax: Math.min(...colors.tokens.map((color) => contrast(color, colors.code))),
    selection: contrast(colors.selected, colors.selection),
    codeSelection: contrast(colors.selectedCode, colors.codeSelection),
    codeHighlight: contrast(colors.codeSelection, colors.code),
    highlight: contrast(colors.selection, colors.background)
  }
}

test('Lesethemes bei 200 % mit Kontrast, Fokus und unveränderter Lesestelle', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: 'leseprobe.md' }).click()
  await page.addStyleTag({ content: 'html { zoom: 2 }' })
  const field = page.locator('.file-preview .body[data-reader-theme]')
  const article = field.locator('article[data-profile="file"]')
  await expect(article.locator('pre.shiki').first()).toBeVisible()
  await article.evaluate((element) => element.ownerDocument.fonts.ready.then(() => undefined))
  const link = article.locator('a[href]').first()
  await page.keyboard.press('Tab')
  await link.focus()
  await expect(link).toHaveCSS('outline-style', 'solid')
  await field.evaluate((element) => {
    element.scrollTop = 260
  })
  const position = await field.evaluate((element) => element.scrollTop)
  expect(position).toBeGreaterThan(0)
  const button = page.getByRole('button', { name: 'Lesedarstellung' })
  await button.click()
  const dialog = page.getByRole('dialog', { name: 'Lesedarstellung' })
  const menu = dialog.locator('select[name=theme]')
  await expect(menu).toHaveValue('minimap')
  const panel = await dialog.evaluate(
    (element) => element.ownerDocument.defaultView.getComputedStyle(element).backgroundColor
  )
  const backgrounds = new Set()
  for (const theme of ['minimap', 'light', 'paper']) {
    await menu.selectOption(theme)
    await expect(field).toHaveAttribute('data-reader-theme', theme)
    await expect(dialog).toHaveCSS('background-color', panel)
    expect(await field.evaluate((element) => element.scrollTop)).toBe(position)
    backgrounds.add(
      await article.evaluate((element) => element.ownerDocument.defaultView.getComputedStyle(element).backgroundColor)
    )
    await page.keyboard.press('Escape')
    await expect(button).toBeFocused()
    expect(await field.evaluate((element) => element.scrollTop)).toBe(position)
    await link.focus()
    await expect(link).toHaveCSS('outline-style', 'solid')
    const ratios = await measure(article)
    await field.evaluate((element, offset) => {
      element.scrollTop = offset
    }, position)
    await button.click()
    console.log(theme, ratios)
    for (const [part, ratio] of Object.entries(ratios)) {
      expect(ratio, theme + ' ' + part).toBeGreaterThanOrEqual(['focus', 'highlight'].includes(part) ? 3 : 4.5)
    }
  }
  expect(backgrounds.size).toBe(3)
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
  expect(await field.evaluate((element) => element.scrollTop)).toBe(position)
})

test('Klappbare Hinweise bleiben in allen Lesethemes per Tastatur bedienbar', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 1720, height: 1000 })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: 'Pegelbuch.md', exact: true }).click()
  const file = page.locator('.file-preview')
  await file.locator('[data-mode=source]').click()
  const source = file.locator('.cm-content')
  await source.click()
  await source.press('ControlOrMeta+a')
  await page.keyboard.insertText('> [!WARNING]- Station Nord\n> Messwerte prüfen\n\n> [!SUCCESS]\n> Abgeschlossen')
  await file.locator('[data-mode=read]').click()
  await page.addStyleTag({ content: 'html { zoom: 2; }' })
  const summary = file.locator('details.callout summary')
  const body = file.locator('details.callout p')
  await expect(summary).toHaveText('Warnung · Station Nord')
  for (const theme of ['minimap', 'light', 'paper']) {
    await file.locator('.reader-button').click()
    await page.getByRole('dialog').locator('select[name=theme]').selectOption(theme)
    await page.keyboard.press('Escape')
    await expect(body).toBeHidden()
    await summary.focus()
    await summary.press('Enter')
    await expect(body).toBeVisible()
    await expect(summary).toHaveCSS('outline-style', 'solid')
    const colors = await summary.evaluate((element) => {
      const style = globalThis.getComputedStyle
      return {
        text: style(element).color,
        focus: style(element).outlineColor,
        bg: style(element.parentElement).backgroundColor
      }
    })
    expect(contrast(colors.text, colors.bg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(colors.focus, colors.bg)).toBeGreaterThanOrEqual(3)
    await summary.press('Space')
    await expect(body).toBeHidden()
    await expect(file.locator('[role=note]')).toContainText('Erfolg')
  }
})

test('Quelltext zeigt Linkziele und Auswahl mit Kontrast und lokalisiert den Zeilensprung', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('/')
  await page.getByRole('treeitem', { name: 'docs', exact: true }).click()
  await page.getByRole('treeitem', { name: 'Pegelbuch.md', exact: true }).click()
  const file = page.locator('.file-preview')
  await file.locator('[data-mode=source]').click()
  const source = file.locator('.cm-content')
  await source.click()
  await source.press('ControlOrMeta+a')
  await page.keyboard.insertText('[Link](ziel.md) Text')
  const target = source.getByText('ziel.md', { exact: true })
  await expect(target).toBeVisible()
  await source.press('ControlOrMeta+a')
  const selection = file.locator('.cm-selectionBackground').first()
  await expect(selection).toBeVisible()
  const colors = await target.evaluate((node) => ({
    background: node.ownerDocument.defaultView.getComputedStyle(node.closest('.cm-editor')).backgroundColor,
    link: node.ownerDocument.defaultView.getComputedStyle(node).color,
    text: node.ownerDocument.defaultView.getComputedStyle(node.closest('.cm-content')).color
  }))
  const highlight = await selection.evaluate(
    (node) => node.ownerDocument.defaultView.getComputedStyle(node).backgroundColor
  )
  for (const ink of [colors.link, colors.text]) {
    expect.soft(contrast(ink, colors.background)).toBeGreaterThanOrEqual(4.5)
    expect.soft(contrast(ink, highlight)).toBeGreaterThanOrEqual(4.5)
  }
  expect(contrast(highlight, colors.background)).toBeGreaterThanOrEqual(3)
  await source.press('ControlOrMeta+Alt+g')
  await expect(file.locator('.cm-dialog')).toContainText('Gehe zu Zeile')
  await expect(file.locator('.cm-dialog button[type=submit]')).toHaveText('Springen')
  const sizes = await file
    .locator('.cm-dialog :is(label, input, button)')
    .evaluateAll((nodes) =>
      nodes.map((node) => parseFloat(node.ownerDocument.defaultView.getComputedStyle(node).fontSize))
    )
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12)
})
