// Shells sind keine Sessions (terminal/42, Entscheidung 12): Nur Raster, Felder,
// Karte, Verlauf, die eigene Gruppe „Terminals“ im Session-Baum (terminal/45,
// Entscheidung 2), die Terminaltabelle, Umbenennen, die Auswahl „Daneben“
// (terminal/56), der Direktstart (agent-providers/16), die gemerkte Anordnung (terminal/48)
// und die Liste der Felder im Bereich Workspace der Seitenleiste (app-rahmen/70) lesen ihren Store. Kein Status-Zähler, Filter, keine
// Benachrichtigung, keine Kosten und kein Canvas kennt sie.
// Ein neuer Leser fällt hier auf und muss bewusst dazukommen.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { expect, it } from 'vitest'

const root = join(import.meta.dirname, '../../src/renderer/src')

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return sources(path)
    return /\.(ts|vue)$/.test(entry.name) ? [path] : []
  })
}

it('nur die benannten Ansichten und Aktionen für Shells lesen ihren Store', () => {
  const readers = sources(root)
    .filter((path) => /from '(\.\.?\/)+(stores\/)?shells'/.test(readFileSync(path, 'utf8')))
    .map((path) => relative(root, path).replaceAll('\\', '/'))
    .sort()
  expect(readers).toEqual([
    // Name eines Terminals ändern (9c18bc14).
    'components/dialogs/ShellRenameDialog.vue',
    'components/frame/EmptyPaneChoices.vue',
    'components/frame/EnvironmentTerminals.vue',
    'components/frame/LayoutArea.vue',
    // Terminalname bei der Zielwahl (app-rahmen/45).
    'components/frame/MovePaneDialog.vue',
    // „Terminal schließen“ im ⋯-Menü eines Feldes mit Shell (terminal/43).
    'components/frame/PaneMenu.vue',
    'components/frame/RightSidebarContent.vue',
    'components/frame/RightSidebarEmpty.vue',
    // Bereich Workspace der Seitenleiste: je Feld mit Shell Name und Zustandswort (app-rahmen/70).
    'components/frame/SidebarWorkspaceList.vue',
    'components/sessions/NewSessionCard.vue',
    // Das Raster, aus EnvironmentView.vue gezogen (app-rahmen/51).
    'components/sessions/SessionOverview.vue',
    // Terminalwahl beim Teilen (c8e2e21a).
    'components/sessions/SessionPicker.vue',
    'components/sessions/SessionTree.vue',
    // Übersicht der Terminals als Tabelle (c8e2e21a).
    'components/sessions/TerminalOverviewTable.vue',
    'components/terminal/ShellPane.vue',
    'components/terminal/ShellRowMenu.vue',
    'components/terminal/ShellTile.vue',
    // Ausschließlich der Direktstart aus Startdialog und Schnellstart (agent-providers/16, 20 und 21).
    'composables/use-direct-start.ts',
    // Folgt dem Menü „Neues Terminal“ (terminal/46), aus EnvironmentView.vue gezogen.
    'composables/use-environment-followers.ts',
    // Stellt beim Öffnen der Umgebung die Shells wieder her; aus EnvironmentView.vue gezogen (infrastructure/27).
    'composables/use-environment-lifecycle.ts',
    // Die Suche findet Terminals und öffnet sie wie ein Klick oder daneben (suche/03).
    'composables/use-environment-search-sources.ts',
    // Aus SessionOverview.vue, SessionTree.vue und ShellTerminal.vue gezogen (infrastructure/24): Raster, Gruppe „Terminals“
    // im Baum und Ablegen auf einer Shell.
    'composables/use-overview-raster.ts',
    'composables/use-session-nodes.ts',
    'composables/use-shell-drop.ts',
    'composables/use-shell-menu.ts',
    // Aus ShellTerminal.vue gezogen (terminal/79).
    'composables/use-shell-terminal.ts',
    'composables/use-view-history.ts',
    // Gemerkte Shell nur auflösen, solange sie im Fenster existiert (app-rahmen/59).
    'composables/use-workspace-restore.ts',
    // „Neues Terminal“ aus „Daneben“, gewählt oder an den Rand gezogen (terminal/56).
    'stores/drag.ts',
    'stores/layout-memory.ts',
    // Nur ein bereits zugeordnetes CLI-Ziel der Übergabe wieder öffnen (native-agent-sessions/27).
    'stores/native-handoff.ts',
    'stores/right-sidebar.ts',
    'stores/terminals.ts',
    // „Im Terminal öffnen“ im Worktree und offene Shells, die das Aufräumen sperren (worktree-management/22).
    'stores/worktrees.ts'
  ])
})
