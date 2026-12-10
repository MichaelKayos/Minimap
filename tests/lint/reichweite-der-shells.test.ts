// Shells sind keine Sessions (terminal/42, Entscheidung 12): Nur Raster, Felder,
// Karte, Verlauf, die eigene Gruppe „Terminals“ im Session-Baum (terminal/45,
// Entscheidung 2), „Daneben“ (terminal/50) und die gemerkte Anordnung
// (terminal/48) lesen ihren Store. Kein Status-Zähler, Filter, keine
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

it('nur Raster, Felder, Karte, Verlauf, die Gruppe „Terminals“, „Daneben“ und die gemerkte Anordnung lesen den Store der Shells', () => {
  const readers = sources(root)
    .filter((path) => /from '(\.\.?\/)+(stores\/)?shells'/.test(readFileSync(path, 'utf8')))
    .map((path) => relative(root, path).replaceAll('\\', '/'))
    .sort()
  expect(readers).toEqual([
    'components/frame/EmptyPane.vue',
    'components/frame/EnvironmentView.vue',
    'components/frame/LayoutArea.vue',
    'components/sessions/NewSessionCard.vue',
    // Das Raster, aus EnvironmentView.vue gezogen (app-rahmen/51).
    'components/sessions/SessionOverview.vue',
    'components/sessions/SessionTree.vue',
    'components/terminal/ShellPane.vue',
    'components/terminal/ShellTerminal.vue',
    'components/terminal/ShellTile.vue',
    // Folgen dem Menü („Neues Terminal“) und „Gehe zu → Feld schließen“ (terminal/43, 46), aus EnvironmentView.vue gezogen.
    'composables/use-environment-followers.ts',
    'composables/use-go-commands.ts',
    'composables/use-view-history.ts',
    // „Neues Terminal“ aus „Daneben“, gewählt oder an den Rand gezogen (terminal/50).
    'stores/drag.ts',
    'stores/layout-memory.ts',
    'stores/terminals.ts'
  ])
})
