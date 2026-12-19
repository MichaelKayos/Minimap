/**
 * Die Verwaltung der Worktrees als Kern-Erweiterung (erweiterungen/08, Entscheidung des Nutzers: nur die
 * Verwaltung): ihr Bereich `worktrees` des Vertrags mit den alten Kanälen (`git.clean-up` …) und ihr Katalog. Ihr
 * früherer Ribbon-Bereich `worktrees` ist in den Arbeitsständen aufgegangen (M15, Ticket 74). Haupt- und Renderer-Teil in
 * `src/main/ipc/plugins/worktrees/` und `src/renderer/src/plugins/worktrees/`. Anlegen und Vorbereiten von
 * Worktrees für Sessions und Autopilot, der Diff und die Liste der Worktrees (`git.worktrees`) bleiben im Kern.
 */
import { worktrees } from '../../contract/worktrees'
import { worktrees as de } from '../../i18n/de/worktrees'
import { worktrees as en } from '../../i18n/en/worktrees'
import { definePlugin } from '../define'

export const worktreesPlugin = definePlugin({
  id: 'worktrees',
  title: (m) => m.worktrees.title,
  contract: { worktrees },
  messages: { de: { worktrees: de }, en: { worktrees: en } },
  settings: {},
  menuCommands: {},
  // Kein eigener Ribbon-Bereich: Die Worktrees stehen als Gruppe unter Arbeitsstände (M15, Ticket 74, ADR 0032).
  pages: {}
})
