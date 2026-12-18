/**
 * Die Verwaltung der Worktrees als Kern-Erweiterung (erweiterungen/08, Entscheidung des Nutzers: nur die
 * Verwaltung): ihr Bereich `worktrees` des Vertrags mit den alten Kanälen (`git.clean-up` …), ihr Katalog und ihr
 * Ribbon-Bereich `worktrees` mit Liste, „Gehe zu“ und Fokus in die Liste. Haupt- und Renderer-Teil stehen in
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
  pages: {},
  // Im Ribbon nach Dateien, vor Studio; „Gehe zu“ bringt den Fokus in die Liste, ohne Übersicht (app-rahmen/65).
  ribbonAreas: {
    worktrees: {
      title: (m) => m.worktrees.title,
      icon: 'branch',
      searchIcon: 'branch',
      focus: true,
      overview: false,
      before: 'studio'
    }
  }
})
