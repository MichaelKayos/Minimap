// Echter Browser, lokaler Testdialog, keine Verbindung zu Nutzersessions.
import assert from 'node:assert/strict'
import { createDevBrowser } from './dev-browser.mjs'
const dev = createDevBrowser({ headless: true })
const call = dev.call
try {
  assert.equal((await call('open_dev_browser')).scope, 'none')
  const page = dev.window()
  page.setDefaultTimeout(15000)
  page.on('pageerror', (error) => console.error(error.message))
  const user = page.frameLocator('#userPage')
  await user.locator('[data-act="visualBase:1"]').click()
  const selected = () => user.locator('[data-act="visualBase:1"]').getAttribute('aria-pressed')
  assert.equal(await selected(), 'true')
  assert.equal((await call('check_snapshot')).reason, 'approval_required')
  await page.click('#observe')
  await page.waitForFunction(() => document.querySelector('#rights').innerText.includes('Nur beobachten'), null, {
    timeout: 15000
  })
  const first = await call('check_snapshot')
  assert(first.elements.length)
  assert.equal((await call('check_click', { ref: first.elements[0].ref })).reason, 'test_required')
  assert((await call('check_capture')).image.length > 500)
  await page.click('#stop')
  await page.waitForFunction(() => !document.querySelector('#choices').hidden)
  await page.click('#allow')
  await page.waitForFunction(() => document.querySelector('#rights').innerText.includes('Lesen und testen'), null, {
    timeout: 15000
  })
  assert.equal((await call('check_click', { ref: first.elements[0].ref })).reason, 'stale_ref')
  const find = async (tag, part) =>
    (await call('check_snapshot')).elements.find((x) => x.tag === tag && x.name.includes(part)).ref
  const button = await find('button', 'Raster')
  assert.equal((await call('check_click', { ref: button })).scope, 'test')
  assert.equal((await call('check_click', { ref: button })).reason, 'stale_ref')
  assert.equal((await call('check_expect', { text: 'Dein Entwurf · Raster' })).visible, true)
  assert.equal(
    (await call('check_fill', { ref: await find('textarea', 'Was soll'), text: 'Mehr Platz' })).scope,
    'test'
  )
  assert.equal((await call('check_select', { ref: await find('select', 'Aufbau'), label: 'Magazin' })).scope, 'test')
  assert.equal((await call('dev_resize', { width: 390 })).scope, 'test')
  await page.click('#mark')
  await page.click('#surface', { position: { x: 50, y: 30 } })
  await page.fill('#message', 'Bitte die Schrift prüfen.')
  await page.click('#send')
  await page.waitForFunction(() => document.querySelector('#message').value === '')
  const feedback = (await call('dev_feedback')).feedback
  assert.equal(feedback.length, 1)
  assert.equal(feedback[0].text, 'Bitte die Schrift prüfen.')
  assert(feedback[0].position)
  assert.equal((await call('dev_feedback', { after: 1 })).feedback.length, 0)
  assert.equal((await call('dev_refresh')).revision, 2)
  assert.equal(await selected(), 'true')
  await page.click('#test')
  assert(await page.locator('#capture').isVisible())
  await page.click('#mine')
  page.once('dialog', (dialog) => dialog.accept())
  await page.click('#reload')
  await page.waitForFunction(() => document.querySelector('#file').textContent.includes('v2'))
  await user.locator('[data-act="visualBase:0"][aria-pressed="true"]').waitFor()
  await page.click('#stop')
  await page.waitForFunction(() => !document.querySelector('#choices').hidden)
  assert.equal((await call('check_capture')).reason, 'approval_required')
  assert.equal((await call('check_snapshot')).reason, 'approval_required')
  assert.equal((await call('dev_close')).closed, true)
  assert.equal((await call('dev_status')).reason, 'not_open')
  console.log('Dev-Browser: Testzugriff, Vorschau, Widerruf, Feedback und Übernahme geprüft.')
} finally {
  await dev.close()
}
