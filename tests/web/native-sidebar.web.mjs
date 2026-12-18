import { expect, test } from '@playwright/test'

async function sidebar(page, scenario) {
  await page.setViewportSize({ width: 1100, height: 820 })
  await page.goto('/?view=native&sidebar=' + scenario)
  const chat = page.locator('.native-chat')
  await expect(chat).toHaveCSS('width', '380px')
  await expect(chat.locator('article.user')).toContainText('Wiederanmeldung')
  await expect(chat.locator('.native-options')).toBeVisible()
  return chat
}

async function checkWidth(chat) {
  // Einzelne Dateinamen dürfen gekürzt sein, ihre Aktionen müssen im Feld bleiben.
  const overflow = await chat.evaluate((root) => {
    const selectors =
      'header, .history, .transcript, footer, form, .native-decision, .native-decision pre, .actions, .references, .queue, .queue ol'
    return [root, ...root.querySelectorAll(selectors)]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => [el.className || el.nodeName, el.scrollWidth, el.clientWidth])
  })
  expect(overflow).toEqual([])
}

async function capture(chat, info, name) {
  await checkWidth(chat)
  const path = info.outputPath('sidebar-380-' + name + '.png')
  await chat.screenshot({ path })
  await info.attach(name, { path, contentType: 'image/png' })
}

for (const { action, result } of [
  { action: 'Einmal erlauben', result: 'Einmal erlaubt' },
  { action: 'Ablehnen', result: 'Abgelehnt' }
]) {
  test('380 px · langer Befehl und Freigabe über die Tastatur · ' + action, async ({ page }, info) => {
    const chat = await sidebar(page, 'approval')
    const card = chat.getByRole('region', { name: 'Befehl ausführen?' })
    await expect(card).toContainText('/nordlicht')
    await expect(card).toContainText('Benutzerrechten')
    await expect(card.locator('pre')).toContainText('after-restart.test.ts')
    const button = card.getByRole('button', { name: action })
    await expect(button).toBeInViewport({ ratio: 1 })
    await button.focus()
    await capture(chat, info, 'approval')
    await page.keyboard.press('Enter')
    await expect(card).toHaveCount(0)
    await expect(chat.locator('.history')).toContainText(result)
    await expect(chat.locator('.status-word')).toHaveText('frei')
  })
}

test('380 px · Claude zeigt die Änderung und lässt nur die Datei einzeln freigeben', async ({ page }, info) => {
  const chat = await sidebar(page, 'claude')
  const card = chat.getByRole('region', { name: 'Dateiänderung erlauben?' })
  await expect(card).toContainText('src/login.ts')
  await expect(card.locator('.preview')).toContainText('+ return verifiedSession')
  await expect(chat.locator('button.skills')).toHaveCount(0)
  await expect(chat.locator('.native-options .access')).toHaveText('Mit Dateifreigabe')
  await expect(chat.locator('.selection [data-provider="claude"]')).toBeVisible()
  await chat.locator('.selection').click()
  await expect(chat.locator('[role="menu"] [data-provider="claude"]')).toBeVisible()
  await page.keyboard.press('Escape')
  await capture(chat, info, 'claude')
  await card.getByRole('button', { name: 'Einmal erlauben' }).click()
  await expect(chat.locator('.history')).toContainText('Einmal erlaubt')
  await expect(card).toHaveCount(0)
  await chat.locator('.access').click()
  const shell = page.getByRole('menuitemradio', { name: /Erst fragen/ })
  await expect(shell).not.toBeChecked()
  await expect(page.getByRole('menu')).toContainText('Benutzerrechten')
  await shell.click()
  await expect(chat.locator('.access')).toHaveText('Erst fragen')
  await capture(chat, info, 'ask-first')
  await chat.locator('.access').click()
  await page.getByRole('menuitemradio', { name: 'Nur lesen' }).click()
  await expect(shell).toHaveCount(0)
})

