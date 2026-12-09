// Die E2E-Fälle greifen nicht selbst in den Hauptprozess, sondern rufen den
// Treiber `tests/e2e/support/driver.mjs` (`host.*`, technik/83). Bei einem
// anderen Backend wird nur der Treiber neu geschrieben (technik/106: auch ohne
// `cdp`, ohne Griff in den Hauptprozess über das Geschirr).
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const root = join(process.cwd(), 'tests/e2e')
const cases = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.e2e.mjs'))
  .sort()

/** Namen des Geschirrs, die nur der Treiber braucht. */
const hostOnly = 'main|mockMain|electronApp|evaluateMain|nextWindow|windowIdOf|cdp'

/** Aufrufe und Importe dieser Namen sowie Namespace-Importe des Geschirrs, je mit Zeilennummer. */
function reachesIntoMain(source: string): string[] {
  const lines = source.split('\n')
  const found = new Set<number>()
  lines.forEach((line, index) => {
    if (new RegExp(`(?<![\\w.$])(${hostOnly})\\s*\\(`).test(line.replace(/\/\/.*$/, ''))) found.add(index)
  })
  // Importe über mehrere Zeilen: gemeldet wird die Zeile mit `import`.
  for (const match of source.matchAll(/^import\s*\{([^}]*)\}/gm)) {
    if (new RegExp(`\\b(${hostOnly})\\b`).test(match[1] ?? ''))
      found.add(source.slice(0, match.index).split('\n').length - 1)
  }
  for (const match of source.matchAll(/^import\s*\*\s*as\s+\w+\s+from\s+['"][^'"]*harness\.mjs['"]/gm)) {
    found.add(source.slice(0, match.index).split('\n').length - 1)
  }
  return [...found].sort((a, b) => a - b).map((index) => `${index + 1}: ${lines[index]?.trim()}`)
}

it('findet die E2E-Fälle', () => {
  expect(cases).toEqual(
    expect.arrayContaining([
      join('fake', '01-erster-start.e2e.mjs'),
      join('fake', '22-session-baum.e2e.mjs'),
      join('real', 'start.e2e.mjs')
    ])
  )
})

it('kein E2E-Fall ruft main(, mockMain(, electronApp( oder cdp( (technik/83, 106)', () => {
  for (const file of cases) {
    expect(reachesIntoMain(readFileSync(join(root, file), 'utf8')), file).toEqual([])
  }
})

it('erkennt Aufrufe und Importe, aber keine Selektoren oder Methoden', () => {
  expect(
    reachesIntoMain(
      [
        'await main((electron) => electron.app.quit())',
        "const native = await mockMain('dialog', 'showMessageBox')",
        'const app = electronApp()',
        "import { expect, main } from './support/harness.mjs'",
        'import {',
        '  expect, find,',
        '  mockMain',
        "} from './support/harness.mjs'",
        "find('main button.back')",
        'host.main(1)',
        '// früher main(...)',
        "await cdp('Emulation.clearDeviceMetricsOverride', {})",
        "import * as harness from './support/harness.mjs'"
      ].join('\n')
    )
  ).toEqual([
    '1: await main((electron) => electron.app.quit())',
    "2: const native = await mockMain('dialog', 'showMessageBox')",
    '3: const app = electronApp()',
    "4: import { expect, main } from './support/harness.mjs'",
    '5: import {',
    "12: await cdp('Emulation.clearDeviceMetricsOverride', {})",
    "13: import * as harness from './support/harness.mjs'"
  ])
})
