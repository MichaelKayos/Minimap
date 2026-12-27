// Der Erweiterungs-Host-Prozess (architecture/115, ADR 0024): `process.parentPort` nur in seinem Einstieg und im
// PTY-Helfer (`allowedCalls.parentPort` in eslint.config.js), und die Zone `extension-host` kennt nur shared; nichts
// importiert sie (.fallowrc.jsonc). Wie grenzen.test.ts und richtungen.test.ts: ausgedachte Dateien (`probe` aus ./proben).
import { beforeAll, describe, expect, it } from 'vitest'
import { parentPortOwners } from '../../eslint.config.js'
import { boundaryViolations, findings, probe } from './proben'

const parentPort = expect.stringMatching(/^no-restricted-properties: .*process\.parentPort steht nur im Einstieg/)

describe('Elternport nur im Einstieg des Hosts (ESLint)', { timeout: 30_000 }, () => {
  const code = 'export const port = process.parentPort\n'

  it.each([probe.extensionHost, probe.main, probe.electronAdapter, probe.ptyAdapter])(
    'meldet process.parentPort in %s',
    async (file) => {
      expect(await findings(file, code)).toEqual([parentPort])
    }
  )

  it.each(parentPortOwners)('lässt process.parentPort im Einstieg %s zu', async (file) => {
    expect(await findings(file, code)).toEqual([])
  })

  it('der Host importiert electron nicht', async () => {
    const found = await findings(probe.extensionHost, "import { app } from 'electron'\nexport const x = app\n")

    expect(found).toEqual([expect.stringMatching(/^no-restricted-imports: .*electron steht im Hauptprozess nur/)])
  })
})

/** [Richtung, Datei, Ziel] */
const forbidden: [string, string, string][] = [
  ['Host → Hauptprozess', probe.extensionHost, probe.environment],
  ['Host → Adapter', probe.extensionHost, probe.electronAdapter],
  ['Host → Ports', probe.extensionHost, probe.ports],
  ['Host → Oberfläche', probe.extensionHost, probe.renderer],
  ['Host → Preload', probe.extensionHost, probe.preload],
  ['Hauptprozess → Host', probe.environment, probe.extensionHost],
  ['Adapter → Host', probe.electronAdapter, probe.extensionHost],
  ['Zusammenbau → Host', probe.app, probe.extensionHost],
  ['shared → Host', probe.shared, probe.extensionHost],
  ['Oberfläche → Host', probe.renderer, probe.extensionHost]
]

describe('Zone des Erweiterungs-Hosts (fallow)', { timeout: 30_000 }, () => {
  let found: string[] = []

  beforeAll(() => {
    const imports: Record<string, string[]> = { [probe.extensionHost]: [probe.shared] }
    for (const [, from, to] of forbidden) imports[from] = [...(imports[from] ?? []), to]
    found = boundaryViolations(imports)
  })

  it.each(forbidden)('meldet %s', (_direction, from, to) => {
    expect(found).toContain(`${from} → ${to}`)
  })

  it('meldet nichts sonst: Der Host kennt shared', () => {
    expect(found).toEqual(forbidden.map(([, from, to]) => `${from} → ${to}`).sort())
  })
})
