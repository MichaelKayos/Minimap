// Die Grenzen aus docs/review/spec.md, Abschnitt 2.1, greifen auch für Ordner,
// die es noch nicht gibt. Die Dateinamen hier sind ausgedacht; ESLint prüft
// den Text so, als stünde er dort.
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const eslint = new ESLint({ cwd: process.cwd() })

async function findings(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? []).map((message) => `${message.ruleId}: ${message.message}`)
}

// Der erste Aufruf lädt Konfiguration und Plugins; unter Last dauert das länger
// als die üblichen 5 Sekunden.
describe('Grenzen zwischen den Schichten', { timeout: 30_000 }, () => {
  it('verbietet electron in einer Funktion', async () => {
    const found = await findings('src/main/features/sessions/probe.ts', "import { app } from 'electron'\nexport const x = app\n")

    expect(found).toEqual([expect.stringMatching(/^boundaries\/dependencies: .*electron/)])
  })

  it('verbietet node-pty in einer Funktion', async () => {
    const found = await findings('src/main/features/terminals/probe.ts', "import { spawn } from 'node-pty'\nexport const x = spawn\n")

    expect(found).toEqual([expect.stringMatching(/^boundaries\/dependencies: .*node-pty/)])
  })

  it('erlaubt electron außerhalb der Funktionen', async () => {
    const found = await findings('src/main/adapters/electron/probe.ts', "import { app } from 'electron'\nexport const x = app\n")

    expect(found).toEqual([])
  })

  it('verbietet shared den Import aus main', async () => {
    const found = await findings('src/shared/probe.ts', "import { platformFor } from '../main/adapters/platform'\nexport const x = platformFor\n")

    expect(found).toEqual([expect.stringMatching(/^boundaries\/dependencies: shared importiert nichts/)])
  })

  it('lässt process.platform nur in der Auswahl der Plattform zu', async () => {
    const code = 'export const x = process.platform\n'

    for (const file of ['src/main/features/sessions/probe.ts', 'src/main/app/probe.ts', 'src/main/adapters/platform/win32.ts']) {
      expect(await findings(file, code)).toEqual([
        expect.stringMatching(/^no-restricted-properties: .*src\/main\/adapters\/platform\/index\.ts/)
      ])
    }
    expect(await findings('src/main/adapters/platform/index.ts', code)).toEqual([])
  })

  it('lässt das Agent SDK und die Leser der Claude-Dateien nur hinter ClaudeData zu', async () => {
    const sdk = "import { listSessions } from '@anthropic-ai/claude-agent-sdk'\nexport const x = listSessions\n"
    const reader = "import { watchTranscripts } from '../adapters/claude-data/transcripts'\nexport const x = watchTranscripts\n"
    const port = "import { claudeData } from '../adapters/claude-data'\nexport const x = claudeData\n"

    expect(await findings('src/main/sessions/probe.ts', sdk)).toEqual([
      expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)
    ])
    expect(await findings('src/main/sessions/probe.ts', reader)).toEqual([
      expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)
    ])
    expect(await findings('src/main/sessions/probe.ts', port)).toEqual([])
    expect(await findings('src/main/adapters/claude-data/probe.ts', sdk)).toEqual([])
  })

  it('lässt das fertige Plattform-Objekt nur im Zusammenbau zu', async () => {
    const code = "import { platform } from '../adapters/platform'\nexport const x = platform\n"
    const type = "import type { Platform } from '../adapters/platform'\nexport type X = Platform\n"

    expect(await findings('src/main/sessions/probe.ts', code)).toEqual([
      expect.stringMatching(/^no-restricted-imports: .*Zusammenbau/)
    ])
    expect(await findings('src/main/sessions/probe.ts', type)).toEqual([])
    expect(await findings('src/main/app/probe.ts', code)).toEqual([])
  })

  it('lässt window.minimap nur im API-Zugang der Oberfläche zu', async () => {
    const code = 'export const x = window.minimap\n'

    expect(await findings('src/renderer/src/features/sessions/probe.ts', code)).toEqual([
      expect.stringMatching(/^no-restricted-properties: .*API-Zugang/)
    ])
    expect(await findings('src/renderer/src/app/probe.ts', code)).toEqual([])
  })
})
