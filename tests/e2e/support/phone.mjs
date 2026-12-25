// Das Handy des Nutzers für Remote Control (Job 18): ein zweiter Prozess mit eigenem Profil (tests/e2e/fixtures/phone.cjs),
// der die gebaute Handyseite vom echten Server der App lädt. Meldet die Seite einen Fehler auf der Konsole, etwa eine
// Verletzung der Inhaltsrichtlinie, sagt es `errors()`. Der Prozess endet mit dem Fall.
import { _electron } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { definedEnvironment, hasEnded, killHard } from './app-process.mjs'
import { atTestEnd, e2eRoot, test } from './harness.mjs'

/** Ohne vertrauenswürdiges Zertifikat gibt es keinen Service Worker (docs/remote-control.md); die Seite kommt ohne aus. */
const knownError = /SSL certificate error occurred when fetching the script/

/**
 * Öffnet `url` auf dem Handy (390 × 844).
 * @param {string} url
 */
export async function openPhone(url) {
  const profile = await mkdtemp(join(e2eRoot, 'handy-'))
  const app = await _electron.launch({
    args: [resolve(import.meta.dirname, '../fixtures/phone.cjs'), `--user-data-dir=${profile}`],
    env: { ...definedEnvironment(), MINIMAP_E2E_PHONE_COMPUTER: new URL(url).origin }
  })
  const child = app.process()
  /** @type {{ page?: import('@playwright/test').Page }} */
  const opened = {}
  atTestEnd(async () => {
    const info = test.info()
    if (opened.page && info.status !== info.expectedStatus) {
      const path = info.outputPath('handy.png')
      await opened.page.screenshot({ path, timeout: 5_000 }).then(
        () => info.attachments.push({ name: 'handy', contentType: 'image/png', path }),
        () => {}
      )
    }
    await Promise.race([app.close().catch(() => {}), new Promise((done) => setTimeout(done, 5_000))])
    if (!hasEnded(child)) await killHard(child)
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  })
  const page = await app.firstWindow()
  opened.page = page
  /** @type {string[]} */
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error' && !knownError.test(message.text())) errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  await page.goto(url)
  return { page, errors: () => errors }
}
