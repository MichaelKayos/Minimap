/** Druckt die tatsächliche Briefing-Ansicht und prüft das Offline-Dokument vor der Ausgabe. */
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'

export async function renderBriefing(html) {
  const executablePath =
    process.env.INSPECTOR_CHROMIUM ||
    [chromium.executablePath(), '/usr/bin/chromium', '/usr/bin/google-chrome'].find((path) => existsSync(path))
  if (!executablePath) {
    console.warn('Kein Chromium gefunden. INSPECTOR_CHROMIUM setzen oder im Inspector unter Briefing drucken.')
    return null
  }
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('**/*', (route) => route.abort())
    await page.setContent(html)
    if (errors.length) throw Error(errors.join('\n'))
    await page.locator('#briefing').click()
    await page.locator('#assurance .proof').first().waitFor()
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
    if (errors.length) throw Error(errors.join('\n'))
    return pdf
  } finally {
    await browser.close()
  }
}
