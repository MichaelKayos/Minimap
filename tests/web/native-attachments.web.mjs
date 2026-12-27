import { expect, test } from '@playwright/test'
import { zipSync, strToU8 } from 'fflate'

test('zeigt eingefügte Bilder als Vorschau und hält nur den Namen im Verlauf', async ({ page }) => {
  await page.goto('/?view=native&lang=en')
  const field = page.getByRole('textbox', { name: 'Message' })
  await expect(page.locator('.native-options')).toBeVisible()
  await field.evaluate((el) => {
    const canvas = el.ownerDocument.createElement('canvas')
    canvas.width = canvas.height = 10
    const bytes = Uint8Array.from(atob(canvas.toDataURL().split(',')[1]), (ch) => ch.charCodeAt(0))
    const data = new el.ownerDocument.defaultView.DataTransfer()
    data.items.add(new File([bytes], 'wireframe.png', { type: 'image/png' }))
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', { value: data })
    el.dispatchEvent(event)
  })
  await expect(page.getByText('For this message')).toHaveCount(0)
  await page.getByRole('button', { name: 'Preview · wireframe.png' }).click()
  await expect(page.getByRole('dialog').locator('img')).toHaveJSProperty('naturalWidth', 10)
  await page.keyboard.press('Escape')
  await field.fill('Review')
  await field.press('Enter')
  await expect(page.locator('.history')).toContainText('wireframe.png')
  await expect(page.locator('form img')).toHaveCount(0)
})
test('liest DOCX und XLSX lokal und zeigt den übertragenen Text', async ({ page }) => {
  await page.goto('/?view=native&lang=en')
  await expect(page.locator('.native-options')).toBeVisible()
  const file = (name, parts) => ({
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(zipSync(Object.fromEntries(Object.entries(parts).map(([key, text]) => [key, strToU8(text)]))))
  })
  const files = [
    file('brief.docx', {
      'word/document.xml': '<w:document xmlns:w="urn:word"><w:p><w:r><w:t>Agenda</w:t></w:r></w:p></w:document>'
    }),
    file('budget.xlsx', {
      'xl/workbook.xml':
        '<workbook xmlns:r="urn:r"><sheet name="Q1" r:id="r1"/><sheet name="Intern" state="hidden" r:id="r2"/></workbook>',
      'xl/_rels/workbook.xml.rels':
        '<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/sharedStrings.xml': '<sst><si><t>Plan</t></si></sst>',
      'xl/worksheets/sheet1.xml':
        '<worksheet><row><c r="A1" t="s"><v>0</v></c><c r="C1"><v>125</v></c><c r="D1"><f>Intern!B1</f></c></row></worksheet>'
    })
  ]
  await page.locator('textarea').evaluate(
    (el, items) => {
      const data = new el.ownerDocument.defaultView.DataTransfer()
      for (const item of items)
        data.items.add(new File([Uint8Array.from(item.bytes)], item.name, { type: item.mimeType }))
      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: data })
      el.dispatchEvent(event)
    },
    files.map(({ name, mimeType, buffer }) => ({ name, mimeType, bytes: [...buffer] }))
  )
  for (const { name, text } of [
    { name: 'brief.docx', text: 'Agenda' },
    { name: 'budget.xlsx', text: '[Q1] A1="Plan" C1="125"' }
  ]) {
    await page.getByRole('button', { name: 'Preview · ' + name }).click()
    await expect(page.getByRole('dialog').locator('pre')).toHaveText(text)
    await page.keyboard.press('Escape')
  }
})

test('Dateiauswahl übernimmt nur lokale Pfade an der Schreibmarke', async ({ page }) => {
  await page.goto('/?view=native&lang=en')
  await page.evaluate(() => {
    globalThis.minimap.pathOfFile = (file) => '/Demo Folder/' + file.name
  })
  const field = page.getByRole('textbox', { name: 'Message' })
  await field.fill('Read @src')
  const chooser = page.waitForEvent('filechooser')
  await page.getByText('Choose from computer…').click()
  await (
    await chooser
  ).setFiles(
    ['notes.txt', 'mockup.pdf'].map((name) => ({
      name,
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('private')
    }))
  )
  await expect(field).toHaveValue('Read /Demo Folder/notes.txt\n/Demo Folder/mockup.pdf')
  await expect(page.locator('.remove-reference')).toHaveCount(0)
  await expect(field).toBeFocused()
})
