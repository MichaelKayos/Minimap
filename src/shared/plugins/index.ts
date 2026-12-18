/**
 * Die Liste der Kern-Erweiterungen (erweiterungen/03). Ein Eintrag hier meldet Vertrag, Katalog, Einstellungen,
 * Befehle und Seiten an; seine Haupt- und Renderer-Teile stehen in derselben Folge in `src/main/ipc/plugins/` und
 * `src/renderer/src/plugins/`, die mit `satisfies` gegen diese Liste prüfen. Rezept:
 * `docs/howto/neue-kern-erweiterung.md`.
 */
import { canvasPlugin } from './canvas'
import type { Plugin } from './define'
import { inboxPlugin } from './inbox'
import { interactionsPlugin } from './interactions'
import { systemMonitorPlugin } from './system-monitor'
import { worktreesPlugin } from './worktrees'

export const corePlugins = [
  systemMonitorPlugin,
  inboxPlugin,
  canvasPlugin,
  worktreesPlugin,
  interactionsPlugin
] as const satisfies readonly Plugin[]

export type CorePlugins = typeof corePlugins
