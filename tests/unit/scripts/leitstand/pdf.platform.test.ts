// Das PDF: mit einem nachgebauten Browser, der seinen Aufruf festhält, und einmal echt, wenn einer da ist.
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findBrowser } from '@scripts/diagrams/browser.mjs'
import { tempFolder, workshop } from './leitstand.testutil.ts'

const RUN = { title: 'Kasse', goal: 'Läuft ohne Netz.', page: 'https://claude.ai/artifact/x' }

/** Schreibt statt eines PDFs die Seite, die es drucken soll, und daneben seine Schalter. */
function fakeBrowser(body: string): string {
  const program = join(tempFolder(), 'browser')
  writeFileSync(
    program,
    `#!${process.execPath}\nconst args = process.argv.slice(2)\nconst fs = require('node:fs')\n${body}`
  )
  chmodSync(program, 0o755)
  return program
}
const PRINTS = `
const out = args.find((one) => one.startsWith('--print-to-pdf=')).slice(15)
fs.writeFileSync(out, JSON.stringify(args) + fs.readFileSync(require('node:url').fileURLToPath(args.at(-1)), 'utf8'))`

const windows = process.platform === 'win32'
describe.skipIf(windows)('Mit einem nachgebauten Browser', () => {
  it('druckt die Fassung ohne Skript ohne eigene Kopfzeile und nennt beide Dateien', async () => {
    const { root, call } = workshop(RUN, { browser: () => fakeBrowser(PRINTS) })
    const { out, exitCode } = await call(['bauen', 'seite'])
    const printed = readFileSync(join(root, 'seite/leitstand.pdf'), 'utf8')
    expect(printed).toContain('--no-pdf-header-footer')
    expect(printed).toContain('@page{size:A4 portrait')
    expect(printed).not.toContain('<script')
    expect(readFileSync(join(root, 'seite/index.html'), 'utf8')).toContain('Als PDF laden')
    expect(exitCode).toBe(0)
    expect(out).toContain('Veröffentlichen: publish_files auf dieselbe Adresse mit index.html, leitstand.pdf')
    expect(out).toContain('"downloads":true')
  })

  it('nimmt ein altes PDF weg, wenn der Browser scheitert, und lässt den Knopf fort', async () => {
    let browser = fakeBrowser(PRINTS)
    const { root, call } = workshop(RUN, { browser: () => browser })
    await call(['bauen', 'seite'])
    browser = fakeBrowser('process.exit(3)')
    expect((await call(['bauen', 'seite'])).out).toContain('Kein PDF: Der Browser hat keines geschrieben.')
    expect(existsSync(join(root, 'seite/leitstand.pdf'))).toBe(false)
    expect(readFileSync(join(root, 'seite/index.html'), 'utf8')).not.toContain('class="pdf"')
  })
})

it.skipIf(!findBrowser())('schreibt mit dem Browser dieses Rechners ein echtes PDF', { timeout: 90_000 }, async () => {
  const { root, call } = workshop(RUN, { browser: () => findBrowser() })
  await call(['bauen', 'seite'])
  const pdf = readFileSync(join(root, 'seite/leitstand.pdf'), 'latin1')
  expect(pdf).toMatch(/^%PDF-/u)
  // A4 in Punkten; ohne `@page` nähme der Browser das amerikanische Format.
  expect(pdf).toMatch(/\/MediaBox \[0 0 59[45][.\d]* 84[12][.\d]*\]/u)
})