test('380 px · eine Rückfrage beantworten und den nächsten Entwurf behalten', async ({ page }, info) => {
  const chat = await sidebar(page, 'question')
  const draft = chat.getByRole('textbox', { name: 'Nachricht', exact: true })
  const card = chat.getByRole('region', { name: 'Rückfrage' })
  const reply = card.getByRole('button', { name: 'Antworten' })
  await expect(reply).toBeDisabled()
  await draft.fill('Fasse die Ergebnisse kurz zusammen.')
  await card.getByRole('textbox', { name: 'Antworten' }).fill('Die Anmeldung im Browser.')
  await expect(reply).toBeEnabled()
  await capture(chat, info, 'question')
  await reply.click()
  await expect(chat.locator('.history')).toContainText('Beantwortet')
  await expect(draft).toHaveValue('Fasse die Ergebnisse kurz zusammen.')
  await expect(chat.getByRole('button', { name: 'Senden', exact: true })).toBeEnabled()
})

test('380 px · laufende Arbeit lenken und die Sortierung ohne automatisches Senden wiederherstellen', async ({
  page
}, info) => {
  const chat = await sidebar(page, 'steer')
  const draft = chat.getByRole('textbox', { name: 'Nachricht', exact: true })
  const enqueue = chat.getByRole('button', { name: 'Einreihen' })
  await draft.fill('Behalte die öffentliche API.')
  await chat.getByRole('button', { name: 'Jetzt umlenken' }).click()
  await expect(chat.locator('article.user').last()).toContainText('Behalte die öffentliche API.')
  await expect(draft).toHaveValue('')
  for (const item of ['Eins', 'Zwei']) {
    await draft.fill(item)
    await enqueue.click()
  }
  const queue = chat.getByRole('region', { name: 'Warteschlange' })
  await queue.getByRole('button', { name: 'Nach oben' }).last().click()
  await expect(queue.locator('li').first()).toContainText('Zwei')
  await draft.fill('Entwurf')
  await capture(chat, info, 'steer')
  await page.waitForFunction(() => globalThis.sessionStorage.getItem('test-draft')?.includes('Entwurf'))
  await page.reload()
  await expect(draft).toHaveValue('Entwurf')
  await expect(queue.locator('li')).toHaveCount(2)
  await expect(queue.locator('li').first()).toContainText('Zwei')
  await expect(queue).toContainText('Pausiert')
  await checkWidth(chat)
})

test('380 px · Dateibezug ausdrücklich einreihen und die Warteschlange bearbeiten', async ({ page }, info) => {
  const chat = await sidebar(page, 'queue')
  const draft = chat.getByRole('textbox', { name: 'Nachricht', exact: true })
  await expect(chat.locator('.remove-reference')).toHaveCount(0)
  await draft.fill('@after-restart')
  await chat.getByRole('option').click()
  await expect(chat.locator('.attached')).toContainText('after-restart.test.ts')
  await capture(chat, info, 'reference')
  await draft.fill('Erkläre die Testfälle.')
  await chat.getByRole('button', { name: 'Einreihen' }).click()
  const queue = chat.getByRole('region', { name: 'Warteschlange' })
  await expect(queue).toContainText('after-restart.test.ts')
  await expect(chat.locator('.remove-reference')).toHaveCount(0)
  await expect(draft).toHaveValue('')
  await queue.getByRole('button', { name: 'Nachricht bearbeiten' }).click()
  await queue.getByRole('textbox').fill('Erkläre nur die betroffenen Testfälle.')
  await checkWidth(chat)
  await queue.getByRole('button', { name: 'Übernehmen' }).click()
  await expect(queue).toContainText('Pausiert')
  await expect(queue).toContainText('nur die betroffenen')
  await capture(chat, info, 'queue')
  await chat.getByRole('button', { name: 'Unterbrechen' }).click()
  await expect(chat.locator('.history')).toContainText('Auftrag unterbrochen')
  await expect(chat.locator('.interrupt')).toHaveCount(0)
  await queue.getByRole('button', { name: 'Nächste senden' }).click()
  await expect(queue).toHaveCount(0)
  await expect(chat.locator('article.user').last()).toContainText('after-restart.test.ts')
  await checkWidth(chat)
})
