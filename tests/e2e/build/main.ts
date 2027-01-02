// E2E-Einstieg: die echten Bausteine aus `hostParts()` wie in src/main/index.ts,
// mit der Testplattform einschließlich des lokalen MCP-Befehls und gebündelter Ausgabe bei frühem Ende in E2E 07.
// Dialoge, Shell und Dateiprüfung kann der Treiber ersetzen; dazu bekommt er den Start ohne Klick.
// Das Profil muss vor app.whenReady() gesetzt sein. Die Messung für `--affected` zählt ab dem ersten Modul.
import './impact'
import './profile'
import { azurePortsE2E } from './azure-cli'
import { feedbackE2E } from './feedback-cli'
import { observableBrowserHost } from './browser-host'
import { emptyProviders } from './empty-provider'
import { isolatedRemote } from './remote-host'
import { accountChat } from './account-chat'
import { mailProvider } from './mail-provider'
import { ollamaE2E, withFakeOllamaPort } from './ollama'
import { resolve } from 'node:path'
import { claudeTurns } from '../../../src/main/adapters/claude-provider/turns'
import { claudeAgentCli } from '../../../src/main/adapters/platform/agent-cli'
import { callPreparation, createCliCalls, noPrograms } from '../../../src/main/cli-calls'
import { claudeTurnSettings } from '../../../src/main/adapters/claude-provider/turn-settings'
import { compose } from '../../../src/main/app/compose'
import type { AppParts } from '../../../src/main/app/app-parts'
import { serveProgram } from '../../../src/main/app/serve-core'
import { hostParts, hostShell, prepareServeProcess } from '../../../src/main/app/host-parts'
import { exposedAppTray } from '../../fakes/app-tray'
import type { PersonalGit } from '../../../src/main/ports/personal-git'
import { platform, terminalFixture } from '../../fakes/platform'
import { withEarlyAttachFailures } from '../../fakes/pty'
import { replaceableSystemHost } from '../../fakes/system-host'
import { exposeInteractionGuests } from './interaction-guests'
import { asksForMcpServer, mcpServerKind } from '../../../src/shared/mcp/server-switch'

const parts = hostParts(platform)
const mail = process.env['MINIMAP_E2E_MAIL'] === '1'
// Ein Chat von Claude je Konto (Job 03 Use Case 13, mehrere-konten/08).
const chats = process.env['MINIMAP_E2E_KONTEN'] === '1'
const providers = mail ? { codex: mailProvider } : chats ? { codex: mailProvider, claude: accountChat } : parts.native
// Nie die Fernsteuerung des Nutzers: Sie hätte denselben Port und dieselben Kopplungen (`remote-host.ts`).
const native = { ...providers, remote: isolatedRemote }
// Eigene Dateien für Sessions und Layouts: Was diese Läufe anlegen, sehen die anderen Journeys nicht.
const isolated = mail ? 'mail-' : chats ? 'konten-' : ollamaE2E ? 'ollama-' : undefined
const files = { ...parts.files }
exposeInteractionGuests()
// Die Fake-CLI liest den Startauftrag im Prozess. Nur der Pfad des im Paket
// enthaltenen Servers ist ersetzt. Alle anderen Prüfungen bleiben aktiv.
if (!platform.printClaude) throw new Error('Ersatz für Claude fehlt')
const turns = claudeTurns(createCliCalls(claudeAgentCli(platform)), {
  ...claudeTurnSettings(platform),
  managedMcpCommand: async () => resolve(import.meta.dirname, '../../tests/e2e/fixtures/fake-minimap-inbox.cjs')
})
// Die Ports der Kern-Erweiterungen als eigenes Objekt, nicht als Literal in `compose`: Ohne die Inbox (Probe
// „Entfernen“, erweiterungen/22) bleibt ihr Ersatz übrig, statt dass der Testbuild nicht übersetzt.
const prPersonalGit: PersonalGit = {
  once: (_project, operation) => operation(),
  username: async () => 'fixture',
  checkout: async () => ({ reason: 'unsupported' }),
  advance: async () => ({ reason: 'unavailable' })
}
// Die normalen Journeys simulieren ein Projekt ohne persönliches Git-Ziel (`prPersonalGit`).
// Das Ruhefenster der Inbox (agent-inbox/55) ist kurz, damit keine Journey 20 Sekunden wartet.
const inboxBundling = { quietMs: 200, longestMs: 600, count: 20, bytes: 20_000 }
const pluginPorts = { ...parts.pluginPorts, prPersonalGit, inboxBundling, ...azurePortsE2E }
// Wie `src/main/index.ts`: Startet ein Agent die App als MCP-Prozess (Datei für `--mcp-config`, der nachgebaute Agent
// in `tests/fakes/mcp-agent.ts`), läuft nur der stdio-Server, kein zweiter Zusammenbau auf demselben Profil.
const mcpServer = mcpServerKind(process.argv)
// `minimap serve` (agenten-zugriff/32) nimmt dieselben Ersatzteile, nur ohne Startfenster.
function start(given: AppParts, shell: typeof hostShell): void {
  if (!process.argv.slice(2).includes('serve')) return void compose(given, shell)
  serveProgram(given, shell, prepareServeProcess(), process.argv.slice(2), process.env)
}
if (mcpServer)
  void import('../../../src/main/app/mcp-server-mode')
    .then(({ runMcpServer }) => runMcpServer(mcpServer))
    .then(
      (code) => hostShell.exit(code),
      () => hostShell.exit(1)
    )
