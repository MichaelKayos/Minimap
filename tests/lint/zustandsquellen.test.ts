/**
 * Kein Wildwuchs von Zuhörern im Hauptprozess (architecture/138): Eine Tatsache „etwas ist passiert“ geht über den
 * Katalog (`localEvents`), ein ganzer Stand über die eine Form `createStateSource` (`src/main/page/state-source.ts`;
 * so das Board, die Worktrees, die Liste der Sessions und die nativen Sessions). Jede andere Menge von Zuhörern
 * (`Set` oder `Map` von Rückrufen) steht hier mit Grund; eine neue scheitert, eine überholte auch. Die Adapter zählen
 * nicht: Ihre Rückrufe kommen vom System. Die Liste beschreibt docs/ereignisse.md („Abonnenten im Hauptprozess“).
 */
import { describe, expect, it } from 'vitest'
import { sources } from './quellen'

/** Datei → warum sie eine eigene Menge von Zuhörern hält. */
const LISTENER_SETS: Record<string, string> = {
  'src/main/diagnostics/operation-trace.ts':
    'Abschlüsse noch offener Messschritte. Beim Ende der Messung jeden Schritt genau einmal beenden.',
  'src/main/diagnostics/trace-store.ts':
    'Abbruch der laufenden Messungen beim Schließen eines Diagnosezugangs. Die Rückrufe räumen nur auf.',
  'src/main/page/state-source.ts': 'Die eine Form der Zustandsquellen selbst.',
  'src/main/page/local-events.ts': 'Die Abonnenten des Katalogs im Hauptprozess; über sie hört jeder auf Tatsachen.',
  'src/main/page/event-sink.ts':
    'Der Sink meldet eine zu langsame Verbindung (Gegendruck); das ist keine Tatsache, nur Fluss.',
  'src/main/settings/settings.ts':
    'settings.onSet: Wert einer Einstellung, ein Zustand; Ursprung von extension.* (Liste in docs/ereignisse.md).',
  'src/main/cli-calls/overrides.ts':
    'callOverrides.onChanged: die Abweichungen der Aufrufe (cli-calls.json), ein Zustand, den der Kanal state cli-calls.changed trägt.',
  'src/main/prompts/index.ts':
    'prompts.onChanged: die Abweichungen der Prompttexte (prompts.json), ein Zustand, den der Kanal state prompts.changed trägt.',
  'src/main/i18n/index.ts': 'Die Sprache der App, ein Zustand für Menü und Fenster; kein Ereignis des Katalogs.',
  'src/main/claude-check/claude-ready.ts':
    'claudeReady.onChanged: ob Claude Code bereit ist, ein Zustand der App, den ein Kanal state trägt.',
  'src/main/mcp-endpoint/endpoint.ts':
    'Zustand des MCP-Endpunkts für Tray und Einstellungen, und die Erneuerung des Tokens, aus der mcp-endpoint.token-renewed entsteht.',
  'src/main/mcp-endpoint/monitor.ts':
    'Stand der verbundenen MCP-Clients und ihrer letzten Aufrufe für die Ansicht der Server; ein Zustand, keine Tatsache.',
  'src/main/remote-control/idea-publisher.ts':
    'Dass sich der Stand einer Veröffentlichung zum Draft-PR änderte, an die Ansicht der Session am Handy; ein Zustand je Session.',
  'src/main/ipc/frame-server.ts':
    'Schließt beim Abbau jede offene Verbindung; Rückrufe zum Aufräumen, keine Meldungen.',
  'src/main/agent-inbox/access.ts':
    'Je Inbox der Wechsel ihrer Rollen und Zugriffe an das Lesemodell; ein Zustand des Besitzers, kein Katalog.',
  'src/main/agent-inbox/index.ts':
    'Das Lesemodell der Inbox meldet seinen ganzen Stand (subscribe); inbox.* entsteht aus ihm.',
  'src/main/agent-inbox/deferrals.ts':
    'Stand der Erinnerungen an offene Fragen je Inbox (inbox.deferralsChanged), ein Zustand mit eigenem Zeitgeber.',
  'src/main/agent-inbox/autopilot-question-failures.ts':
    'Je Inbox die Rückfragen, deren Antwort nicht hinausging (inbox.questionFailuresChanged); ein Zustand am Speicher der Läufe.',
  'src/main/agent-inbox/delivery-service.ts':
    'Stand der Zustellung an Sessions je Inbox für ihre Ansicht; Wiederholungen meldet kein Ereignis.',
  'src/main/sessions/native-events.ts':
    'Der Strom der Ereignisse einer nativen Unterhaltung an ihre Fläche, mit Neuaufbau (reset); kein Katalog.',
  'src/main/sessions/native-overview.ts':
    'follow: der Stand der Übersicht je Ordner an seine Fenster; die Meldung an andere Teile geht über createStateSource.',
  'src/main/studio/tool.ts':
    'Grants des Prüftabs je Umgebung für die Routen des Studios; ein Zustand der Freigaben, nur im Hauptprozess.',
  'src/main/studio/assignment-changes.ts':
    'Zuordnung Prototyp → Session je Umgebung, die Studio und Designsysteme teilen (N14); ein Zustand.',
  'src/main/work-contexts/work-contexts.ts':
    'Bestätigte Transaktionen der Arbeitsstände an ihre Ansichten (announceSettled), ein Zustand je Stand.',
  'src/main/work-contexts/events.ts':
    'Geänderte Fakten eines Arbeitsstands (FactChange) an die Ansage der bestätigten Transaktionen; nicht im Katalog.',
  'src/main/ipc/plugins/extension-host.ts':
    'Wer auf die Verbindung des Hosts wartet (callCapability) und wer die laufenden Haupt-Teile hört (onParts, Stellvertreter der Fähigkeiten, erweiterungen/35); ein Zustand der Aufsicht, kein Ereignis des Katalogs.',
  'src/main/workflow/watch.ts':
    'Wächter der lokalen Vorlagen, die mehrere Fenster teilen; Rückrufe eines Wächters, keine Meldungen.',
  'src/main/interaction-frame/frame.ts':
    'Der App-Rahmen meldet je Umgebung, dass sich eine gezeigte Frage änderte; daraus entsteht gesammelt interactions.changed.',
  'src/main/interaction-mcp/book-controller.ts':
    'Das Buch der Fragen meldet jede Änderung mit Fassung davor (onChange) und weckt wartende wait_for_response; ein Zustand mit Inhalt, den der Katalog nicht trägt.',
  'src/main/interaction-mcp/book-wait.ts':
    'Beginn und Antwort jedes Wartens an die Inbox (onWait, Q94); trägt Absender und Frage, beides nicht für den Katalog.',
  'src/main/interaction-mcp/component-library.ts':
    'Eine gespeicherte Definition eines Agenten (onSaved); daraus entsteht interactions.library-changed.',
  'src/main/agent-api/contributed-operations.ts':
    'Kommt oder geht eine Operation einer Kern-Erweiterung (onChange), fragt der Server minimap seine Liste neu; nur im Hauptprozess.',
  'src/main/agent-api/access-register.ts':
    'Jede Änderung des Registers (onChange) an das Fenster des Zugriffs, das agent-access.changed mit seinem Stand schickt; die Tatsachen kommen als access.* in den Katalog.',
  'src/main/interaction-mcp/publication.ts':
    'Fortschritt der Prüfung einer neuen Fassung je Frage für den Kopf des Rahmens; daraus entsteht gesammelt interactions.changed.'
}

