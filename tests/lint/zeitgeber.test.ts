/**
 * Polling, das eine Tatsache des Katalogs sucht, gibt es nicht (architecture/135): Wer auf „etwas ist passiert“
 * wartet, hört auf das Ereignis (`api.events.on`, `localEvents.on`). Erlaubt sind Zeitgeber, die Uhr, Zeitplan oder
 * Lebenszeichen sind, eine Quelle eines Ereignisses selbst, oder die etwas ansehen, das der Katalog nicht meldet. Jede
 * Datei mit `setInterval(`, `useInterval(` oder `poll` aus `src/shared/util/follow.ts` steht hier mit Grund; eine neue
 * scheitert, eine überholte auch. Die Regel beschreibt docs/ereignisse.md („Zeitgeber mit Grund“).
 */
import { describe, expect, it } from 'vitest'
import { sources } from './quellen'

/** Datei → warum sie nach der Uhr sieht. */
const TIMERS: Record<string, string> = {
  'src/main/updates/index.ts':
    'Prüfung alle sechs Stunden (Updates, Entscheidung 5). GitHub meldet neue Releases nicht von selbst.',
  'src/renderer/src/composables/use-turn-log.ts':
    'Nur auf der sichtbaren Harness-Seite: Werkzeugzeiten, Teilantworten und Terminalverlauf ohne Session-Übernahme lesen. Diese Zwischenstände meldet der Ereigniskatalog nicht.',
  'src/extension-host/run.ts':
    'Der Takt für files.poll der API v1: Eine Erweiterung sieht nach einer Datei, nicht nach einer Tatsache.',
  'src/main/adapters/electron/diagnostics.ts': 'Messwerte jede Sekunde, solange die Diagnose aufzeichnet.',
  'src/main/adapters/node-pty/win32/previous.ts':
    'Der ConPTY-Helfer prüft die Windows-Ereignisse für Stopp und Eskalation aus einem neu gestarteten Kern. Diese Signale erreichen ihn nach dem Absturz nicht über den Ereigniskatalog. Nach dem letzten überwachten Terminal endet der Zeitgeber.',
  'src/main/adapters/remote-control/stream.ts':
    'Das Lebenszeichen hält die Verbindung zum Handy offen und beendet sie auch ohne weitere Ausgabe nach Ablauf der Berechtigung.',
  'src/main/app/quiet-update.ts':
    'Ob gerade Ruhe für ein Update ist und ob der Dienst eines bereitgelegt hat; beides steht außerhalb des Katalogs (remote-control/121).',
  'src/main/app/test-remote-control.ts':
    'Die isolierte Paketprobe beobachtet die Kopplung und erste Testnachricht ohne Anwendungsfenster oder Ereigniskatalog.',
  'src/renderer/src/components/sessions/RemoteControl.vue':
    'Nur bei geöffnetem Dialog: Kopplung und Ablauf der Geräte und Einmalcodes kommen vom lokalen HTTPS-Server, den der Ereigniskatalog nicht kennt.',
  'src/main/agent-inbox/autopilot-questions.ts':
    'Wiederholt das Übernehmen offener Fragen, das an einer belegten Hintergrund-Session oder am Lauf scheitern kann; ob sie frei ist, fragt inspect beim Anbieter, und der Stand des Laufs steht in einer Datei, die kein Ereignis meldet. Neue Stände der Inbox kommen über subscribe, nicht über die Uhr (architecture/138 geprüft).',
  'src/main/agent-inbox/autopilot-decisions.ts':
    'Setzt einen Ticketlauf nach seiner Entscheidung fort (Q94), wie die Übernahme offener Fragen: Ob die Hintergrund-Session frei ist, fragt inspect beim Anbieter, und der Stand des Laufs steht in einer Datei, die kein Ereignis meldet.',
  'src/main/agent-inbox/delivery-service.ts':
    'Sieht bei belegter Session oder fehlender Anmeldung erneut nach; beides meldet der Katalog nicht.',
  'src/main/agent-inbox/index.ts':
    'Der Branch der Arbeitskopie für die Ablage der Inbox, auch ohne Fenster (Agenten über MCP); git.branch-changed kommt nur vom Wächter eines Fensters.',
  'src/main/autopilot/guard-store.ts':
    'Die Sperre des Ordners kann ein anderer Prozess ohne Fenster freigeben, auch durch einen Absturz. Dafür gibt es kein Ereignis im Prozess der App.',
  'src/main/diagnostics/main-thread.ts':
    'Misst, ob der Hauptthread rechtzeitig wieder da ist (remote-control/313): Kommt der Takt zu spät, war er blockiert; das kann kein Ereignis melden.',
  'src/main/diagnostics/performance-log.ts':
    'Misst Last und Pausen des Hauptthreads, nur solange das Leistungsprotokoll an ist (remote-control/516); dass er stand, kann kein Ereignis melden.',
  'src/main/explorer/preview-watch.ts':
    'Stand der einen offenen Vorschau, auch bei Ersetzen und Verweisen (performance/01); files.changed folgt keinem Verweis.',
  'src/main/git/branch-watch.ts':
    'Quelle des Branches für Fenster und git.branch-changed: Sie liest .git, das der Wächter der Umgebung überspringt.',
  'src/main/git/checkout-watch.ts':
    'Quelle von git.* für den Hauptordner (architecture/131): Sie liest den Stand von Git.',
  'src/main/git/worktree-watch.ts':
    'Quelle von worktrees.* und git.* der verknüpften Arbeitskopien: Sie liest die Liste von Git.',
  'src/main/interaction-mcp/retention.ts':
    'Räumt Seiten auf, deren Frist um ist (remote-control/256); dass Zeit vergeht, meldet kein Ereignis.',
  'src/main/ipc/plugins/canvas/watch.ts':
    'Stand der offenen Canvas und ihrer Dateiknoten im ganzen Vault, auch bei Ersetzen und Verweisen (wie die Vorschau).',
  'src/main/ipc/plugins/core-context.ts':
    'Der Takt für files.poll der API v1 der Kern-Erweiterungen (erweiterungen/19): eine Datei, nicht eine Tatsache.',
  'src/main/ipc/plugins/extension-host.ts': 'Lebenszeichen an den Erweiterungs-Host: Bleibt alive aus, hängt er.',
  'src/main/sessions/launch-background.ts':
    'Wartet, bis der Nutzer den Hinweis zum Umgehen der Rückfragen bestätigt; das steht in den Daten von Claude Code.',
  'src/main/device-sessions/routines.ts':
    'Der Tagesplan folgt der Ortszeit. Laufende Routinen prüfen jede Sekunde die Rechte, weil externe Profiländerungen kein Ereignis auslösen. Mit dem letzten Lauf endet diese Prüfung.',
  'src/main/device-sessions/wakes.ts':
    'Verknüpfungen eines Chats mit Abo (239): Was jemand am Rechner verknüpft, meldet kein Ereignis.',
  'src/main/sessions/native-automations.ts': 'Zeitpläne der Automationen nativer Sessions.',
  'src/main/sessions/native-verification.ts':
    'Sicherung neben dem Abo der Unterhaltung, bis der eigene Zug läuft; ein Zug ist keine Tatsache des Katalogs.',
  'src/main/studio/handoff-queue.ts':
    'Status, Ort und Terminal der empfangenden Session vor dem Tippen; session.status-changed kennt weder Ort noch Terminal noch andere Anbieter, und beides gehört nach Q31 nicht in die Nutzlast (architecture/138 geprüft).',
  'src/main/studio/handoff-results.ts':
    'Status der Sessions aller Anbieter nach dem Senden; session.status-changed kommt für Terminal-Sessions nur aus der Abfrage von claude agents, andere Anbieter fehlen (architecture/138 geprüft).',
  'src/main/studio/token-blocks.ts':
    'Wartende Token-Blöcke, bis die Session frisch gefragt frei ist und kein Auftrag wartet (design-systems/08); das fragt der Block selbst, session.status-changed trägt weder Aufträge noch andere Anbieter (architecture/138 geprüft).',
  'src/main/system-monitor/monitor.ts': 'Quelle von system-monitor.pressure-changed: Sie misst die Last des Systems.',
  'src/main/workflow/runs/index.ts':
    'Zeitpläne und Zeitgeber der Workflows (triggers.tick); Ereignisse wecken Auslöser und Warteknoten über localEvents (architecture/129).',
  'src/renderer/src/components/interactions/QuizTimer.vue': 'Uhr der verbleibenden Zeit eines Quiz mit Frist.',
  'src/renderer/src/components/sessions/NativeAutomations.vue':
    'Liest die Automationen einer nativen Session alle 10 s nach, solange niemand bearbeitet; sie stehen in den Daten des Anbieters, nicht im Katalog.',
  'src/renderer/src/components/sessions/NativeElapsed.vue': 'Uhr der verstrichenen Zeit eines laufenden Werkzeugs.',
  'src/renderer/src/components/sessions/NativeTeam.vue':
    'Stand der Mitglieder eines Teams mit laufendem Lauf alle 2 s; ihr Fortschritt ist keine Tatsache des Katalogs.',
  'src/renderer/src/components/sessions/StartSteps.vue': 'Uhr für „dauert länger“ beim Aufbau einer Session.',
  'src/renderer/src/components/sessions/NativePreview.vue':
    'Bild der Vorschau einer nativen Session, solange sie offen ist und nachsehen darf.',
  'src/renderer/src/phone/components/chat/ChatActivity.vue':
    'Uhr am Handy, wie lange der laufende Auftrag schon dauert; sie zählt nur und fragt nichts ab.',
  'src/renderer/src/phone/composables/use-sight.ts':
    'Meldet alle 20 s, welche Session das Handy zeigt, solange die Seite zu sehen ist; bleibt es still, verfällt es am Rechner (remote-control/252).',
  'src/renderer/src/composables/use-git-bar-refresh.ts':
    'Stashes alle 5 s, solange der Abschnitt offen ist; git.* meldet Branch, Stand und Arbeitskopien, keinen Stash.',
  'src/renderer/src/composables/use-now.ts': 'Die eine Uhr der Oberfläche für relative Zeiten.',
  'src/renderer/src/composables/use-pr-tickets.ts':
    'Tickets des offenen Pull Requests alle 15 s, solange das Fenster zu sehen ist: Seine Akte ändern auch Agenten, Skripte und das Handy, und kein Ereignis meldet das (remote-control/531).',
  'src/renderer/src/composables/use-provider-quota.ts':
    'Kontingente der Anbieter alle 30 s; sie kommen von den Anbietern, der Katalog kennt sie nicht.',
  'src/renderer/src/composables/use-dom-event.ts':
    'Der Baustein useInterval selbst; seine Aufrufer stehen hier einzeln.'
}