else if (asksForMcpServer(process.argv)) hostShell.exit(1)
else
  start(
    {
      ...parts,
      native,
      github: { ...parts.github, feedback: feedbackE2E },
      profile: (file, log, paths) =>
        parts.profile(
          (...path) =>
            isolated &&
            [
              'native-chats',
              'native-drafts.json',
              'native-sessions.json',
              'native-sessions-tail.json',
              'native-owner-options.json',
              'native-command-receipts.json',
              'layouts.json'
            ].includes(path[0] ?? '')
              ? file(isolated + path[0])
              : file(...path),
          log,
          paths
        ),
      browserHost: observableBrowserHost(parts.browserHost),
      files,
      directTerminal(settings) {
        // Der Baustein der App für dieses System, ohne Suche nach einer echten Installation (mehrere-konten/15).
        const shell = platform.shellTerminal()
        const file = platform.id === 'win32' ? 'C:/minimap-e2e/codex.exe' : '/minimap-e2e/codex'
        const programs = { ...noPrograms, locate: async () => ({ file }) }
        const shellPlatform = { id: platform.id, agentEnvironment: async () => shell.env }
        const terminal = parts.directTerminal?.(settings, callPreparation({ programs, platform: shellPlatform }))
        if (terminal?.strategy !== 'direct') throw new Error('Codex im Terminal fehlt auf diesem System')
        const script = resolve(import.meta.dirname, '../../tests/e2e/fixtures/direct-agent.cjs')
        return {
          ...terminal,
          async launch(cwd, options, prompt, env) {
            const result = await terminal.launch(cwd, options, prompt, env)
            if ('reason' in result) return result
            return { value: { ...result.value, file: shell.file, args: [script, ...result.value.args] } }
          }
        }
      },
      pty: (log, appFiles) => withEarlyAttachFailures(parts.pty(log, appFiles), terminalFixture),
      pluginPorts,
      // Ohne Tray schließt Schließen wie bisher (Ticket 81); darauf bauen die übrigen Fälle. Mit
      // `MINIMAP_E2E_TRAY=1` ein Tray, den der Treiber bedient (`host.tray`, app-rahmen/79).
      appTray: process.env['MINIMAP_E2E_TRAY'] === '1' ? exposedAppTray() : () => undefined,
      logged: (log, environment, appFiles, settings, localTools, _prompts, _locate, stored) => {
        // Ollama nur gegen den Ersatz (G24, tests/e2e/build/ollama.ts); sonst weder Anbieter noch Probe. Die
        // gespeicherten Abweichungen je Weg (`stored`, cli-aufrufe/08) wie in der App, damit `claude --bg` über Pipes
        // sie nimmt (cli-aufrufe/31, Q44).
        const { ollama, ...services } = ollamaE2E
          ? parts.logged(
              log,
              environment,
              appFiles,
              withFakeOllamaPort(settings),
              localTools,
              undefined,
              undefined,
              stored
            )
          : parts.logged(log, environment, undefined, undefined, undefined, undefined, undefined, stored)
        const system = replaceableSystemHost(log, files)
        const fakeClaude = { ...services.agentProvider, turns }
        const local = ollamaE2E
          ? (services.additionalProviders ?? []).filter((item) => item.instanceId === 'ollama')
          : emptyProviders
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
      },
      // Für den Treiber (`host.clientTokens`): Client-Tokens anlegen und widerrufen, bis die Oberfläche es kann (15b).
      exposeClientTokens: (tokens) => {
        ;(globalThis as { __minimapClientTokens?: typeof tokens }).__minimapClientTokens = tokens
      }
    },
    hostShell
  )