const LISTENER_SET = /\b(?:Set|Map)<\s*(?:\(|\w*(?:Listener|Handler|Callback)\b|string,\s*Set<\s*\()/

/** Zeilen ohne Kommentare. */
const code = (text: string): string[] => text.split('\n').filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))

/** Ob die Datei eine eigene Menge von Zuhörern hält. */
const holdsListeners = (text: string): boolean => code(text).some((line) => LISTENER_SET.test(line))

const main = sources.filter(
  ({ file }) => file.startsWith('src/main/') && !file.startsWith('src/main/adapters/') && file.endsWith('.ts')
)

describe('Mengen von Zuhörern im Hauptprozess stehen mit Grund in der Liste (architecture/138)', () => {
  it('jede Datei mit einer Menge von Zuhörern steht in der Liste', () => {
    expect(
      main
        .filter(({ text }) => holdsListeners(text))
        .map(({ file }) => file)
        .filter((file) => !(file in LISTENER_SETS))
    ).toEqual([])
  })

  it('kein Eintrag ist überholt, jeder hat einen Grund', () => {
    for (const [file, reason] of Object.entries(LISTENER_SETS)) {
      const found = main.find((one) => one.file === file)
      expect(found && holdsListeners(found.text), file).toBe(true)
      expect(reason.length, file).toBeGreaterThan(20)
    }
  })

  it('Probe: eine neue Menge von Zuhörern fällt auf, die Form der Zustandsquellen nicht', () => {
    expect(holdsListeners('  const listeners = new Set<(root: string) => void>()')).toBe(true)
    expect(holdsListeners('  readonly snapshotListeners: Set<SnapshotListener>')).toBe(true)
    expect(holdsListeners('  const groups = new Map<string, Set<() => void>>()')).toBe(true)
    expect(holdsListeners('  const changes = createStateSource<[root: string]>()')).toBe(false)
    expect(holdsListeners('  const open = new Set<WorkflowOfWindow>()')).toBe(false)
  })
})
