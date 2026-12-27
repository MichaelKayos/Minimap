/**
 * Woher jedes Ereignis des Katalogs kommt (architecture/126): `tests/lint/ereignisse-des-kerns.test.ts` prüft damit
 * Besitzer und die eine Stelle, an der es entsteht; `./event-catalog.ts` schreibt daraus die Herkunft in den Katalog
 * von `docs/ereignisse.md`. Ein neues Ereignis bekommt hier seine Zeile, sonst scheitert der Typ.
 *
 * Die Zeilen der Kern-Erweiterungen stehen in einer eigenen Tabelle und kommen per Spread dazu: Fehlt eine
 * Erweiterung (Probe „Entfernen“, erweiterungen/22), ist ihre Zeile übrig, aber kein Fehler des Typs. Eine überholte
 * Zeile fängt `tests/lint/ereignisse-des-kerns.test.ts` (kein Besitzer, keine Stelle).
 */
import type { CoreEventName } from '@src/shared/contract/events'

type Origin = readonly [extension: string, origin: string]

/** Die Ereignisse der Kern-Erweiterungen; ohne Typ der Namen, damit eine entfernte Erweiterung nichts bricht. */
const PLUGIN_ORIGINS = {
  'git.branch-changed': ['git', 'src/main/ipc/plugins/git/events.ts'],
  'git.head-moved': ['git', 'src/main/ipc/plugins/git/events.ts'],
  'git.status-changed': ['git', 'src/main/ipc/plugins/git/events.ts'],
  'git.upstream-changed': ['git', 'src/main/ipc/plugins/git/events.ts'],
  'system-monitor.pressure-changed': ['system-monitor', 'src/main/ipc/plugins/system-monitor/index.ts'],
  'inbox.message-received': ['inbox', 'src/main/ipc/plugins/inbox/events.ts'],
  'inbox.message-answered': ['inbox', 'src/main/ipc/plugins/inbox/events.ts'],
  'canvas.saved': ['canvas', 'src/main/ipc/plugins/canvas/index.ts'],
  'worktrees.added': ['worktrees', 'src/main/ipc/plugins/worktrees/events.ts'],
  'worktrees.removed': ['worktrees', 'src/main/ipc/plugins/worktrees/events.ts'],
  'pull-requests.label-added': ['pull-requests', 'src/main/ipc/plugins/pull-requests/events.ts'],
  'pull-requests.opened': ['pull-requests', 'src/main/ipc/plugins/pull-requests/events.ts'],
  'pull-requests.ready-for-review': ['pull-requests', 'src/main/ipc/plugins/pull-requests/events.ts'],
  'pull-requests.checks-finished': ['pull-requests', 'src/main/ipc/plugins/pull-requests/events.ts'],
  'pull-requests.review-submitted': ['pull-requests', 'src/main/ipc/plugins/pull-requests/events.ts'],
  'pull-requests.merged': ['pull-requests', 'src/main/ipc/plugins/pull-requests/events.ts'],
  'interactions.changed': ['interactions', 'src/main/ipc/plugins/interactions/index.ts'],
  'interactions.access-changed': ['interactions', 'src/main/ipc/plugins/interactions/index.ts'],
  'interactions.library-changed': ['interactions', 'src/main/ipc/plugins/interactions/index.ts'],
  'interactions.links-changed': ['interactions', 'src/main/ipc/plugins/interactions/index.ts'],
  'interactions.pins-changed': ['interactions', 'src/main/ipc/plugins/interactions/index.ts']
} satisfies Record<string, Origin>

/**
 * Ereignis → Erweiterung, der es gehört (`core` für den Kern), und Stelle, an der es entsteht; dieselbe Tabelle
 * steht in docs/ereignisse.md.
 */
export const ORIGINS: Record<CoreEventName, Origin> = {
  'session.status-changed': ['core', 'src/main/sessions/session-events.ts'],
  'session.ended': ['core', 'src/main/sessions/session-events.ts'],
  'session.run-finished': ['core', 'src/main/sessions/session-events.ts'],
  'ticket.created': ['core', 'src/main/workflow/ticket-events.ts'],
  'ticket.moved': ['core', 'src/main/workflow/ticket-events.ts'],
  'ticket.changed': ['core', 'src/main/workflow/ticket-events.ts'],
  'ticket.review-changed': ['core', 'src/main/app/wire-reviews.ts'],
  'environment.opened': ['core', 'src/main/windows/windows.ts'],
  'environment.closed': ['core', 'src/main/windows/windows.ts'],
  'terminal.ended': ['core', 'src/main/terminal/terminals.ts'],
  'files.changed': ['core', 'src/main/environment/environment-watch.ts'],
  'extension.enabled': ['core', 'src/main/ipc/plugins/extension-switch-events.ts'],
  'extension.disabled': ['core', 'src/main/ipc/plugins/extension-switch-events.ts'],
  'extension.reloaded': ['core', 'src/main/ipc/plugins/extension-switch-events.ts'],
  'workflow.run-started': ['core', 'src/main/workflows/runs/events.ts'],
  'workflow.run-waiting': ['core', 'src/main/workflows/runs/events.ts'],
  'workflow.run-resumed': ['core', 'src/main/workflows/runs/events.ts'],
  'workflow.run-ended': ['core', 'src/main/workflows/runs/events.ts'],
  'workflow.task-started': ['core', 'src/main/workflows/monitor/dispatch.ts'],
  'workflow.task-ended': ['core', 'src/main/workflows/runs/events.ts'],
  'workflow.activation-changed': ['core', 'src/main/workflows/triggers/storage.ts'],
  'mcp-endpoint.token-renewed': ['core', 'src/main/app/mcp-endpoint-parts.ts'],
  'access.requested': ['core', 'src/main/agent-api/access-register.ts'],
  'access.granted': ['core', 'src/main/agent-api/access-register.ts'],
  'access.ended': ['core', 'src/main/agent-api/access-register.ts'],
  ...PLUGIN_ORIGINS
}
