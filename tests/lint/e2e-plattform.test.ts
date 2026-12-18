// Journeys und Eigenschaften fragen das System nicht ab: Was der Treiber je System anders tun muss, steht in
// tests/e2e/support/, Plattformverhalten prüfen Unit-, Komponenten- und PTY-Tests (testing/64, ADR 0023).
import { describe, expect, it } from 'vitest'
import { findings } from './proben'

const files = [
  'tests/e2e/jobs/05-agenten-kontext-geben/probe.e2e.mjs',
  'tests/e2e/jobs/05-agenten-kontext-geben/ausgangslage.mjs',
  'tests/e2e/eigenschaften/probe.e2e.mjs'
]

async function platformFindings(file: string, body: string): Promise<string[]> {
  const found = await findings(file, `${body}\n`)
  return found.filter((line) => line.startsWith('e2e/no-platform-checks:'))
}

describe('Keine Weichen nach dem System in Journeys und Eigenschaften (testing/64)', { timeout: 30_000 }, () => {
  it.each([
    [
      'isMac aus den Hilfen',
      "import { isMac } from '../../support/shared.mjs'\nexport const key = isMac ? 'Meta' : 'Control'"
    ],
    [
      'isWindows als Weiche um einen Fall',
      "import { isWindows } from '../../support/shared.mjs'\nif (isWindows) console.log('x')"
    ],
    ['process.platform', "export const linux = process.platform === 'linux'"],
    ['process["platform"]', "export const linux = process['platform'] === 'linux'"],
    ['platform aus node:os', "import { platform } from 'node:os'\nexport const os = platform()"],
    ['den Namensraum von os', "import * as os from 'node:os'\nexport const name = os.platform()"]
  ])('meldet %s', async (_name, body) => {
    for (const file of files) {
      const found = await platformFindings(file, body)
      expect(found.length).toBeGreaterThan(0)
      expect(found[0]).toMatch(/tests\/e2e\/support/)
    }
  })

  it.each([
    ['eine Hilfe aus support', "import { primaryKey } from '../../support/system.mjs'\nexport const key = primaryKey"],
    ['tmpdir aus node:os', "import { tmpdir } from 'node:os'\nexport const dir = tmpdir()"],
    ['andere Eigenschaften von process', 'export const dir = process.cwd()']
  ])('lässt %s zu', async (_name, body) => {
    for (const file of files) expect(await platformFindings(file, body)).toEqual([])
  })

  it('lässt die Hilfen unter tests/e2e/support/ das System abfragen', async () => {
    expect(
      await platformFindings('tests/e2e/support/probe.mjs', "export const isMac = process.platform === 'darwin'")
    ).toEqual([])
  })
})
