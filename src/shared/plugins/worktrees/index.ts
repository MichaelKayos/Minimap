/**
 * Die Verwaltung der Worktrees als Kern-Erweiterung (erweiterungen/08, Entscheidung des Nutzers: nur die
 * Verwaltung): ihr Bereich `worktrees` des Vertrags mit den alten Kanälen (`git.clean-up` …) und ihr Katalog. Ihr
 * früherer Ribbon-Bereich `worktrees` ist in den Arbeitsständen aufgegangen (M15, Ticket 74). Haupt- und Renderer-Teil in
 * `src/main/ipc/plugins/worktrees/` und `src/renderer/src/plugins/worktrees/`. Anlegen und Vorbereiten von
 * Worktrees für Sessions und Autopilot bleiben im Kern; der Diff und die Liste der Worktrees (`git.worktrees`) gehören
 * zur festen Erweiterung Git (architecture/130), die diese nutzt (`uses`).
 */
import { worktrees as de } from '../../i18n/de/worktrees'
import { worktrees as en } from '../../i18n/en/worktrees'
import { definePlugin } from '../define'
import { worktreeEvents } from './events'

export const worktreesPlugin = definePlugin({
  id: 'worktrees',
  title: (m) => m.worktrees.title,
  // Ohne Git keine Verwaltung (architecture/130): Sie startet nach Git und steht ohne sie als „braucht Git“.
  uses: ['git'],
  messages: { de: { worktrees: de }, en: { worktrees: en } },
  settings: {},
  menuCommands: {},
  // Kein eigener Ribbon-Bereich: Die Worktrees stehen als Gruppe unter Arbeitsstände (M15, Ticket 74, ADR 0032).
  pages: {},
  // Kopf und Teil unter dem Raster in der Ansicht eines Worktrees (erweiterungen/26).
  capabilities: ['worktree-view'],
  // `worktrees.added` und `worktrees.removed` (architecture/127, `./events.ts`).
  events: worktreeEvents
})
