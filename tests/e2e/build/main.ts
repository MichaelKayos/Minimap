// E2E-Einstieg: die echten Bausteine aus `hostParts()` wie in src/main/index.ts,
// mit der Testplattform einschließlich des lokalen MCP-Befehls und gebündelter Ausgabe bei frühem Ende in E2E 07.
// Dialoge, Shell und Dateiprüfung kann der Treiber ersetzen; dazu bekommt er den Start ohne Klick.
// Das Profil muss vor app.whenReady() gesetzt sein. Die Messung für `--affected` zählt ab dem ersten Modul.
import './impact'
import './profile'
import { observableBrowserHost } from './browser-host'
import { mailProvider } from './mail-provider'
import { ollamaE2E, withFakeOllamaPort } from './ollama'
import { resolve } from 'node:path'
import { claudeTurns } from '../../../src/main/adapters/claude-provider/turns'
import { claudeTurnSettings } from '../../../src/main/adapters/claude-provider/turn-settings'
import { codexTerminal } from '../../../src/main/adapters/codex/terminal'
import { compose } from '../../../src/main/app/compose'
import { hostParts, hostShell } from '../../../src/main/app/host-parts'
import { exposedAppTray } from '../../fakes/app-tray'
import { fakeAutopilotQuestionRuns } from '../../fakes/autopilot-questions'
import { fixtureRoot, platform, terminalFixture } from '../../fakes/platform'
import { withEarlyAttachFailures } from '../../fakes/pty'
import { replaceableSystemHost } from '../../fakes/system-host'

const parts = hostParts(platform)
const mail = process.env['MINIMAP_E2E_MAIL'] === '1'
// Eigene Dateien für Sessions und Layouts: Was diese Läufe anlegen, sehen die anderen Journeys nicht.
const isolated = mail ? 'mail-' : ollamaE2E ? 'ollama-' : undefined
const files = { ...parts.files }
// Die Fake-CLI liest den Startauftrag im Prozess. Nur der Pfad des im Paket
// enthaltenen Servers ist ersetzt. Alle anderen Prüfungen bleiben aktiv.
if (!platform.printClaude) throw new Error('Ersatz für Claude fehlt')
const turns = claudeTurns(platform.printClaude.bind(platform), {
  ...claudeTurnSettings(platform),
  managedMcpCommand: async () => resolve(import.meta.dirname, '../../tests/e2e/fixtures/fake-minimap-inbox.cjs')
})
compose(
  {
    ...parts,
    native: mail ? { codex: mailProvider } : parts.native,
    appData: (file, log) =>
      parts.appData(
        (...path) =>
          isolated && ['native-sessions.json', 'layouts.json'].includes(path[0] ?? '')
            ? file(isolated + path[0])
            : file(...path),
        log
      ),
    browserHost: observableBrowserHost(parts.browserHost),
    files,
    directTerminal(settings) {
      // Dieselbe Argumentaufbereitung wie in der App, ohne Suche nach einer echten Installation.
      const shell = platform.shellTerminal()
      const terminal = codexTerminal(
        settings,
        async () => ({ value: shell.file }),
        () => shell.env
      )
      const script = resolve(import.meta.dirname, '../../tests/e2e/fixtures/direct-agent.cjs')
      return {
        ...terminal,
        async launch(cwd, options, prompt) {
          const result = await terminal.launch(cwd, options, prompt)
          if ('reason' in result) return result
          return { value: { ...result.value, args: [script, ...result.value.args] } }
        }
      }
    },
    pty: (log, appFiles) => withEarlyAttachFailures(parts.pty(log, appFiles), terminalFixture),
    pluginPorts: { ...parts.pluginPorts, autopilotQuestions: fakeAutopilotQuestionRuns(fixtureRoot) },
    // Ohne Tray schließt Schließen wie bisher (Ticket 81); darauf bauen die übrigen Fälle. Mit
    // `MINIMAP_E2E_TRAY=1` ein Tray, den der Treiber bedient (`host.tray`, app-rahmen/79).
    appTray: process.env['MINIMAP_E2E_TRAY'] === '1' ? exposedAppTray() : () => undefined,
    logged: (log, environment, appFiles, settings, localTools) => {
      // Ollama nur gegen den Ersatz (G24, tests/e2e/build/ollama.ts); sonst weder Anbieter noch Probe.
      const { ollama, ...services } = ollamaE2E
        ? parts.logged(log, environment, appFiles, withFakeOllamaPort(settings), localTools)
        : parts.logged(log, environment)
      const system = replaceableSystemHost(log, files)
      const fakeClaude = { ...services.agentProvider, turns }
      const local = ollamaE2E ? (services.additionalProviders ?? []).filter((item) => item.instanceId === 'ollama') : []
      return {
        ...services,
        ...system,
        agentProvider: fakeClaude,
        additionalProviders: local,
        ...(ollamaE2E && ollama && { ollama })
      }
    },
    // Für den Treiber (`host.autopilot`): der Start ohne Klick, bis der Wächter ihn auslöst (always-on-agents/03).
    exposeUnattendedStart: (start) => {
      ;(globalThis as { __minimapUnattendedStart?: typeof start }).__minimapUnattendedStart = start
    }
  },
  hostShell
)