/** Ob ein Text nach der Uhr sieht: `setInterval(`, `useInterval(` oder `poll` aus `util/follow`. */
function looksAtClock(text: string): boolean {
  if (/\b(setInterval|useInterval)\(/.test(text)) return true
  return /import\s*\{[^}]*\bpoll\b[^}]*\}\s*from\s*'[^']*util\/follow'/.test(text)
}

const timed = sources
  .filter(({ file, text }) => /\.(ts|vue)$/.test(file) && file !== 'src/shared/util/follow.ts' && looksAtClock(text))
  .map(({ file }) => file)
  .sort()

describe('Zeitgeber nur mit Grund (architecture/135)', () => {
  it('jede Datei, die nach der Uhr sieht, steht in der Liste, und jede der Liste sieht nach der Uhr', () => {
    expect(timed).toEqual(Object.keys(TIMERS).sort())
  })

  it.each(Object.entries(TIMERS))('%s hat einen Grund', (_file, reason) => {
    expect(reason.length).toBeGreaterThan(30)
  })

  it('Probe: erkennt setInterval, useInterval und poll aus util/follow, nicht ein eigenes poll', () => {
    expect(looksAtClock('const t = setInterval(() => tick(), 1000)')).toBe(true)
    expect(looksAtClock('useInterval(() => void poll(), 1400, ok)')).toBe(true)
    expect(looksAtClock("import { follow, poll } from '../../shared/util/follow'")).toBe(true)
    expect(looksAtClock("import { follow } from '../../shared/util/follow'")).toBe(false)
    expect(looksAtClock('async function poll(): Promise<void> {}')).toBe(false)
    expect(looksAtClock('setTimeout(() => done(), 10)')).toBe(false)
  })
})
